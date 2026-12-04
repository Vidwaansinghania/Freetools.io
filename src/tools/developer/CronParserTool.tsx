import { useMemo, useState } from 'react';
import { describeCron, getNextCronRuns } from '../../lib/cron';
import { useI18n } from '../../i18n';

const PRESETS = [
  { expr: '*/5 * * * *', en: 'Every 5 min' },
  { expr: '0 * * * *', en: 'Hourly' },
  { expr: '0 9 * * 1-5', en: 'Weekdays 09:00' },
  { expr: '30 2 * * 0', en: 'Sundays 02:30' },
  { expr: '0 0 1 * *', en: 'Monthly 1st 00:00' },
];

export default function CronParserTool() {
  const { t } = useI18n();
  const [expr, setExpr] = useState('0 9 * * 1-5');

  const analysis = useMemo(() => {
    try {
      const runs = getNextCronRuns(expr, 10);
      const summary = describeCron(expr);
      return { ok: true as const, runs, summary };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [expr]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.expr}
            type="button"
            onClick={() => setExpr(p.expr)}
            className="jk-badge cursor-pointer hover:bg-[var(--yellow)] hover:text-[#111]"
          >
            <span>{p.en}</span>
            <code className="opacity-75">{p.expr}</code>
          </button>
        ))}
      </div>

      <div>
        <label className="jk-label mb-1.5 block">
          5-Field Cron Expression (min hour dom month dow)
        </label>
        <input
          type="text"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          className="jk-input font-mono text-base font-bold"
        />
      </div>

      {!analysis.ok ? (
        <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-3 font-mono text-xs text-[var(--danger)]">
          {analysis.error}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="jk-card-flat bg-[var(--paper-2)] p-4">
            <div className="jk-label">Human Summary</div>
            <div className="mt-1 text-base font-bold">{analysis.summary}</div>
          </div>

          <div className="space-y-2">
            <div className="jk-label">Next 10 Trigger Times (Local)</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {analysis.runs.map((d, idx) => (
                <div key={idx} className="jk-card-flat flex items-center justify-between px-3.5 py-2 font-mono text-xs">
                  <span className="font-bold text-[var(--ink-3)]">#{idx + 1}</span>
                  <span>{d.toLocaleString(t.meta.htmlLang)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
