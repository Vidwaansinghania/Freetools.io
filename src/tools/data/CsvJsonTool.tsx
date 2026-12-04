import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { CopyButton } from '../../components/CopyButton';
import { csvToJson, jsonToCsv } from '../../lib/codecs';
import { downloadText } from '../../lib/format';
import { useI18n } from '../../i18n';

const SAMPLE_CSV = `name,category,local_only
Image Converter,images,true
PDF Merge,pdf,true
JSON Formatter,developer,true`;

export default function CsvJsonTool() {
  const { t } = useI18n();
  const [mode, setMode] = useState<'csv2json' | 'json2csv'>('csv2json');
  const [delimiter, setDelimiter] = useState(',');
  const [hasHeader, setHasHeader] = useState(true);
  const [input, setInput] = useState(SAMPLE_CSV);

  const result = useMemo(() => {
    if (!input.trim()) return { ok: true as const, output: '' };
    try {
      if (mode === 'csv2json') {
        const data = csvToJson(input, delimiter, hasHeader);
        return { ok: true as const, output: JSON.stringify(data, null, 2) };
      }
      const parsed = JSON.parse(input);
      return { ok: true as const, output: jsonToCsv(parsed, delimiter) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [input, mode, delimiter, hasHeader]);

  const swap = () => {
    if (result.ok) {
      setInput(result.output);
      setMode((m) => (m === 'csv2json' ? 'json2csv' : 'csv2json'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setMode('csv2json')}
          className={`jk-btn text-xs ${mode === 'csv2json' ? 'jk-btn-primary' : ''}`}
        >
          CSV → JSON
        </button>
        <button
          type="button"
          onClick={() => setMode('json2csv')}
          className={`jk-btn text-xs ${mode === 'json2csv' ? 'jk-btn-primary' : ''}`}
        >
          JSON → CSV
        </button>
        <button type="button" onClick={swap} className="jk-btn text-xs">
          <ArrowLeftRight className="size-3.5" />
          <span>{t.common.swap}</span>
        </button>

        <select value={delimiter} onChange={(e) => setDelimiter(e.target.value)} className="jk-select w-auto text-xs">
          <option value=",">Comma (,)</option>
          <option value=";">Semicolon (;)</option>
          <option value={'\t'}>{'Tab (\\t)'}</option>
        </select>

        {mode === 'csv2json' && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold">
            <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />
            <span>First row is header</span>
          </label>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label className="jk-label">{mode === 'csv2json' ? 'CSV' : 'JSON'}</label>
          <textarea rows={13} value={input} onChange={(e) => setInput(e.target.value)} className="jk-textarea" />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="jk-label">{mode === 'csv2json' ? 'JSON' : 'CSV'}</label>
            <div className="flex gap-2">
              <CopyButton text={result.ok ? result.output : ''} className="px-2.5 py-1 text-xs" />
              <button
                type="button"
                disabled={!result.ok || !result.output}
                onClick={() =>
                  result.ok &&
                  downloadText(result.output, mode === 'csv2json' ? 'converted.json' : 'converted.csv')
                }
                className="jk-btn px-2.5 py-1 text-xs"
              >
                {t.common.download}
              </button>
            </div>
          </div>
          {result.ok ? (
            <textarea rows={13} readOnly value={result.output} className="jk-textarea" />
          ) : (
            <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-3 font-mono text-xs text-[var(--danger)]">
              {result.error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
