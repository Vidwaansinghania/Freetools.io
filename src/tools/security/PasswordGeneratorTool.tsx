import { useCallback, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CopyButton } from '../../components/CopyButton';
import { generatePassword, type PasswordOptions } from '../../lib/crypto';

export default function PasswordGeneratorTool() {
  
  const [opts, setOpts] = useState<PasswordOptions>({
    length: 20,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: false,
  });
  const [count, setCount] = useState(5);
  const [results, setResults] = useState(() =>
    Array.from({ length: 5 }, () => generatePassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
    })),
  );

  const regenerate = useCallback(
    (nextOpts = opts, nextCount = count) => {
      setResults(Array.from({ length: nextCount }, () => generatePassword(nextOpts)));
    },
    [opts, count],
  );

  const updateOpt = <K extends keyof PasswordOptions>(key: K, val: PasswordOptions[K]) => {
    const next = { ...opts, [key]: val };
    setOpts(next);
    regenerate(next, count);
  };

  const entropy = results[0]?.entropyBits ?? 0;
  const strength =
    entropy >= 100
      ? { label: 'Very Strong', color: 'var(--success)' }
      : entropy >= 65
        ? { label: 'Strong', color: 'var(--blue)' }
        : { label: 'Moderate', color: 'var(--warning)' };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="jk-label mb-1 block">
            Length: {opts.length}
          </label>
          <input
            type="range"
            min={8}
            max={64}
            value={opts.length}
            onChange={(e) => updateOpt('length', Number(e.target.value))}
            className="w-full"
          />
        </div>
        <div>
          <label className="jk-label mb-1 block">
            Batch Count: {count}
          </label>
          <input
            type="range"
            min={1}
            max={20}
            value={count}
            onChange={(e) => {
              const n = Number(e.target.value);
              setCount(n);
              regenerate(opts, n);
            }}
            className="w-full"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {(
          [
            ['uppercase', 'A-Z'],
            ['lowercase', 'a-z'],
            ['numbers', '0-9'],
            ['symbols', '!@#$%'],
            ['excludeAmbiguous', 'Exclude ambiguous (0O1lI)'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold">
            <input
              type="checkbox"
              checked={opts[k]}
              onChange={(e) => updateOpt(k, e.target.checked)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="jk-badge" style={{ color: strength.color }}>
            {strength.label}
          </span>
          <span className="font-mono text-xs text-[var(--ink-3)]">{entropy} bits entropy</span>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => regenerate()} className="jk-btn jk-btn-primary text-xs">
            <RefreshCw className="size-3.5" />
            <span>Regenerate</span>
          </button>
          <CopyButton
            text={results.map((r) => r.password).join('\n')}
            label="Copy All"
            className="text-xs"
          />
        </div>
      </div>

      <div className="space-y-2">
        {results.map((r, idx) => (
          <div key={idx} className="jk-card-flat flex items-center justify-between gap-3 bg-[var(--field)] px-3.5 py-2.5">
            <code className="overflow-x-auto font-mono text-sm font-bold">{r.password}</code>
            <CopyButton text={r.password} className="shrink-0 px-2.5 py-1 text-xs" />
          </div>
        ))}
      </div>
    </div>
  );
}
