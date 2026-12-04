import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { CopyButton } from '../../components/CopyButton';
import { decodeBase64Utf8, encodeBase64Utf8, escapeHtml, unescapeHtml } from '../../lib/codecs';
import { useI18n } from '../../i18n';

type CodecKind = 'base64' | 'base64url' | 'url' | 'html';

export default function Base64CodecTool() {
  const { t } = useI18n();
  const [kind, setKind] = useState<CodecKind>('base64');
  const [direction, setDirection] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('Hello Freetools.io! 🚀');

  const computed = useMemo(() => {
    try {
      if (direction === 'encode') {
        if (kind === 'base64') return { ok: true as const, out: encodeBase64Utf8(input, false) };
        if (kind === 'base64url') return { ok: true as const, out: encodeBase64Utf8(input, true) };
        if (kind === 'url') return { ok: true as const, out: encodeURIComponent(input) };
        return { ok: true as const, out: escapeHtml(input) };
      } else {
        if (kind === 'base64' || kind === 'base64url') return { ok: true as const, out: decodeBase64Utf8(input) };
        if (kind === 'url') return { ok: true as const, out: decodeURIComponent(input) };
        return { ok: true as const, out: unescapeHtml(input) };
      }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [kind, direction, input]);

  const swap = () => {
    if (computed.ok) {
      setInput(computed.out);
      setDirection((d) => (d === 'encode' ? 'decode' : 'encode'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['base64', 'Base64'],
            ['base64url', 'Base64 URL-Safe'],
            ['url', 'URL Encode'],
            ['html', 'HTML Entities'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`jk-btn text-xs ${kind === k ? 'jk-btn-primary' : ''}`}
          >
            {label}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDirection('encode')}
            className={`jk-btn text-xs ${direction === 'encode' ? 'jk-btn-ink' : ''}`}
          >
            {t.common.encode}
          </button>
          <button
            type="button"
            onClick={() => setDirection('decode')}
            className={`jk-btn text-xs ${direction === 'decode' ? 'jk-btn-ink' : ''}`}
          >
            {t.common.decode}
          </button>
          <button type="button" onClick={swap} className="jk-btn text-xs">
            <ArrowLeftRight className="size-3.5" />
            <span>{t.common.swap}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label className="jk-label">{t.common.input}</label>
          <textarea
            rows={10}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="jk-textarea"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="jk-label">{t.common.output}</label>
            <CopyButton text={computed.ok ? computed.out : ''} className="px-2.5 py-1 text-xs" />
          </div>
          {computed.ok ? (
            <textarea rows={10} readOnly value={computed.out} className="jk-textarea" />
          ) : (
            <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-3 font-mono text-xs text-[var(--danger)]">
              Decode failed:  {computed.error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
