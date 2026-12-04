import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { CopyButton } from '../../components/CopyButton';
import { jsonToYaml, yamlToJson } from '../../lib/codecs';
import { useI18n } from '../../i18n';

const SAMPLE_YAML = `app:
  name: Freetools.io
  version: 1.0
  localOnly: true
languages:
  - zh-CN
  - en
theme:
  paper: "#f4f0e8"
  ink: "#111111"`;

export default function YamlJsonTool() {
  const { t } = useI18n();
  const [mode, setMode] = useState<'yaml2json' | 'json2yaml'>('yaml2json');
  const [input, setInput] = useState(SAMPLE_YAML);

  const result = useMemo(() => {
    if (!input.trim()) return { ok: true as const, output: '' };
    try {
      if (mode === 'yaml2json') {
        const obj = yamlToJson(input);
        return { ok: true as const, output: JSON.stringify(obj, null, 2) };
      }
      const parsed = JSON.parse(input);
      return { ok: true as const, output: jsonToYaml(parsed) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [input, mode]);

  const swap = () => {
    if (result.ok) {
      setInput(result.output);
      setMode((m) => (m === 'yaml2json' ? 'json2yaml' : 'yaml2json'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setMode('yaml2json')}
          className={`jk-btn text-xs ${mode === 'yaml2json' ? 'jk-btn-primary' : ''}`}
        >
          YAML → JSON
        </button>
        <button
          type="button"
          onClick={() => setMode('json2yaml')}
          className={`jk-btn text-xs ${mode === 'json2yaml' ? 'jk-btn-primary' : ''}`}
        >
          JSON → YAML
        </button>
        <button type="button" onClick={swap} className="jk-btn text-xs">
          <ArrowLeftRight className="size-3.5" />
          <span>{t.common.swap}</span>
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label className="jk-label">{mode === 'yaml2json' ? 'YAML' : 'JSON'}</label>
          <textarea rows={13} value={input} onChange={(e) => setInput(e.target.value)} className="jk-textarea" />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="jk-label">{mode === 'yaml2json' ? 'JSON' : 'YAML'}</label>
            <CopyButton text={result.ok ? result.output : ''} className="px-2.5 py-1 text-xs" />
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
