import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/CopyButton';
import { contrastRatio, generateShades, hexToRgb, rgbToHsl, rgbToHsv } from '../../lib/color';

export default function ColorConverterTool() {
  
  const [hex, setHex] = useState('#4d6fff');
  const [bgHex, setBgHex] = useState('#f4f0e8');

  const rgb = useMemo(() => hexToRgb(hex) ?? { r: 77, g: 111, b: 255 }, [hex]);
  const bgRgb = useMemo(() => hexToRgb(bgHex) ?? { r: 244, g: 240, b: 232 }, [bgHex]);
  const hsl = useMemo(() => rgbToHsl(rgb), [rgb]);
  const hsv = useMemo(() => rgbToHsv(rgb), [rgb]);
  const ratio = useMemo(() => contrastRatio(rgb, bgRgb), [rgb, bgRgb]);
  const shades = useMemo(() => generateShades(hex), [hex]);

  const formats = [
    { label: 'HEX', value: hex.toUpperCase() },
    { label: 'RGB', value: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` },
    { label: 'HSL', value: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` },
    { label: 'HSV', value: `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)` },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="jk-card-flat flex items-center gap-4 p-4">
          <input
            type="color"
            value={hexToRgb(hex) ? hex : '#4d6fff'}
            onChange={(e) => setHex(e.target.value)}
            className="size-16 shrink-0 cursor-pointer rounded-md border border-[var(--ink)] bg-transparent p-0.5"
          />
          <div className="flex-1 space-y-1">
            <label className="jk-label">Foreground / Primary (HEX)</label>
            <input type="text" value={hex} onChange={(e) => setHex(e.target.value)} className="jk-input font-mono font-bold" />
          </div>
        </div>

        <div className="jk-card-flat flex items-center gap-4 p-4">
          <input
            type="color"
            value={hexToRgb(bgHex) ? bgHex : '#f4f0e8'}
            onChange={(e) => setBgHex(e.target.value)}
            className="size-16 shrink-0 cursor-pointer rounded-md border border-[var(--ink)] bg-transparent p-0.5"
          />
          <div className="flex-1 space-y-1">
            <label className="jk-label">Background for Contrast</label>
            <input type="text" value={bgHex} onChange={(e) => setBgHex(e.target.value)} className="jk-input font-mono font-bold" />
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {formats.map((f) => (
          <div key={f.label} className="jk-card-flat flex items-center justify-between p-3">
            <div>
              <div className="jk-label">{f.label}</div>
              <div className="mt-0.5 font-mono text-sm font-bold">{f.value}</div>
            </div>
            <CopyButton text={f.value} className="px-2.5 py-1 text-xs" />
          </div>
        ))}
      </div>

      <div
        className="jk-card-flat flex flex-wrap items-center justify-between gap-4 p-5"
        style={{ background: bgHex, color: hex }}
      >
        <div>
          <div className="text-xl font-bold">Freetools.io WCAG Contrast Preview</div>
          <div className="mt-1 text-sm font-medium">
            Body text readability check: The quick brown fox jumps over the lazy dog.
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="jk-badge bg-[var(--surface)] text-[var(--ink)]">{ratio}:1</span>
          <span className="jk-badge bg-[var(--surface)] text-[var(--ink)]">
            AA {ratio >= 4.5 ? '✓' : '✗'}
          </span>
          <span className="jk-badge bg-[var(--surface)] text-[var(--ink)]">
            AAA {ratio >= 7 ? '✓' : '✗'}
          </span>
        </div>
      </div>

      {shades.length > 0 && (
        <div className="space-y-2">
          <div className="jk-label">Tonal Shades (Click to pick)</div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {shades.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setHex(s)}
                className="flex flex-col items-center gap-1 rounded-md border border-[var(--ink)] p-1.5"
              >
                <span className="h-10 w-full rounded-sm border border-[var(--ink)]" style={{ background: s }} />
                <span className="font-mono text-[10px] font-bold">{s}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
