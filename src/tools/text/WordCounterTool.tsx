import { useMemo, useState } from 'react';
import { analyzeText } from '../../lib/text-diff';
import { formatBytes } from '../../lib/format';
import { useI18n } from '../../i18n';

export default function WordCounterTool() {
  const { t } = useI18n();
  const [text, setText] = useState(
    'Freetools.io runs every tool locally in your browser. Nothing you drop here is uploaded.',
  );

  const stats = useMemo(() => analyzeText(text), [text]);

  const cards = [
    { label: 'Characters', value: stats.chars },
    { label: 'No Whitespace', value: stats.charsNoSpaces },
    { label: 'CJK Chars', value: stats.cjkChars },
    { label: 'Words', value: stats.latinWords },
    { label: 'Lines', value: stats.lines },
    { label: 'Paragraphs', value: stats.paragraphs },
    { label: 'UTF-8 Size', value: formatBytes(stats.utf8Bytes) },
    {
      label: 'Read Time',
      value: `~${stats.readingMinutes} min`,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="jk-card-flat bg-[var(--paper-2)] p-3">
            <div className="jk-label">{c.label}</div>
            <div className="mt-1 font-mono text-xl font-bold">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="jk-label">{t.common.input}</label>
          <button type="button" onClick={() => setText('')} className="jk-btn px-2.5 py-1 text-xs">
            {t.common.clear}
          </button>
        </div>
        <textarea
          rows={9}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type or paste text here…"
          className="jk-textarea"
        />
      </div>

      {stats.topKeywords.length > 0 && (
        <div className="space-y-2">
          <div className="jk-label">Top Keywords</div>
          <div className="flex flex-wrap gap-2">
            {stats.topKeywords.map((kw) => (
              <span key={kw.word} className="jk-badge">
                <span>{kw.word}</span>
                <span className="text-[var(--ink-3)]">×{kw.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
