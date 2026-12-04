import { useState } from 'react';
import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { parseGIF, decompressFrames } from 'gifuct-js';
import { FileDropZone } from '../../components/FileDropZone';
import { useImageList } from '../../components/ImageList';
import { Busy, CheckField, ColorField, DownloadButton, ErrorBox, Grid, NumberField, RangeField, SelectField } from '../../components/ui';
import { canvasToBlob, ctxOf, makeCanvas, zipFiles } from '../../lib/imageio';
import { downloadBlob, formatBytes } from '../../lib/format';

function Maker() {
  const { items, error, zone, list } = useImageList();
  const [width, setWidth] = useState(480);
  const [delay, setDelay] = useState(300);
  const [loop, setLoop] = useState(true);
  const [fit, setFit] = useState<'contain' | 'cover'>('contain');
  const [bg, setBg] = useState('#ffffff');
  const [colors, setColors] = useState(256);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [err, setErr] = useState('');

  const build = async () => {
    if (items.length === 0) return;
    setBusy(true);
    setErr('');
    try {
      const first = items[0].bitmap;
      const w = width;
      const h = Math.round((first.height / first.width) * w);
      const gif = GIFEncoder();
      for (const it of items) {
        const c = makeCanvas(w, h);
        const ctx = ctxOf(c);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        const k = fit === 'contain' ? Math.min(w / it.bitmap.width, h / it.bitmap.height) : Math.max(w / it.bitmap.width, h / it.bitmap.height);
        const dw = it.bitmap.width * k;
        const dh = it.bitmap.height * k;
        ctx.drawImage(it.bitmap, (w - dw) / 2, (h - dh) / 2, dw, dh);
        const data = ctx.getImageData(0, 0, w, h).data;
        const palette = quantize(data, colors);
        const index = applyPalette(data, palette);
        gif.writeFrame(index, w, h, { palette, delay, repeat: loop ? 0 : -1 });
      }
      gif.finish();
      const blob = new Blob([gif.bytes() as BlobPart], { type: 'image/gif' });
      setResult((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { blob, url: URL.createObjectURL(blob) };
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'GIF encoding failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || err} />
      {list}
      {items.length > 0 && (
        <>
          <Grid cols={3}>
            <NumberField label="Width (px)" value={width} min={16} max={1600} onChange={setWidth} />
            <NumberField label="Frame delay (ms)" value={delay} min={20} max={5000} step={10} onChange={setDelay} />
            <RangeField label="Colors" value={colors} min={8} max={256} step={8} onChange={setColors} />
            <SelectField label="Fit" value={fit} onChange={setFit} options={[{ value: 'contain', label: 'Fit inside' }, { value: 'cover', label: 'Fill and crop' }]} />
            <ColorField label="Background" value={bg} onChange={setBg} />
            <div className="flex items-end pb-2">
              <CheckField label="Loop forever" checked={loop} onChange={setLoop} />
            </div>
          </Grid>
          <div className="flex items-center gap-3">
            <button type="button" className="jk-btn jk-btn-primary" onClick={build} disabled={busy}>
              <span>Make GIF</span>
            </button>
            <Busy on={busy} label="Encoding…" />
          </div>
        </>
      )}
      {result && (
        <div className="space-y-3">
          <img src={result.url} alt="Generated GIF" className="max-h-[420px] max-w-full border border-[var(--line-soft)]" />
          <div className="flex items-center gap-3">
            <DownloadButton blob={result.blob} filename="animation.gif" label="Download GIF" />
            <span className="font-mono text-xs text-[var(--ink-3)]">{formatBytes(result.blob.size)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface FrameOut {
  idx: number;
  delay: number;
  blob: Blob;
  url: string;
}

function Frames() {
  const [frames, setFrames] = useState<FrameOut[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [name, setName] = useState('gif');

  const load = async (files: File[]) => {
    setBusy(true);
    setErr('');
    try {
      const f = files[0];
      setName(f.name.replace(/\.[^.]+$/, ''));
      const gif = parseGIF(await f.arrayBuffer());
      const raw = decompressFrames(gif, true);
      const W = gif.lsd.width;
      const H = gif.lsd.height;
      const canvas = makeCanvas(W, H);
      const ctx = ctxOf(canvas);
      const out: FrameOut[] = [];
      let prev: ImageData | null = null;
      for (let i = 0; i < raw.length; i++) {
        const fr = raw[i];
        if (prev) ctx.putImageData(prev, 0, 0);
        const patch = new ImageData(new Uint8ClampedArray(fr.patch), fr.dims.width, fr.dims.height);
        const tmp = makeCanvas(fr.dims.width, fr.dims.height);
        ctxOf(tmp).putImageData(patch, 0, 0);
        ctx.drawImage(tmp, fr.dims.left, fr.dims.top);
        const blob = await canvasToBlob(canvas, 'image/png');
        out.push({ idx: i + 1, delay: fr.delay, blob, url: URL.createObjectURL(blob) });
        if (fr.disposalType === 2) ctx.clearRect(fr.dims.left, fr.dims.top, fr.dims.width, fr.dims.height);
        prev = fr.disposalType === 3 ? prev : ctx.getImageData(0, 0, W, H);
      }
      setFrames((old) => {
        old.forEach((o) => URL.revokeObjectURL(o.url));
        return out;
      });
    } catch (e) {
      setErr(e instanceof Error ? `That does not look like a readable GIF (${e.message})` : 'Could not read the GIF');
    } finally {
      setBusy(false);
    }
  };

  const zipAll = async () =>
    downloadBlob(await zipFiles(frames.map((f) => ({ name: `${name}-frame-${String(f.idx).padStart(3, '0')}.png`, blob: f.blob }))), `${name}-frames.zip`);

  return (
    <div className="space-y-5">
      <FileDropZone accept="image/gif" onFiles={load} hint="Drop an animated GIF to split it into PNG frames" />
      <Busy on={busy} label="Splitting frames…" />
      <ErrorBox message={err} />
      {frames.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="jk-label">{frames.length} frame(s)</span>
            <DownloadButton onClick={zipAll} label="Download all as ZIP" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {frames.map((f) => (
              <div key={f.idx} className="jk-card-flat space-y-1.5 p-2">
                <img src={f.url} alt={`Frame ${f.idx}`} className="aspect-square w-full bg-[var(--paper)] object-contain" />
                <div className="flex items-center justify-between font-mono text-[11px] text-[var(--ink-3)]">
                  <span>#{f.idx}</span>
                  <span>{f.delay} ms</span>
                </div>
                <DownloadButton blob={f.blob} filename={`${name}-frame-${f.idx}.png`} primary={false} label="Save" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function GifTool({ mode }: { mode: 'make' | 'frames' }) {
  return mode === 'make' ? <Maker /> : <Frames />;
}
