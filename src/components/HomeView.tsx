import { useMemo, useState } from 'react';
import { ArrowUpRight, Search, Star, Trash2 } from 'lucide-react';
import { CATEGORIES, TOOLS } from '../tools/registry';
import { filterTools } from '../lib/search';
import { useI18n } from '../i18n';
import type { CategoryId, ToolDefinition } from '../types/tool';

interface HomeViewProps {
  mode: 'home' | 'category' | 'favorites' | 'recent';
  selectedCategory?: CategoryId;
  favorites: string[];
  recent: string[];
  onSelectTool: (toolId: string) => void;
  onToggleFavorite: (toolId: string) => void;
  onSelectCategory: (cat?: CategoryId) => void;
  onClearRecent: () => void;
}

export function HomeView({
  mode,
  selectedCategory,
  favorites,
  recent,
  onSelectTool,
  onToggleFavorite,
  onSelectCategory,
  onClearRecent,
}: HomeViewProps) {
  const { t } = useI18n();
  const [searchText, setSearchText] = useState('');

  const filteredTools = useMemo(() => {
    let base = TOOLS;
    if (mode === 'category' && selectedCategory) {
      base = TOOLS.filter((tool) => tool.category === selectedCategory);
    } else if (mode === 'favorites') {
      base = favorites.map((id) => TOOLS.find((x) => x.id === id)).filter((x): x is ToolDefinition => Boolean(x));
    } else if (mode === 'recent') {
      base = recent.map((id) => TOOLS.find((x) => x.id === id)).filter((x): x is ToolDefinition => Boolean(x));
    }
    return filterTools(base, searchText);
  }, [mode, selectedCategory, favorites, recent, searchText]);

  const featuredTools = useMemo(() => TOOLS.filter((tool) => tool.featured), []);

  const renderCard = (tool: ToolDefinition) => {
    const Icon = tool.icon;
    const cat = CATEGORIES.find((c) => c.id === tool.category);
    const meta = t.tools[tool.id];
    const isFav = favorites.includes(tool.id);

    return (
      <div
        key={tool.id}
        data-cat={tool.category}
        className="jk-card jk-press group relative flex flex-col justify-between p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectTool(tool.id)}
            className="flex flex-1 items-start gap-3 text-left"
          >
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[var(--ink)] text-[#111] shadow-[var(--sh-sm)]"
              style={{ background: cat?.colorVar ?? 'var(--yellow)' }}
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] leading-snug font-bold tracking-tight group-hover:underline">
                {meta?.title ?? tool.id}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-3)]">{meta?.summary}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(tool.id)}
            aria-label={isFav ? t.common.removeFavorite : t.common.addFavorite}
            className="flex size-7 shrink-0 items-center justify-center rounded-md border border-transparent hover:border-[var(--ink)] hover:bg-[var(--hover)]"
          >
            <Star
              className={`size-4 ${isFav ? 'fill-[var(--yellow)] text-[var(--ink)]' : 'text-[var(--ink-3)]'}`}
            />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[var(--line-soft)] pt-2.5">
          <span className="font-mono text-[11px] font-bold text-[var(--ink-3)]">
            {t.categories[tool.category].name}
          </span>
          <button
            type="button"
            onClick={() => onSelectTool(tool.id)}
            className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[var(--ink)]"
          >
            <span>{tool.id}</span>
            <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {mode === 'home' && (
        <section className="jk-card relative overflow-hidden bg-[var(--surface)] p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--ink)] bg-[var(--yellow)] px-3 py-1 font-mono text-[11px] font-bold text-[#111]">
                {t.home.heroEyebrow}
              </div>
              <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-4xl">
                {t.home.heroTitle}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--ink-2)] sm:text-[15px]">
                {t.home.heroSubtitle}
              </p>
            </div>

            <div className="grid shrink-0 grid-cols-3 gap-2.5">
              <div className="jk-card-flat bg-[var(--paper)] px-3.5 py-2.5 text-center">
                <div className="font-mono text-xl font-bold">{TOOLS.length}</div>
                <div className="jk-label mt-0.5">{t.home.statsTools}</div>
              </div>
              <div className="jk-card-flat bg-[var(--paper)] px-3.5 py-2.5 text-center">
                <div className="font-mono text-xl font-bold">{CATEGORIES.length}</div>
                <div className="jk-label mt-0.5">{t.home.statsCategories}</div>
              </div>
              <div className="jk-card-flat bg-[var(--acid)] px-3.5 py-2.5 text-center text-[#111]">
                <div className="font-mono text-sm leading-7 font-bold">{t.home.statsPrivacyValue}</div>
                <div className="font-mono text-[10px] font-bold uppercase opacity-80">{t.home.statsPrivacy}</div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2.5 rounded-lg border border-[var(--ink)] bg-[var(--field)] px-3.5 py-2.5 shadow-[var(--sh-sm)]">
            <Search className="size-4 shrink-0 text-[var(--ink-3)]" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t.home.searchHint}
              className="w-full bg-transparent text-sm font-medium outline-none"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="font-mono text-xs font-bold text-[var(--ink-3)] hover:text-[var(--ink)]"
              >
                {t.common.clear}
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSelectCategory(undefined)}
              className="jk-badge cursor-pointer bg-[var(--ink)] text-[var(--paper)]"
            >
              {t.home.allCategoryFilter} ({TOOLS.length})
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="jk-badge cursor-pointer transition-transform hover:-translate-y-0.5"
              >
                <span
                  className="size-2.5 rounded-xs border border-[var(--ink)]"
                  style={{ background: cat.colorVar }}
                />
                <span>{t.categories[cat.id].name}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {mode === 'category' && selectedCategory && (
        <section
          data-cat={selectedCategory}
          className="jk-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-4">
            <span
              className="flex size-12 items-center justify-center rounded-lg border border-[var(--ink)] text-[#111] shadow-[var(--sh-sm)]"
              style={{ background: CATEGORIES.find((c) => c.id === selectedCategory)?.colorVar }}
            >
              {(() => {
                const Icon = CATEGORIES.find((c) => c.id === selectedCategory)!.icon;
                return <Icon className="size-6" />;
              })()}
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{t.categories[selectedCategory].name}</h1>
              <p className="text-sm text-[var(--ink-2)]">{t.categories[selectedCategory].description}</p>
            </div>
          </div>
          <span className="jk-badge self-start sm:self-center">
            {filteredTools.length} {t.home.toolCountSuffix}
          </span>
        </section>
      )}

      {mode === 'favorites' && (
        <section className="jk-card flex items-center justify-between p-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t.home.favoritesTitle}</h1>
            <p className="mt-1 text-sm text-[var(--ink-3)]">
              {favorites.length} {t.home.toolCountSuffix}
            </p>
          </div>
        </section>
      )}

      {mode === 'recent' && (
        <section className="jk-card flex items-center justify-between p-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t.home.recentTitle}</h1>
            <p className="mt-1 text-sm text-[var(--ink-3)]">
              {recent.length} {t.home.toolCountSuffix}
            </p>
          </div>
          {recent.length > 0 && (
            <button type="button" onClick={onClearRecent} className="jk-btn text-xs">
              <Trash2 className="size-3.5" />
              <span>{t.home.clearRecent}</span>
            </button>
          )}
        </section>
      )}

      {mode === 'home' && !searchText && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight uppercase">{t.home.featuredTitle}</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{featuredTools.map(renderCard)}</div>
        </section>
      )}

      {mode === 'home' && !searchText ? (
        <div className="space-y-8">
          {CATEGORIES.map((cat) => {
            const catTools = TOOLS.filter((tool) => tool.category === cat.id);
            return (
              <section key={cat.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="size-3.5 rounded-[3px] border border-[var(--ink)]"
                      style={{ background: cat.colorVar }}
                    />
                    <h2 className="text-base font-bold tracking-tight">{t.categories[cat.id].name}</h2>
                    <span className="hidden text-xs text-[var(--ink-3)] sm:inline">
                      — {t.categories[cat.id].description}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[var(--ink-3)]">
                    {catTools.length} {t.home.toolCountSuffix}
                  </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{catTools.map(renderCard)}</div>
              </section>
            );
          })}
        </div>
      ) : filteredTools.length > 0 ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map(renderCard)}
        </section>
      ) : (
        <section className="jk-card-flat p-10 text-center">
          <h3 className="text-base font-bold">
            {mode === 'favorites'
              ? t.home.emptyFavorites
              : mode === 'recent'
                ? t.home.emptyRecent
                : t.home.emptySearchTitle}
          </h3>
          {mode !== 'favorites' && mode !== 'recent' && (
            <p className="mt-1.5 text-sm text-[var(--ink-3)]">{t.home.emptySearchDesc}</p>
          )}
        </section>
      )}

      <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t-2 border-[var(--line-soft)] pt-4 pb-6 text-center text-xs text-[var(--ink-3)]">
        <span>{t.home.footerNote}</span>
        <span aria-hidden="true">·</span>
        <span>
          Inspired by{' '}
          <a
            href="https://jellykit.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[var(--ink)] underline decoration-2 underline-offset-2"
          >
            Jellykit.org
          </a>
        </span>
      </footer>
    </div>
  );
}
