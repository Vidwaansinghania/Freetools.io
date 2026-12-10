import { useMemo, useState } from 'react';

const PRESETS = [
  { labelEn: 'Email', pattern: '[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}', flags: 'g' },
  { labelEn: 'IPv4', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', flags: 'g' },
  { labelEn: 'URL', pattern: 'https?:\\/\\/[^\\s]+', flags: 'g' },
  { labelEn: 'Hex Color', pattern: '#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b', flags: 'g' },
];

export default function RegexTesterTool() {
  
  const [pattern, setPattern] = useState('([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
  const [flags, setFlags] = useState('g');
  const [testText, setTestText] = useState(
    'Contact support@example.com or dev@example.com for feedback.\nIP: 192.168.1.42  Color: #ffd84d',
  );
  const [replacement, setReplacement] = useState('$1 [at] $2');

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : prev + f));
  };

  const result = useMemo(() => {
    if (!pattern) return { ok: true as const, matches: [], replaced: testText };
    try {
      const effectiveFlags = flags.includes('g') ? flags : `${flags}g`;
      const rx = new RegExp(pattern, effectiveFlags);
      const matches: Array<{ index: number; value: string; groups: string[] }> = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = rx.exec(testText)) !== null && guard < 500) {
        guard++;
        matches.push({ index: m.index, value: m[0], groups: m.slice(1) });
        if (m[0] === '') rx.lastIndex++;
        if (!flags.includes('g')) break;
      }
      const replaceRx = new RegExp(pattern, flags);
      const replaced = testText.replace(replaceRx, replacement);
      return { ok: true as const, matches, replaced };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [pattern, flags, testText, replacement]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.labelEn}
            type="button"
            onClick={() => {
              setPattern(p.pattern);
              setFlags(p.flags);
            }}
            className="jk-badge cursor-pointer hover:bg-[var(--yellow)] hover:text-[#111]"
          >
            {p.labelEn}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-1 items-center rounded-md border border-[var(--line-mid)] bg-[var(--field)] px-3 transition-colors duration-300 focus-within:border-[var(--accent)]">
          <span className="font-mono text-sm font-bold text-[var(--ink-3)]">/</span>
          <input
            type="text"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            className="w-full bg-transparent px-1.5 py-2 font-mono text-sm outline-none"
          />
          <span className="font-mono text-sm font-bold text-[var(--ink-3)]">/{flags}</span>
        </div>

        <div className="flex gap-1">
          {['g', 'i', 'm', 's', 'u'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => toggleFlag(f)}
              className={`jk-btn px-2.5 py-1.5 font-mono text-xs ${flags.includes(f) ? 'jk-btn-primary' : ''}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {!result.ok && (
        <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-3 font-mono text-xs text-[var(--danger)]">
          {result.error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label className="jk-label">Test Text</label>
          <textarea
            rows={7}
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            className="jk-textarea"
          />
        </div>

        <div className="space-y-1.5">
          <label className="jk-label">Replace Template & Preview</label>
          <input
            type="text"
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
            className="jk-input font-mono"
          />
          <textarea rows={4} readOnly value={result.ok ? result.replaced : ''} className="jk-textarea" />
        </div>
      </div>

      {result.ok && (
        <div className="space-y-2">
          <div className="jk-label">
            {`Matches (${result.matches.length})`}
          </div>
          {result.matches.length === 0 ? (
            <div className="text-xs text-[var(--ink-3)]">No matches</div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[var(--ink)]">
              <table className="w-full text-left font-mono text-xs">
                <thead className="jk-nav bg-[var(--paper-2)]">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Index</th>
                    <th className="px-3 py-2">Match</th>
                    <th className="px-3 py-2">Groups</th>
                  </tr>
                </thead>
                <tbody>
                  {result.matches.map((m, idx) => (
                    <tr key={idx} className="border-t border-[var(--line-soft)]">
                      <td className="px-3 py-1.5">{idx + 1}</td>
                      <td className="px-3 py-1.5">{m.index}</td>
                      <td className="px-3 py-1.5 font-bold">{m.value}</td>
                      <td className="px-3 py-1.5">{m.groups.length > 0 ? m.groups.join(' | ') : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
