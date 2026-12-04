import { useState } from 'react';
import { CopyButton } from '../../components/CopyButton';

type UnitGroup = 'storage' | 'length' | 'weight' | 'temp' | 'css';

interface UnitDef {
  id: string;
  labelEn: string;
  toBase: (v: number) => number;
  fromBase: (b: number) => number;
}

const GROUPS: Record<UnitGroup, UnitDef[]> = {
  storage: [
    { id: 'B', labelEn: 'Bytes (B)', toBase: (v) => v, fromBase: (b) => b },
    { id: 'KB', labelEn: 'KiB (1024)', toBase: (v) => v * 1024, fromBase: (b) => b / 1024 },
    { id: 'MB', labelEn: 'MiB', toBase: (v) => v * 1024 ** 2, fromBase: (b) => b / 1024 ** 2 },
    { id: 'GB', labelEn: 'GiB', toBase: (v) => v * 1024 ** 3, fromBase: (b) => b / 1024 ** 3 },
    { id: 'TB', labelEn: 'TiB', toBase: (v) => v * 1024 ** 4, fromBase: (b) => b / 1024 ** 4 },
  ],
  length: [
    { id: 'mm', labelEn: 'Millimeters (mm)', toBase: (v) => v / 1000, fromBase: (b) => b * 1000 },
    { id: 'cm', labelEn: 'Centimeters (cm)', toBase: (v) => v / 100, fromBase: (b) => b * 100 },
    { id: 'm', labelEn: 'Meters (m)', toBase: (v) => v, fromBase: (b) => b },
    { id: 'km', labelEn: 'Kilometers (km)', toBase: (v) => v * 1000, fromBase: (b) => b / 1000 },
    { id: 'in', labelEn: 'Inches (in)', toBase: (v) => v * 0.0254, fromBase: (b) => b / 0.0254 },
    { id: 'ft', labelEn: 'Feet (ft)', toBase: (v) => v * 0.3048, fromBase: (b) => b / 0.3048 },
  ],
  weight: [
    { id: 'g', labelEn: 'Grams (g)', toBase: (v) => v, fromBase: (b) => b },
    { id: 'kg', labelEn: 'Kilograms (kg)', toBase: (v) => v * 1000, fromBase: (b) => b / 1000 },
    { id: 'oz', labelEn: 'Ounces (oz)', toBase: (v) => v * 28.3495, fromBase: (b) => b / 28.3495 },
    { id: 'lb', labelEn: 'Pounds (lb)', toBase: (v) => v * 453.592, fromBase: (b) => b / 453.592 },
  ],
  temp: [
    { id: 'C', labelEn: 'Celsius (°C)', toBase: (v) => v, fromBase: (b) => b },
    { id: 'F', labelEn: 'Fahrenheit (°F)', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (b) => (b * 9) / 5 + 32 },
    { id: 'K', labelEn: 'Kelvin (K)', toBase: (v) => v - 273.15, fromBase: (b) => b + 273.15 },
  ],
  css: [
    { id: 'px', labelEn: 'Pixels (px)', toBase: (v) => v, fromBase: (b) => b },
    { id: 'rem', labelEn: 'REM (16px root)', toBase: (v) => v * 16, fromBase: (b) => b / 16 },
    { id: 'pt', labelEn: 'Points (pt)', toBase: (v) => (v * 96) / 72, fromBase: (b) => (b * 72) / 96 },
  ],
};

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '-';
  if (Math.abs(n) >= 1e9 || (Math.abs(n) > 0 && Math.abs(n) < 1e-6)) {
    return n.toExponential(4);
  }
  return Number(n.toFixed(6)).toString();
}

export default function UnitConverterTool() {
  
  const [group, setGroup] = useState<UnitGroup>('storage');
  const [fromId, setFromId] = useState('MB');
  const [valueStr, setValueStr] = useState('10');

  const units = GROUPS[group];
  const activeFrom = units.find((u) => u.id === fromId) ?? units[0];
  const numericVal = Number(valueStr);
  const baseVal = Number.isFinite(numericVal) && valueStr.trim() !== '' ? activeFrom.toBase(numericVal) : NaN;

  const tabs: Array<[UnitGroup, string]> = [
    ['storage', 'Storage'],
    ['length', 'Length'],
    ['weight', 'Weight'],
    ['temp', 'Temperature'],
    ['css', 'CSS Units'],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {tabs.map(([id, en]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setGroup(id);
              setFromId(GROUPS[id][0].id);
            }}
            className={`jk-btn text-xs ${group === id ? 'jk-btn-primary' : ''}`}
          >
            {en}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="jk-label mb-1 block">Value</label>
          <input
            type="number"
            value={valueStr}
            onChange={(e) => setValueStr(e.target.value)}
            className="jk-input font-mono text-base font-bold"
          />
        </div>
        <div>
          <label className="jk-label mb-1 block">Source Unit</label>
          <select value={activeFrom.id} onChange={(e) => setFromId(e.target.value)} className="jk-select">
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.labelEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {units.map((u) => {
          const out = Number.isFinite(baseVal) ? fmtNum(u.fromBase(baseVal)) : '-';
          return (
            <div key={u.id} className="jk-card-flat flex items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <div className="jk-label">{u.labelEn}</div>
                <div className="mt-1 truncate font-mono text-base font-bold">{out}</div>
              </div>
              <CopyButton text={out === '-' ? '' : out} className="shrink-0 px-2 py-1 text-xs" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
