import { hexToRgb, hslToRgb, rgbToHex, rgbToHsl } from '../color';
import { bool, fmt, num, str, type CalcResult, type CalcSpec, type FieldSpec, type RefSpec, type TransformSpec } from './types';
import { rnd } from './util';

const err = (error: string): CalcResult => ({ error });
const n4 = (n: number, d = 4) => String(Number(n.toFixed(d)));

function hexOrNull(s: string) {
  return hexToRgb(s.trim());
}

const colorField = (key: string, label: string, def: string): FieldSpec => ({ key, label, type: 'color', def });
const numField = (key: string, label: string, def: number, min?: number, max?: number, step?: number): FieldSpec => ({ key, label, type: 'number', def, min, max, step });

export function hsl(h: number, s: number, l: number): string {
  return rgbToHex(hslToRgb({ h, s, l }));
}

export function palette(hex: string, scheme: string): string[] {
  const rgb = hexToRgb(hex);
  if (!rgb) return [];
  const { h, s, l } = rgbToHsl(rgb);
  const at = (d: number) => hsl(h + d, s, l);
  switch (scheme) {
    case 'complementary': return [hex.toLowerCase(), at(180)];
    case 'analogous': return [at(-30), hex.toLowerCase(), at(30)];
    case 'split': return [hex.toLowerCase(), at(150), at(210)];
    case 'triadic': return [hex.toLowerCase(), at(120), at(240)];
    case 'tetradic': return [hex.toLowerCase(), at(90), at(180), at(270)];
    case 'square': return [hex.toLowerCase(), at(90), at(180), at(270)];
    case 'monochrome': return [14, 28, 42, 56, 70, 84].map((x) => hsl(h, s, x));
    case 'shades': return [95, 85, 70, 55, 40, 30, 20, 10].map((x) => hsl(h, s, x));
    default: return [hex.toLowerCase()];
  }
}

const RATIOS: [string, string][] = [['1.067', 'Minor second (1.067)'], ['1.125', 'Major second (1.125)'], ['1.2', 'Minor third (1.2)'], ['1.25', 'Major third (1.25)'], ['1.333', 'Perfect fourth (1.333)'], ['1.414', 'Augmented fourth (1.414)'], ['1.5', 'Perfect fifth (1.5)'], ['1.618', 'Golden ratio (1.618)']];

const FONT_STACKS: [string, string][] = [
  ['system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', 'System UI'],
  ['Arial, Helvetica, sans-serif', 'Arial'],
  ['Verdana, Geneva, sans-serif', 'Verdana'],
  ['"Trebuchet MS", Helvetica, sans-serif', 'Trebuchet MS'],
  ['Tahoma, Geneva, sans-serif', 'Tahoma'],
  ['Georgia, "Times New Roman", serif', 'Georgia'],
  ['"Times New Roman", Times, serif', 'Times New Roman'],
  ['Palatino, "Palatino Linotype", serif', 'Palatino'],
  ['"Courier New", Courier, monospace', 'Courier New'],
  ['ui-monospace, Menlo, Consolas, monospace', 'System monospace'],
  ['Impact, "Arial Black", sans-serif', 'Impact'],
  ['"Comic Sans MS", "Comic Neue", cursive', 'Comic Sans'],
  ['ui-serif, Georgia, serif', 'System serif'],
  ['ui-rounded, "SF Pro Rounded", system-ui, sans-serif', 'System rounded'],
];

/** Blob border-radius from four random percentages, as 8 values */
function blobRadius(): string {
  const r = () => 35 + rnd(30);
  const a = r(), b = r(), c = r(), d = r();
  return `${a}% ${100 - a}% ${b}% ${100 - b}% / ${c}% ${d}% ${100 - d}% ${100 - c}%`;
}

function blobPath(points = 8, size = 200): string {
  const cx = size / 2;
  const pts = Array.from({ length: points }, (_, i) => {
    const ang = (i / points) * Math.PI * 2;
    const r = size * (0.34 + (rnd(1000) / 1000) * 0.14);
    return [cx + Math.cos(ang) * r, cx + Math.sin(ang) * r] as [number, number];
  });
  const mid = (p: [number, number], q: [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let d = `M ${n4(mid(pts[points - 1], pts[0])[0], 1)} ${n4(mid(pts[points - 1], pts[0])[1], 1)}`;
  for (let i = 0; i < points; i++) {
    const m = mid(pts[i], pts[(i + 1) % points]);
    d += ` Q ${n4(pts[i][0], 1)} ${n4(pts[i][1], 1)} ${n4(m[0], 1)} ${n4(m[1], 1)}`;
  }
  return d + ' Z';
}

function rgba(hex: string, a: number): string {
  const c = hexOrNull(hex) ?? { r: 0, g: 0, b: 0 };
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${n4(a, 2)})`;
}

function shade(hex: string, amt: number): string {
  const c = hexOrNull(hex);
  if (!c) return hex;
  const { h, s, l } = rgbToHsl(c);
  return hsl(h, s, Math.max(0, Math.min(100, l + amt)));
}

const PRINT_SIZES: [string, number, number][] = [['Wallet (2.5 x 3.5 in)', 2.5, 3.5], ['4 x 6 in', 4, 6], ['5 x 7 in', 5, 7], ['8 x 10 in', 8, 10], ['A4 (8.27 x 11.69 in)', 8.27, 11.69], ['US Letter (8.5 x 11 in)', 8.5, 11], ['11 x 14 in', 11, 14], ['A3 (11.69 x 16.54 in)', 11.69, 16.54], ['16 x 20 in', 16, 20], ['24 x 36 in poster', 24, 36]];

/* ----- SVG helpers (DOM needed) ----- */

export function optimizeSvg(svg: string, decimals: number, dropDims: boolean): { out: string; before: number; after: number } {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const err = doc.querySelector('parsererror');
  if (err) throw new Error('That is not valid SVG: ' + (err.textContent?.split('\n')[0] ?? ''));
  const root = doc.documentElement;
  const rm = (n: Node) => n.parentNode?.removeChild(n);
  const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT);
  const comments: Node[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  comments.forEach(rm);
  doc.querySelectorAll('metadata, title, desc, script, [*|type="text/ecmascript"]').forEach((n) => { if (n.tagName.toLowerCase() !== 'title' && n.tagName.toLowerCase() !== 'desc') rm(n); });
  doc.querySelectorAll('*').forEach((el) => {
    for (const a of Array.from(el.attributes)) {
      if (/^(inkscape|sodipodi|xmlns:(inkscape|sodipodi|dc|cc|rdf|serif|xlink)|data-)/i.test(a.name) || a.name === 'xml:space' || /^(inkscape|sodipodi):/i.test(a.name)) el.removeAttribute(a.name);
      else if (['d', 'points', 'transform', 'viewBox', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'x2', 'y1', 'y2', 'stroke-width', 'opacity'].includes(a.name)) {
        el.setAttribute(a.name, a.value.replace(/-?\d*\.\d+/g, (m) => String(Number(Number(m).toFixed(decimals)))).replace(/\s+/g, ' ').trim());
      } else if (a.name === 'style') {
        const s = a.value.replace(/\s*;\s*/g, ';').replace(/\s*:\s*/g, ':').replace(/;$/, '');
        s ? el.setAttribute('style', s) : el.removeAttribute('style');
      }
    }
  });
  doc.querySelectorAll('g:empty, defs:empty').forEach(rm);
  if (dropDims && root.getAttribute('viewBox')) {
    root.removeAttribute('width');
    root.removeAttribute('height');
  }
  const out = new XMLSerializer().serializeToString(root).replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').replace(/<\?xml[^>]*\?>/, '').trim();
  return { out, before: new TextEncoder().encode(svg).length, after: new TextEncoder().encode(out).length };
}

const numField2 = numField;

export const DESIGN_C: Record<string, CalcSpec> = {
  'palette-generator': {
    fields: [
      colorField('base', 'Base color', '#3b82f6'),
      { key: 'scheme', label: 'Scheme', type: 'select', def: 'analogous', options: [['complementary', 'Complementary'], ['analogous', 'Analogous'], ['split', 'Split complementary'], ['triadic', 'Triadic'], ['tetradic', 'Tetradic'], ['monochrome', 'Monochromatic'], ['shades', 'Light to dark shades']] },
    ],
    run: (v) => {
      const base = str(v, 'base');
      if (!hexOrNull(base)) return err('Enter a color such as #3b82f6.');
      const cols = palette(base, str(v, 'scheme'));
      return { swatches: cols, code: `:root {\n${cols.map((c, i) => `  --color-${i + 1}: ${c};`).join('\n')}\n}`, codeLabel: 'CSS variables', table: [['Hex', 'RGB', 'HSL'], ...cols.map((c) => { const r = hexToRgb(c)!; const h = rgbToHsl(r); return [c, `rgb(${r.r}, ${r.g}, ${r.b})`, `hsl(${h.h}, ${h.s}%, ${h.l}%)`]; })] };
    },
  },
  'border-radius': {
    fields: [numField('tl', 'Top left', 24, 0, 300), numField('tr', 'Top right', 24, 0, 300), numField('br', 'Bottom right', 24, 0, 300), numField('bl', 'Bottom left', 24, 0, 300), { key: 'unit', label: 'Unit', type: 'select', def: 'px', options: [['px', 'px'], ['%', '%'], ['rem', 'rem']] }, colorField('color', 'Box color', '#cedc00')],
    run: (v) => {
      const u = str(v, 'unit');
      const [a, b, c, d] = ['tl', 'tr', 'br', 'bl'].map((k) => num(v, k));
      if ([a, b, c, d].some((x) => !Number.isFinite(x))) return err('Fill in all four corners.');
      const css = a === b && b === c && c === d ? `border-radius: ${a}${u};` : `border-radius: ${a}${u} ${b}${u} ${c}${u} ${d}${u};`;
      return { code: css, codeLabel: 'CSS', preview: { width: 200, height: 140, background: str(v, 'color'), borderRadius: css.replace('border-radius: ', '').replace(';', '') }, previewText: '' };
    },
  },
  'type-scale': {
    fields: [numField('base', 'Base size (px)', 16, 8, 40), { key: 'ratio', label: 'Scale', type: 'select', def: '1.25', options: RATIOS }, numField('up', 'Steps up', 6, 1, 10), numField('down', 'Steps down', 2, 0, 4), { key: 'root', label: 'rem is based on (px)', type: 'number', def: 16 }],
    run: (v) => {
      const [base, ratio, up, down, root] = [num(v, 'base'), Number(str(v, 'ratio')), Math.floor(num(v, 'up')), Math.floor(num(v, 'down')), num(v, 'root')];
      if ([base, ratio, up, down, root].some((x) => !Number.isFinite(x)) || root <= 0) return err('Fill in every field.');
      const steps = Array.from({ length: up + down + 1 }, (_, i) => up - i);
      const rows = steps.map((s) => ({ s, px: base * ratio ** s }));
      const name = (s: number) => (s === 0 ? 'base' : s > 0 ? `up-${s}` : `down-${-s}`);
      return { table: [['Step', 'px', 'rem', 'Sample'], ...rows.map((r) => [name(r.s), n4(r.px, 2), n4(r.px / root, 3), 'Aa Hamburgefonts'])], code: `:root {\n${rows.map((r) => `  --step-${name(r.s)}: ${n4(r.px / root, 3)}rem; /* ${n4(r.px, 1)}px */`).join('\n')}\n}`, codeLabel: 'CSS variables' };
    },
  },
  'font-preview': {
    fields: [
      { key: 'text', label: 'Text', type: 'text', def: 'The quick brown fox jumps over the lazy dog' },
      { key: 'family', label: 'Font', type: 'select', def: FONT_STACKS[0][0], options: FONT_STACKS },
      numField('size', 'Size (px)', 36, 8, 160), numField('weight', 'Weight', 400, 100, 900, 100), { key: 'style', label: 'Style', type: 'select', def: 'normal', options: [['normal', 'Normal'], ['italic', 'Italic']] },
      numField('ls', 'Letter spacing (px)', 0, -5, 30, 0.5), numField('lh', 'Line height', 1.3, 0.8, 3, 0.1), colorField('color', 'Text color', '#111111'), colorField('bg', 'Background', '#ffffff'),
    ],
    run: (v) => {
      const css = `font-family: ${str(v, 'family')};\nfont-size: ${num(v, 'size')}px;\nfont-weight: ${num(v, 'weight')};\nfont-style: ${str(v, 'style')};\nletter-spacing: ${num(v, 'ls')}px;\nline-height: ${num(v, 'lh')};\ncolor: ${str(v, 'color')};`;
      return { code: css, codeLabel: 'CSS', preview: { fontFamily: str(v, 'family'), fontSize: num(v, 'size'), fontWeight: num(v, 'weight'), fontStyle: str(v, 'style'), letterSpacing: num(v, 'ls'), lineHeight: num(v, 'lh'), color: str(v, 'color'), maxWidth: '100%' }, previewText: str(v, 'text'), previewBg: str(v, 'bg'), note: 'Only fonts already installed on your device can be shown, because this site never downloads anything.' };
    },
  },
  'spacing-scale': {
    fields: [numField('base', 'Base unit (px)', 4, 1, 32), numField('count', 'Steps', 12, 3, 24), { key: 'mode', label: 'Scale', type: 'select', def: 'linear', options: [['linear', 'Linear (1x, 2x, 3x…)'], ['tshirt', 'Doubling (1x, 2x, 4x, 8x…)'], ['fib', 'Fibonacci']] }, numField('root', 'rem is based on (px)', 16, 8, 32)],
    run: (v) => {
      const [base, count, root] = [num(v, 'base'), Math.floor(num(v, 'count')), num(v, 'root')];
      if ([base, count, root].some((x) => !Number.isFinite(x)) || base <= 0 || root <= 0) return err('Fill in every field.');
      const mode = str(v, 'mode');
      const mult: number[] = [];
      for (let i = 1; i <= count; i++) mult.push(mode === 'linear' ? i : mode === 'tshirt' ? 2 ** (i - 1) : i <= 2 ? 1 : mult[i - 2] + mult[i - 3]);
      return { table: [['Step', 'Multiple', 'px', 'rem'], ...mult.map((m, i) => [String(i + 1), `${m}x`, n4(m * base, 2), n4((m * base) / root, 3)])], code: `:root {\n${mult.map((m, i) => `  --space-${i + 1}: ${n4((m * base) / root, 3)}rem; /* ${n4(m * base, 1)}px */`).join('\n')}\n}`, codeLabel: 'CSS variables' };
    },
  },
  'text-shadow': {
    fields: [numField('x', 'Horizontal offset (px)', 3, -50, 50), numField('y', 'Vertical offset (px)', 3, -50, 50), numField('blur', 'Blur (px)', 6, 0, 80), colorField('color', 'Shadow color', '#000000'), numField('op', 'Shadow opacity', 0.4, 0, 1, 0.05), { key: 'glow', label: 'Add a second glow layer', type: 'check', def: false }, colorField('glowColor', 'Glow color', '#cedc00'), colorField('text', 'Text color', '#ffffff'), colorField('bg', 'Background', '#3b4252')],
    run: (v) => {
      const layers = [`${num(v, 'x')}px ${num(v, 'y')}px ${num(v, 'blur')}px ${rgba(str(v, 'color'), num(v, 'op'))}`];
      if (bool(v, 'glow')) layers.push(`0 0 20px ${str(v, 'glowColor')}`, `0 0 40px ${rgba(str(v, 'glowColor'), 0.6)}`);
      const css = `text-shadow: ${layers.join(',\n             ')};`;
      return { code: css, codeLabel: 'CSS', preview: { color: str(v, 'text'), textShadow: layers.join(', '), fontSize: 56, fontWeight: 800 }, previewText: 'Freetools', previewBg: str(v, 'bg') };
    },
  },
  glassmorphism: {
    fields: [numField('blur', 'Blur (px)', 14, 0, 40), numField('op', 'Glass opacity', 0.18, 0, 1, 0.01), colorField('tint', 'Glass color', '#ffffff'), numField('sat', 'Saturation (%)', 160, 100, 250, 5), numField('border', 'Border opacity', 0.3, 0, 1, 0.05), numField('radius', 'Corner radius (px)', 20, 0, 60), colorField('a', 'Backdrop color A', '#7c3aed'), colorField('b', 'Backdrop color B', '#06b6d4')],
    run: (v) => {
      const filter = `blur(${num(v, 'blur')}px) saturate(${num(v, 'sat')}%)`;
      const css = `background: ${rgba(str(v, 'tint'), num(v, 'op'))};\nbackdrop-filter: ${filter};\n-webkit-backdrop-filter: ${filter};\nborder: 1px solid ${rgba('#ffffff', num(v, 'border'))};\nborder-radius: ${num(v, 'radius')}px;\nbox-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);`;
      return { code: css, codeLabel: 'CSS', preview: { width: 260, height: 150, background: rgba(str(v, 'tint'), num(v, 'op')), backdropFilter: filter, border: `1px solid ${rgba('#ffffff', num(v, 'border'))}`, borderRadius: num(v, 'radius'), boxShadow: '0 8px 32px rgba(0,0,0,.2)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }, previewText: 'Frosted glass', previewBg: `radial-gradient(circle at 25% 30%, ${str(v, 'a')} 0 22%, transparent 23%), radial-gradient(circle at 75% 70%, ${str(v, 'b')} 0 25%, transparent 26%), linear-gradient(135deg, #1e1b4b, #0f172a)`, note: 'backdrop-filter needs a background behind the element to blur. It works in current Chrome, Edge, Safari and Firefox.' };
    },
  },
  neumorphism: {
    fields: [colorField('base', 'Surface color', '#e0e5ec'), numField('size', 'Size (px)', 180, 60, 320), numField('radius', 'Corner radius (px)', 32, 0, 160), numField('dist', 'Shadow distance (px)', 12, 1, 50), numField('blur', 'Blur (px)', 24, 1, 100), numField('int', 'Intensity (%)', 15, 1, 40), { key: 'shape', label: 'Shape', type: 'select', def: 'flat', options: [['flat', 'Flat'], ['concave', 'Concave'], ['convex', 'Convex'], ['pressed', 'Pressed in']] }],
    run: (v) => {
      const base = str(v, 'base');
      if (!hexOrNull(base)) return err('Enter a surface color such as #e0e5ec.');
      const [d, bl, k] = [num(v, 'dist'), num(v, 'blur'), num(v, 'int')];
      const dark = shade(base, -k);
      const light = shade(base, k);
      const inset = str(v, 'shape') === 'pressed' ? 'inset ' : '';
      const sh = `${inset}${d}px ${d}px ${bl}px ${dark}, ${inset}-${d}px -${d}px ${bl}px ${light}`;
      const shape = str(v, 'shape');
      const bg = shape === 'concave' ? `linear-gradient(145deg, ${shade(base, -k / 2)}, ${shade(base, k / 2)})` : shape === 'convex' ? `linear-gradient(145deg, ${shade(base, k / 2)}, ${shade(base, -k / 2)})` : base;
      const css = `background: ${bg};\nborder-radius: ${num(v, 'radius')}px;\nbox-shadow: ${sh};`;
      return { code: css, codeLabel: 'CSS', preview: { width: num(v, 'size'), height: num(v, 'size'), background: bg, borderRadius: num(v, 'radius'), boxShadow: sh }, previewText: '', previewBg: base };
    },
  },
  'neo-brutalism': {
    fields: [colorField('bg', 'Card color', '#fde047'), colorField('border', 'Border color', '#000000'), numField('bw', 'Border width (px)', 3, 0, 10), numField('off', 'Shadow offset (px)', 6, 0, 20), colorField('shadow', 'Shadow color', '#000000'), numField('radius', 'Corner radius (px)', 0, 0, 40), numField('pad', 'Padding (px)', 20, 0, 60)],
    run: (v) => {
      const css = `.card {\n  background: ${str(v, 'bg')};\n  border: ${num(v, 'bw')}px solid ${str(v, 'border')};\n  border-radius: ${num(v, 'radius')}px;\n  box-shadow: ${num(v, 'off')}px ${num(v, 'off')}px 0 ${str(v, 'shadow')};\n  padding: ${num(v, 'pad')}px;\n  font-weight: 700;\n}\n.card:hover {\n  transform: translate(2px, 2px);\n  box-shadow: ${Math.max(0, num(v, 'off') - 2)}px ${Math.max(0, num(v, 'off') - 2)}px 0 ${str(v, 'shadow')};\n}`;
      return { code: css, codeLabel: 'CSS', preview: { background: str(v, 'bg'), border: `${num(v, 'bw')}px solid ${str(v, 'border')}`, borderRadius: num(v, 'radius'), boxShadow: `${num(v, 'off')}px ${num(v, 'off')}px 0 ${str(v, 'shadow')}`, padding: num(v, 'pad'), fontWeight: 700, color: '#000' }, previewText: 'Bold, flat, and loud', previewBg: '#ffffff' };
    },
  },
  'css-button': {
    fields: [{ key: 'label', label: 'Label', type: 'text', def: 'Get started' }, colorField('bg', 'Background', '#cedc00'), colorField('fg', 'Text color', '#111111'), numField('radius', 'Corner radius (px)', 8, 0, 60), numField('py', 'Vertical padding (px)', 12, 0, 40), numField('px', 'Horizontal padding (px)', 24, 0, 80), numField('size', 'Font size (px)', 16, 10, 36), numField('weight', 'Weight', 700, 100, 900, 100), numField('bw', 'Border width (px)', 0, 0, 8), colorField('bc', 'Border color', '#111111'), { key: 'shadow', label: 'Shadow', type: 'select', def: 'soft', options: [['none', 'None'], ['soft', 'Soft'], ['hard', 'Hard offset']] }],
    run: (v) => {
      const sh = str(v, 'shadow') === 'soft' ? '0 4px 14px rgba(0,0,0,.25)' : str(v, 'shadow') === 'hard' ? '4px 4px 0 #111' : 'none';
      const base = { background: str(v, 'bg'), color: str(v, 'fg'), borderRadius: num(v, 'radius'), padding: `${num(v, 'py')}px ${num(v, 'px')}px`, fontSize: num(v, 'size'), fontWeight: num(v, 'weight'), border: `${num(v, 'bw')}px solid ${str(v, 'bc')}`, boxShadow: sh, cursor: 'pointer', fontFamily: 'inherit' };
      const css = `.button {\n  background: ${base.background};\n  color: ${base.color};\n  border: ${base.border};\n  border-radius: ${base.borderRadius}px;\n  padding: ${base.padding};\n  font-size: ${base.fontSize}px;\n  font-weight: ${base.fontWeight};\n  box-shadow: ${sh};\n  cursor: pointer;\n  transition: transform .15s ease, filter .15s ease;\n}\n.button:hover {\n  filter: brightness(1.08);\n  transform: translateY(-1px);\n}\n.button:active {\n  transform: translateY(1px);\n}`;
      return { code: css, codeLabel: 'CSS', preview: base, previewText: str(v, 'label'), previewBg: '#ffffff' };
    },
  },
  'css-blob': {
    generate: true,
    fields: [colorField('color', 'Color', '#8b5cf6'), numField('size', 'Size (px)', 220, 80, 400), { key: 'mode', label: 'Make', type: 'select', def: 'css', options: [['css', 'CSS border-radius blob'], ['svg', 'SVG path blob']] }],
    run: (v) => {
      const size = num(v, 'size');
      if (str(v, 'mode') === 'svg') {
        const d = blobPath();
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}"><path fill="${str(v, 'color')}" d="${d}"/></svg>`;
        return { code: svg, codeLabel: 'SVG', preview: { width: size, height: size, backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundSize: 'contain', backgroundRepeat: 'no-repeat' }, previewText: '' };
      }
      const r = blobRadius();
      return { code: `border-radius: ${r};\nwidth: ${size}px;\nheight: ${size}px;\nbackground: ${str(v, 'color')};`, codeLabel: 'CSS', preview: { width: size, height: size, background: str(v, 'color'), borderRadius: r }, previewText: '' };
    },
  },
  'css-noise': {
    fields: [numField('freq', 'Frequency', 0.8, 0.1, 2, 0.05), numField('oct', 'Octaves', 3, 1, 6), numField('op', 'Noise opacity', 0.35, 0.05, 1, 0.05), numField('size', 'Tile size (px)', 200, 50, 400), colorField('bg', 'Background color', '#334155'), { key: 'mono', label: 'Grayscale noise', type: 'check', def: true }],
    run: (v) => {
      const mono = bool(v, 'mono');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${num(v, 'size')}' height='${num(v, 'size')}'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${num(v, 'freq')}' numOctaves='${Math.floor(num(v, 'oct'))}' stitchTiles='stitch'/>${mono ? "<feColorMatrix type='saturate' values='0'/>" : ''}</filter><rect width='100%' height='100%' filter='url(#n)' opacity='${num(v, 'op')}'/></svg>`;
      const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
      return { code: `background-color: ${str(v, 'bg')};\nbackground-image: ${url};`, codeLabel: 'CSS', preview: { width: 300, height: 180, backgroundColor: str(v, 'bg'), backgroundImage: url }, previewText: '' };
    },
  },
  'responsive-font': {
    fields: [numField('minVw', 'Narrow viewport (px)', 360, 200, 1000), numField('maxVw', 'Wide viewport (px)', 1440, 600, 3000), numField('minBase', 'Body size at narrow (px)', 16, 10, 30), numField('maxBase', 'Body size at wide (px)', 18, 10, 40), { key: 'rMin', label: 'Scale at narrow', type: 'select', def: '1.2', options: RATIOS }, { key: 'rMax', label: 'Scale at wide', type: 'select', def: '1.333', options: RATIOS }],
    run: (v) => {
      const [a, b, s0, s1] = [num(v, 'minVw'), num(v, 'maxVw'), num(v, 'minBase'), num(v, 'maxBase')];
      const [r0, r1] = [Number(str(v, 'rMin')), Number(str(v, 'rMax'))];
      if ([a, b, s0, s1].some((x) => !Number.isFinite(x)) || b <= a) return err('The wide viewport must be larger than the narrow one.');
      const steps: [string, number][] = [['body', 0], ['h6', 1], ['h5', 2], ['h4', 3], ['h3', 4], ['h2', 5], ['h1', 6]];
      const clampFor = (lo: number, hi: number) => {
        const slope = (hi - lo) / (b - a);
        const inter = lo - slope * a;
        return `clamp(${n4(lo / 16, 3)}rem, ${n4(inter / 16, 3)}rem + ${n4(slope * 100, 3)}vw, ${n4(hi / 16, 3)}rem)`;
      };
      const rows = steps.map(([n, k]) => [n, `${n4(s0 * r0 ** k, 1)}px`, `${n4(s1 * r1 ** k, 1)}px`, clampFor(s0 * r0 ** k, s1 * r1 ** k)]);
      return { table: [['Element', 'At narrow', 'At wide', 'clamp()'], ...rows], code: rows.map(([n, , , c]) => `${n === 'body' ? 'body' : n} { font-size: ${c}; }`).join('\n'), codeLabel: 'CSS' };
    },
  },
  'dpi-print-size': {
    fields: [{ key: 'mode', label: 'Find', type: 'select', def: 'size', options: [['size', 'Print size from pixels'], ['pixels', 'Pixels needed for a print size']] }, numField('w', 'Width (px, or inches when finding pixels)', 3000, 0.1), numField('h', 'Height (px, or inches when finding pixels)', 2000, 0.1), numField('dpi', 'DPI', 300, 50, 1200)],
    run: (v) => {
      const [w, h, dpi] = [num(v, 'w'), num(v, 'h'), num(v, 'dpi')];
      if ([w, h, dpi].some((x) => !Number.isFinite(x) || x <= 0)) return err('Fill in width, height and DPI.');
      const rows = str(v, 'mode') === 'size'
        ? [{ label: 'Print size', value: `${fmt(w / dpi, 2)} x ${fmt(h / dpi, 2)} in  (${fmt((w / dpi) * 2.54, 1)} x ${fmt((h / dpi) * 2.54, 1)} cm)`, big: true }, { label: 'Megapixels', value: fmt((w * h) / 1e6, 2) }, { label: 'At 150 DPI (draft)', value: `${fmt(w / 150, 1)} x ${fmt(h / 150, 1)} in` }, { label: 'At 300 DPI (photo quality)', value: `${fmt(w / 300, 1)} x ${fmt(h / 300, 1)} in` }]
        : [{ label: 'Pixels needed', value: `${fmt(Math.ceil(w * dpi), 0)} x ${fmt(Math.ceil(h * dpi), 0)} px`, big: true }, { label: 'Megapixels', value: fmt((w * dpi * h * dpi) / 1e6, 2) }];
      return { rows, table: [['Common print size', `Pixels at ${dpi} DPI`], ...PRINT_SIZES.map(([n, x, y]) => [n, `${fmt(Math.ceil(x * dpi), 0)} x ${fmt(Math.ceil(y * dpi), 0)}`])] };
    },
  },
};

export const DESIGN_T: Record<string, TransformSpec> = {
  'svg-optimizer': {
    inputLabel: 'SVG',
    ext: 'svg',
    mime: 'image/svg+xml',
    sample: '<?xml version="1.0"?>\n<!-- made with an editor -->\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="100" height="100" viewBox="0 0 100 100">\n  <metadata>editor data</metadata>\n  <g id="empty"></g>\n  <path d="M 10.123456 10.987654 L 90.5555 90.4444 Z" fill="#cedc00" inkscape:label="x"/>\n</svg>',
    fields: [{ key: 'dec', label: 'Decimal places to keep', type: 'number', def: 2, min: 0, max: 6 }, { key: 'dims', label: 'Remove width and height (keep viewBox)', type: 'check', def: false }],
    run: (i, v) => {
      const r = optimizeSvg(i, Math.max(0, Math.floor(num(v, 'dec') || 0)), bool(v, 'dims'));
      return { text: r.out, note: `${r.before} bytes to ${r.after} bytes (${fmt((1 - r.after / r.before) * 100, 1)}% smaller).` };
    },
  },
  'svg-inspector': {
    inputLabel: 'SVG',
    sample: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><rect width="120" height="80" fill="#222"/><circle cx="40" cy="40" r="20" fill="#cedc00"/><text x="70" y="45" font-family="Arial" font-size="14" fill="#fff">Hi</text></svg>',
    run: (i) => {
      const doc = new DOMParser().parseFromString(i, 'image/svg+xml');
      if (doc.querySelector('parsererror')) return { error: 'That is not valid SVG.' };
      const root = doc.documentElement;
      const counts = new Map<string, number>();
      doc.querySelectorAll('*').forEach((e) => counts.set(e.tagName, (counts.get(e.tagName) ?? 0) + 1));
      const colors = new Set<string>();
      const fonts = new Set<string>();
      let external = 0;
      doc.querySelectorAll('*').forEach((e) => {
        for (const a of ['fill', 'stroke', 'stop-color']) { const x = e.getAttribute(a); if (x && x !== 'none') colors.add(x); }
        const f = e.getAttribute('font-family'); if (f) fonts.add(f);
        const st = e.getAttribute('style') ?? '';
        for (const m of st.matchAll(/(?:fill|stroke|stop-color)\s*:\s*([^;]+)/g)) colors.add(m[1].trim());
        for (const m of st.matchAll(/font-family\s*:\s*([^;]+)/g)) fonts.add(m[1].trim());
        const href = e.getAttribute('href') ?? e.getAttribute('xlink:href');
        if (href && /^https?:/i.test(href)) external++;
      });
      const vb = root.getAttribute('viewBox');
      const table = [['Property', 'Value'], ['File size', `${new TextEncoder().encode(i).length} bytes`], ['Width', root.getAttribute('width') ?? '(not set)'], ['Height', root.getAttribute('height') ?? '(not set)'], ['viewBox', vb ?? '(not set)'], ['Aspect ratio', vb ? (() => { const p = vb.split(/[\s,]+/).map(Number); return p[3] ? fmt(p[2] / p[3], 3) : '-'; })() : '-'], ['Elements', String(doc.querySelectorAll('*').length)], ...Array.from(counts).sort((a, b) => b[1] - a[1]).map(([t, c]) => [`  ${t}`, String(c)]), ['Colors used', Array.from(colors).join(', ') || '(none)'], ['Fonts used', Array.from(fonts).join(', ') || '(none)'], ['Scripts', doc.querySelectorAll('script').length ? `${doc.querySelectorAll('script').length} (remove before using on a website)` : 'None'], ['External links', external ? `${external} (the image loads from the web)` : 'None']];
      return { table };
    },
  },
};

export const DESIGN_R: Record<string, RefSpec> = {
  'font-pairing': {
    columns: ['Mood', 'Headings', 'Body', 'CSS'],
    copyCol: 3,
    note: 'These pairs use fonts that ship with most operating systems, so they work without any download.',
    rows: [
      ['Classic, editorial', 'Georgia', 'Verdana', 'h1 { font-family: Georgia, serif; } body { font-family: Verdana, Geneva, sans-serif; }'],
      ['Clean, modern', 'System UI', 'System UI', 'h1, body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }'],
      ['Friendly, rounded', 'Trebuchet MS', 'Georgia', 'h1 { font-family: "Trebuchet MS", sans-serif; } body { font-family: Georgia, serif; }'],
      ['Bold, poster', 'Impact', 'Arial', 'h1 { font-family: Impact, "Arial Black", sans-serif; } body { font-family: Arial, Helvetica, sans-serif; }'],
      ['Literary, warm', 'Palatino', 'Palatino', 'h1, body { font-family: Palatino, "Palatino Linotype", "Book Antiqua", serif; }'],
      ['Technical, docs', 'System UI', 'System monospace', 'h1 { font-family: system-ui, sans-serif; } code, pre { font-family: ui-monospace, Menlo, Consolas, monospace; }'],
      ['Formal, legal', 'Times New Roman', 'Times New Roman', 'h1, body { font-family: "Times New Roman", Times, serif; }'],
      ['Contemporary serif', 'System serif', 'System UI', 'h1 { font-family: ui-serif, Georgia, serif; } body { font-family: system-ui, sans-serif; }'],
      ['Crisp, utility', 'Tahoma', 'Tahoma', 'h1, body { font-family: Tahoma, Geneva, sans-serif; }'],
      ['Retro, typewriter', 'Courier New', 'Georgia', 'h1 { font-family: "Courier New", monospace; } body { font-family: Georgia, serif; }'],
    ],
  },
};

void numField2;
