import { useMemo, useState } from 'react';
import { CheckField, ColorField, DownloadButton, ErrorBox, Grid, PreviewCanvas, RangeField, SelectField, saveCanvas, useRendered, useSingleImage } from '../../components/ui';
import { bitmapToCanvas, ctxOf, hexToRgb, makeCanvas, rgbToHex } from '../../lib/imageio';

type Mode = 'solid' | 'white' | 'signature' | 'green';

function dist(a: number[], b: number[]) {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

function process(src: HTMLCanvasElement, mode: Mode, o: { key: string; tol: number; soft: number; edgeOnly: boolean; ink: string; spill: boolean }): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const out = makeCanvas(w, h);
  const ctx = ctxOf(out);
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  if (mode === 'signature') {
    const ink = hexToRgb(o.ink);
    const cut = (o.tol / 100) * 255;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const a = Math.max(0, Math.min(1, (255 - l - (255 - cut - o.soft * 2)) / Math.max(1, o.soft * 2 + 1)));
      d[i] = ink.r;
      d[i + 1] = ink.g;
      d[i + 2] = ink.b;
      d[i + 3] = Math.round(a * 255 * (d[i + 3] / 255));
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  if (mode === 'green') {
    const key = hexToRgb(o.key);
    const tol = (o.tol / 100) * 255 * 1.4;
    for (let i = 0; i < d.length; i += 4) {
      const dd = dist([d[i], d[i + 1], d[i + 2]], [key.r, key.g, key.b]);
      if (dd < tol) d[i + 3] = 0;
      else if (dd < tol + o.soft * 3) d[i + 3] = Math.round(((dd - tol) / (o.soft * 3)) * d[i + 3]);
      if (o.spill && d[i + 3] > 0 && key.g >= key.r && key.g >= key.b && d[i + 1] > Math.max(d[i], d[i + 2])) {
        d[i + 1] = Math.max(d[i], d[i + 2]);
      }
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }

  const key = mode === 'white' ? [255, 255, 255] : (() => {
    const k = hexToRgb(o.key);
    return [k.r, k.g, k.b];
  })();
  const tol = (o.tol / 100) * 255 * 1.3;
  const soft = Math.max(1, o.soft * 2);

  if (o.edgeOnly) {
    // Flood fill from the border so same-colored areas inside the subject survive.
    const seen = new Uint8Array(w * h);
    const stack: number[] = [];
    const push = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = y * w + x;
      if (seen[p]) return;
      const i = p * 4;
      if (dist([d[i], d[i + 1], d[i + 2]], key) <= tol) {
        seen[p] = 1;
        stack.push(p);
      }
    };
    for (let x = 0; x < w; x++) {
      push(x, 0);
      push(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      push(0, y);
      push(w - 1, y);
    }
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % w;
      const y = (p / w) | 0;
      push(x + 1, y);
      push(x - 1, y);
      push(x, y + 1);
      push(x, y - 1);
    }
    for (let p = 0; p < w * h; p++) if (seen[p]) d[p * 4 + 3] = 0;
    // Soften the fringe: pixels touching removed area that are close to the key fade out.
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (seen[p]) continue;
        if (seen[p - 1] || seen[p + 1] || seen[p - w] || seen[p + w]) {
          const i = p * 4;
          const dd = dist([d[i], d[i + 1], d[i + 2]], key);
          if (dd < tol + soft) d[i + 3] = Math.round(d[i + 3] * Math.min(1, (dd - tol) / soft));
        }
      }
    }
  } else {
    for (let i = 0; i < d.length; i += 4) {
      const dd = dist([d[i], d[i + 1], d[i + 2]], key);
      if (dd <= tol) d[i + 3] = 0;
      else if (dd < tol + soft) d[i + 3] = Math.round(d[i + 3] * ((dd - tol) / soft));
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export default function AlphaTool({ mode }: { mode: Mode }) {
  const { img, error, zone } = useSingleImage();
  const [key, setKey] = useState(mode === 'green' ? '#00b140' : '#ffffff');
  const [tol, setTol] = useState(mode === 'signature' ? 55 : mode === 'white' ? 12 : 18);
  const [soft, setSoft] = useState(8);
  const [edgeOnly, setEdgeOnly] = useState(mode !== 'white');
  const [ink, setInk] = useState('#111111');
  const [spill, setSpill] = useState(true);
  const [bgPreview, setBgPreview] = useState<'checker' | 'dark' | 'light'>('checker');

  const base = useMemo(() => (img ? bitmapToCanvas(img.bitmap, 1200) : null), [img]);
  const { out, err } = useRendered(() => (base ? process(base, mode, { key, tol, soft, edgeOnly, ink, spill }) : null), [base, mode, key, tol, soft, edgeOnly, ink, spill]);

  const sampleCorner = () => {
    if (!base) return;
    const d = ctxOf(base).getImageData(2, 2, 1, 1).data;
    setKey(rgbToHex(d[0], d[1], d[2]));
  };

  const download = async () => {
    if (!img) return;
    const full = process(bitmapToCanvas(img.bitmap), mode, { key, tol, soft, edgeOnly, ink, spill });
    await saveCanvas(full, `${img.name}-cutout`, 'image/png', 100);
  };

  return (
    <div className="space-y-5">
      {zone}
      <ErrorBox message={error || err} />
      {img && (
        <>
          <Grid cols={3}>
            {(mode === 'solid' || mode === 'green') && (
              <div className="space-y-2">
                <ColorField label={mode === 'green' ? 'Screen color' : 'Background color to remove'} value={key} onChange={setKey} />
                {mode === 'solid' && (
                  <button type="button" className="jk-btn text-xs" onClick={sampleCorner}>
                    <span>Use the top-left pixel</span>
                  </button>
                )}
              </div>
            )}
            {mode === 'signature' && <ColorField label="Ink color" value={ink} onChange={setInk} />}
            <RangeField label={mode === 'signature' ? 'Paper cutoff' : 'Tolerance'} value={tol} min={1} max={100} unit="%" onChange={setTol} />
            <RangeField label="Edge softness" value={soft} min={0} max={40} onChange={setSoft} />
            {mode === 'solid' && <CheckField label="Only remove areas connected to the edge" checked={edgeOnly} onChange={setEdgeOnly} />}
            {mode === 'green' && <CheckField label="Reduce green spill on edges" checked={spill} onChange={setSpill} />}
            <SelectField label="Preview on" value={bgPreview} onChange={setBgPreview} options={[{ value: 'checker', label: 'Checkerboard' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'White' }]} />
          </Grid>
          <div style={bgPreview === 'dark' ? { background: '#222' } : bgPreview === 'light' ? { background: '#fff' } : undefined}>
            <PreviewCanvas source={out} checker={bgPreview === 'checker'} />
          </div>
          <DownloadButton onClick={download} label="Download transparent PNG" />
        </>
      )}
    </div>
  );
}
