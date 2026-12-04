import { Suspense } from 'react';
import { ArrowLeft, Star } from 'lucide-react';
import { CATEGORIES } from '../tools/registry';
import { useI18n } from '../i18n';
import type { ToolDefinition } from '../types/tool';

interface ToolShellProps {
  tool: ToolDefinition;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onBackHome: () => void;
}

export function ToolShell({ tool, isFavorite, onToggleFavorite, onBackHome }: ToolShellProps) {
  const { t } = useI18n();
  const Icon = tool.icon;
  const cat = CATEGORIES.find((c) => c.id === tool.category);
  const meta = t.tools[tool.id];
  const ToolComponent = tool.component;

  return (
    <div data-cat={tool.category} className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <div className="jk-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-[var(--ink)] text-[#111] shadow-[var(--sh-sm)]"
              style={{ background: cat?.colorVar ?? 'var(--yellow)' }}
            >
              <Icon className="size-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="jk-badge">{t.categories[tool.category].name}</span>
                <span className="font-mono text-[11px] font-bold text-[var(--ink-3)]">{t.nav.localBadge}</span>
              </div>
              <h1 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">
                {meta?.title ?? tool.id}
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-2)]">{meta?.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={onToggleFavorite} className="jk-btn text-xs">
              <Star
                className={`size-4 ${isFavorite ? 'fill-[var(--yellow)] text-[var(--ink)]' : ''}`}
              />
              <span>{isFavorite ? t.common.removeFavorite : t.common.addFavorite}</span>
            </button>
            <button type="button" onClick={onBackHome} className="jk-btn text-xs">
              <ArrowLeft className="size-4" />
              <span>{t.common.backHome}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="jk-card p-5 sm:p-6">
        <Suspense
          fallback={
            <div className="py-12 text-center font-mono text-sm text-[var(--ink-3)]">
              {t.common.loadingTool}
            </div>
          }
        >
          <ToolComponent key={tool.id} {...(tool.props ?? {})} />
        </Suspense>
      </div>
    </div>
  );
}
