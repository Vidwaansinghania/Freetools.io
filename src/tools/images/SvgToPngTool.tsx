import { useState } from 'react';
import { Download } from 'lucide-react';
import { downloadBlob } from '../../lib/format';
import { useI18n } from '../../i18n';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 24 24">
  <rect x="1" y="1" width="22" height="22" rx="3" fill="#111"/>
  <rect x="3" y="3" width="8" height="8" rx="1" fill="#ffd84d"/>
  <rect x="13" y="3" width="8" height="8" rx="1" fill="#4d6fff"/>
  <rect x="3" y="13" width="8" height="8" rx="1" fill="#ff6b5e"/>
  <rect x="13" y="13" width="8" height="8" rx="1" fill="#b8f34a"/>
</svg>`;

export default function SvgToPngTool() {
  const { t } = useI18n();
  const [svgCode, setSvgCode] = useState(SAMPLE_SVG);
  const [size, setSize] = useState(512);
  const [bg, setBg] = useState<'transparent' | '#ffffff' | '#111111'>('transparent');
  const [error, setError] = useState('');

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgCode)}`;

  const exportPng = () => {
    setError('');
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      if (bg !== 'transparent') {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, size, size);
      }
      ctx.drawImage(img, 0, 0, size, size);
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, `svg-export-${size}px.png`);
      }, 'image/png');
    };
    img.onerror = () => setError('Invalid SVG markup');
    img.src = svgDataUrl;
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="jk-label">SVG Source</label>
          <button type="button" onClick={() => setSvgCode(SAMPLE_SVG)} className="jk-btn text-xs">
            {t.common.sample}
          </button>
        </div>
        <textarea
          rows={12}
          value={svgCode}
          onChange={(e) => setSvgCode(e.target.value)}
          className="jk-textarea"
        />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="jk-label mb-1 block">Export Size (px)</label>
            <select value={size} onChange={(e) => setSize(Number(e.target.value))} className="jk-select">
              <option value={256}>256 × 256</option>
              <option value={512}>512 × 512</option>
              <option value={1024}>1024 × 1024</option>
              <option value={2048}>2048 × 2048</option>
            </select>
          </div>
          <div>
            <label className="jk-label mb-1 block">Background</label>
            <select value={bg} onChange={(e) => setBg(e.target.value as typeof bg)} className="jk-select">
              <option value="transparent">Transparent</option>
              <option value="#ffffff">White</option>
              <option value="#111111">Black</option>
            </select>
          </div>
        </div>
        {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
        <button type="button" onClick={exportPng} className="jk-btn jk-btn-primary w-full">
          <Download className="size-4" />
          <span>{`Export ${size}px PNG`}</span>
        </button>
      </div>

      <div className="jk-card-flat flex min-h-72 flex-col items-center justify-center bg-[var(--paper-2)] p-6">
        <img
          src={svgDataUrl}
          alt="SVG preview"
          className="max-h-72 max-w-full rounded border border-[var(--ink)] object-contain p-2"
          style={{ background: bg === 'transparent' ? 'repeating-conic-gradient(#d8d2c6 0% 25%, #fffdf8 0% 50%) 50% / 16px 16px' : bg }}
        />
      </div>
    </div>
  );
}
