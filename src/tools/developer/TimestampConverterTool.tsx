import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { useI18n } from '../../i18n';

export default function TimestampConverterTool() {
  const { t } = useI18n();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tsInput, setTsInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 19));

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const parsedFromTs = (() => {
    const num = Number(tsInput.trim());
    if (!Number.isFinite(num) || tsInput.trim() === '') return null;
    const ms = Math.abs(num) >= 1e12 ? num : num * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  })();

  const parsedFromDate = (() => {
    if (!dateInput.trim()) return null;
    const d = new Date(dateInput);
    return Number.isNaN(d.getTime()) ? null : d;
  })();

  return (
    <div className="space-y-5">
      <div className="jk-card-flat flex flex-wrap items-center justify-between gap-3 bg-[var(--paper-2)] p-4">
        <div>
          <div className="jk-label">Current Unix Timestamp</div>
          <div className="mt-1 font-mono text-2xl font-bold">{Math.floor(nowMs / 1000)}</div>
          <div className="font-mono text-xs text-[var(--ink-3)]">{nowMs} ms</div>
        </div>
        <div className="flex gap-2">
          <CopyButton text={String(Math.floor(nowMs / 1000))} label="Copy Sec" />
          <CopyButton text={String(nowMs)} label="Copy Ms" />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="jk-card-flat space-y-3 p-4">
          <div className="jk-label">Timestamp → Date</div>
          <input
            type="text"
            value={tsInput}
            onChange={(e) => setTsInput(e.target.value)}
            placeholder="1700000000"
            className="jk-input font-mono"
          />
          {parsedFromTs ? (
            <div className="space-y-1.5 font-mono text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-3)]">Local:</span>
                <span className="font-bold">{parsedFromTs.toLocaleString(t.meta.htmlLang)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-3)]">ISO 8601:</span>
                <span className="font-bold">{parsedFromTs.toISOString()}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-3)]">UTC:</span>
                <span className="font-bold">{parsedFromTs.toUTCString()}</span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[var(--danger)]">Enter a valid numeric timestamp</div>
          )}
        </div>

        <div className="jk-card-flat space-y-3 p-4">
          <div className="jk-label">Date → Timestamp</div>
          <input
            type="datetime-local"
            step="1"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            className="jk-input font-mono"
          />
          {parsedFromDate && (
            <div className="space-y-1.5 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-3)]">Seconds:</span>
                <span className="font-bold">{Math.floor(parsedFromDate.getTime() / 1000)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-3)]">Milliseconds:</span>
                <span className="font-bold">{parsedFromDate.getTime()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-3)]">ISO 8601:</span>
                <span className="font-bold">{parsedFromDate.toISOString()}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
