import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { ColorField, DownloadButton, Grid, NumberField, PreviewCanvas, RangeField, SelectField, saveCanvas, useRendered } from '../../components/ui';
import { ctxOf, hexToRgb, makeCanvas } from '../../lib/imageio';

type Kind = 'background' | 'mesh' | 'pattern' | 'noise' | 'css-pattern';

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PATTERNS = [
  { value: 'dots', label: 'Dots' },
  { value: 'grid', label: 'Grid' },
  { value: 'stripes', label: 'Diagonal stripes' },
  { value: 'checks', label: 'Checkerboard' },
  { value: 'zigzag', label: 'Zigzag' },
  { value: 'waves', label: 'Waves' },
  { value: 'plus', label: 'Plus signs' },
  { value: 'triangles', label: 'Triangles' },
];

function drawPattern(ctx: CanvasRenderingContext2D, w: number, h: number, type: string, size: number, fg: string, bg: string, weight: number) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.strokeStyle = fg;
  ctx.lineWidth = weight;
  for (let y = 0; y < h + size; y += size) {
    for (let x = 0; x < w + size; x += size) {
      if (type === 'dots') {
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, Math.max(1, size * 0.15 * weight * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'checks') {
        if (((x / size) + (y / size)) % 2 === 0) ctx.fillRect(x, y, size, size);
      } else if (type === 'plus') {
        ctx.beginPath();
        ctx.moveTo(x + size / 2 - size * 0.2, y + size / 2);
        ctx.lineTo(x + size / 2 + size * 0.2, y + size / 2);
        ctx.moveTo(x + size / 2, y + size / 2 - size * 0.2);
        ctx.lineTo(x + size / 2, y + size / 2 + size * 0.2);
        ctx.stroke();
      } else if (type === 'triangles') {
        ctx.beginPath();
        ctx.moveTo(x, y + size);
        ctx.lineTo(x + size / 2, y);
        ctx.lineTo(x + size, y + size);
        ctx.closePath();
        if (((x / size) + (y / size)) % 2 === 0) ctx.fill();
        else ctx.stroke();
      } else if (type === 'zigzag') {
        ctx.beginPath();
        ctx.moveTo(x, y + size * 0.75);
        ctx.lineTo(x + size / 2, y + size * 0.25);
        ctx.lineTo(x + size, y + size * 0.75);
        ctx.stroke();
      } else if (type === 'waves') {
        ctx.beginPath();
        ctx.moveTo(x, y + size / 2);
        ctx.bezierCurveTo(x + size * 0.25, y, x + size * 0.25, y, x + size / 2, y + size / 2);
        ctx.bezierCurveTo(x + size * 0.75, y + size, x + size * 0.75, y + size, x + size, y + size / 2);
        ctx.stroke();
      }
    }
  }
  if (type === 'grid') {
    for (let x = 0; x <= w; x += size) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += size) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }
  if (type === 'stripes') {
    for (let d = -h; d < w + h; d += size) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + h, h);
      ctx.stroke();
    }
  }
}

export default function GeneratorTool({ kind }: { kind: Kind }) {
  const [w, setW] = useState(kind === 'css-pattern' ? 400 : 1920);
  const [h, setH] = useState(kind === 'css-pattern' ? 400 : 1080);
  const [c1, setC1] = useState('#ff8000');
  const [c2, setC2] = useState('#151b17');
  const [c3, setC3] = useState('#ffd68b');
  const [c4, setC4] = useState('#ffffff');
  const [angle, setAngle] = useState(135);
  const [seed, setSeed] = useState(7);
  const [grain, setGrain] = useState(40);
  const [mono, setMono] = useState(true);
  const [type, setType] = useState('dots');
  const [size, setSize] = useState(32);
  const [weight, setWeight] = useState(2);
  const [mode, setMode] = useState<'linear' | 'radial' | 'conic'>('linear');

  const render = () => {
    const c = makeCanvas(w, h);
    const ctx = ctxOf(c);
    if (kind === 'background') {
      let g: CanvasGradient;
      const a = (angle * Math.PI) / 180;
      if (mode === 'radial') g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
      else if (mode === 'conic') g = ctx.createConicGradient(a, w / 2, h / 2);
      else {
        const len = Math.abs(w * Math.sin(a)) / 2 + Math.abs(h * Math.cos(a)) / 2;
        g = ctx.createLinearGradient(w / 2 - Math.sin(a) * len, h / 2 + Math.cos(a) * len, w / 2 + Math.sin(a) * len, h / 2 - Math.cos(a) * len);
      }
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (kind === 'mesh') {
      const rnd = mulberry32(seed);
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);
      const cols = [c1, c2, c3, c4];
      for (let i = 0; i < 9; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const r = Math.max(w, h) * (0.35 + rnd() * 0.3);
        const { r: cr, g: cg, b: cb } = hexToRgb(cols[i % cols.length]);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${cr},${cg},${cb},0.95)`);
        g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    } else if (kind === 'noise') {
      const rnd = mulberry32(seed);
      const base = hexToRgb(c1);
      const img = ctx.createImageData(w, h);
      const amt = (grain / 100) * 255;
      for (let i = 0; i < img.data.length; i += 4) {
        const n = (rnd() - 0.5) * amt;
        img.data[i] = base.r + (mono ? n : (rnd() - 0.5) * amt);
        img.data[i + 1] = base.g + (mono ? n : (rnd() - 0.5) * amt);
        img.data[i + 2] = base.b + (mono ? n : (rnd() - 0.5) * amt);
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    } else {
      drawPattern(ctx, w, h, type, size, c1, c2, weight);
    }
    return c;
  };
  const { out } = useRendered(render, [kind, w, h, c1, c2, c3, c4, angle, seed, grain, mono, type, size, weight, mode]);

  const css = useMemo(() => {
    if (kind === 'background')
      return mode === 'radial' ? `background: radial-gradient(circle, ${c1}, ${c2});` : mode === 'conic' ? `background: conic-gradient(from ${angle}deg, ${c1}, ${c2});` : `background: linear-gradient(${angle}deg, ${c1}, ${c2});`;
    if (kind === 'mesh')
      return `background-color: ${c1};\nbackground-image:\n  radial-gradient(at 20% 20%, ${c2} 0px, transparent 55%),\n  radial-gradient(at 80% 10%, ${c3} 0px, transparent 55%),\n  radial-gradient(at 70% 85%, ${c4} 0px, transparent 55%),\n  radial-gradient(at 10% 80%, ${c2} 0px, transparent 50%);`;
    if (kind === 'css-pattern') {
      const s = size;
      switch (type) {
        case 'dots': return `background-color: ${c2};\nbackground-image: radial-gradient(${c1} ${weight}px, transparent ${weight + 1}px);\nbackground-size: ${s}px ${s}px;`;
        case 'grid': return `background-color: ${c2};\nbackground-image: linear-gradient(${c1} ${weight}px, transparent ${weight}px), linear-gradient(90deg, ${c1} ${weight}px, transparent ${weight}px);\nbackground-size: ${s}px ${s}px;`;
        case 'stripes': return `background: repeating-linear-gradient(45deg, ${c1} 0, ${c1} ${weight}px, ${c2} ${weight}px, ${c2} ${s}px);`;
        case 'checks': return `background-color: ${c2};\nbackground-image: conic-gradient(${c1} 25%, transparent 25% 50%, ${c1} 50% 75%, transparent 75%);\nbackground-size: ${s}px ${s}px;`;
        case 'zigzag': return `background: linear-gradient(135deg, ${c1} 25%, transparent 25%) -${s / 2}px 0, linear-gradient(225deg, ${c1} 25%, transparent 25%) -${s / 2}px 0, linear-gradient(315deg, ${c1} 25%, transparent 25%), linear-gradient(45deg, ${c1} 25%, transparent 25%);\nbackground-size: ${s}px ${s}px;\nbackground-color: ${c2};`;
        case 'plus': return `background-color: ${c2};\nbackground-image: linear-gradient(${c1} ${weight}px, transparent ${weight}px), linear-gradient(90deg, ${c1} ${weight}px, transparent ${weight}px);\nbackground-size: ${s}px ${s}px;\nbackground-position: ${s / 2}px ${s / 2}px;`;
        default: return `background-color: ${c2};\nbackground-image: radial-gradient(circle at 50% 100%, transparent ${s / 3}px, ${c1} ${s / 3 + 1}px, ${c1} ${s / 2}px, transparent ${s / 2 + 1}px);\nbackground-size: ${s}px ${s / 2}px;`;
      }
    }
    return '';
  }, [kind, mode, c1, c2, c3, c4, angle, type, size, weight]);

  return (
    <div className="space-y-5">
      <Grid cols={3}>
        {kind !== 'css-pattern' && (
          <>
            <NumberField label="Width (px)" value={w} min={16} max={6000} onChange={setW} />
            <NumberField label="Height (px)" value={h} min={16} max={6000} onChange={setH} />
          </>
        )}
        <ColorField label={kind === 'pattern' || kind === 'css-pattern' ? 'Pattern color' : kind === 'noise' ? 'Base color' : 'Color 1'} value={c1} onChange={setC1} />
        {kind !== 'noise' && <ColorField label={kind === 'pattern' || kind === 'css-pattern' ? 'Background' : 'Color 2'} value={c2} onChange={setC2} />}
        {kind === 'mesh' && (
          <>
            <ColorField label="Color 3" value={c3} onChange={setC3} />
            <ColorField label="Color 4" value={c4} onChange={setC4} />
            <NumberField label="Seed (change for a new layout)" value={seed} min={1} max={99999} onChange={setSeed} />
          </>
        )}
        {kind === 'background' && (
          <>
            <SelectField label="Type" value={mode} onChange={setMode} options={[{ value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }, { value: 'conic', label: 'Conic' }]} />
            {mode !== 'radial' && <RangeField label="Angle" value={angle} min={0} max={360} unit="°" onChange={setAngle} />}
          </>
        )}
        {kind === 'noise' && (
          <>
            <RangeField label="Grain" value={grain} min={1} max={100} unit="%" onChange={setGrain} />
            <NumberField label="Seed" value={seed} min={1} max={99999} onChange={setSeed} />
            <label className="flex items-end gap-2 pb-2 text-xs font-bold">
              <input type="checkbox" checked={mono} onChange={(e) => setMono(e.target.checked)} className="size-4 accent-[var(--papaya)]" />
              Monochrome grain
            </label>
          </>
        )}
        {(kind === 'pattern' || kind === 'css-pattern') && (
          <>
            <SelectField label="Pattern" value={type} onChange={setType} options={kind === 'css-pattern' ? PATTERNS.filter((p) => ['dots', 'grid', 'stripes', 'checks', 'zigzag', 'plus', 'triangles'].includes(p.value)) : PATTERNS} />
            <NumberField label="Tile size (px)" value={size} min={6} max={200} onChange={setSize} />
            <NumberField label="Line or dot weight" value={weight} min={1} max={20} onChange={setWeight} />
          </>
        )}
      </Grid>
      {kind === 'css-pattern' ? (
        <div className="space-y-3">
          <div className="h-56 border border-[var(--line-soft)]" style={Object.fromEntries(css.split(/;\s*\n?/).filter(Boolean).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), l.slice(i + 1).trim()]; }))} />
          <textarea readOnly className="jk-textarea h-32 w-full" value={css} />
          <CopyButton text={css} label="Copy CSS" />
        </div>
      ) : (
        <>
          <PreviewCanvas source={out} />
          <div className="flex flex-wrap items-center gap-3">
            <DownloadButton onClick={() => out && saveCanvas(out, kind, 'image/png', 100)} label="Download PNG" />
            {css && <CopyButton text={css} label="Copy CSS version" />}
          </div>
          {css && <textarea readOnly className="jk-textarea h-24 w-full" value={css} />}
        </>
      )}
    </div>
  );
}
