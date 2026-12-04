import { useMemo, useState } from 'react';
import { DownloadButton, ErrorBox, Grid, OutputControls, PreviewCanvas, RangeField, SelectField, saveCanvas, useRendered, useSingleImage } from '../../components/ui';
import { bitmapToCanvas, ctxOf, makeCanvas, type OutMime } from '../../lib/imageio';

interface Adj {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  blur: number;
  sepia: number;
  gray: number;
  invert: number;
  straighten: number;
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  ratio: string;
}

const START: Adj = { brightness: 100, contrast: 100, saturation: 100, hue: 0, blur: 0, sepia: 0, gray: 0, invert: 0, straighten: 0, rotate: 0, flipH: false, flipV: false, ratio: 'none' };
const RATIOS: Record<string, number | null> = { none: null, '1:1': 1, '4:5': 0.8, '4:3': 4 / 3, '3:2': 1.5, '16:9': 16 / 9, '9:16': 9 / 16 };

function render(src: HTMLCanvasElement, a: Adj, scale: number): HTMLCanvasElement {
  const rad = ((a.rotate + a.straighten) * Math.PI) / 180;
  const swap = a.rotate === 90 || a.rotate === 270;
  const bw = swap ? src.height : src.width;
  const bh = swap ? src.width : src.height;
  const cos = Math.abs(Math.cos((a.straighten * Math.PI) / 180));
  const sin = Math.abs(Math.sin((a.straighten * Math.PI) / 180));
  const W = Math.round(bw * cos + bh * sin);
  const H = Math.round(bw * sin + bh * cos);
  const rot = makeCanvas(a.straighten ? W : bw, a.straighten ? H : bh);
  const rctx = ctxOf(rot);
  rctx.translate(rot.width / 2, rot.height / 2);
  rctx.rotate(rad);
  rctx.scale(a.flipH ? -1 : 1, a.flipV ? -1 : 1);
  rctx.drawImage(src, -src.width / 2, -src.height / 2);

  let cw = rot.width;
  let ch = rot.height;
  const target = RATIOS[a.ratio];
  if (target) {
    if (cw / ch > target) cw = Math.round(ch * target);
    else ch = Math.round(cw / target);
  }
  const out = makeCanvas(cw, ch);
  const ctx = ctxOf(out);
  ctx.filter = `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%) hue-rotate(${a.hue}deg) blur(${a.blur * scale}px) sepia(${a.sepia}%) grayscale(${a.gray}%) invert(${a.invert}%)`;
  ctx.drawImage(rot, (rot.width - cw) / 2, (rot.height - ch) / 2, cw, ch, 0, 0, cw, ch);
  ctx.filter = 'none';
  return out;
}

export default function PhotoEditorTool() {
  const { img, error, zone } = useSingleImage();
  const [a, setA] = useState<Adj>(START);
  const [mime, setMime] = useState<OutMime>('image/png');
  const [quality, setQuality] = useState(92);
  const set = <K extends keyof Adj>(k: K, v: Adj[K]) => setA((p) => ({ ...p, [k]: v }));

  const preview = useMemo(() => (img ? bitmapToCanvas(img.bitmap, 1100) : null), [img]);
  const { out, err } = useRendered(() => (preview ? render(preview, a, preview.width / (img?.bitmap.width ?? 1)) : null), [preview, a]);

  const download = async () => {
    if (!img) return;
    await saveCanvas(render(bitmapToCanvas(img.bitmap), a, 1), `${img.name}-edited`, mime, quality);
  };

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || err} />
      {img && (
        <>
          <Grid cols={4}>
            <RangeField label="Brightness" value={a.brightness} min={0} max={200} unit="%" onChange={(v) => set('brightness', v)} />
            <RangeField label="Contrast" value={a.contrast} min={0} max={200} unit="%" onChange={(v) => set('contrast', v)} />
            <RangeField label="Saturation" value={a.saturation} min={0} max={300} unit="%" onChange={(v) => set('saturation', v)} />
            <RangeField label="Hue" value={a.hue} min={0} max={360} unit="°" onChange={(v) => set('hue', v)} />
            <RangeField label="Blur" value={a.blur} min={0} max={20} unit="px" onChange={(v) => set('blur', v)} />
            <RangeField label="Sepia" value={a.sepia} min={0} max={100} unit="%" onChange={(v) => set('sepia', v)} />
            <RangeField label="Grayscale" value={a.gray} min={0} max={100} unit="%" onChange={(v) => set('gray', v)} />
            <RangeField label="Invert" value={a.invert} min={0} max={100} unit="%" onChange={(v) => set('invert', v)} />
            <RangeField label="Straighten" value={a.straighten} min={-15} max={15} step={0.5} unit="°" onChange={(v) => set('straighten', v)} />
            <SelectField label="Rotate" value={String(a.rotate)} onChange={(v) => set('rotate', Number(v))} options={[{ value: '0', label: '0°' }, { value: '90', label: '90°' }, { value: '180', label: '180°' }, { value: '270', label: '270°' }]} />
            <SelectField label="Center-crop to" value={a.ratio} onChange={(v) => set('ratio', v)} options={Object.keys(RATIOS).map((k) => ({ value: k, label: k === 'none' ? 'No crop' : k }))} />
            <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} />
          </Grid>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="jk-btn" onClick={() => set('flipH', !a.flipH)}><span>Flip horizontal</span></button>
            <button type="button" className="jk-btn" onClick={() => set('flipV', !a.flipV)}><span>Flip vertical</span></button>
            <button type="button" className="jk-btn" onClick={() => setA(START)}><span>Reset all</span></button>
          </div>
          <PreviewCanvas source={out} />
          <DownloadButton onClick={download} label="Download full-size image" />
        </>
      )}
    </div>
  );
}
