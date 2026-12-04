import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { FileDropZone } from './FileDropZone';
import { downloadBlob } from '../lib/format';
import { bitmapToCanvas, canvasToBlob, extFor, isImageFile, loadBitmap, baseName, type OutMime, OUT_FORMATS } from '../lib/imageio';

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="jk-label mb-1.5 block">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-[var(--ink-3)]">{hint}</p>}
    </div>
  );
}

export function RangeField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = '',
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
}) {
  return (
    <div>
      <label className="jk-label mb-1.5 block">
        {label}: {value}
        {unit}
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--papaya)]"
      />
    </div>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 100000,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        className="jk-input"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || 0)))}
      />
    </Field>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <Field label={label}>
      <select className="jk-select" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <input className="jk-input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer border border-[var(--line-mid)] bg-[var(--field)] p-0.5"
        />
        <input className="jk-input font-mono" value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </Field>
  );
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--papaya)]" />
      <span>{label}</span>
    </label>
  );
}

export function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs font-bold text-[var(--danger)]">{message}</div>
  );
}

export function Busy({ on, label = 'Working…' }: { on: boolean; label?: string }) {
  if (!on) return null;
  return <div className="font-mono text-xs font-bold text-[var(--ink-3)]">{label}</div>;
}

export function InfoBox({ children }: { children: ReactNode }) {
  return <div className="jk-card-flat p-3 text-xs leading-relaxed text-[var(--ink-2)]">{children}</div>;
}

export function Grid({ cols = 3, children }: { cols?: 2 | 3 | 4; children: ReactNode }) {
  const cls = cols === 2 ? 'sm:grid-cols-2' : cols === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3';
  return <div className={`grid gap-4 ${cls}`}>{children}</div>;
}

export function DownloadButton({
  blob,
  filename,
  label = 'Download',
  primary = true,
  onClick,
  disabled,
}: {
  blob?: Blob | null;
  filename?: string;
  label?: string;
  primary?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled || (!blob && !onClick)}
      onClick={() => {
        if (onClick) onClick();
        else if (blob && filename) downloadBlob(blob, filename);
      }}
      className={`jk-btn ${primary ? 'jk-btn-primary' : ''}`}
    >
      <Download className="size-4" />
      <span>{label}</span>
    </button>
  );
}

/** Format picker plus quality slider, used by almost every image tool. */
export function OutputControls({
  mime,
  setMime,
  quality,
  setQuality,
  formats = OUT_FORMATS,
}: {
  mime: OutMime;
  setMime: (m: OutMime) => void;
  quality: number;
  setQuality: (q: number) => void;
  formats?: typeof OUT_FORMATS;
}) {
  return (
    <>
      <SelectField label="Output format" value={mime} onChange={setMime} options={formats.map((f) => ({ value: f.mime, label: f.label }))} />
      <RangeField label="Quality" value={quality} min={10} max={100} unit="%" onChange={setQuality} />
    </>
  );
}

export interface LoadedImage {
  file: File;
  bitmap: ImageBitmap;
  name: string;
}

/** Load one image from a drop zone. Returns the state and the zone to render. */
export function useSingleImage(hint?: string) {
  const [img, setImg] = useState<LoadedImage | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async (files: File[]) => {
    const f = files.find(isImageFile);
    if (!f) {
      setError('That file is not an image this browser can read.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const bitmap = await loadBitmap(f);
      setImg({ file: f, bitmap, name: baseName(f.name) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this image');
    } finally {
      setBusy(false);
    }
  };
  const zone = (
    <FileDropZone accept="image/*,.avif,.bmp,.svg" onFiles={load} hint={hint ?? 'Drop an image (PNG, JPG, WebP, AVIF, GIF, BMP, SVG)'} />
  );
  return { img, setImg, error, setError, busy, zone, load };
}

/** Canvas that redraws whenever `draw` changes, scaled to fit its parent. */
export function PreviewCanvas({
  source,
  className = '',
  checker = true,
}: {
  source: HTMLCanvasElement | null;
  className?: string;
  checker?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !source) return;
    c.width = source.width;
    c.height = source.height;
    const ctx = c.getContext('2d');
    ctx?.clearRect(0, 0, c.width, c.height);
    ctx?.drawImage(source, 0, 0);
  }, [source]);
  return (
    <div
      className={`overflow-auto border border-[var(--line-soft)] p-2 ${className}`}
      style={
        checker
          ? {
              backgroundImage:
                'linear-gradient(45deg,#8883 25%,transparent 25%),linear-gradient(-45deg,#8883 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#8883 75%),linear-gradient(-45deg,transparent 75%,#8883 75%)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0,0 8px,8px -8px,-8px 0',
            }
          : undefined
      }
    >
      {source ? <canvas ref={ref} className="mx-auto block max-h-[70vh] max-w-full" style={{ objectFit: 'contain' }} /> : null}
    </div>
  );
}

/** Small hook: build a fresh canvas from a draw function whenever deps change. */
export function useRendered(build: () => HTMLCanvasElement | null, deps: unknown[]) {
  const [out, setOut] = useState<HTMLCanvasElement | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true;
    const id = setTimeout(() => {
      try {
        const c = build();
        if (alive) {
          setOut(c);
          setErr('');
        }
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : String(e));
      }
    }, 30);
    return () => {
      alive = false;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { out, err };
}

export async function saveCanvas(c: HTMLCanvasElement, name: string, mime: OutMime, quality: number) {
  const blob = await canvasToBlob(mime === 'image/jpeg' ? flatten(c) : c, mime, quality / 100);
  downloadBlob(blob, `${name}.${extFor(mime)}`);
}

function flatten(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = bitmapToCanvas(src);
  const ctx = c.getContext('2d')!;
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
