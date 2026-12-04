import { useMemo, useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import {
  Busy,
  CheckField,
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
import { baseName, bitmapToCanvas, canvasToBlob, ctxOf, extFor, isImageFile, loadBitmap, makeCanvas, zipFiles, type OutMime } from '../../lib/imageio';
import { downloadBlob } from '../../lib/format';

type Mode = 'meme' | 'caption' | 'text' | 'watermark';

interface Opts {
  top: string;
  bottom: string;
  text: string;
  color: string;
  stroke: string;
  size: number;
  opacity: number;
  position: string;
  bg: string;
  band: 'top' | 'bottom';
  bandColor: string;
  rotate: number;
  tile: boolean;
  font: string;
  bold: boolean;
  margin: number;
}

const FONTS = [
  { value: 'Impact, "Arial Black", sans-serif', label: 'Impact (meme)' },
  { value: '"Noto Sans Variable", "Noto Sans", Arial, sans-serif', label: 'Noto Sans' },
  { value: '"Archivo Variable", Archivo, Arial, sans-serif', label: 'Archivo' },
  { value: 'Georgia, "Times New Roman", serif', label: 'Serif' },
  { value: 'ui-monospace, Menlo, Consolas, monospace', label: 'Monospace' },
  { value: '"Comic Sans MS", "Comic Neue", cursive', label: 'Comic' },
];

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/);
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = w;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

function draw(src: HTMLCanvasElement, mode: Mode, o: Opts): HTMLCanvasElement {
  const unit = Math.max(src.width, src.height) / 1000;
  const size = (mode === 'meme' ? o.size * 1.6 : o.size) * unit;
  const fontStr = `${o.bold || mode === 'meme' ? 'bold ' : ''}${Math.round(size)}px ${o.font}`;

  if (mode === 'caption') {
    const probe = ctxOf(makeCanvas(10, 10));
    probe.font = fontStr;
    const pad = size * 0.6;
    const lines = wrapLines(probe, o.text, src.width - pad * 2);
    const bandH = Math.round(lines.length * size * 1.25 + pad * 2);
    const c = makeCanvas(src.width, src.height + bandH);
    const ctx = ctxOf(c);
    ctx.fillStyle = o.bandColor;
    ctx.fillRect(0, 0, c.width, c.height);
    const imgY = o.band === 'top' ? bandH : 0;
    ctx.drawImage(src, 0, imgY);
    ctx.fillStyle = o.color;
    ctx.font = fontStr;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const y0 = o.band === 'top' ? pad : src.height + pad;
    lines.forEach((ln, i) => ctx.fillText(ln, c.width / 2, y0 + i * size * 1.25));
    return c;
  }

  const c = makeCanvas(src.width, src.height);
  const ctx = ctxOf(c);
  ctx.drawImage(src, 0, 0);
  ctx.font = fontStr;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  if (mode === 'meme') {
    const place = (txt: string, top: boolean) => {
      if (!txt.trim()) return;
      ctx.textAlign = 'center';
      ctx.fillStyle = o.color;
      ctx.strokeStyle = o.stroke;
      ctx.lineWidth = Math.max(2, size / 8);
      const lines = wrapLines(ctx, txt.toUpperCase(), c.width * 0.94);
      const lh = size * 1.1;
      const total = lines.length * lh;
      const startY = top ? size * 0.2 + lh / 2 : c.height - size * 0.2 - total + lh / 2;
      lines.forEach((ln, i) => {
        ctx.strokeText(ln, c.width / 2, startY + i * lh);
        ctx.fillText(ln, c.width / 2, startY + i * lh);
      });
    };
    place(o.top, true);
    place(o.bottom, false);
    return c;
  }

  ctx.globalAlpha = o.opacity / 100;
  ctx.fillStyle = o.color;
  ctx.textAlign = 'center';

  if (mode === 'watermark' && o.tile) {
    const w = ctx.measureText(o.text).width + size * 2;
    const h = size * 3;
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((o.rotate * Math.PI) / 180);
    const reach = Math.hypot(c.width, c.height);
    for (let y = -reach; y < reach; y += h) {
      for (let x = -reach; x < reach; x += w) {
        ctx.fillText(o.text, x + (Math.round(y / h) % 2 ? w / 2 : 0), y);
      }
    }
    ctx.restore();
    return c;
  }

  const lines = wrapLines(ctx, o.text, c.width * 0.9);
  const lh = size * 1.2;
  const blockH = lines.length * lh;
  const blockW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const m = o.margin * unit;
  const [vy, hx] = o.position.split('-');
  const cx = hx === 'left' ? m + blockW / 2 : hx === 'right' ? c.width - m - blockW / 2 : c.width / 2;
  const cy = vy === 'top' ? m + blockH / 2 : vy === 'bottom' ? c.height - m - blockH / 2 : c.height / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((o.rotate * Math.PI) / 180);
  if (o.bg !== 'none') {
    ctx.globalAlpha = Math.min(1, (o.opacity / 100) * 0.85);
    ctx.fillStyle = o.bg;
    ctx.fillRect(-blockW / 2 - size * 0.4, -blockH / 2 - size * 0.25, blockW + size * 0.8, blockH + size * 0.5);
    ctx.globalAlpha = o.opacity / 100;
  }
  ctx.fillStyle = o.color;
  lines.forEach((ln, i) => ctx.fillText(ln, 0, -blockH / 2 + lh / 2 + i * lh));
  ctx.restore();
  return c;
}

export default function TextOverlayTool({ mode }: { mode: Mode }) {
  const { img, error, busy, zone } = useSingleImage();
  const [o, setO] = useState<Opts>({
    top: 'WHEN THE CODE WORKS',
    bottom: 'ON THE FIRST TRY',
    text: mode === 'watermark' ? 'Your name' : mode === 'caption' ? 'Your caption goes here' : 'Your text',
    color: mode === 'caption' ? '#111111' : '#ffffff',
    stroke: '#000000',
    size: mode === 'watermark' ? 48 : mode === 'meme' ? 64 : 60,
    opacity: mode === 'watermark' ? 40 : 100,
    position: mode === 'watermark' ? 'bottom-right' : 'bottom-center',
    bg: 'none',
    band: 'bottom',
    bandColor: '#ffffff',
    rotate: mode === 'watermark' ? -30 : 0,
    tile: mode === 'watermark',
    font: mode === 'meme' ? FONTS[0].value : FONTS[1].value,
    bold: true,
    margin: 40,
  });
  const [mime, setMime] = useState<OutMime>('image/png');
  const [quality, setQuality] = useState(92);
  const [batchBusy, setBatchBusy] = useState(false);
  const set = <K extends keyof Opts>(k: K, v: Opts[K]) => setO((p) => ({ ...p, [k]: v }));

  const base = useMemo(() => (img ? bitmapToCanvas(img.bitmap, 1400) : null), [img]);
  const { out, err } = useRendered(() => (base ? draw(base, mode, o) : null), [base, mode, o]);

  const download = async () => {
    if (!img) return;
    const full = draw(bitmapToCanvas(img.bitmap), mode, o);
    await saveCanvas(full, `${img.name}-${mode}`, mime, quality);
  };

  const batch = async (files: File[]) => {
    setBatchBusy(true);
    try {
      const entries: { name: string; blob: Blob }[] = [];
      for (const f of files.filter(isImageFile)) {
        const bmp = await loadBitmap(f);
        const blob = await canvasToBlob(draw(bitmapToCanvas(bmp), mode, o), mime === 'image/jpeg' ? 'image/jpeg' : mime, quality / 100);
        entries.push({ name: `${baseName(f.name)}-${mode}.${extFor(mime)}`, blob });
        bmp.close();
      }
      if (entries.length) downloadBlob(await zipFiles(entries), 'watermarked-images.zip');
    } finally {
      setBatchBusy(false);
    }
  };

  const positions = ['top-left', 'top-center', 'top-right', 'center-left', 'center-center', 'center-right', 'bottom-left', 'bottom-center', 'bottom-right'];

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || err} />
      <Busy on={busy} label="Reading image…" />

      {img && (
        <>
          <Grid cols={3}>
            {mode === 'meme' ? (
              <>
                <TextField label="Top text" value={o.top} onChange={(v) => set('top', v)} />
                <TextField label="Bottom text" value={o.bottom} onChange={(v) => set('bottom', v)} />
              </>
            ) : (
              <div className="sm:col-span-2">
                <label className="jk-label mb-1.5 block">Text</label>
                <textarea className="jk-textarea" rows={2} value={o.text} onChange={(e) => set('text', e.target.value)} />
              </div>
            )}
            <SelectField label="Font" value={o.font} onChange={(v) => set('font', v)} options={FONTS} />
            <RangeField label="Size" value={o.size} min={10} max={200} onChange={(v) => set('size', v)} />
            <ColorField label="Text color" value={o.color} onChange={(v) => set('color', v)} />
            {mode === 'meme' && <ColorField label="Outline color" value={o.stroke} onChange={(v) => set('stroke', v)} />}
            {(mode === 'text' || mode === 'watermark') && <RangeField label="Opacity" value={o.opacity} min={5} max={100} unit="%" onChange={(v) => set('opacity', v)} />}
            {(mode === 'text' || mode === 'watermark') && <RangeField label="Rotation" value={o.rotate} min={-90} max={90} unit="°" onChange={(v) => set('rotate', v)} />}
            {mode === 'text' && (
              <>
                <SelectField label="Position" value={o.position} onChange={(v) => set('position', v)} options={positions.map((p) => ({ value: p, label: p.replace('-', ' ') }))} />
                <NumberField label="Margin (px)" value={o.margin} onChange={(v) => set('margin', v)} max={400} />
                <ColorField label="Background box (use #000000 for a bar)" value={o.bg === 'none' ? '#000000' : o.bg} onChange={(v) => set('bg', v)} />
                <CheckField label="No background box" checked={o.bg === 'none'} onChange={(v) => set('bg', v ? 'none' : '#000000')} />
              </>
            )}
            {mode === 'watermark' && (
              <>
                <CheckField label="Tile across the image" checked={o.tile} onChange={(v) => set('tile', v)} />
                {!o.tile && <SelectField label="Position" value={o.position} onChange={(v) => set('position', v)} options={positions.map((p) => ({ value: p, label: p.replace('-', ' ') }))} />}
              </>
            )}
            {mode === 'caption' && (
              <>
                <SelectField label="Caption bar" value={o.band} onChange={(v) => set('band', v)} options={[{ value: 'bottom', label: 'Below the image' }, { value: 'top', label: 'Above the image' }]} />
                <ColorField label="Bar color" value={o.bandColor} onChange={(v) => set('bandColor', v)} />
              </>
            )}
            <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} />
          </Grid>
          <PreviewCanvas source={out} />
          <div className="flex flex-wrap items-center gap-3">
            <DownloadButton onClick={download} label="Download image" />
          </div>
        </>
      )}

      {mode === 'watermark' && img && (
        <div className="space-y-2">
          <div className="jk-label">Apply the same watermark to many images</div>
          <FileDropZone accept="image/*" multiple onFiles={batch} hint="Drop more images to stamp them all with these settings and get a ZIP" />
          <Busy on={batchBusy} label="Stamping…" />
        </div>
      )}
    </div>
  );
}
