import { Suspense } from 'react';
import { Star } from 'lucide-react';
import { TOOLS } from '../tools/registry';
import { useI18n } from '../i18n';
import type { CategoryId, ToolDefinition } from '../types/tool';
import { Arrow } from './BrandMark';
import { ToolRow } from './ToolRow';

interface ToolShellProps {
  tool: ToolDefinition;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenCategory: (category: CategoryId) => void;
  onSelectTool: (toolId: string) => void;
}

/** Tool page: article-style header, the workspace on a raised band, then related tools. */
export function ToolShell({ tool, isFavorite, onToggleFavorite, onOpenCategory, onSelectTool }: ToolShellProps) {
  const { t } = useI18n();
  const Icon = tool.icon;
  const meta = t.tools[tool.id];
  const ToolComponent = tool.component;
  const categoryName = t.categories[tool.category].name;
  const related = TOOLS.filter((x) => x.category === tool.category && x.id !== tool.id).slice(0, 6);

  return (
    <div data-cat={tool.category}>
      <section className="tone-surface">
        <div className="as-wrap pt-8 pb-10 lg:pt-10 lg:pb-14">
          <button type="button" onClick={() => onOpenCategory(tool.category)} className="as-cta">
            <Arrow back />
            {categoryName}
          </button>

          <div className="mt-10 flex flex-col gap-8 lg:mt-14 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-[735px]">
              <div className="as-kicker">
                {categoryName} | {t.nav.localBadge}
              </div>
              <h1 className="as-display-hero mt-6 lg:mt-10">{meta?.title ?? tool.id}</h1>
              <p className="as-standfirst mt-2.5 max-w-[620px] text-[var(--ink-2)]">{meta?.description}</p>
            </div>

            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-pressed={isFavorite}
                className="as-cta"
              >
                <Star
                  className={`size-4 ${isFavorite ? 'fill-[var(--accent)] text-[var(--accent)]' : 'text-[var(--accent)]'}`}
                  strokeWidth={1.25}
                />
                {isFavorite ? t.common.removeFavorite : t.common.addFavorite}
              </button>
              <span className="hidden size-16 items-center justify-center border border-[var(--line-soft)] text-[var(--accent)] lg:flex">
                <Icon className="size-7" strokeWidth={1} />
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="tone-raised as-workspace">
        <div className="as-wrap py-8 lg:py-12">
          <Suspense
            fallback={
              <div className="py-16 text-center text-[12px] tracking-[1px] text-[var(--ink-3)] uppercase">
                {t.common.loadingTool}
              </div>
            }
          >
            <ToolComponent key={tool.id} {...(tool.props ?? {})} />
          </Suspense>
        </div>
      </section>

      {related.length > 0 && (
        <section className="tone-surface">
          <div className="as-wrap as-band">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <div className="as-kicker">More in {categoryName}</div>
                <h2 className="as-display-section mt-6 lg:mt-10">Related tools</h2>
              </div>
              <button type="button" onClick={() => onOpenCategory(tool.category)} className="as-cta">
                Explore all
                <Arrow />
              </button>
            </div>
            <div className="as-grid as-grid-3 mt-10">
              {related.map((x) => (
                <ToolRow key={x.id} tool={x} isFavorite={false} onSelect={onSelectTool} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
