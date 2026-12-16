import { useEffect, useRef, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { ErrorBox, InfoBox } from '../../components/ui';
import { downloadText } from '../../lib/format';
import { TRANSFORMS } from '../../lib/specs';
import type { TransformResult } from '../../lib/specs/types';
import { SpecFields, useSpecForm } from './SpecFields';

export function tableToTsv(table: string[][]): string {
  return table.map((r) => r.join('\t')).join('\n');
}

export function ResultTable({ table }: { table: string[][] }) {
  const [head, ...body] = table;
  const shown = body.slice(0, 500);
  return (
    <div className="max-h-[420px] overflow-auto border border-[var(--line-soft)]">
      <table className="w-full border-collapse text-left font-mono text-xs">
        <thead className="sticky top-0 bg-[var(--paper-2)]">
          <tr>
            {head?.map((h, i) => (
              <th key={i} className="border-b border-[var(--line-soft)] px-3 py-2 font-bold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, ri) => (
            <tr key={ri} className="odd:bg-[var(--paper-2)]/40">
              {r.map((c, ci) => (
                <td key={ci} className="px-3 py-1.5 align-top break-all">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {body.length > shown.length && (
        <div className="p-2 text-center text-[11px] text-[var(--ink-3)]">Showing the first {shown.length} of {body.length} rows. Copy or download for all of them.</div>
      )}
    </div>
  );
}

export default function TransformTool({ id }: { id: string }) {
  const spec = TRANSFORMS[id];
  const form = useSpecForm(spec?.fields);
  const [input, setInput] = useState(spec?.sample ?? '');
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<TransformResult>({});
  const run = useRef(0);

  useEffect(() => {
    if (!spec) return;
    const my = ++run.current;
    let alive = true;
    (async () => {
      try {
        const r = await spec.run(input, form.values);
        if (!alive || my !== run.current) return;
        setResult(typeof r === 'string' ? { text: r } : r);
      } catch (e) {
        if (alive && my === run.current) setResult({ error: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, input, form.values, tick]);

  if (!spec) return <ErrorBox message={`Unknown tool setup: ${id}`} />;

  const outText = result.text ?? (result.table ? tableToTsv(result.table) : '');
  const ext = spec.ext ?? 'txt';

  const loadFile = async (file?: File | null) => {
    if (!file) return;
    setInput(await file.text());
  };

  return (
    <div className="space-y-4">
      {spec.fields && spec.fields.length > 0 && <SpecFields fields={spec.fields} raw={form.raw} set={form.set} />}

      {!spec.noInput && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="jk-label">{spec.inputLabel ?? 'Input'}</label>
            <div className="flex gap-2">
              <label className="jk-btn cursor-pointer px-2.5 py-1 text-xs">
                Open file
                <input type="file" className="hidden" onChange={(e) => loadFile(e.target.files?.[0])} />
              </label>
              <button type="button" className="jk-btn px-2.5 py-1 text-xs" onClick={() => setInput(spec.sample ?? '')}>
                Sample
              </button>
              <button type="button" className="jk-btn px-2.5 py-1 text-xs" onClick={() => setInput('')}>
                Clear
              </button>
            </div>
          </div>
          <textarea
            rows={spec.rows ?? 8}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="jk-textarea font-mono text-sm"
            spellCheck={false}
          />
        </div>
      )}

      {spec.generate && (
        <button type="button" className="jk-btn jk-btn-primary" onClick={() => setTick((n) => n + 1)}>
          Generate
        </button>
      )}

      <ErrorBox message={result.error ?? ''} />
      {result.note && <InfoBox>{result.note}</InfoBox>}

      {!result.error && (result.text !== undefined || result.table) && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="jk-label">{spec.outputLabel ?? 'Output'}</label>
            <div className="flex gap-2">
              <CopyButton text={outText} className="px-2.5 py-1 text-xs" />
              <button
                type="button"
                className="jk-btn px-2.5 py-1 text-xs"
                disabled={!outText}
                onClick={() => downloadText(outText, `${id}.${ext}`, spec.mime)}
              >
                Download
              </button>
            </div>
          </div>
          {result.table ? (
            <ResultTable table={result.table} />
          ) : (
            <textarea rows={Math.min(16, Math.max(5, spec.rows ?? 8))} readOnly value={result.text ?? ''} className="jk-textarea font-mono text-sm" />
          )}
        </div>
      )}
    </div>
  );
}
