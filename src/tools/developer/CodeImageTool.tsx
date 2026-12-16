import { useEffect, useRef, useState } from 'react';
import { downloadBlob } from '../../lib/format';

const SAMPLE = `// Freetools.io
function greet(name: string) {
  const message = \`Hello, \${name}!\`;
  console.log(message); // 42
  return message.length;
}

greet("world");`;

interface Theme { bg: string[]; panel: string; fg: string; dim: string; kw: string; str: string; num: string; com: string; fn: string }
const THEMES: Record<string, Theme> = {
  midnight: { bg: ['#1e1b4b', '#4c1d95'], panel: '#0f172a', fg: '#e2e8f0', dim: '#64748b', kw: '#c084fc', str: '#86efac', num: '#fbbf24', com: '#64748b', fn: '#7dd3fc' },
  sunset: { bg: ['#f97316', '#db2777'], panel: '#1c1917', fg: '#fafaf9', dim: '#78716c', kw: '#fb923c', str: '#a3e635', num: '#fde047', com: '#78716c', fn: '#67e8f9' },
  ocean: { bg: ['#0ea5e9', '#2563eb'], panel: '#0b1220', fg: '#e5eefc', dim: '#5b6b86', kw: '#60a5fa', str: '#34d399', num: '#fcd34d', com: '#5b6b86', fn: '#c4b5fd' },
  lime: { bg: ['#cedc00', '#8aa100'], panel: '#10130a', fg: '#f4f6e8', dim: '#6b7355', kw: '#cedc00', str: '#9be7c4', num: '#ffd166', com: '#6b7355', fn: '#8ecae6' },
  paper: { bg: ['#f1f5f9', '#e2e8f0'], panel: '#ffffff', fg: '#0f172a', dim: '#94a3b8', kw: '#7c3aed', str: '#15803d', num: '#b45309', com: '#94a3b8', fn: '#0369a1' },
};

const KW = new Set('abstract as async await break case catch class const continue debugger default delete do else enum export extends false finally for from function get if implements import in instanceof interface let new null of private protected public return set static super switch this throw true try type typeof undefined var void while with yield def elif lambda None True False pass raise print and or not is fn mut impl pub struct use mod match loop select where join insert update delete create table values into package func go defer range chan'.split(' '));

type Tok = { t: string; c: keyof Theme };

function tokenize(line: string, th: Theme): { t: string; color: string }[] {
  const out: { t: string; color: string }[] = [];
  const re = /(\/\/.*|#.*|--.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m[1]) out.push({ t: m[1], color: th.com });
    else if (m[2]) out.push({ t: m[2], color: th.str });
    else if (m[3]) out.push({ t: m[3], color: th.num });
    else if (m[4]) out.push({ t: m[4], color: KW.has(m[4]) ? th.kw : th.fn });
    else if (m[5]) out.push({ t: m[5], color: KW.has(m[5]) ? th.kw : th.fg });
    else out.push({ t: m[0], color: th.fg });
  }
  return out;
}
export type { Tok };

export default function CodeImageTool() {
  const [code, setCode] = useState(SAMPLE);
  const [theme, setTheme] = useState('midnight');
  const [size, setSize] = useState(16);
  const [pad, setPad] = useState(48);
  const [chrome, setChrome] = useState(true);
  const [nums, setNums] = useState(false);
  const [title, setTitle] = useState('example.ts');
  const [scale, setScale] = useState(2);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const th = THEMES[theme];
    const font = `${size}px ui-monospace, "Cascadia Code", Consolas, Menlo, monospace`;
    const ctx0 = document.createElement('canvas').getContext('2d')!;
    ctx0.font = font;
    const ls = code.replace(/\t/g, '  ').split('\n');
    const cw = ctx0.measureText('M').width;
    const lh = Math.round(size * 1.6);
    const gutter = nums ? Math.ceil(String(ls.length).length * cw) + 20 : 0;
    const maxCols = Math.max(...ls.map((l) => l.length), 10);
    const innerW = Math.ceil(maxCols * cw) + 40 + gutter;
    const head = chrome ? 40 : 0;
    const innerH = ls.length * lh + 36 + head;
    const W = innerW + pad * 2;
    const H = innerH + pad * 2;
    c.width = W * scale;
    c.height = H * scale;
    const g = c.getContext('2d')!;
    g.scale(scale, scale);
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, th.bg[0]);
    grad.addColorStop(1, th.bg[1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.save();
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = 30;
    g.shadowOffsetY = 12;
    g.fillStyle = th.panel;
    const r = 12;
    g.beginPath();
    g.roundRect(pad, pad, innerW, innerH, r);
    g.fill();
    g.restore();
    if (chrome) {
      ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((col, i) => {
        g.fillStyle = col;
        g.beginPath();
        g.arc(pad + 22 + i * 22, pad + 20, 6, 0, Math.PI * 2);
        g.fill();
      });
      g.fillStyle = th.dim;
      g.font = `13px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.fillText(title, pad + innerW / 2, pad + 24);
      g.textAlign = 'left';
    }
    g.font = font;
    g.textBaseline = 'alphabetic';
    ls.forEach((l, i) => {
      const y = pad + head + 28 + i * lh;
      if (nums) {
        g.fillStyle = th.dim;
        g.textAlign = 'right';
        g.fillText(String(i + 1), pad + 20 + gutter - 20, y);
        g.textAlign = 'left';
      }
      let x = pad + 20 + gutter;
      for (const tk of tokenize(l, th)) {
        g.fillStyle = tk.color;
        g.fillText(tk.t, x, y);
        x += tk.t.length * cw;
      }
    });
  }, [code, theme, size, pad, chrome, nums, title, scale]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="space-y-3">
        <label className="jk-label block">Code</label>
        <textarea rows={12} value={code} onChange={(e) => setCode(e.target.value)} className="jk-textarea font-mono text-sm" spellCheck={false} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="jk-label mb-1.5 block">Theme</span><select className="jk-select" value={theme} onChange={(e) => setTheme(e.target.value)}>{Object.keys(THEMES).map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="block"><span className="jk-label mb-1.5 block">File name</span><input className="jk-input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Font size: {size}px</span><input type="range" min={11} max={28} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full accent-[var(--papaya)]" /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Padding: {pad}px</span><input type="range" min={16} max={120} value={pad} onChange={(e) => setPad(Number(e.target.value))} className="w-full accent-[var(--papaya)]" /></label>
          <label className="block"><span className="jk-label mb-1.5 block">Export size</span><select className="jk-select" value={scale} onChange={(e) => setScale(Number(e.target.value))}><option value={1}>1x</option><option value={2}>2x</option><option value={3}>3x</option></select></label>
        </div>
        <div className="flex gap-5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={chrome} onChange={(e) => setChrome(e.target.checked)} className="size-4 accent-[var(--papaya)]" /> Window bar</label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold"><input type="checkbox" checked={nums} onChange={(e) => setNums(e.target.checked)} className="size-4 accent-[var(--papaya)]" /> Line numbers</label>
        </div>
      </div>
      <div className="space-y-3">
        <div className="overflow-auto border border-[var(--line-soft)] bg-[var(--paper-2)] p-2"><canvas ref={canvas} className="block max-w-full" style={{ width: 'auto', height: 'auto', maxWidth: '100%' }} aria-label="Code image preview" role="img" /></div>
        <button type="button" className="jk-btn jk-btn-primary" onClick={() => canvas.current?.toBlob((b) => b && downloadBlob(b, 'code.png'), 'image/png')}>Download PNG</button>
        <p className="text-xs text-[var(--ink-3)]">Colors are applied by simple rules (strings, numbers, comments, common keywords), not a full parser for each language.</p>
      </div>
    </div>
  );
}
