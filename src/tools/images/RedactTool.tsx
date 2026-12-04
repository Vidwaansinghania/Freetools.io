import { useEffect, useMemo, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { DownloadButton, ErrorBox, Grid, OutputControls, RangeField, SelectField, saveCanvas, useSingleImage } from '../../components/ui';
import { bitmapToCanvas, ctxOf, makeCanvas, type OutMime } from '../../lib/imageio';

type Style = 'blur' | 'pixelate' | 'black';
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function paint(src: HTMLCanvasElement, boxes: Box[], style: Style, strength: number): HTMLCanvasElement {
  const c = makeCanvas(src.width, src.height);
  const ctx = ctxOf(c);
  ctx.drawImage(src, 0, 0);
  const unit = Math.max(src.width, src.height) / 1000;
  for (const b of boxes) {
    const x = Math.max(0, Math.round(b.x));
    const y = Math.max(0, Math.round(b.y));
    const w = Math.min(c.width - x, Math.round(b.w));
    const h = Math.min(c.height - y, Math.round(b.h));
    if (w < 1 || h < 1) continue;
    if (style === 'black') {
      ctx.fillStyle = '#000';
      ctx.fillRect(x, y, w, h);
    } else if (style === 'blur') {
      const tmp = makeCanvas(w, h);
      const tctx = ctxOf(tmp);
      tctx.filter = `blur(${Math.max(2, strength * unit * 0.8)}px)`;
      tctx.drawImage(src, x, y, w, h, 0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.drawImage(tmp, x, y);
      ctx.restore();
    } else {
      const block = Math.max(3, Math.round(strength * unit * 0.6));
      const small = makeCanvas(Math.max(1, Math.round(w / block)), Math.max(1, Math.round(h / block)));
      ctxOf(small).drawImage(src, x, y, w, h, 0, 0, small.width, small.height);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, small.width, small.height, x, y, w, h);
      ctx.restore();
    }
  }
  return c;
}

export default function RedactTool({ defaultStyle = 'blur' }: { defaultStyle?: Style }) {
  const { img, error, zone } = useSingleImage('Drop an image, then drag rectangles over faces, names or numbers');
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [style, setStyle] = useState<Style>(defaultStyle);
  const [strength, setStrength] = useState(24);
  const [mime, setMime] = useState<OutMime>('image/png');
  const [quality, setQuality] = useState(92);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);

  const full = useMemo(() => (img ? bitmapToCanvas(img.bitmap) : null), [img]);
  useEffect(() => setBoxes([]), [img]);

  const live = useMemo(() => {
    if (!full) return null;
    const all = drag ? [...boxes, { x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) }] : boxes;
    return paint(full, all, style, strength);
  }, [full, boxes, drag, style, strength]);

  useEffect(() => {
    const c = ref.current;
    if (!c || !live) return;
    c.width = live.width;
    c.height = live.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(live, 0, 0);
    ctx.strokeStyle = '#ff8000';
    ctx.lineWidth = Math.max(2, live.width / 400);
    ctx.setLineDash([8, 6]);
    for (const b of boxes) ctx.strokeRect(b.x, b.y, b.w, b.h);
    if (drag) ctx.strokeRect(Math.min(drag.x0, drag.x1), Math.min(drag.y0, drag.y1), Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0));
  }, [live, boxes, drag]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };

  const download = async () => {
    if (!full || !img) return;
    await saveCanvas(paint(full, boxes, style, strength), `${img.name}-redacted`, mime, quality);
  };

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error} />
      {img && (
        <>
          <Grid cols={3}>
            <SelectField label="Hide with" value={style} onChange={setStyle} options={[{ value: 'blur', label: 'Blur' }, { value: 'pixelate', label: 'Pixelate' }, { value: 'black', label: 'Solid black box' }]} />
            {style !== 'black' && <RangeField label="Strength" value={strength} min={4} max={80} onChange={setStrength} />}
            <OutputControls mime={mime} setMime={setMime} quality={quality} setQuality={setQuality} />
          </Grid>
          <div className="border border-[var(--line-soft)] p-2">
            <canvas
              ref={ref}
              className="mx-auto block max-h-[70vh] max-w-full cursor-crosshair touch-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const p = pos(e);
                setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
              }}
              onPointerMove={(e) => {
                if (!drag) return;
                const p = pos(e);
                setDrag({ ...drag, x1: p.x, y1: p.y });
              }}
              onPointerUp={() => {
                if (drag && Math.abs(drag.x1 - drag.x0) > 4 && Math.abs(drag.y1 - drag.y0) > 4) {
                  setBoxes((b) => [...b, { x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) }]);
                }
                setDrag(null);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="jk-btn" disabled={boxes.length === 0} onClick={() => setBoxes((b) => b.slice(0, -1))}>
              <Undo2 className="size-4" />
              <span>Undo last box</span>
            </button>
            <button type="button" className="jk-btn" disabled={boxes.length === 0} onClick={() => setBoxes([])}>
              <span>Clear boxes</span>
            </button>
            <DownloadButton onClick={download} label="Download image" />
            <span className="font-mono text-xs text-[var(--ink-3)]">{boxes.length} area(s). The saved file has the hidden areas burned in.</span>
          </div>
        </>
      )}
    </div>
  );
}
