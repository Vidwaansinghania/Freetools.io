import { useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { parseBigIntBase } from '../../lib/codecs';

type Base = 2 | 8 | 10 | 16;

export default function NumberBaseTool() {
  
  const [value, setValue] = useState<bigint | null>(BigInt(0xdeadbeef));
  const [activeBase, setActiveBase] = useState<Base>(16);
  const [rawInput, setRawInput] = useState('DEADBEEF');
  const [error, setError] = useState('');

  const handleChange = (base: Base, text: string) => {
    setActiveBase(base);
    setRawInput(text);
    if (!text.trim()) {
      setValue(null);
      setError('');
      return;
    }
    try {
      setValue(parseBigIntBase(text, base));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const displayFor = (base: Base): string => {
    if (activeBase === base) return rawInput;
    if (value === null) return '';
    return value.toString(base).toUpperCase();
  };

  const bitLength = value !== null ? (value < 0n ? (-value).toString(2).length : value.toString(2).length) : 0;

  const bases: Array<{ base: Base; label: string; prefix: string }> = [
    { base: 16, label: 'Hexadecimal (Base 16)', prefix: '0x' },
    { base: 10, label: 'Decimal (Base 10)', prefix: '' },
    { base: 8, label: 'Octal (Base 8)', prefix: '0o' },
    { base: 2, label: 'Binary (Base 2)', prefix: '0b' },
  ];

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] p-2.5 font-mono text-xs text-[var(--danger)]">
          {error}
        </div>
      )}

      <div className="grid gap-4">
        {bases.map(({ base, label, prefix }) => {
          const text = displayFor(base);
          return (
            <div key={base} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="jk-label">{label}</label>
                <CopyButton text={prefix + text} className="px-2.5 py-1 text-xs" />
              </div>
              <input
                type="text"
                value={text}
                onChange={(e) => handleChange(base, e.target.value)}
                className="jk-input font-mono text-sm font-bold"
              />
            </div>
          );
        })}
      </div>

      {value !== null && (
        <div className="flex flex-wrap gap-2 pt-2">
          <span className="jk-badge">
            Bit Length: {bitLength} bit
          </span>
          <span className="jk-badge">
            Bytes: {Math.ceil(bitLength / 8)}
          </span>
        </div>
      )}
    </div>
  );
}
