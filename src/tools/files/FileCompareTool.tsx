import { useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { ErrorBox } from '../../components/ui';
import { formatBytes } from '../../lib/format';
import { computeLineDiff } from '../../lib/text-diff';
import { countDifferences, firstDifference, sha256Hex } from '../../lib/filetools';
import { ResultTable } from '../shared/TransformTool';

interface Loaded {
  name: string;
  bytes: Uint8Array;
  hash: string;
  type: string;
}

const hexAround = (b: Uint8Array, at: number) => {
  const start = Math.max(0, at - (at % 16) - 16);
  const lines: string[] = [];
  for (let o = start; o < Math.min(b.length, start + 48); o += 16) {
    const row = Array.from(b.slice(o, o + 16), (x, i) => (o + i === at ? `[${x.toString(16).padStart(2, '0')}]` : ` ${x.toString(16).padStart(2, '0')} `)).join('');
    lines.push(`${o.toString(16).padStart(8, '0')} ${row}`);
  }
  return lines.join('\n');
};

function textOf(b: Uint8Array): string | null {
  if (b.length > 2_000_000) return null;
  try {
    const t = new TextDecoder('utf-8', { fatal: true }).decode(b);
    return t.includes('\u0000') ? null : t;
  } catch {
    return null;
  }
}

export default function FileCompareTool() {
  const [a, setA] = useState<Loaded | null>(null);
  const [b, setB] = useState<Loaded | null>(null);
  const [error, setError] = useState('');

  const load = async (f: File | undefined, set: (l: Loaded) => void) => {
    if (!f) return;
    setError('');
    if (f.size > 1024 * 1024 * 1024) return setError('Files over 1 GB are too large to compare in the browser.');
    try {
      const buf = await f.arrayBuffer();
      set({ name: f.name, bytes: new Uint8Array(buf), hash: await sha256Hex(buf), type: f.type || 'unknown' });
    } catch {
      setError('That file could not be read.');
    }
  };

  const same = a && b ? a.hash === b.hash && a.bytes.length === b.bytes.length : false;
  const diffAt = a && b ? firstDifference(a.bytes, b.bytes) : -1;
  const ta = a && b ? textOf(a.bytes) : null;
  const tb = a && b ? textOf(b.bytes) : null;
  const lineDiff = ta !== null && tb !== null && !same ? computeLineDiff(ta, tb) : null;
  const changed = lineDiff?.filter((d) => d.type !== 'equal') ?? [];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2"><div className="jk-label">File A{a ? `: ${a.name}` : ''}</div><FileDropZone onFiles={(f) => load(f[0], setA)} hint="Choose the first file" /></div>
        <div className="space-y-2"><div className="jk-label">File B{b ? `: ${b.name}` : ''}</div><FileDropZone onFiles={(f) => load(f[0], setB)} hint="Choose the second file" /></div>
      </div>
      <ErrorBox message={error} />
      {a && b && (
        <div className="space-y-4">
          <div className={`border p-4 text-lg font-bold ${same ? 'border-[var(--success)] text-[var(--success)]' : 'border-[var(--danger)] text-[var(--danger)]'}`}>{same ? 'The files are identical, byte for byte.' : 'The files are different.'}</div>
          <ResultTable table={[['', 'File A', 'File B'], ['Name', a.name, b.name], ['Size', `${formatBytes(a.bytes.length)} (${a.bytes.length.toLocaleString()} bytes)`, `${formatBytes(b.bytes.length)} (${b.bytes.length.toLocaleString()} bytes)`], ['Type', a.type, b.type], ['SHA-256', a.hash, b.hash]]} />
          {!same && (
            <>
              <div className="text-sm">First difference at byte <span className="font-mono font-bold">{diffAt.toLocaleString()}</span> (offset 0x{diffAt.toString(16)}). {countDifferences(a.bytes, b.bytes).toLocaleString()} bytes differ in total{a.bytes.length !== b.bytes.length ? `, including ${Math.abs(a.bytes.length - b.bytes.length).toLocaleString()} bytes of length difference` : ''}.</div>
              <div className="grid gap-3 md:grid-cols-2">
                <div><div className="jk-label mb-1">Around the difference in A</div><pre className="overflow-auto border border-[var(--line-soft)] bg-[var(--paper-2)] p-2 font-mono text-xs">{hexAround(a.bytes, diffAt)}</pre></div>
                <div><div className="jk-label mb-1">Around the difference in B</div><pre className="overflow-auto border border-[var(--line-soft)] bg-[var(--paper-2)] p-2 font-mono text-xs">{hexAround(b.bytes, diffAt)}</pre></div>
              </div>
            </>
          )}
          {lineDiff && changed.length > 0 && (
            <div>
              <div className="jk-label mb-1">Text changes ({changed.filter((d) => d.type === 'add').length} lines added, {changed.filter((d) => d.type === 'remove').length} removed)</div>
              <pre className="max-h-96 overflow-auto border border-[var(--line-soft)] bg-[var(--paper-2)] p-2 font-mono text-xs">{lineDiff.filter((d) => d.type !== 'equal').slice(0, 400).map((d) => `${d.type === 'add' ? '+' : '-'} ${d.text}`).join('\n')}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
