import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { TOOLS } from '../tools/registry';
import { filterTools } from '../lib/search';
import { useI18n } from '../i18n';
import { Arrow, MenuGlyph } from './BrandMark';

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
  const listRef = useRef<HTMLDivElement>(null);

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
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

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
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh]">
      <div className="fixed inset-0 bg-[#00000099]" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.search.title}
        className="as-dialog tone-raised relative z-10 w-full max-w-2xl overflow-hidden border border-[var(--line-soft)]"
      >
        <div className="flex items-center gap-4 border-b border-[var(--line-soft)] px-6 py-5">
          <Search className="size-5 shrink-0 text-[var(--accent)]" strokeWidth={1.25} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search.placeholder}
            aria-label={t.search.placeholder}
            className="w-full bg-transparent text-[18px] leading-[24px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-4)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.search.closeHint}
            className="flex size-8 shrink-0 items-center justify-center text-[var(--ink-3)] hover:text-[var(--ink)]"
          >
            <MenuGlyph open />
          </button>
        </div>

        <div ref={listRef} className="max-h-[55vh] overflow-y-auto">
          {results.length === 0 ? (
            <div className="px-6 py-12 text-[14px] text-[var(--ink-3)]">{t.search.noResults}</div>
          ) : (
            results.map((tool, idx) => {
              const Icon = tool.icon;
              const meta = t.tools[tool.id];
              const active = idx === activeIndex;
              return (
                <button
                  key={tool.id}
                  type="button"
                  data-idx={idx}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectTool(tool.id);
                    onClose();
                  }}
                  className={`as-row w-full !items-center !border-[var(--line-soft)] !px-6 !py-3.5 ${active ? '!bg-[var(--control-fill)]' : ''}`}
                >
                  <span className="as-icon-box !size-9">
                    <Icon className="size-4" strokeWidth={1.25} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="as-heading-sm block truncate">{meta?.title ?? tool.id}</span>
                    <span className="block truncate text-[13px] leading-[20px] text-[var(--ink-3)]">{meta?.summary}</span>
                  </span>
                  <span className="hidden shrink-0 font-mono text-[10px] tracking-[0.14em] text-[var(--ink-3)] uppercase sm:inline">
                    {t.categories[tool.category].name}
                  </span>
                  <Arrow className={active ? 'translate-x-1' : ''} />
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-6 py-3 font-mono text-[10px] tracking-[0.14em] text-[var(--ink-3)] uppercase">
          <div className="flex items-center gap-5">
            <span>{t.search.navigateHint}</span>
            <span>{t.search.openHint}</span>
            <span>{t.search.closeHint}</span>
          </div>
          <span className="tabular-nums">{results.length}</span>
        </div>
      </div>
    </div>
  );
}
