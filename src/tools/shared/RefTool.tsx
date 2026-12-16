import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { ErrorBox, InfoBox } from '../../components/ui';
import { REFS } from '../../lib/specs';

export default function RefTool({ id }: { id: string }) {
  const spec = REFS[id];
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    if (!spec) return [];
    const needle = q.trim().toLowerCase();
    return needle ? spec.rows.filter((r) => r.some((c) => c.toLowerCase().includes(needle))) : spec.rows;
  }, [spec, q]);

  if (!spec) return <ErrorBox message={`Unknown reference: ${id}`} />;
  const copyCol = spec.copyCol;

  return (
    <div className="space-y-4">
      <input className="jk-input" placeholder="Filter this table…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter" />
      {spec.note && <InfoBox>{spec.note}</InfoBox>}
      <div className="max-h-[560px] overflow-auto border border-[var(--line-soft)]">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 bg-[var(--paper-2)]">
            <tr>
              {spec.columns.map((c) => (
                <th key={c} className="border-b border-[var(--line-soft)] px-3 py-2 text-xs font-bold whitespace-nowrap uppercase">
                  {c}
                </th>
              ))}
              {copyCol !== undefined && <th className="w-24 border-b border-[var(--line-soft)]" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="odd:bg-[var(--paper-2)]/40">
                {r.map((c, ci) => (
                  <td key={ci} className={`px-3 py-1.5 align-top ${ci === (copyCol ?? 0) ? 'font-mono text-xs break-all' : ''}`}>
                    {c}
                  </td>
                ))}
                {copyCol !== undefined && (
                  <td className="px-2 py-1 text-right">
                    <CopyButton text={r[copyCol]} className="px-2 py-0.5 text-[11px]" />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <div className="p-6 text-center text-sm text-[var(--ink-3)]">Nothing matches.</div>}
      </div>
      <div className="text-xs text-[var(--ink-3)]">{rows.length} of {spec.rows.length} rows</div>
    </div>
  );
}
