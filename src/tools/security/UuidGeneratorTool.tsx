import { useCallback, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CopyButton } from '../../components/CopyButton';
import { generateNanoId, generateUlid, generateUuidV4 } from '../../lib/crypto';

type IdKind = 'uuid' | 'ulid' | 'nanoid';

export default function UuidGeneratorTool() {
  
  const [kind, setKind] = useState<IdKind>('uuid');
  const [count, setCount] = useState(10);
  const [uppercase, setUppercase] = useState(false);
  const [noHyphens, setNoHyphens] = useState(false);
  const [nanoLen, setNanoLen] = useState(21);

  const makeBatch = useCallback(
    (k: IdKind, n: number, up: boolean, strip: boolean, nLen: number) =>
      Array.from({ length: n }, () => {
        let id = k === 'uuid' ? generateUuidV4() : k === 'ulid' ? generateUlid() : generateNanoId(nLen);
        if (k === 'uuid' && strip) id = id.replace(/-/g, '');
        if (k !== 'nanoid' && up) id = id.toUpperCase();
        return id;
      }),
    [],
  );

  const [ids, setIds] = useState(() => makeBatch('uuid', 10, false, false, 21));

  const regen = (k = kind, n = count, up = uppercase, strip = noHyphens, nLen = nanoLen) => {
    setIds(makeBatch(k, n, up, strip, nLen));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['uuid', 'UUID v4'],
            ['ulid', 'ULID'],
            ['nanoid', 'NanoID'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setKind(k);
              regen(k);
            }}
            className={`jk-btn text-xs ${kind === k ? 'jk-btn-primary' : ''}`}
          >
            {label}
          </button>
        ))}

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs font-bold">
            <span>Count</span>
            <input
              type="number"
              min={1}
              max={200}
              value={count}
              onChange={(e) => {
                const n = Math.max(1, Math.min(200, Number(e.target.value) || 1));
                setCount(n);
                regen(kind, n);
              }}
              className="jk-input w-20 py-1 font-mono text-xs"
            />
          </label>

          {kind === 'nanoid' && (
            <label className="flex items-center gap-1.5 text-xs font-bold">
              <span>Size</span>
              <input
                type="number"
                min={6}
                max={64}
                value={nanoLen}
                onChange={(e) => {
                  const s = Math.max(6, Math.min(64, Number(e.target.value) || 21));
                  setNanoLen(s);
                  regen(kind, count, uppercase, noHyphens, s);
                }}
                className="jk-input w-20 py-1 font-mono text-xs"
              />
            </label>
          )}

          {kind === 'uuid' && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold">
              <input
                type="checkbox"
                checked={noHyphens}
                onChange={(e) => {
                  setNoHyphens(e.target.checked);
                  regen(kind, count, uppercase, e.target.checked);
                }}
              />
              <span>No hyphens</span>
            </label>
          )}

          {kind !== 'nanoid' && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold">
              <input
                type="checkbox"
                checked={uppercase}
                onChange={(e) => {
                  setUppercase(e.target.checked);
                  regen(kind, count, e.target.checked, noHyphens);
                }}
              />
              <span>UPPER</span>
            </label>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => regen()} className="jk-btn jk-btn-primary text-xs">
          <RefreshCw className="size-3.5" />
          <span>Generate</span>
        </button>
        <CopyButton text={ids.join('\n')} label="Copy All" className="text-xs" />
      </div>

      <textarea rows={12} readOnly value={ids.join('\n')} className="jk-textarea" />
    </div>
  );
}
