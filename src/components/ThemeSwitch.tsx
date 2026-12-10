import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/usePreferences';

/** Small sun / moon switch pinned to the bottom-right corner. */
export function ThemeSwitch({ theme, onToggle }: { theme: ThemeMode; onToggle: () => void }) {
  const option = (mode: ThemeMode, label: string, Icon: typeof Sun) => {
    const active = theme === mode;
    return (
      <button
        type="button"
        onClick={() => {
          if (!active) onToggle();
        }}
        aria-pressed={active}
        aria-label={label}
        title={label}
        className={`as-pill as-pill-icon !h-8 transition-colors duration-300 ${
          active
            ? '!bg-[var(--accent-fill)] !text-[var(--accent-fg)]'
            : '!bg-transparent text-[var(--ink-3)] hover:!text-[var(--ink)]'
        }`}
      >
        <Icon className="size-4" strokeWidth={1.5} />
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-label="Colour theme"
      className="as-material as-pill fixed right-4 bottom-4 z-40 !h-auto !gap-1 border border-[var(--line-soft)] !p-1 lg:right-6 lg:bottom-6"
    >
      {option('light', 'Light theme', Sun)}
      {option('dark', 'Dark theme', Moon)}
    </div>
  );
}
