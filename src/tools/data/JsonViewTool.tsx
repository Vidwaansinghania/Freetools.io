import { useMemo, useState } from 'react';
import { ErrorBox } from '../../components/ui';
import { CopyButton } from '../../components/CopyButton';

type J = unknown;
const isObj = (v: J): v is Record<string, J> => typeof v === 'object' && v !== null && !Array.isArray(v);

const SAMPLE = '{"name":"Freetools","version":2,"public":true,"owner":null,"tags":["a","b"],"stats":{"tools":300,"categories":10},"items":[{"id":1,"price":9.5},{"id":2,"price":3}]}';

function preview(v: J): string {
  if (Array.isArray(v)) return `Array(${v.length})`;
  if (isObj(v)) return `{${Object.keys(v).length}}`;
  return '';
}

function Leaf({ v }: { v: J }) {
  if (typeof v === 'string') return <span className="text-[var(--accent)]">"{v}"</span>;
  if (typeof v === 'number') return <span className="text-[var(--ink)]">{String(v)}</span>;
  if (typeof v === 'boolean') return <span className="font-bold">{String(v)}</span>;
  return <span className="text-[var(--ink-3)]">null</span>;
}

function Node({ k, v, path, open, filter, depth }: { k: string; v: J; path: string; open: boolean; filter: string; depth: number }) {
  const branch = Array.isArray(v) || isObj(v);
  const [isOpen, setOpen] = useState(open || depth < 2);
  const entries: [string, J][] = Array.isArray(v) ? v.map((x, i) => [String(i), x]) : isObj(v) ? Object.entries(v) : [];
  const match = filter && (k.toLowerCase().includes(filter) || (!branch && String(v).toLowerCase().includes(filter)));
  return (
    <li className="py-0.5">
      <div className={`flex flex-wrap items-baseline gap-1.5 ${match ? 'bg-[var(--accent)]/20' : ''}`}>
        {branch ? (
          <button type="button" onClick={() => setOpen(!isOpen)} aria-expanded={isOpen} className="w-4 text-left font-mono text-xs">{isOpen ? '▾' : '▸'}</button>
        ) : (
          <span className="w-4" />
        )}
        <span className="font-mono text-sm font-bold">{k}</span>
        <span className="text-[var(--ink-3)]">:</span>
        {branch ? <span className="font-mono text-xs text-[var(--ink-3)]">{preview(v)}</span> : <span className="font-mono text-sm break-all"><Leaf v={v} /></span>}
        <button type="button" className="ml-1 text-[10px] text-[var(--ink-3)] underline" title={path} onClick={() => void navigator.clipboard?.writeText(path)}>path</button>
      </div>
      {branch && isOpen && (
        <ul className="ml-4 border-l border-[var(--line-soft)] pl-3">
          {entries.map(([ck, cv]) => (
            <Node key={ck} k={ck} v={cv} path={Array.isArray(v) ? `${path}[${ck}]` : /^[A-Za-z_]\w*$/.test(ck) ? `${path}.${ck}` : `${path}['${ck}']`} open={open} filter={filter} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function JsonViewTool() {
  const [text, setText] = useState(SAMPLE);
  const [filter, setFilter] = useState('');
  const [all, setAll] = useState(0);
  const parsed = useMemo(() => {
    try {
      return { data: JSON.parse(text) as J, error: '' };
    } catch (e) {
      return { data: undefined as J, error: e instanceof Error ? e.message : 'Invalid JSON' };
    }
  }, [text]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-2">
        <div className="flex items-center justify-between"><label className="jk-label">JSON</label><div className="flex gap-2"><button type="button" className="jk-btn px-2.5 py-1 text-xs" onClick={() => setText(SAMPLE)}>Sample</button><button type="button" className="jk-btn px-2.5 py-1 text-xs" onClick={() => setText('')}>Clear</button></div></div>
        <textarea rows={18} value={text} onChange={(e) => setText(e.target.value)} className="jk-textarea font-mono text-sm" spellCheck={false} />
        <ErrorBox message={text.trim() ? parsed.error : ''} />
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input className="jk-input flex-1" placeholder="Search keys and values…" value={filter} onChange={(e) => setFilter(e.target.value.toLowerCase())} aria-label="Search the tree" />
          <button type="button" className="jk-btn px-2.5 py-1 text-xs" onClick={() => setAll((n) => n + 1)}>Expand all</button>
          <button type="button" className="jk-btn px-2.5 py-1 text-xs" onClick={() => setAll((n) => n - 1)}>Collapse</button>
          <CopyButton text={parsed.data === undefined ? '' : JSON.stringify(parsed.data, null, 2)} label="Copy pretty" className="px-2.5 py-1 text-xs" />
        </div>
        <div className="max-h-[520px] overflow-auto border border-[var(--line-soft)] p-3">
          {parsed.data !== undefined ? (
            <ul key={all}>
              <Node k="$" v={parsed.data} path="$" open={all > 0} filter={filter} depth={all > 0 ? 0 : 0} />
            </ul>
          ) : (
            <p className="text-sm text-[var(--ink-3)]">Paste valid JSON to see the tree.</p>
          )}
        </div>
      </div>
    </div>
  );
}
