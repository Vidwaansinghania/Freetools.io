import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CATEGORIES, TOOLS } from '../tools/registry';
import { filterTools } from '../lib/search';
import { useI18n } from '../i18n';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTool: (toolId: string) => void;
}

export function SearchModal({ open, onClose, onSelectTool }: SearchModalProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => filterTools(TOOLS, query).slice(0, 14), [query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onSelectTool(results[activeIndex].id);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onClose, onSelectTool]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[10vh]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.search.title}
        className="jk-card relative z-10 w-full max-w-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 border-b border-[var(--line-soft)] bg-[var(--field)] px-4 py-3">
          <Search className="size-4 shrink-0 text-[var(--ink-3)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search.placeholder}
            className="w-full bg-transparent text-sm font-medium outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex size-7 items-center justify-center rounded border border-transparent hover:border-[var(--ink)]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--ink-3)]">{t.search.noResults}</div>
          ) : (
            results.map((tool, idx) => {
              const Icon = tool.icon;
              const cat = CATEGORIES.find((c) => c.id === tool.category);
              const meta = t.tools[tool.id];
              const active = idx === activeIndex;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectTool(tool.id);
                    onClose();
                  }}
                  className={`flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--ink)] bg-[var(--surface-2)] shadow-[var(--sh-sm)]'
                      : 'border-transparent hover:bg-[var(--hover)]'
                  }`}
                >
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-md border border-[var(--ink)] text-[#111]"
                    style={{ background: cat?.colorVar ?? 'var(--yellow)' }}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{meta?.title ?? tool.id}</div>
                    <div className="truncate text-xs text-[var(--ink-3)]">{meta?.summary}</div>
                  </div>
                  <span className="jk-badge shrink-0">{t.categories[tool.category].name}</span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--line-soft)] bg-[var(--paper-2)] px-4 py-2 font-mono text-[11px] text-[var(--ink-3)]">
          <div className="flex items-center gap-4">
            <span>{t.search.navigateHint}</span>
            <span>{t.search.openHint}</span>
            <span>{t.search.closeHint}</span>
          </div>
          <span>{results.length}</span>
        </div>
      </div>
    </div>
  );
}
