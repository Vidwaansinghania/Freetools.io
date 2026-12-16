import type { LucideIcon } from 'lucide-react';
import type { CategoryId, ToolMeta } from '../../types/tool';

/** Builders for tools that run on the shared spec engines. `id` doubles as the spec key unless `spec` is given. */
export function maker(category: CategoryId) {
  const make = (engine: string, id: string, icon: LucideIcon, title: string, summary: string, keywords: string[] = [], props?: Record<string, unknown>): ToolMeta => ({
    id,
    category,
    icon,
    title,
    summary,
    engine,
    keywords,
    props: props ?? { id },
  });
  return {
    /** Text in, text or table out */
    t: (id: string, icon: LucideIcon, title: string, summary: string, keywords?: string[], spec?: string) =>
      make('transform', id, icon, title, summary, keywords, spec ? { id: spec } : undefined),
    /** Form of options in, result cards out */
    c: (id: string, icon: LucideIcon, title: string, summary: string, keywords?: string[], spec?: string) =>
      make('calc', id, icon, title, summary, keywords, spec ? { id: spec } : undefined),
    /** Searchable reference table */
    r: (id: string, icon: LucideIcon, title: string, summary: string, keywords?: string[], spec?: string) =>
      make('ref', id, icon, title, summary, keywords, spec ? { id: spec } : undefined),
    /** Any other engine */
    e: (engine: string, id: string, icon: LucideIcon, title: string, summary: string, keywords?: string[], props?: Record<string, unknown>) =>
      make(engine, id, icon, title, summary, keywords, props ?? {}),
  };
}
