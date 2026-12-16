import { useEffect, useRef, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { ErrorBox, InfoBox } from '../../components/ui';
import { CALCS } from '../../lib/specs';
import type { CalcResult } from '../../lib/specs/types';
import { SpecFields, useSpecForm } from './SpecFields';
import { ResultTable, tableToTsv } from './TransformTool';

export default function CalcTool({ id }: { id: string }) {
  const spec = CALCS[id];
  const form = useSpecForm(spec?.fields);
  const [tick, setTick] = useState(0);
  const [res, setRes] = useState<CalcResult>({});
  const run = useRef(0);

  useEffect(() => {
    if (!spec) return;
    const my = ++run.current;
    let alive = true;
    (async () => {
      try {
        const r = await spec.run(form.values);
        if (alive && my === run.current) setRes(r);
      } catch (e) {
        if (alive && my === run.current) setRes({ error: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, form.values, tick]);

  if (!spec) return <ErrorBox message={`Unknown tool setup: ${id}`} />;

  return (
    <div className="space-y-5">
      <SpecFields fields={spec.fields} raw={form.raw} set={form.set} />
      {spec.generate && (
        <button type="button" className="jk-btn jk-btn-primary" onClick={() => setTick((n) => n + 1)}>
          Generate
        </button>
      )}

      <ErrorBox message={res.error ?? ''} />
      {!res.error && res.note && <InfoBox>{res.note}</InfoBox>}

      {!res.error && res.swatches && res.swatches.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {res.swatches.map((c, i) => (
            <div key={`${c}-${i}`} className="w-24">
              <div className="h-16 border border-[var(--line-mid)]" style={{ background: c }} />
              <div className="mt-1 flex items-center justify-between gap-1 font-mono text-[11px]">
                <span>{c}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {!res.error && res.rows && res.rows.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {res.rows.map((r, i) => (
            <div key={`${r.label}-${i}`} className={`jk-card-flat flex items-center justify-between gap-3 p-3 ${r.big ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
              <div className="min-w-0 flex-1">
                <div className="jk-label">{r.label}</div>
                <div className={`mt-1 font-mono font-bold break-words ${r.big ? 'text-2xl' : 'text-sm'}`}>{r.value || '-'}</div>
              </div>
              <CopyButton text={r.value} className="shrink-0 px-2.5 py-1 text-xs" />
            </div>
          ))}
        </div>
      )}

      {!res.error && res.table && (
        <div className="space-y-1.5">
          <div className="flex justify-end">
            <CopyButton text={tableToTsv(res.table)} className="px-2.5 py-1 text-xs" />
          </div>
          <ResultTable table={res.table} />
        </div>
      )}

      {!res.error && res.preview && (
        <div className="space-y-1.5">
          <div className="jk-label">Preview</div>
          <div className="flex min-h-40 items-center justify-center overflow-hidden border border-[var(--line-soft)] bg-[var(--paper-2)] p-8" style={res.previewBg ? { background: res.previewBg } : undefined}>
            <div style={res.preview}>{res.previewText}</div>
          </div>
        </div>
      )}

      {!res.error && res.code !== undefined && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="jk-label">{res.codeLabel ?? 'Output'}</label>
            <CopyButton text={res.code} className="px-2.5 py-1 text-xs" />
          </div>
          <textarea readOnly rows={Math.min(18, Math.max(4, res.code.split('\n').length + 1))} value={res.code} className="jk-textarea font-mono text-sm" />
        </div>
      )}
    </div>
  );
}
