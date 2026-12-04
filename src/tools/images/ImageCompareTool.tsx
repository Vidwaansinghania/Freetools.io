import { useEffect, useMemo, useRef, useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { ErrorBox, RangeField, SelectField } from '../../components/ui';
import { bitmapToCanvas, ctxOf, loadBitmap, makeCanvas } from '../../lib/imageio';

type View = 'slider' | 'side' | 'diff';

export default function ImageCompareTool() {
  const [a, setA] = useState<ImageBitmap | null>(null);
  const [b, setB] = useState<ImageBitmap | null>(null);
  const [view, setView] = useState<View>('slider');
  const [pos, setPos] = useState(50);
  const [amp, setAmp] = useState(4);
  const [error, setError] = useState('');
  const ref = useRef<HTMLCanvasElement>(null);

  const load = (which: 'a' | 'b') => async (files: File[]) => {
    try {
      const bmp = await loadBitmap(files[0]);
      which === 'a' ? setA(bmp) : setB(bmp);
      setError('');
    } catch {
      setError('Could not read that image');
    }
  };

  const size = useMemo(() => (a && b ? { w: Math.min(1400, Math.max(a.width, b.width)), h: 0 } : null), [a, b]);

  useEffect(() => {
    const c = ref.current;
    if (!c || !a || !b || !size) return;
    const k = size.w / Math.max(a.width, b.width);
    const w = Math.round(Math.max(a.width, b.width) * k);
    const h = Math.round(Math.max(a.height, b.height) * k);
    const ca = makeCanvas(w, h);
    ctxOf(ca).drawImage(a, 0, 0, Math.round(a.width * k), Math.round(a.height * k));
    const cb = makeCanvas(w, h);
    ctxOf(cb).drawImage(b, 0, 0, Math.round(b.width * k), Math.round(b.height * k));

    if (view === 'side') {
      c.width = w * 2 + 10;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#888';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(ca, 0, 0);
      ctx.drawImage(cb, w + 10, 0);
      return;
    }
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    if (view === 'slider') {
      ctx.drawImage(ca, 0, 0);
      const x = Math.round((w * pos) / 100);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, 0, w - x, h);
      ctx.clip();
      ctx.drawImage(cb, 0, 0);
      ctx.restore();
      ctx.fillStyle = '#ff8000';
      ctx.fillRect(x - 1, 0, 3, h);
      ctx.beginPath();
      ctx.arc(x, h / 2, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↔', x, h / 2 + 1);
      return;
    }
    const da = ctxOf(ca).getImageData(0, 0, w, h);
    const db = ctxOf(cb).getImageData(0, 0, w, h);
    const out = ctx.createImageData(w, h);
    for (let i = 0; i < out.data.length; i += 4) {
      out.data[i] = Math.min(255, Math.abs(da.data[i] - db.data[i]) * amp);
      out.data[i + 1] = Math.min(255, Math.abs(da.data[i + 1] - db.data[i + 1]) * amp);
      out.data[i + 2] = Math.min(255, Math.abs(da.data[i + 2] - db.data[i + 2]) * amp);
      out.data[i + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
  }, [a, b, view, pos, amp, size]);

  const sameSize = a && b ? a.width === b.width && a.height === b.height : true;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="jk-label mb-1.5">Image A (before)</div>
          <FileDropZone accept="image/*" onFiles={load('a')} hint={a ? `${a.width} × ${a.height} loaded. Drop another to replace.` : 'Drop the first image'} />
        </div>
        <div>
          <div className="jk-label mb-1.5">Image B (after)</div>
          <FileDropZone accept="image/*" onFiles={load('b')} hint={b ? `${b.width} × ${b.height} loaded. Drop another to replace.` : 'Drop the second image'} />
        </div>
      </div>
      <ErrorBox message={error} />
      {a && b && (
        <>
          {!sameSize && <p className="text-xs font-bold text-[var(--warning)]">The images have different sizes, so they are compared at the larger size without scaling.</p>}
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField label="View" value={view} onChange={setView} options={[{ value: 'slider', label: 'Slider' }, { value: 'side', label: 'Side by side' }, { value: 'diff', label: 'Difference' }]} />
            {view === 'slider' && <RangeField label="Split position" value={pos} min={0} max={100} unit="%" onChange={setPos} />}
            {view === 'diff' && <RangeField label="Amplify differences" value={amp} min={1} max={20} unit="×" onChange={setAmp} />}
          </div>
          <div className="border border-[var(--line-soft)] p-2">
            <canvas ref={ref} className="mx-auto block max-h-[70vh] max-w-full" />
          </div>
        </>
      )}
    </div>
  );
}

export { bitmapToCanvas };
