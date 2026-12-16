import { useMemo, useState } from 'react';
import type { FieldSpec, Values } from '../../lib/specs/types';

type Raw = Record<string, string | boolean>;

export function initialRaw(fields: FieldSpec[] = []): Raw {
  const raw: Raw = {};
  for (const f of fields) raw[f.key] = f.type === 'check' ? f.def : String(f.def);
  return raw;
}

/** Turn raw form state into typed values: numbers become numbers (NaN when empty) */
export function toValues(fields: FieldSpec[] = [], raw: Raw): Values {
  const v: Values = {};
  for (const f of fields) {
    const r = raw[f.key];
    if (f.type === 'number') v[f.key] = typeof r === 'string' && r.trim() !== '' ? Number(r) : NaN;
    else if (f.type === 'check') v[f.key] = Boolean(r);
    else v[f.key] = String(r ?? '');
  }
  return v;
}

const NO_FIELDS: FieldSpec[] = [];

export function useSpecForm(fields: FieldSpec[] = NO_FIELDS) {
  const [raw, setRaw] = useState<Raw>(() => initialRaw(fields));
  const values = useMemo(() => toValues(fields, raw), [fields, raw]);
  const set = (key: string, value: string | boolean) => setRaw((r) => ({ ...r, [key]: value }));
  return { raw, values, set };
}

export function SpecFields({
  fields,
  raw,
  set,
}: {
  fields: FieldSpec[];
  raw: Raw;
  set: (key: string, value: string | boolean) => void;
}) {
  if (!fields.length) return null;
  const checks = fields.filter((f) => f.type === 'check');
  const others = fields.filter((f) => f.type !== 'check');
  return (
    <div className="space-y-3">
      {others.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((f) => {
            const wide = f.type === 'area';
            return (
              <div key={f.key} className={wide ? 'sm:col-span-2 lg:col-span-3' : ''}>
                <label className="jk-label mb-1.5 block" htmlFor={`f-${f.key}`}>
                  {f.label}
                </label>
                {f.type === 'select' ? (
                  <select id={`f-${f.key}`} className="jk-select" value={String(raw[f.key])} onChange={(e) => set(f.key, e.target.value)}>
                    {f.options.map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                ) : f.type === 'area' ? (
                  <textarea
                    id={`f-${f.key}`}
                    rows={f.rows ?? 4}
                    className="jk-textarea font-mono text-sm"
                    value={String(raw[f.key])}
                    onChange={(e) => set(f.key, e.target.value)}
                  />
                ) : f.type === 'color' ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={String(raw[f.key])}
                      onChange={(e) => set(f.key, e.target.value)}
                      className="h-9 w-12 cursor-pointer border border-[var(--line-mid)] bg-[var(--field)] p-0.5"
                    />
                    <input id={`f-${f.key}`} className="jk-input font-mono" value={String(raw[f.key])} onChange={(e) => set(f.key, e.target.value)} />
                  </div>
                ) : f.type === 'number' ? (
                  <input
                    id={`f-${f.key}`}
                    type="number"
                    inputMode="decimal"
                    className="jk-input font-mono"
                    value={String(raw[f.key])}
                    min={f.min}
                    max={f.max}
                    step={f.step ?? 'any'}
                    onChange={(e) => set(f.key, e.target.value)}
                  />
                ) : (
                  <input
                    id={`f-${f.key}`}
                    type={f.type === 'text' ? 'text' : f.type}
                    className="jk-input"
                    value={String(raw[f.key])}
                    placeholder={f.type === 'text' ? f.placeholder : undefined}
                    onChange={(e) => set(f.key, e.target.value)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
      {checks.length > 0 && (
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {checks.map((f) => (
            <label key={f.key} className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={Boolean(raw[f.key])}
                onChange={(e) => set(f.key, e.target.checked)}
                className="size-4 accent-[var(--papaya)]"
              />
              <span>{f.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
