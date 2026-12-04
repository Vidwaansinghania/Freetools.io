import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { decodeJwt } from '../../lib/codecs';
import { useI18n } from '../../i18n';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzIwMjYiLCJuYW1lIjoiRnJlZXRvb2xzIERldiIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc2NDYwMDAwMCwiZXhwIjoxOTAwMDAwMDAwfQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';

export default function JwtDecoderTool() {
  const { t } = useI18n();
  const [token, setToken] = useState(SAMPLE_JWT);

  const decoded = useMemo(() => {
    if (!token.trim()) return null;
    try {
      return { ok: true as const, data: decodeJwt(token) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [token]);

  const timeClaims = useMemo(() => {
    if (!decoded?.ok) return [];
    const keys = ['iat', 'nbf', 'exp'] as const;
    return keys
      .filter((k) => typeof decoded.data.payload[k] === 'number')
      .map((k) => {
        const sec = decoded.data.payload[k] as number;
        const d = new Date(sec * 1000);
        const expired = k === 'exp' && d.getTime() < Date.now();
        return { key: k, sec, local: d.toLocaleString(), iso: d.toISOString(), expired };
      });
  }, [decoded]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="jk-label">JWT Token</span>
        <div className="flex gap-2">
          <button type="button" onClick={() => setToken(SAMPLE_JWT)} className="jk-btn text-xs">
            {t.common.sample}
          </button>
          <button type="button" onClick={() => setToken('')} className="jk-btn text-xs">
            {t.common.clear}
          </button>
        </div>
      </div>

      <textarea
        rows={4}
        value={token}
        onChange={(e) => setToken(e.target.value)}
        placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
        className="jk-textarea"
      />

      {decoded && !decoded.ok && (
        <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-3 font-mono text-xs text-[var(--danger)]">
          {decoded.error}
        </div>
      )}

      {decoded?.ok && (
        <>
          {timeClaims.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {timeClaims.map((c) => (
                <div key={c.key} className="jk-badge">
                  <span className="uppercase">{c.key}:</span>
                  <span>{c.local}</span>
                  {c.key === 'exp' && (
                    <span className={c.expired ? 'text-[var(--danger)]' : 'text-[var(--success)]'}>
                      ({c.expired ? 'Expired' : 'Active'})
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="jk-label">Header</span>
                <CopyButton
                  text={JSON.stringify(decoded.data.header, null, 2)}
                  className="px-2.5 py-1 text-xs"
                />
              </div>
              <pre className="jk-card-flat overflow-x-auto bg-[var(--field)] p-3 font-mono text-xs">
                {JSON.stringify(decoded.data.header, null, 2)}
              </pre>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="jk-label">Payload</span>
                <CopyButton
                  text={JSON.stringify(decoded.data.payload, null, 2)}
                  className="px-2.5 py-1 text-xs"
                />
              </div>
              <pre className="jk-card-flat overflow-x-auto bg-[var(--field)] p-3 font-mono text-xs">
                {JSON.stringify(decoded.data.payload, null, 2)}
              </pre>
            </div>
          </div>

          <div className="jk-card-flat bg-[var(--paper-2)] p-3 font-mono text-xs break-all">
            <span className="jk-label mr-2">Signature:</span>
            <span>{decoded.data.signature}</span>
          </div>
        </>
      )}
    </div>
  );
}
