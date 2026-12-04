import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { convertCases } from '../../lib/codecs';

export default function CaseConverterTool() {
  
  const [input, setInput] = useState('freetoolsBrowser_toolkit');

  const variants = useMemo(() => convertCases(input), [input]);

  return (
    <div className="space-y-4">
      <div>
        <label className="jk-label mb-1.5 block">Identifier or Phrase</label>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="jk-input font-mono text-base font-bold"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {Object.entries(variants).map(([label, val]) => (
          <div key={label} className="jk-card-flat flex items-center justify-between gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="jk-label">{label}</div>
              <div className="mt-1 truncate font-mono text-sm font-bold">{val || '-'}</div>
            </div>
            <CopyButton text={val} className="shrink-0 px-2.5 py-1 text-xs" />
          </div>
        ))}
      </div>
    </div>
  );
}
