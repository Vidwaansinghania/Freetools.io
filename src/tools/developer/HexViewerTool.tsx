import { useMemo, useState } from 'react';
import { FileDropZone } from '../../components/FileDropZone';
import { CopyButton } from '../../components/CopyButton';
import { formatBytes } from '../../lib/format';

function dump(bytes: Uint8Array, start: number, length: number): string {
  const end = Math.min(bytes.length, start + length);
  const out: string[] = [];
  for (let off = start - (start % 16); off < end; off += 16) {
    const hex: string[] = [];
    let ascii = '';
    for (let i = 0; i < 16; i++) {
      const at = off + i;
      if (at >= start && at < end) {
        const b = bytes[at];
        hex.push(b.toString(16).padStart(2, '0'));
        ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
      } else {
        hex.push('  ');
        ascii += ' ';
      }
    }
    out.push(`${off.toString(16).padStart(8, '0')}  ${hex.slice(0, 8).join(' ')}  ${hex.slice(8).join(' ')}  |${ascii}|`);
  }
  return out.join('\n');
}

export default function HexViewerTool() {
  const [text, setText] = useState('Hello, Freetools!\nSecond line with é and 😀.');
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [start, setStart] = useState(0);
  const [len, setLen] = useState(4096);

  const bytes = useMemo(() => file?.bytes ?? new TextEncoder().encode(text), [file, text]);
  const out = useMemo(() => dump(bytes, Math.min(start, Math.max(0, bytes.length - 1)), len), [bytes, start, len]);

  const onFiles = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
    setStart(0);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <FileDropZone onFiles={onFiles} hint="Drop any file to see its bytes, or type text below" />
        <div className="space-y-1.5">
          <label className="jk-label">{file ? `Showing ${file.name}` : 'Or type text (shown as UTF-8)'}</label>
          <textarea rows={5} value={text} onChange={(e) => { setFile(null); setText(e.target.value); }} className="jk-textarea font-mono text-sm" spellCheck={false} />
          {file && <button type="button" className="jk-btn px-2.5 py-1 text-xs" onClick={() => setFile(null)}>Use the typed text instead</button>}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block"><span className="jk-label mb-1.5 block">Start at byte</span><input type="number" min={0} className="jk-input w-36 font-mono" value={start} onChange={(e) => setStart(Math.max(0, Number(e.target.value) || 0))} /></label>
        <label className="block"><span className="jk-label mb-1.5 block">Bytes to show</span>
          <select className="jk-select w-36" value={len} onChange={(e) => setLen(Number(e.target.value))}>{[256, 1024, 4096, 16384, 65536].map((n) => <option key={n} value={n}>{n.toLocaleString()}</option>)}</select></label>
        <div className="flex gap-2">
          <button type="button" className="jk-btn" disabled={start === 0} onClick={() => setStart(Math.max(0, start - len))}>Previous</button>
          <button type="button" className="jk-btn" disabled={start + len >= bytes.length} onClick={() => setStart(start + len)}>Next</button>
          <CopyButton text={out} />
        </div>
        <div className="text-xs text-[var(--ink-3)]">{bytes.length.toLocaleString()} bytes ({formatBytes(bytes.length)})</div>
      </div>
      <pre className="max-h-[520px] overflow-auto border border-[var(--line-soft)] bg-[var(--paper-2)] p-3 font-mono text-xs leading-5">{out || 'Nothing to show.'}</pre>
    </div>
  );
}
