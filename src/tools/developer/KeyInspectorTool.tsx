import { useState, type KeyboardEvent } from 'react';
import { CopyButton } from '../../components/CopyButton';

interface Hit {
  key: string;
  code: string;
  keyCode: number;
  location: string;
  mods: string;
  repeat: boolean;
  type: string;
}

const LOC = ['Standard', 'Left', 'Right', 'Numpad'];

export default function KeyInspectorTool() {
  const [hit, setHit] = useState<Hit | null>(null);
  const [history, setHistory] = useState<Hit[]>([]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'F5' && !(e.ctrlKey && /^[rRlL]$/.test(e.key))) e.preventDefault();
    const h: Hit = {
      key: e.key,
      code: e.code,
      keyCode: e.keyCode,
      location: LOC[e.location] ?? String(e.location),
      mods: [e.ctrlKey && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt', e.metaKey && 'Meta'].filter(Boolean).join(' + ') || 'none',
      repeat: e.repeat,
      type: e.type,
    };
    setHit(h);
    if (e.type === 'keydown' && !e.repeat) setHistory((o) => [h, ...o].slice(0, 12));
  };

  const rows: [string, string][] = hit
    ? [
        ['event.key', hit.key === ' ' ? '" " (space)' : hit.key],
        ['event.code', hit.code],
        ['event.keyCode (deprecated)', String(hit.keyCode)],
        ['event.location', hit.location],
        ['Modifiers', hit.mods],
        ['Repeating', hit.repeat ? 'Yes' : 'No'],
        ['Last event', hit.type],
      ]
    : [];

  return (
    <div className="space-y-5">
      <div
        tabIndex={0}
        role="textbox"
        aria-label="Press any key here"
        onKeyDown={onKey}
        onKeyUp={onKey}
        className="flex min-h-48 cursor-text items-center justify-center border-2 border-dashed border-[var(--line-mid)] p-6 text-center outline-none focus:border-[var(--accent)]"
      >
        {hit ? (
          <div>
            <div className="font-mono text-6xl font-bold">{hit.key === ' ' ? 'Space' : hit.key}</div>
            <div className="mt-2 font-mono text-sm text-[var(--ink-3)]">{hit.code}</div>
          </div>
        ) : (
          <div className="text-[var(--ink-3)]">Click here, then press any key.</div>
        )}
      </div>
      {rows.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(([k, v]) => (
            <div key={k} className="jk-card-flat flex items-center justify-between gap-3 p-3">
              <div className="min-w-0"><div className="jk-label">{k}</div><div className="mt-1 font-mono text-sm font-bold break-all">{v}</div></div>
              <CopyButton text={v} className="shrink-0 px-2.5 py-1 text-xs" />
            </div>
          ))}
        </div>
      )}
      {history.length > 0 && (
        <div>
          <div className="jk-label mb-2">Recent keys</div>
          <div className="flex flex-wrap gap-2">{history.map((h, i) => <span key={i} className="jk-badge font-mono">{h.key === ' ' ? 'Space' : h.key} · {h.code}</span>)}</div>
        </div>
      )}
    </div>
  );
}
