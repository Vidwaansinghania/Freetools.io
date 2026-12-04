import { useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { ColorField, DownloadButton, Grid, NumberField, PreviewCanvas, TextField, saveCanvas, useRendered } from '../../components/ui';
import { ctxOf, makeCanvas } from '../../lib/imageio';
import { downloadText } from '../../lib/format';

export default function PlaceholderTool() {
  const [w, setW] = useState(800);
  const [h, setH] = useState(450);
  const [bg, setBg] = useState('#c9c9c9');
  const [fg, setFg] = useState('#111111');
  const [text, setText] = useState('');
  const [cross, setCross] = useState(true);

  const label = text || `${w} × ${h}`;
  const draw = () => {
    const c = makeCanvas(w, h);
    const ctx = ctxOf(c);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (cross) {
      ctx.strokeStyle = fg;
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = Math.max(1, Math.min(w, h) / 200);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = fg;
    ctx.font = `bold ${Math.max(10, Math.round(Math.min(w / (label.length * 0.6), h / 3)))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2);
    return c;
  };
  const { out } = useRendered(draw, [w, h, bg, fg, text, cross]);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${bg}"/>${cross ? `<path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="${fg}" stroke-opacity=".18" stroke-width="${Math.max(1, Math.min(w, h) / 200)}"/>` : ''}<text x="50%" y="50%" font-family="sans-serif" font-weight="bold" font-size="${Math.max(10, Math.round(Math.min(w / (label.length * 0.6), h / 3)))}" fill="${fg}" text-anchor="middle" dominant-baseline="central">${label.replace(/[<&>]/g, '')}</text></svg>`;

  return (
    <div className="space-y-5">
      <Grid cols={3}>
        <NumberField label="Width (px)" value={w} min={16} max={4000} onChange={setW} />
        <NumberField label="Height (px)" value={h} min={16} max={4000} onChange={setH} />
        <TextField label="Label (empty shows the size)" value={text} onChange={setText} />
        <ColorField label="Background" value={bg} onChange={setBg} />
        <ColorField label="Text color" value={fg} onChange={setFg} />
        <label className="flex items-end gap-2 pb-2 text-xs font-bold">
          <input type="checkbox" checked={cross} onChange={(e) => setCross(e.target.checked)} className="size-4 accent-[var(--papaya)]" />
          Draw crossed lines
        </label>
      </Grid>
      <PreviewCanvas source={out} />
      <div className="flex flex-wrap gap-3">
        <DownloadButton onClick={() => out && saveCanvas(out, `placeholder-${w}x${h}`, 'image/png', 100)} label="Download PNG" />
        <DownloadButton onClick={() => downloadText(svg, `placeholder-${w}x${h}.svg`, 'image/svg+xml')} primary={false} label="Download SVG" />
        <CopyButton text={svg} label="Copy SVG code" />
      </div>
    </div>
  );
}
