import { useMemo, useState } from 'react';
import {
  ColorField,
  DownloadButton,
  ErrorBox,
  Grid,
  NumberField,
  OutputControls,
  PreviewCanvas,
  RangeField,
  SelectField,
  TextField,
  saveCanvas,
  useRendered,
  useSingleImage,
} from '../../components/ui';
import { bitmapToCanvas, ctxOf, makeCanvas, type OutMime } from '../../lib/imageio';

export type FrameKind = 'border' | 'rounded' | 'circle' | 'browser' | 'macos' | 'windows' | 'phone' | 'laptop' | 'studio';

interface Opts {
  padding: number;
  radius: number;
  bg: 'transparent' | 'solid' | 'gradient';
  color1: string;
  color2: string;
  angle: number;
  borderColor: string;
  borderWidth: number;
  shadow: number;
  url: string;
  chrome: 'none' | 'macos' | 'browser';
  dark: boolean;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function paintBackground(ctx: CanvasRenderingContext2D, w: number, h: number, o: Opts) {
  if (o.bg === 'transparent') return;
  if (o.bg === 'solid') {
    ctx.fillStyle = o.color1;
  } else {
    const a = (o.angle * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const len = Math.abs(w * Math.sin(a)) / 2 + Math.abs(h * Math.cos(a)) / 2;
    const g = ctx.createLinearGradient(cx - Math.sin(a) * len, cy + Math.cos(a) * len, cx + Math.sin(a) * len, cy - Math.cos(a) * len);
    g.addColorStop(0, o.color1);
    g.addColorStop(1, o.color2);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, w, h);
}

/** Draw the image with window chrome. Returns the canvas of just the framed object. */
function chromeCanvas(src: HTMLCanvasElement, kind: 'macos' | 'browser' | 'windows', o: Opts): HTMLCanvasElement {
  const unit = Math.max(src.width, 800) / 800;
  const bar = Math.round((kind === 'browser' ? 46 : 34) * unit);
  const c = makeCanvas(src.width, src.height + bar);
  const ctx = ctxOf(c);
  const dark = o.dark;
  ctx.fillStyle = dark ? '#2b2b2f' : kind === 'windows' ? '#f3f3f3' : '#ececec';
  ctx.fillRect(0, 0, c.width, bar);
  ctx.drawImage(src, 0, bar);
  ctx.fillStyle = dark ? '#ffffff' : '#222222';
  if (kind === 'macos' || kind === 'browser') {
    const r = 6 * unit;
    ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(18 * unit + i * 20 * unit, bar / 2, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  if (kind === 'browser') {
    const x = 90 * unit;
    const w = c.width - x - 24 * unit;
    ctx.fillStyle = dark ? '#3a3a40' : '#ffffff';
    rr(ctx, x, bar * 0.2, w, bar * 0.6, bar * 0.3);
    ctx.fill();
    ctx.fillStyle = dark ? '#c9c9c9' : '#555555';
    ctx.font = `${Math.round(13 * unit)}px sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(o.url, x + 14 * unit, bar / 2 + 1);
  }
  if (kind === 'macos') {
    ctx.fillStyle = dark ? '#c9c9c9' : '#444444';
    ctx.font = `${Math.round(13 * unit)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(o.url, c.width / 2, bar / 2 + 1);
  }
  if (kind === 'windows') {
    ctx.strokeStyle = dark ? '#ffffff' : '#222222';
    ctx.lineWidth = 1.2 * unit;
    const bw = 46 * unit;
    const y = bar / 2;
    const x0 = c.width - bw * 3;
    ctx.beginPath();
    ctx.moveTo(x0 + bw / 2 - 5 * unit, y);
    ctx.lineTo(x0 + bw / 2 + 5 * unit, y);
    ctx.stroke();
    ctx.strokeRect(x0 + bw * 1.5 - 5 * unit, y - 5 * unit, 10 * unit, 10 * unit);
    ctx.beginPath();
    ctx.moveTo(x0 + bw * 2.5 - 5 * unit, y - 5 * unit);
    ctx.lineTo(x0 + bw * 2.5 + 5 * unit, y + 5 * unit);
    ctx.moveTo(x0 + bw * 2.5 + 5 * unit, y - 5 * unit);
    ctx.lineTo(x0 + bw * 2.5 - 5 * unit, y + 5 * unit);
    ctx.stroke();
    ctx.fillStyle = dark ? '#c9c9c9' : '#333333';
    ctx.font = `${Math.round(12 * unit)}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(o.url, 14 * unit, bar / 2 + 1);
  }
  return c;
}

function phoneCanvas(src: HTMLCanvasElement, o: Opts): HTMLCanvasElement {
  const bezel = Math.round(Math.max(src.width, src.height) * 0.035);
  const radius = Math.round(src.width * 0.12);
  const c = makeCanvas(src.width + bezel * 2, src.height + bezel * 2);
  const ctx = ctxOf(c);
  ctx.fillStyle = o.dark ? '#0b0b0d' : '#1c1c1e';
  rr(ctx, 0, 0, c.width, c.height, radius + bezel);
  ctx.fill();
  ctx.save();
  rr(ctx, bezel, bezel, src.width, src.height, radius);
  ctx.clip();
  ctx.drawImage(src, bezel, bezel);
  ctx.restore();
  ctx.fillStyle = '#0b0b0d';
  const nw = src.width * 0.3;
  rr(ctx, c.width / 2 - nw / 2, bezel * 1.3, nw, bezel * 1.1, bezel * 0.55);
  ctx.fill();
  return c;
}

function laptopCanvas(src: HTMLCanvasElement, o: Opts): HTMLCanvasElement {
  const bezel = Math.round(src.width * 0.02);
  const screenW = src.width + bezel * 2;
  const screenH = src.height + bezel * 2;
  const baseH = Math.round(screenH * 0.045);
  const c = makeCanvas(Math.round(screenW * 1.1), screenH + baseH);
  const ctx = ctxOf(c);
  const sx = (c.width - screenW) / 2;
  ctx.fillStyle = o.dark ? '#0b0b0d' : '#1c1c1e';
  rr(ctx, sx, 0, screenW, screenH, bezel * 1.2);
  ctx.fill();
  ctx.drawImage(src, sx + bezel, bezel);
  ctx.fillStyle = '#c9c9c9';
  rr(ctx, 0, screenH, c.width, baseH, baseH / 2);
  ctx.fill();
  ctx.fillStyle = '#a9a9a9';
  rr(ctx, c.width / 2 - c.width * 0.08, screenH, c.width * 0.16, baseH * 0.5, baseH * 0.25);
  ctx.fill();
  return c;
}

export function composeFrame(src: HTMLCanvasElement, kind: FrameKind, o: Opts): HTMLCanvasElement {
  const unit = Math.max(src.width, src.height) / 1000;

  if (kind === 'circle') {
    const d = Math.min(src.width, src.height);
    const c = makeCanvas(d, d);
    const ctx = ctxOf(c);
    ctx.beginPath();
    ctx.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(src, (d - src.width) / 2, (d - src.height) / 2);
    return c;
  }

  if (kind === 'rounded') {
    const c = makeCanvas(src.width, src.height);
    const ctx = ctxOf(c);
    rr(ctx, 0, 0, c.width, c.height, (o.radius / 100) * Math.min(c.width, c.height) * 0.5);
    ctx.clip();
    ctx.drawImage(src, 0, 0);
    return c;
  }

  let obj: HTMLCanvasElement = src;
  if (kind === 'browser' || kind === 'macos' || kind === 'windows') obj = chromeCanvas(src, kind, o);
  else if (kind === 'phone') obj = phoneCanvas(src, o);
  else if (kind === 'laptop') obj = laptopCanvas(src, o);
  else if (kind === 'studio' && o.chrome !== 'none') obj = chromeCanvas(src, o.chrome, o);

  const pad = Math.round(o.padding * unit);
  const bw = kind === 'border' ? Math.round(o.borderWidth * unit) : 0;
  const w = obj.width + (pad + bw) * 2;
  const h = obj.height + (pad + bw) * 2;
  const c = makeCanvas(w, h);
  const ctx = ctxOf(c);
  paintBackground(ctx, w, h, o);

  if (kind === 'border' && bw > 0) {
    ctx.fillStyle = o.borderColor;
    ctx.fillRect(pad, pad, obj.width + bw * 2, obj.height + bw * 2);
  }

  const x = pad + bw;
  const y = pad + bw;
  const round = kind === 'studio' ? (o.radius / 100) * Math.min(obj.width, obj.height) * 0.3 : kind === 'border' ? 0 : kind === 'phone' || kind === 'laptop' ? 0 : (o.radius / 100) * 40 * unit;

  if (o.shadow > 0) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = o.shadow * unit * 1.5;
    ctx.shadowOffsetY = o.shadow * unit * 0.5;
    ctx.fillStyle = '#000';
    rr(ctx, x, y, obj.width, obj.height, round);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  rr(ctx, x, y, obj.width, obj.height, round);
  ctx.clip();
  ctx.drawImage(obj, x, y);
  ctx.restore();
  return c;
}

const PRESETS: Record<string, [string, string]> = {
  'Papaya': ['#ff8000', '#ffbe8c'],
  'Ocean': ['#2193b0', '#6dd5ed'],
  'Sunset': ['#ff512f', '#dd2476'],
  'Midnight': ['#232526', '#414345'],
  'Lavender': ['#a18cd1', '#fbc2eb'],
  'Mint': ['#00b09b', '#96c93d'],
};

export default function FrameTool({ kind }: { kind: FrameKind }) {
  const { img, error, zone } = useSingleImage();
  const showBg = kind !== 'rounded' && kind !== 'circle';
  const [o, setO] = useState<Opts>({
    padding: kind === 'border' ? 40 : kind === 'studio' ? 80 : 60,
    radius: kind === 'rounded' ? 40 : 30,
    bg: kind === 'border' ? 'solid' : kind === 'studio' ? 'gradient' : 'transparent',
    color1: kind === 'border' ? '#ffffff' : '#ff8000',
    color2: '#ffbe8c',
    angle: 135,
    borderColor: '#000000',
    borderWidth: 12,
    shadow: kind === 'border' || kind === 'rounded' || kind === 'circle' ? 0 : 30,
    url: kind === 'windows' ? 'Untitled - Notepad' : kind === 'macos' ? 'Finder' : 'example.com',
    chrome: 'macos',
    dark: false,
  });
  const [mime, setMime] = useState<OutMime>(kind === 'rounded' || kind === 'circle' || o.bg === 'transparent' ? 'image/png' : 'image/png');
  const [quality, setQuality] = useState(92);
  const set = <K extends keyof Opts>(k: K, v: Opts[K]) => setO((p) => ({ ...p, [k]: v }));

  const base = useMemo(() => (img ? bitmapToCanvas(img.bitmap, 1600) : null), [img]);
  const { out, err } = useRendered(() => (base ? composeFrame(base, kind, o) : null), [base, kind, o]);

  const download = async () => {
    if (!img) return;
    await saveCanvas(composeFrame(bitmapToCanvas(img.bitmap), kind, o), `${img.name}-${kind}`, mime, quality);
  };

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || err} />
      {img && (
        <>
          <Grid cols={3}>
            {showBg && (
              <SelectField
                label="Background"
                value={o.bg}
                onChange={(v) => set('bg', v)}
                options={[
                  { value: 'transparent', label: 'Transparent' },
                  { value: 'solid', label: 'Solid color' },
                  { value: 'gradient', label: 'Gradient' },
                ]}
              />
            )}
            {showBg && o.bg !== 'transparent' && <ColorField label={o.bg === 'gradient' ? 'Gradient start' : 'Color'} value={o.color1} onChange={(v) => set('color1', v)} />}
            {showBg && o.bg === 'gradient' && <ColorField label="Gradient end" value={o.color2} onChange={(v) => set('color2', v)} />}
            {showBg && o.bg === 'gradient' && <RangeField label="Gradient angle" value={o.angle} min={0} max={360} unit="°" onChange={(v) => set('angle', v)} />}
            {kind === 'studio' && (
              <SelectField
                label="Preset gradient"
                value=""
                onChange={(v) => {
                  const p = PRESETS[v];
                  if (p) setO((prev) => ({ ...prev, bg: 'gradient', color1: p[0], color2: p[1] }));
                }}
                options={[{ value: '', label: 'Choose…' }, ...Object.keys(PRESETS).map((k) => ({ value: k, label: k }))]}
              />
            )}
            {showBg && <NumberField label="Padding" value={o.padding} min={0} max={400} onChange={(v) => set('padding', v)} />}
            {(kind === 'rounded' || kind === 'studio') && <RangeField label="Corner radius" value={o.radius} min={0} max={100} onChange={(v) => set('radius', v)} />}
            {kind === 'border' && (
              <>
                <ColorField label="Border color" value={o.borderColor} onChange={(v) => set('borderColor', v)} />
                <NumberField label="Border width" value={o.borderWidth} min={0} max={200} onChange={(v) => set('borderWidth', v)} />
              </>
            )}
            {showBg && <RangeField label="Shadow" value={o.shadow} min={0} max={100} onChange={(v) => set('shadow', v)} />}
            {(kind === 'browser' || kind === 'macos' || kind === 'windows' || (kind === 'studio' && o.chrome !== 'none')) && (
              <TextField label={kind === 'windows' ? 'Window title' : kind === 'macos' ? 'Window title' : 'Address'} value={o.url} onChange={(v) => set('url', v)} />
            )}
            {kind === 'studio' && (
              <SelectField label="Window frame" value={o.chrome} onChange={(v) => set('chrome', v)} options={[{ value: 'none', label: 'None' }, { value: 'macos', label: 'macOS window' }, { value: 'browser', label: 'Browser window' }]} />
            )}
            {['browser', 'macos', 'windows', 'phone', 'laptop', 'studio'].includes(kind) && (
              <SelectField label="Frame style" value={o.dark ? 'dark' : 'light'} onChange={(v) => set('dark', v === 'dark')} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
            )}
            <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} />
          </Grid>
          <PreviewCanvas source={out} />
          <DownloadButton onClick={download} label="Download image" />
        </>
      )}
    </div>
  );
}
