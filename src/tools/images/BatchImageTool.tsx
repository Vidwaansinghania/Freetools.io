import { useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { Busy, CheckField, DownloadButton, ErrorBox, Grid, NumberField, OutputControls, SelectField, TextField } from '../../components/ui';
import { baseName, bitmapToCanvas, ctxOf, encodeCanvas, extFor, isImageFile, loadBitmap, makeCanvas, zipFiles, OUT_FORMATS, type OutMime } from '../../lib/imageio';
import { downloadBlob, formatBytes } from '../../lib/format';

type Section = 'resize' | 'rotate' | 'crop' | 'format';

interface Props {
  /** Which option groups to show */
  sections: Section[];
  /** Defaults, so each registered tool can open in the right state */
  preset?: Partial<{ resizeMode: ResizeMode; rotate: number; ratio: string; flipH: boolean }>;
}

type ResizeMode = 'none' | 'width' | 'height' | 'fit' | 'percent';

const RATIOS: Record<string, number | null> = {
  none: null,
  '1:1': 1,
  '4:5': 4 / 5,
  '3:4': 3 / 4,
  '4:3': 4 / 3,
  '3:2': 3 / 2,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '21:9': 21 / 9,
};

interface Out {
  name: string;
  blob: Blob;
  w: number;
  h: number;
  inSize: number;
}

export default function BatchImageTool({ sections, preset = {} }: Props) {
  const [resizeMode, setResizeMode] = useState<ResizeMode>(preset.resizeMode ?? 'none');
  const [rw, setRw] = useState(1200);
  const [rh, setRh] = useState(1200);
  const [percent, setPercent] = useState(50);
  const [rotate, setRotate] = useState(preset.rotate ?? 0);
  const [flipH, setFlipH] = useState(preset.flipH ?? false);
  const [flipV, setFlipV] = useState(false);
  const [ratio, setRatio] = useState(preset.ratio ?? 'none');
  const [mime, setMime] = useState<OutMime>('image/jpeg');
  const [keepFormat, setKeepFormat] = useState(true);
  const [quality, setQuality] = useState(90);
  const [suffix, setSuffix] = useState('-edited');
  const [outs, setOuts] = useState<Out[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');

  const process = async (files: File[]) => {
    setBusy(true);
    setError('');
    setOuts([]);
    const results: Out[] = [];
    try {
      const list = files.filter(isImageFile);
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        setProgress(`${i + 1} of ${list.length}: ${f.name}`);
        const bmp = await loadBitmap(f);
        let c = bitmapToCanvas(bmp);
        bmp.close();

        if (sections.includes('crop') && RATIOS[ratio]) {
          const target = RATIOS[ratio]!;
          const cur = c.width / c.height;
          let cw = c.width;
          let ch = c.height;
          if (cur > target) cw = Math.round(c.height * target);
          else ch = Math.round(c.width / target);
          const nc = makeCanvas(cw, ch);
          ctxOf(nc).drawImage(c, (c.width - cw) / 2, (c.height - ch) / 2, cw, ch, 0, 0, cw, ch);
          c = nc;
        }

        if (sections.includes('resize') && resizeMode !== 'none') {
          let w = c.width;
          let h = c.height;
          if (resizeMode === 'width') {
            h = Math.round((c.height * rw) / c.width);
            w = rw;
          } else if (resizeMode === 'height') {
            w = Math.round((c.width * rh) / c.height);
            h = rh;
          } else if (resizeMode === 'fit') {
            const k = Math.min(rw / c.width, rh / c.height);
            w = Math.round(c.width * k);
            h = Math.round(c.height * k);
          } else {
            w = Math.round((c.width * percent) / 100);
            h = Math.round((c.height * percent) / 100);
          }
          const nc = makeCanvas(w, h);
          const ctx = ctxOf(nc);
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(c, 0, 0, nc.width, nc.height);
          c = nc;
        }

        if (sections.includes('rotate') && (rotate || flipH || flipV)) {
          const swap = rotate === 90 || rotate === 270;
          const nc = makeCanvas(swap ? c.height : c.width, swap ? c.width : c.height);
          const ctx = ctxOf(nc);
          ctx.translate(nc.width / 2, nc.height / 2);
          ctx.rotate((rotate * Math.PI) / 180);
          ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
          ctx.drawImage(c, -c.width / 2, -c.height / 2);
          c = nc;
        }

        const outMime: OutMime = keepFormat
          ? f.type === 'image/png'
            ? 'image/png'
            : f.type === 'image/webp'
              ? 'image/webp'
              : 'image/jpeg'
          : mime;
        const blob = await encodeCanvas(c, outMime, quality / 100);
        results.push({ name: `${baseName(f.name)}${suffix}.${extFor(outMime)}`, blob, w: c.width, h: c.height, inSize: f.size });
      }
      if (results.length === 0) setError('No images found in that selection.');
      setOuts(results);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Processing failed');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const zipAll = async () => downloadBlob(await zipFiles(outs.map((o) => ({ name: o.name, blob: o.blob }))), 'images.zip');

  return (
    <div className="space-y-5">
      <Grid cols={3}>
        {sections.includes('resize') && (
          <>
            <SelectField
              label="Resize"
              value={resizeMode}
              onChange={setResizeMode}
              options={[
                { value: 'none', label: 'Keep size' },
                { value: 'width', label: 'By width' },
                { value: 'height', label: 'By height' },
                { value: 'fit', label: 'Fit inside a box' },
                { value: 'percent', label: 'By percent' },
              ]}
            />
            {(resizeMode === 'width' || resizeMode === 'fit') && <NumberField label="Width (px)" value={rw} min={1} max={20000} onChange={setRw} />}
            {(resizeMode === 'height' || resizeMode === 'fit') && <NumberField label="Height (px)" value={rh} min={1} max={20000} onChange={setRh} />}
            {resizeMode === 'percent' && <NumberField label="Percent" value={percent} min={1} max={400} onChange={setPercent} />}
          </>
        )}
        {sections.includes('rotate') && (
          <>
            <SelectField
              label="Rotate"
              value={String(rotate)}
              onChange={(v) => setRotate(Number(v))}
              options={[
                { value: '0', label: 'None' },
                { value: '90', label: '90° clockwise' },
                { value: '180', label: '180°' },
                { value: '270', label: '90° counter-clockwise' },
              ]}
            />
            <div className="flex items-end gap-4 pb-2">
              <CheckField label="Flip horizontal" checked={flipH} onChange={setFlipH} />
              <CheckField label="Flip vertical" checked={flipV} onChange={setFlipV} />
            </div>
          </>
        )}
        {sections.includes('crop') && (
          <SelectField label="Center-crop to ratio" value={ratio} onChange={setRatio} options={Object.keys(RATIOS).map((k) => ({ value: k, label: k === 'none' ? 'No crop' : k }))} />
        )}
        <TextField label="File name suffix" value={suffix} onChange={setSuffix} />
        <div className="flex items-end pb-2">
          <CheckField label="Keep each file's format" checked={keepFormat} onChange={setKeepFormat} />
        </div>
        {!keepFormat && <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} formats={OUT_FORMATS} />}
      </Grid>

      <FileDropZone accept="image/*" multiple onFiles={process} hint="Drop many images at once. Results come back as a ZIP." />
      <Busy on={busy} label={progress || 'Working…'} />
      <ErrorBox message={error} />

      {outs.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="jk-label">{outs.length} image(s) ready</span>
            <DownloadButton onClick={zipAll} label={outs.length > 1 ? 'Download all as ZIP' : 'Download ZIP'} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {outs.map((o) => (
              <div key={o.name} className="jk-card-flat flex items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{o.name}</div>
                  <div className="font-mono text-[11px] text-[var(--ink-3)]">
                    {o.w} × {o.h} · {formatBytes(o.inSize)} → {formatBytes(o.blob.size)}
                  </div>
                </div>
                <DownloadButton blob={o.blob} filename={o.name} primary={false} label="Save" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
