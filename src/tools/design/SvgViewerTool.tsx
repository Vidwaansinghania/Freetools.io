import { useMemo, useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { ErrorBox } from '../../components/ui';
import { downloadText } from '../../lib/format';

const SAMPLE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" width="240" height="160"><rect width="120" height="80" rx="10" fill="#1f2937"/><circle cx="40" cy="40" r="22" fill="#ff4d4d"/><path d="M70 52l14-24 14 24z" fill="#fff"/></svg>';

export default function SvgViewerTool() {
  const [code, setCode] = useState(SAMPLE);
  const [bg, setBg] = useState<'check' | 'white' | 'dark'>('check');
  const [zoom, setZoom] = useState(100);

  const check = useMemo(() => {
    const doc = new DOMParser().parseFromString(code, 'image/svg+xml');
    const e = doc.querySelector('parsererror');
    if (e || doc.documentElement.tagName.toLowerCase() !== 'svg') return { error: code.trim() ? 'That does not parse as an SVG document.' : '', url: '' };
    return { error: '', url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(code)}` };
  }, [code]);

  const onFiles = async (files: File[]) => {
    if (files[0]) setCode(await files[0].text());
  };

  const style = bg === 'check' ? { backgroundImage: 'repeating-conic-gradient(#8884 0% 25%, transparent 0% 50%)', backgroundSize: '20px 20px' } : { background: bg === 'white' ? '#fff' : '#111' };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3">
        <FileDropZone accept=".svg,image/svg+xml" onFiles={onFiles} hint="Drop an .svg file, or paste the code below" />
        <textarea rows={14} value={code} onChange={(e) => setCode(e.target.value)} className="jk-textarea font-mono text-sm" spellCheck={false} aria-label="SVG code" />
        <ErrorBox message={check.error} />
      </div>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <select className="jk-select w-40" value={bg} onChange={(e) => setBg(e.target.value as 'check' | 'white' | 'dark')} aria-label="Background"><option value="check">Transparent grid</option><option value="white">White</option><option value="dark">Dark</option></select>
          <label className="flex items-center gap-2 text-xs font-bold">Zoom {zoom}%<input type="range" min={25} max={400} step={25} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="accent-[var(--papaya)]" /></label>
          <button type="button" className="jk-btn" disabled={!check.url} onClick={() => downloadText(code, 'image.svg', 'image/svg+xml')}>Download SVG</button>
        </div>
        <div className="flex min-h-72 items-center justify-center overflow-auto border border-[var(--line-soft)] p-4" style={style}>
          {check.url ? <img src={check.url} alt="SVG preview" style={{ width: `${zoom}%`, maxWidth: zoom <= 100 ? '100%' : 'none' }} /> : <span className="text-sm text-[var(--ink-3)]">Nothing to show yet.</span>}
        </div>
      </div>
    </div>
  );
}
