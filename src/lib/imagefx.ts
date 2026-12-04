import { ctxOf, hexToRgb, makeCanvas } from './imageio';

export type Param =
  | { kind: 'range'; key: string; label: string; min: number; max: number; step?: number; value: number; unit?: string }
  | { kind: 'color'; key: string; label: string; value: string }
  | { kind: 'select'; key: string; label: string; value: string; options: { value: string; label: string }[] };

export type Values = Record<string, number | string>;

export interface FxContext {
  /** Ratio of the image being processed to the preview-size copy, so pixel sizes stay proportional. */
  scale: number;
}

export interface EffectDef {
  id: string;
  label: string;
  params: Param[];
  /** Either a CSS filter string (drawn with ctx.filter) or a pixel function. */
  css?: (v: Values, fx: FxContext) => string;
  pixels?: (src: ImageData, v: Values, fx: FxContext) => ImageData;
}

const n = (v: Values, k: string) => Number(v[k]);
const s = (v: Values, k: string) => String(v[k]);
const clamp = (x: number) => (x < 0 ? 0 : x > 255 ? 255 : x);
const amountParam: Param = { kind: 'range', key: 'amount', label: 'Amount', min: 0, max: 100, value: 100, unit: '%' };

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function mapPixels(src: ImageData, fn: (r: number, g: number, b: number, a: number, i: number) => [number, number, number]): ImageData {
  const out = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height);
  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = fn(d[i], d[i + 1], d[i + 2], d[i + 3], i);
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
  return out;
}

function lum(r: number, g: number, b: number) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function convolve(src: ImageData, kernel: number[], div = 1, offset = 0): ImageData {
  const { width: w, height: h } = src;
  const out = new ImageData(w, h);
  const sd = src.data;
  const od = out.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const yy = Math.min(h - 1, Math.max(0, y + ky));
          const xx = Math.min(w - 1, Math.max(0, x + kx));
          const k = kernel[(ky + 1) * 3 + (kx + 1)];
          const i = (yy * w + xx) * 4;
          r += sd[i] * k;
          g += sd[i + 1] * k;
          b += sd[i + 2] * k;
        }
      }
      const o = (y * w + x) * 4;
      od[o] = clamp(r / div + offset);
      od[o + 1] = clamp(g / div + offset);
      od[o + 2] = clamp(b / div + offset);
      od[o + 3] = sd[o + 3];
    }
  }
  return out;
}

function boxBlur(src: ImageData, radius: number): ImageData {
  const r = Math.max(0, Math.round(radius));
  if (r === 0) return src;
  const { width: w, height: h } = src;
  const tmp = new Uint8ClampedArray(src.data.length);
  const out = new Uint8ClampedArray(src.data.length);
  const sd = src.data;
  const size = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    for (let c = 0; c < 4; c++) {
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += sd[(y * w + Math.min(w - 1, Math.max(0, x))) * 4 + c];
      for (let x = 0; x < w; x++) {
        tmp[(y * w + x) * 4 + c] = acc / size;
        const add = Math.min(w - 1, x + r + 1);
        const sub = Math.max(0, x - r);
        acc += sd[(y * w + add) * 4 + c] - sd[(y * w + sub) * 4 + c];
      }
    }
  }
  for (let x = 0; x < w; x++) {
    for (let c = 0; c < 4; c++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[(Math.min(h - 1, Math.max(0, y)) * w + x) * 4 + c];
      for (let y = 0; y < h; y++) {
        out[(y * w + x) * 4 + c] = acc / size;
        const add = Math.min(h - 1, y + r + 1);
        const sub = Math.max(0, y - r);
        acc += tmp[(add * w + x) * 4 + c] - tmp[(sub * w + x) * 4 + c];
      }
    }
  }
  return new ImageData(out, w, h);
}

const CB_MATRICES: Record<string, number[]> = {
  protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
  deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
  tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
};

export const EFFECTS: Record<string, EffectDef> = {
  grayscale: {
    id: 'grayscale',
    label: 'Grayscale',
    params: [amountParam],
    css: (v) => `grayscale(${n(v, 'amount')}%)`,
  },
  sepia: {
    id: 'sepia',
    label: 'Sepia',
    params: [amountParam],
    css: (v) => `sepia(${n(v, 'amount')}%)`,
  },
  invert: {
    id: 'invert',
    label: 'Invert colors',
    params: [amountParam],
    css: (v) => `invert(${n(v, 'amount')}%)`,
  },
  duotone: {
    id: 'duotone',
    label: 'Duotone',
    params: [
      { kind: 'color', key: 'dark', label: 'Shadow color', value: '#1a1a40' },
      { kind: 'color', key: 'light', label: 'Highlight color', value: '#ff8000' },
    ],
    pixels: (src, v) => {
      const a = hexToRgb(s(v, 'dark'));
      const b = hexToRgb(s(v, 'light'));
      return mapPixels(src, (r, g, bl) => {
        const t = lum(r, g, bl) / 255;
        return [mix(a.r, b.r, t), mix(a.g, b.g, t), mix(a.b, b.b, t)];
      });
    },
  },
  posterize: {
    id: 'posterize',
    label: 'Posterize',
    params: [{ kind: 'range', key: 'levels', label: 'Levels', min: 2, max: 12, value: 4 }],
    pixels: (src, v) => {
      const lv = n(v, 'levels') - 1;
      const q = (x: number) => Math.round((x / 255) * lv) * (255 / lv);
      return mapPixels(src, (r, g, b) => [q(r), q(g), q(b)]);
    },
  },
  threshold: {
    id: 'threshold',
    label: 'Black and white threshold',
    params: [{ kind: 'range', key: 'level', label: 'Cutoff', min: 0, max: 255, value: 128 }],
    pixels: (src, v) => {
      const t = n(v, 'level');
      return mapPixels(src, (r, g, b) => {
        const x = lum(r, g, b) >= t ? 255 : 0;
        return [x, x, x];
      });
    },
  },
  emboss: {
    id: 'emboss',
    label: 'Emboss',
    params: [{ kind: 'range', key: 'strength', label: 'Strength', min: 1, max: 4, step: 0.5, value: 1 }],
    pixels: (src, v) => {
      const k = n(v, 'strength');
      return convolve(src, [-2 * k, -k, 0, -k, 1, k, 0, k, 2 * k], 1, 128);
    },
  },
  edges: {
    id: 'edges',
    label: 'Edge detection',
    params: [{ kind: 'range', key: 'gain', label: 'Strength', min: 1, max: 4, step: 0.5, value: 1.5 }],
    pixels: (src, v) => {
      const { width: w, height: h } = src;
      const gray = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) gray[i] = lum(src.data[i * 4], src.data[i * 4 + 1], src.data[i * 4 + 2]);
      const out = new ImageData(w, h);
      const gain = n(v, 'gain');
      const at = (x: number, y: number) => gray[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const gx = -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
          const gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
          const m = clamp(Math.sqrt(gx * gx + gy * gy) * gain);
          const o = (y * w + x) * 4;
          out.data[o] = out.data[o + 1] = out.data[o + 2] = m;
          out.data[o + 3] = 255;
        }
      }
      return out;
    },
  },
  sketch: {
    id: 'sketch',
    label: 'Pencil sketch',
    params: [{ kind: 'range', key: 'radius', label: 'Line softness', min: 1, max: 30, value: 8 }],
    pixels: (src, v, fx) => {
      const gray = mapPixels(src, (r, g, b) => {
        const x = lum(r, g, b);
        return [x, x, x];
      });
      const inv = mapPixels(gray, (r) => [255 - r, 255 - r, 255 - r]);
      const blur = boxBlur(inv, n(v, 'radius') * fx.scale);
      const out = new ImageData(new Uint8ClampedArray(gray.data), gray.width, gray.height);
      for (let i = 0; i < out.data.length; i += 4) {
        const base = gray.data[i];
        const top = blur.data[i];
        const val = top >= 255 ? 255 : clamp((base * 255) / (255 - top));
        out.data[i] = out.data[i + 1] = out.data[i + 2] = val;
      }
      return out;
    },
  },
  halftone: {
    id: 'halftone',
    label: 'Halftone',
    params: [
      { kind: 'range', key: 'dot', label: 'Dot spacing', min: 4, max: 30, value: 10, unit: 'px' },
      { kind: 'color', key: 'ink', label: 'Ink', value: '#000000' },
      { kind: 'color', key: 'paper', label: 'Paper', value: '#ffffff' },
    ],
    pixels: (src, v, fx) => {
      const { width: w, height: h } = src;
      const step = Math.max(3, Math.round(n(v, 'dot') * fx.scale));
      const c = makeCanvas(w, h);
      const ctx = ctxOf(c);
      ctx.fillStyle = s(v, 'paper');
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = s(v, 'ink');
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          let acc = 0;
          let cnt = 0;
          for (let yy = y; yy < Math.min(h, y + step); yy += 2) {
            for (let xx = x; xx < Math.min(w, x + step); xx += 2) {
              const i = (yy * w + xx) * 4;
              acc += lum(src.data[i], src.data[i + 1], src.data[i + 2]);
              cnt++;
            }
          }
          const dark = 1 - acc / Math.max(1, cnt) / 255;
          const r = (step / 2) * Math.sqrt(dark) * 1.1;
          if (r > 0.3) {
            ctx.beginPath();
            ctx.arc(x + step / 2, y + step / 2, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      return ctx.getImageData(0, 0, w, h);
    },
  },
  pixelate: {
    id: 'pixelate',
    label: 'Pixelate',
    params: [{ kind: 'range', key: 'block', label: 'Block size', min: 2, max: 80, value: 12, unit: 'px' }],
    pixels: (src, v, fx) => {
      const { width: w, height: h } = src;
      const b = Math.max(2, Math.round(n(v, 'block') * fx.scale));
      const out = new ImageData(new Uint8ClampedArray(src.data), w, h);
      for (let y = 0; y < h; y += b) {
        for (let x = 0; x < w; x += b) {
          let r = 0;
          let g = 0;
          let bl = 0;
          let a = 0;
          let cnt = 0;
          for (let yy = y; yy < Math.min(h, y + b); yy++) {
            for (let xx = x; xx < Math.min(w, x + b); xx++) {
              const i = (yy * w + xx) * 4;
              r += src.data[i];
              g += src.data[i + 1];
              bl += src.data[i + 2];
              a += src.data[i + 3];
              cnt++;
            }
          }
          for (let yy = y; yy < Math.min(h, y + b); yy++) {
            for (let xx = x; xx < Math.min(w, x + b); xx++) {
              const i = (yy * w + xx) * 4;
              out.data[i] = r / cnt;
              out.data[i + 1] = g / cnt;
              out.data[i + 2] = bl / cnt;
              out.data[i + 3] = a / cnt;
            }
          }
        }
      }
      return out;
    },
  },
  colorize: {
    id: 'colorize',
    label: 'Colorize',
    params: [{ kind: 'color', key: 'tint', label: 'Tint', value: '#ff8000' }, amountParam],
    pixels: (src, v) => {
      const t = hexToRgb(s(v, 'tint'));
      const k = n(v, 'amount') / 100;
      return mapPixels(src, (r, g, b) => {
        const l = lum(r, g, b) / 255;
        return [mix(r, t.r * l * 1.6, k), mix(g, t.g * l * 1.6, k), mix(b, t.b * l * 1.6, k)];
      });
    },
  },
  vignette: {
    id: 'vignette',
    label: 'Vignette',
    params: [
      { kind: 'range', key: 'strength', label: 'Strength', min: 0, max: 100, value: 60, unit: '%' },
      { kind: 'range', key: 'size', label: 'Clear center', min: 10, max: 90, value: 50, unit: '%' },
    ],
    pixels: (src, v) => {
      const { width: w, height: h } = src;
      const k = n(v, 'strength') / 100;
      const inner = n(v, 'size') / 100;
      const out = new ImageData(new Uint8ClampedArray(src.data), w, h);
      const cx = w / 2;
      const cy = h / 2;
      const maxD = Math.sqrt(cx * cx + cy * cy);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / maxD;
          const t = Math.max(0, (d - inner) / (1 - inner));
          const f = 1 - k * t * t;
          const i = (y * w + x) * 4;
          out.data[i] *= f;
          out.data[i + 1] *= f;
          out.data[i + 2] *= f;
        }
      }
      return out;
    },
  },
  grain: {
    id: 'grain',
    label: 'Film grain',
    params: [
      { kind: 'range', key: 'amount', label: 'Amount', min: 0, max: 100, value: 35, unit: '%' },
      { kind: 'select', key: 'mono', label: 'Grain', value: 'mono', options: [{ value: 'mono', label: 'Monochrome' }, { value: 'color', label: 'Color' }] },
    ],
    pixels: (src, v) => {
      const k = (n(v, 'amount') / 100) * 80;
      const mono = s(v, 'mono') === 'mono';
      return mapPixels(src, (r, g, b) => {
        if (mono) {
          const x = (Math.random() - 0.5) * k;
          return [r + x, g + x, b + x];
        }
        return [r + (Math.random() - 0.5) * k, g + (Math.random() - 0.5) * k, b + (Math.random() - 0.5) * k];
      });
    },
  },
  blur: {
    id: 'blur',
    label: 'Blur',
    params: [{ kind: 'range', key: 'radius', label: 'Radius', min: 0, max: 40, value: 6, unit: 'px' }],
    pixels: (src, v, fx) => boxBlur(boxBlur(src, (n(v, 'radius') * fx.scale) / 1.5), (n(v, 'radius') * fx.scale) / 1.5),
  },
  sharpen: {
    id: 'sharpen',
    label: 'Sharpen',
    params: [{ kind: 'range', key: 'amount', label: 'Amount', min: 0, max: 100, value: 50, unit: '%' }],
    pixels: (src, v) => {
      const k = (n(v, 'amount') / 100) * 1.5;
      const sharp = convolve(src, [0, -k, 0, -k, 1 + 4 * k, -k, 0, -k, 0]);
      return sharp;
    },
  },
  gamma: {
    id: 'gamma',
    label: 'Gamma',
    params: [{ kind: 'range', key: 'gamma', label: 'Gamma', min: 0.2, max: 3, step: 0.05, value: 1.4 }],
    pixels: (src, v) => {
      const g = 1 / n(v, 'gamma');
      const lut = new Uint8ClampedArray(256);
      for (let i = 0; i < 256; i++) lut[i] = Math.pow(i / 255, g) * 255;
      return mapPixels(src, (r, gr, b) => [lut[r], lut[gr], lut[b]]);
    },
  },
  hue: {
    id: 'hue',
    label: 'Hue shift',
    params: [{ kind: 'range', key: 'deg', label: 'Rotate', min: 0, max: 360, value: 90, unit: '°' }],
    css: (v) => `hue-rotate(${n(v, 'deg')}deg)`,
  },
  solarize: {
    id: 'solarize',
    label: 'Solarize',
    params: [{ kind: 'range', key: 'level', label: 'Threshold', min: 0, max: 255, value: 128 }],
    pixels: (src, v) => {
      const t = n(v, 'level');
      return mapPixels(src, (r, g, b) => [r < t ? r : 255 - r, g < t ? g : 255 - g, b < t ? b : 255 - b]);
    },
  },
  colorblind: {
    id: 'colorblind',
    label: 'Color blindness simulation',
    params: [
      {
        kind: 'select',
        key: 'type',
        label: 'Type',
        value: 'protanopia',
        options: [
          { value: 'protanopia', label: 'Protanopia (no red)' },
          { value: 'deuteranopia', label: 'Deuteranopia (no green)' },
          { value: 'tritanopia', label: 'Tritanopia (no blue)' },
          { value: 'achromatopsia', label: 'Achromatopsia (no color)' },
        ],
      },
    ],
    pixels: (src, v) => {
      const type = s(v, 'type');
      if (type === 'achromatopsia')
        return mapPixels(src, (r, g, b) => {
          const x = lum(r, g, b);
          return [x, x, x];
        });
      const m = CB_MATRICES[type];
      return mapPixels(src, (r, g, b) => [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b]);
    },
  },
  preset: {
    id: 'preset',
    label: 'Film look',
    params: [
      {
        kind: 'select',
        key: 'look',
        label: 'Look',
        value: 'noir',
        options: [
          { value: 'noir', label: 'Noir' },
          { value: 'warm', label: 'Warm' },
          { value: 'cool', label: 'Cool' },
          { value: 'matte', label: 'Matte' },
          { value: 'vintage', label: 'Vintage' },
          { value: 'vivid', label: 'Vivid' },
          { value: 'fade', label: 'Fade' },
          { value: 'dramatic', label: 'Dramatic' },
        ],
      },
      amountParam,
    ],
    css: (v) => {
      const k = n(v, 'amount') / 100;
      const looks: Record<string, string> = {
        noir: `grayscale(${k}) contrast(${1 + 0.3 * k}) brightness(${1 - 0.05 * k})`,
        warm: `sepia(${0.35 * k}) saturate(${1 + 0.2 * k}) hue-rotate(${-10 * k}deg)`,
        cool: `hue-rotate(${15 * k}deg) saturate(${1 - 0.1 * k}) brightness(${1 + 0.03 * k})`,
        matte: `contrast(${1 - 0.15 * k}) brightness(${1 + 0.08 * k}) saturate(${1 - 0.15 * k})`,
        vintage: `sepia(${0.5 * k}) contrast(${1 + 0.1 * k}) brightness(${1 - 0.03 * k}) saturate(${1 - 0.2 * k})`,
        vivid: `saturate(${1 + 0.6 * k}) contrast(${1 + 0.1 * k})`,
        fade: `contrast(${1 - 0.25 * k}) brightness(${1 + 0.12 * k}) saturate(${1 - 0.25 * k})`,
        dramatic: `contrast(${1 + 0.45 * k}) saturate(${1 + 0.1 * k}) brightness(${1 - 0.1 * k})`,
      };
      return looks[s(v, 'look')] ?? 'none';
    },
  },
};

export function defaultValues(def: EffectDef): Values {
  const out: Values = {};
  for (const p of def.params) out[p.key] = p.value;
  return out;
}

/** Apply one effect to a canvas and return a new canvas. */
export function applyEffect(src: HTMLCanvasElement, def: EffectDef, v: Values, scale: number): HTMLCanvasElement {
  const out = makeCanvas(src.width, src.height);
  const ctx = ctxOf(out);
  if (def.css) {
    ctx.filter = def.css(v, { scale });
    ctx.drawImage(src, 0, 0);
    ctx.filter = 'none';
  } else if (def.pixels) {
    const data = ctxOf(src).getImageData(0, 0, src.width, src.height);
    ctx.putImageData(def.pixels(data, v, { scale }), 0, 0);
  }
  return out;
}
