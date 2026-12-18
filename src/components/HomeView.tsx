import { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { CATEGORIES, TOOLS } from '../tools/registry';
import { filterTools } from '../lib/search';
import { useI18n } from '../i18n';
import type { CategoryId, ToolDefinition } from '../types/tool';
import { Arrow } from './BrandMark';
import { ToolRow } from './ToolRow';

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

/* Bands alternate so no two neighbours share a colour. */
const BAND_TONES = ['tone-surface', 'tone-raised'] as const;
const PREVIEW_COUNT = 6;

const pad = (n: number) => String(n).padStart(2, '0');

/** Split "A, B on your C" into the staggered headline; any other wording is shown as written. */
function HeroHeadline({ text }: { text: string }) {
  const m = /^(.*?,) (.*) (on your) (.*)$/.exec(text);
  if (!m) return <>{text}</>;
  const [, first, second, joiner, last] = m;
  return (
    <span className="cx-headline">
      <span>{first}</span>{' '}
      <span>{second}</span>{' '}
      <span className="cx-headline-right">
        <em className="cx-em">{joiner}</em> {last}
      </span>
    </span>
  );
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

  const row = (tool: ToolDefinition, showCategory = false) => (
    <ToolRow
      key={tool.id}
      tool={tool}
      isFavorite={favorites.includes(tool.id)}
      showCategory={showCategory}
      onSelect={onSelectTool}
      onToggleFavorite={onToggleFavorite}
    />
  );

  /* ---------- Category, favorites and recent pages ---------- */
  if (mode !== 'home') {
    const cat = mode === 'category' && selectedCategory ? CATEGORIES.find((c) => c.id === selectedCategory) : undefined;
    const Icon = cat?.icon;
    const kickerLabel =
      mode === 'category' && selectedCategory ? 'Category' : mode === 'favorites' ? t.nav.favorites : t.nav.recent;
    const kicker = `${kickerLabel} | ${filteredTools.length} ${t.home.toolCountSuffix}`;
    const title =
      mode === 'category' && selectedCategory
        ? t.categories[selectedCategory].name
        : mode === 'favorites'
          ? t.home.favoritesTitle
          : t.home.recentTitle;
    const description =
      mode === 'category' && selectedCategory ? t.categories[selectedCategory].description : undefined;

    return (
      <>
        <section className="tone-surface">
          <div className="as-wrap pt-10 pb-14 lg:pt-16 lg:pb-20">
            <button type="button" onClick={() => onSelectCategory(undefined)} className="as-cta mb-10 lg:mb-14">
              <Arrow back />
              {t.nav.allTools}
            </button>
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-[735px]">
                <div className="as-kicker">{kicker}</div>
                <h1 className="as-display-hero mt-2">{title}</h1>
                {description && <p className="as-standfirst mt-2.5 max-w-[620px] text-[var(--ink-2)]">{description}</p>}
              </div>
              {Icon && (
                <span className="hidden size-24 shrink-0 items-center justify-center border border-[var(--line-soft)] text-[var(--accent)] lg:flex">
                  <Icon className="size-10" strokeWidth={1} />
                </span>
              )}
              {mode === 'recent' && recent.length > 0 && (
                <button type="button" onClick={onClearRecent} className="jk-btn self-start lg:self-end">
                  <Trash2 className="size-3.5" strokeWidth={1.5} />
                  <span>{t.home.clearRecent}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="tone-raised">
          <div className="as-wrap as-band">
            {filteredTools.length > 0 ? (
              <div className="as-grid as-grid-3">{filteredTools.map((tool) => row(tool, mode !== 'category'))}</div>
            ) : (
              <p className="as-standfirst max-w-[620px] text-[var(--ink-2)]">
                {mode === 'favorites' ? t.home.emptyFavorites : mode === 'recent' ? t.home.emptyRecent : t.home.emptySearchTitle}
              </p>
            )}
          </div>
        </section>
      </>
    );
  }

  /* ---------- Home ---------- */
  const searching = searchText.trim().length > 0;

  return (
    <>
      {/* Hero */}
      <section className="tone-surface">
        <div className="as-wrap pt-10 pb-16 lg:pt-12 lg:pb-[115px]">
          <div className="grid gap-14 xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] xl:gap-16">
            <div className="flex flex-col justify-end">
              <div aria-hidden="true" className="cx-grid-bg mb-8 h-24 lg:h-auto lg:min-h-24 lg:flex-1" />
              <div className="as-kicker">{t.home.heroEyebrow}</div>
              <h1 className="as-display-hero cx-hero-title mt-2 max-w-[735px]">
                <HeroHeadline text={t.home.heroTitle} />
              </h1>
              <p className="as-standfirst mt-6 max-w-[620px] text-[var(--ink-2)]">{t.home.heroSubtitle}</p>

              <label className="mt-10 flex items-center gap-3 border-b border-[var(--line-mid)] pb-3 transition-colors duration-300 focus-within:border-[var(--accent)] lg:mt-14">
                <Search className="size-5 shrink-0 text-[var(--accent)]" strokeWidth={1.25} />
                <span className="sr-only">{t.nav.searchPlaceholder}</span>
                <input
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={t.home.searchHint}
                  className="w-full min-w-0 bg-transparent text-[16px] leading-[24px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-4)] lg:text-[18px]"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    className="shrink-0 font-mono text-[11px] tracking-[0.18em] text-[var(--ink-3)] uppercase hover:text-[var(--ink)]"
                  >
                    {t.common.clear}
                  </button>
                )}
              </label>
            </div>

            {/* Category index */}
            <nav aria-label={t.nav.categories} className="self-end">
              <div className="as-kicker mb-4">{t.nav.categories}</div>
              <div className="border-t border-[var(--line-soft)]">
                {CATEGORIES.map((cat, i) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="as-row w-full !items-center !gap-4 !py-3"
                  >
                    <span className="cx-index w-6">{pad(i + 1)}</span>
                    <span className="flex-1 text-[15px]">{t.categories[cat.id].name}</span>
                    <span className="text-[12px] text-[var(--ink-3)] tabular-nums">
                      {TOOLS.filter((x) => x.category === cat.id).length}
                    </span>
                    <Arrow />
                  </button>
                ))}
              </div>
            </nav>
          </div>
        </div>
      </section>

      {searching ? (
        <section className="tone-raised" aria-live="polite">
          <div className="as-wrap as-band">
            <div className="as-kicker">
              {filteredTools.length} {t.home.toolCountSuffix}
            </div>
            {filteredTools.length > 0 ? (
              <div className="as-grid as-grid-3 mt-8">{filteredTools.map((tool) => row(tool, true))}</div>
            ) : (
              <div className="mt-8 max-w-[620px]">
                <h2 className="as-display-section">{t.home.emptySearchTitle}</h2>
                <p className="as-standfirst mt-2.5 text-[var(--ink-2)]">{t.home.emptySearchDesc}</p>
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Figures band */}
          <section className="tone-surface border-t border-[var(--line-soft)]">
            <div className="as-wrap grid grid-cols-3 gap-6 py-8">
              {[
                { n: String(TOOLS.length), label: t.home.statsTools },
                { n: pad(CATEGORIES.length), label: t.home.statsCategories },
                { n: '0', label: 'Uploads' },
              ].map((s) => (
                <div key={s.label} className="border-l border-[var(--line-soft)] pl-4 first:border-l-0 first:pl-0">
                  <div className="as-numeral">{s.n}</div>
                  <div className="as-stat-label mt-1">{s.label}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Featured */}
          <section className="tone-raised">
            <div className="as-wrap as-band">
              <div className="as-kicker">Explore</div>
              <h2 className="as-display-section mt-2">{t.home.featuredTitle}</h2>
              <div className="as-grid as-grid-3 mt-10">{featuredTools.map((tool) => row(tool, true))}</div>
            </div>
          </section>

          {/* One band per category, text half alternating sides */}
          {CATEGORIES.map((cat, i) => {
            const catTools = TOOLS.filter((tool) => tool.category === cat.id);
            const flip = i % 2 === 1;
            return (
              <section key={cat.id} className={BAND_TONES[i % BAND_TONES.length]} data-cat={cat.id}>
                <div className="as-wrap as-band as-band-tall">
                  <div
                    className={`grid gap-10 lg:gap-16 xl:gap-20 ${
                      flip
                        ? 'lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]'
                        : 'lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]'
                    }`}
                  >
                    <div className={`flex flex-col ${flip ? 'lg:order-2' : ''}`}>
                      <div className="as-kicker">
                        <span className="cx-index">{pad(i + 1)}</span> | {catTools.length} {t.home.toolCountSuffix}
                      </div>
                      <h2 className="as-display-section mt-2">{t.categories[cat.id].name}</h2>
                      <p className="mt-2.5 max-w-[470px] text-[16px] leading-[24px] text-[var(--ink-2)]">
                        {t.categories[cat.id].description}
                      </p>
                      <button type="button" onClick={() => onSelectCategory(cat.id)} className="as-cta mt-10 self-start lg:mt-5">
                        Explore all
                        <Arrow />
                      </button>
                    </div>
                    <div className={`as-grid as-grid-2 self-start ${flip ? 'lg:order-1' : ''}`}>
                      {catTools.slice(0, PREVIEW_COUNT).map((tool) => row(tool))}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}

          {/* The one emphasis panel */}
          <section className="tone-emphasis">
            <div className="as-wrap as-band">
              <div className="max-w-[735px]">
                <div className="as-kicker">{t.home.statsPrivacy} | {t.home.statsPrivacyValue}</div>
                <h2 className="as-display-section mt-2">Nothing you open here leaves your device</h2>
                <p className="mt-2.5 max-w-[620px] text-[16px] leading-[24px]">{t.home.footerNote}</p>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
