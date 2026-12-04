import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { ErrorBox, Grid, NumberField, SelectField, useSingleImage } from '../../components/ui';
import { bitmapToCanvas, ctxOf, rgbToHex } from '../../lib/imageio';

interface Swatch {
  hex: string;
  r: number;
  g: number;
  b: number;
  share: number;
}

type Mode = 'extractor' | 'palette';

/** Median-cut quantization on a downscaled copy. */
function medianCut(data: Uint8ClampedArray, k: number): Swatch[] {
  const px: number[][] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) px.push([data[i], data[i + 1], data[i + 2]]);
  if (px.length === 0) return [];
  let boxes: number[][][] = [px];
  while (boxes.length < k) {
    let bi = 0;
    let bestRange = -1;
    let channel = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      for (let ch = 0; ch < 3; ch++) {
        let lo = 255;
        let hi = 0;
        for (const p of b) {
          if (p[ch] < lo) lo = p[ch];
          if (p[ch] > hi) hi = p[ch];
        }
        if (hi - lo > bestRange) {
          bestRange = hi - lo;
          bi = i;
          channel = ch;
        }
      }
    });
    if (bestRange <= 0) break;
    const box = boxes[bi];
    box.sort((a, b) => a[channel] - b[channel]);
    const mid = Math.floor(box.length / 2);
    boxes = [...boxes.slice(0, bi), box.slice(0, mid), box.slice(mid), ...boxes.slice(bi + 1)];
  }
  const total = px.length;
  return boxes
    .map((b) => {
      const n = b.length;
      const r = Math.round(b.reduce((a, p) => a + p[0], 0) / n);
      const g = Math.round(b.reduce((a, p) => a + p[1], 0) / n);
      const bl = Math.round(b.reduce((a, p) => a + p[2], 0) / n);
      return { hex: rgbToHex(r, g, bl), r, g, b: bl, share: n / total };
    })
    .sort((a, b) => b.share - a.share);
}

function textColor(s: Swatch) {
  return 0.299 * s.r + 0.587 * s.g + 0.114 * s.b > 150 ? '#000000' : '#ffffff';
}

export default function PaletteTool({ mode }: { mode: Mode }) {
  const { img, error, zone } = useSingleImage();
  const [count, setCount] = useState(mode === 'palette' ? 6 : 8);
  const [format, setFormat] = useState<'css' | 'json' | 'tailwind' | 'scss'>('css');
  const [picked, setPicked] = useState<string>('');

  const small = useMemo(() => (img ? bitmapToCanvas(img.bitmap, 160) : null), [img]);
  const swatches = useMemo(() => {
    if (!small) return [];
    return medianCut(ctxOf(small).getImageData(0, 0, small.width, small.height).data, count);
  }, [small, count]);

  const preview = useMemo(() => (img ? bitmapToCanvas(img.bitmap, 700) : null), [img]);

  const code = useMemo(() => {
    const items = swatches.map((s, i) => [`color-${i + 1}`, s.hex] as const);
    if (format === 'json') return JSON.stringify(Object.fromEntries(items), null, 2);
    if (format === 'tailwind') return `colors: {\n${items.map(([k, v]) => `  '${k}': '${v}',`).join('\n')}\n}`;
    if (format === 'scss') return items.map(([k, v]) => `$${k}: ${v};`).join('\n');
    return `:root {\n${items.map(([k, v]) => `  --${k}: ${v};`).join('\n')}\n}`;
  }, [swatches, format]);

  const pick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const rect = c.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * c.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * c.height);
    const d = ctxOf(c).getImageData(x, y, 1, 1).data;
    setPicked(rgbToHex(d[0], d[1], d[2]));
  };

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error} />
      {img && preview && (
        <>
          <Grid cols={3}>
            <NumberField label="Number of colors" value={count} min={2} max={24} onChange={setCount} />
            {mode === 'palette' && (
              <SelectField label="Code format" value={format} onChange={setFormat} options={[{ value: 'css', label: 'CSS variables' }, { value: 'scss', label: 'SCSS' }, { value: 'tailwind', label: 'Tailwind' }, { value: 'json', label: 'JSON' }]} />
            )}
          </Grid>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="jk-label mb-1.5">Click the image to pick any pixel</div>
              <canvas
                ref={(el) => {
                  if (el && preview) {
                    el.width = preview.width;
                    el.height = preview.height;
                    el.getContext('2d')?.drawImage(preview, 0, 0);
                  }
                }}
                onClick={pick}
                className="max-h-[420px] w-full cursor-crosshair object-contain"
              />
              {picked && (
                <div className="mt-2 flex items-center gap-3">
                  <span className="size-8 border border-[var(--ink)]" style={{ background: picked }} />
                  <code className="font-mono text-sm font-bold">{picked}</code>
                  <CopyButton text={picked} label="Copy" />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex h-14 overflow-hidden border border-[var(--line-soft)]">
                {swatches.map((s) => (
                  <div key={s.hex} style={{ background: s.hex, flexGrow: Math.max(0.05, s.share) }} title={s.hex} />
                ))}
              </div>
              {swatches.map((s) => (
                <div key={s.hex} className="flex items-center gap-3">
                  <span className="flex h-9 w-16 items-center justify-center font-mono text-[11px] font-bold" style={{ background: s.hex, color: textColor(s) }}>
                    {Math.round(s.share * 100)}%
                  </span>
                  <code className="font-mono text-sm font-bold">{s.hex}</code>
                  <span className="font-mono text-[11px] text-[var(--ink-3)]">
                    rgb({s.r}, {s.g}, {s.b})
                  </span>
                  <span className="ml-auto">
                    <CopyButton text={s.hex} label="Copy" />
                  </span>
                </div>
              ))}
            </div>
          </div>
          {mode === 'palette' && (
            <div className="space-y-2">
              <textarea readOnly className="jk-textarea h-44 w-full" value={code} />
              <CopyButton text={code} label="Copy code" />
            </div>
          )}
        </>
      )}
    </div>
  );
}
