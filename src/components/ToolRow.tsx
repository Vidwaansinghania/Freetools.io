import { Star } from 'lucide-react';
import { useI18n } from '../i18n';
import type { ToolDefinition } from '../types/tool';
import { Arrow } from './BrandMark';

interface ToolRowProps {
  tool: ToolDefinition;
  isFavorite: boolean;
  showCategory?: boolean;
  onSelect: (toolId: string) => void;
  onToggleFavorite?: (toolId: string) => void;
}

/** One tool as a hairline-ruled list cell: icon, title, summary, sliding arrow. */
export function ToolRow({ tool, isFavorite, showCategory = false, onSelect, onToggleFavorite }: ToolRowProps) {
  const { t } = useI18n();
  const Icon = tool.icon;
  const meta = t.tools[tool.id];

  return (
    <div className="as-row" data-cat={tool.category}>
      <button
        type="button"
        onClick={() => onSelect(tool.id)}
        className="flex min-w-0 flex-1 items-start gap-4 text-left"
      >
        <span className="as-icon-box">
          <Icon className="size-[18px]" strokeWidth={1.25} />
        </span>
        <span className="min-w-0 flex-1">
          {showCategory && (
            <span className="mb-1 block font-mono text-[10px] leading-[14px] tracking-[0.18em] text-[var(--ink-3)] uppercase">
              {t.categories[tool.category].name}
            </span>
          )}
          <span className="as-heading-sm block">{meta?.title ?? tool.id}</span>
          <span className="mt-1 line-clamp-2 block text-[14px] leading-[21.7px] text-[var(--ink-3)]">
            {meta?.summary}
          </span>
        </span>
        <Arrow className="mt-1 hidden sm:block" />
      </button>

      {onToggleFavorite && (
        <button
          type="button"
          onClick={() => onToggleFavorite(tool.id)}
          aria-label={isFavorite ? t.common.removeFavorite : t.common.addFavorite}
          aria-pressed={isFavorite}
          className="-mt-1 flex size-8 shrink-0 items-center justify-center text-[var(--ink-3)] transition-colors duration-300 hover:text-[var(--ink)]"
        >
          <Star
            className={`size-4 ${isFavorite ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`}
            strokeWidth={1.25}
          />
        </button>
      )}
    </div>
  );
}
