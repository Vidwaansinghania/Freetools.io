import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

export type CategoryId =
  | 'images'
  | 'pdf'
  | 'developer'
  | 'data'
  | 'text'
  | 'design'
  | 'security'
  | 'files'
  | 'utilities'
  | 'social'
  | 'business'
  | 'career';

export interface CategoryMeta {
  id: CategoryId;
  colorVar: string;
  icon: LucideIcon;
}

export interface ToolDefinition {
  id: string;
  category: CategoryId;
  icon: LucideIcon;
  featured?: boolean;
  /** Extra search aliases for instant search */
  keywords: string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: LazyExoticComponent<ComponentType<any>>;
  /** Preset passed to the component, so one engine can back several tools */
  props?: Record<string, unknown>;
}

/** Plain data for a tool that shares an engine. Kept free of component imports so i18n can read it. */
export interface ToolMeta {
  id: string;
  category: CategoryId;
  icon: LucideIcon;
  title: string;
  summary: string;
  keywords: string[];
  /** Key into the engine table in tools/engines.ts */
  engine: string;
  props?: Record<string, unknown>;
}
