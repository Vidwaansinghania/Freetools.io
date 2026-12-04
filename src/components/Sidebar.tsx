import {
  Clock,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Star,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { CATEGORIES, TOOLS } from '../tools/registry';
import { useI18n } from '../i18n';
import type { CategoryId } from '../types/tool';

export type ActiveRoute =
  | { type: 'home' }
  | { type: 'category'; category: CategoryId }
  | { type: 'favorites' }
  | { type: 'recent' }
  | { type: 'tool'; toolId: string };

interface SidebarProps {
  route: ActiveRoute;
  onNavigate: (next: ActiveRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  favoritesCount: number;
  recentCount: number;
}

export function Sidebar({
  route,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  favoritesCount,
  recentCount,
}: SidebarProps) {
  const { t } = useI18n();

  const categoryCounts = CATEGORIES.reduce<Record<CategoryId, number>>((acc, c) => {
    acc[c.id] = TOOLS.filter((tool) => tool.category === c.id).length;
    return acc;
  }, {} as Record<CategoryId, number>);

  const activeCategory =
    route.type === 'category'
      ? route.category
      : route.type === 'tool'
        ? TOOLS.find((x) => x.id === route.toolId)?.category
        : undefined;

  const navItemClass = (active: boolean) =>
    `flex w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left text-[13px] font-bold transition-colors ${
      active
        ? 'border-[var(--ink)] bg-[var(--surface)] shadow-[var(--sh-sm)] text-[var(--ink)]'
        : 'border-transparent text-[var(--ink-2)] hover:border-[var(--ink)] hover:bg-[var(--hover)]'
    }`;

  const renderBody = (isMobile: boolean) => (
    <div className="flex h-full flex-col">
      <div className="flex h-[var(--header-height)] shrink-0 items-center border-b border-[var(--line-soft)] px-3.5">
        <button
          type="button"
          onClick={() => {
            onNavigate({ type: 'home' });
            if (isMobile) onCloseMobile();
          }}
          className="flex items-center gap-2.5 overflow-hidden text-left"
        >
          <BrandMark size={26} />
          {(!collapsed || isMobile) && (
            <span className="truncate text-[17px] leading-none font-bold tracking-[-0.04em] uppercase">
              Freetools.io
            </span>
          )}
        </button>

        <div className="ml-auto">
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t.nav.closeMenu}
              className="flex size-8 items-center justify-center rounded-md border border-transparent hover:border-[var(--ink)]"
            >
              <X className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
              className="flex size-8 items-center justify-center rounded-md border border-transparent hover:border-[var(--ink)]"
            >
              {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3.5">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              onNavigate({ type: 'home' });
              if (isMobile) onCloseMobile();
            }}
            className={navItemClass(route.type === 'home')}
            title={t.nav.home}
          >
            <Home className="size-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <>
                <span className="truncate">{t.nav.home}</span>
                <span className="ml-auto font-mono text-[11px] text-[var(--ink-3)]">{TOOLS.length}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigate({ type: 'favorites' });
              if (isMobile) onCloseMobile();
            }}
            className={navItemClass(route.type === 'favorites')}
            title={t.nav.favorites}
          >
            <Star className="size-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <>
                <span className="truncate">{t.nav.favorites}</span>
                {favoritesCount > 0 && (
                  <span className="ml-auto font-mono text-[11px] text-[var(--ink-3)]">{favoritesCount}</span>
                )}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigate({ type: 'recent' });
              if (isMobile) onCloseMobile();
            }}
            className={navItemClass(route.type === 'recent')}
            title={t.nav.recent}
          >
            <Clock className="size-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <>
                <span className="truncate">{t.nav.recent}</span>
                {recentCount > 0 && (
                  <span className="ml-auto font-mono text-[11px] text-[var(--ink-3)]">{recentCount}</span>
                )}
              </>
            )}
          </button>
        </div>

        <div>
          {(!collapsed || isMobile) && (
            <div className="jk-label mb-2 px-2.5">{t.nav.categories}</div>
          )}
          <div className="space-y-1">
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onNavigate({ type: 'category', category: cat.id });
                    if (isMobile) onCloseMobile();
                  }}
                  className={navItemClass(isActive)}
                  title={t.categories[cat.id].name}
                >
                  <span
                    className="size-3 shrink-0 rounded-[3px] border border-[var(--ink)]"
                    style={{ background: cat.colorVar }}
                  />
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="truncate">{t.categories[cat.id].name}</span>
                      <span className="ml-auto font-mono text-[11px] text-[var(--ink-3)]">
                        {categoryCounts[cat.id]}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {(!collapsed || isMobile) && (
        <div className="border-t border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-2.5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[var(--ink-2)]">
            <span className="inline-block size-2 rounded-full bg-[var(--success)]" />
            <span className="truncate">{t.nav.localBadge}</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        aria-label="Main navigation"
        className={`relative z-10 hidden h-full shrink-0 flex-col border-e border-[var(--line-soft)] bg-[var(--paper-2)] transition-[width] duration-150 md:flex ${
          collapsed ? 'w-[68px]' : 'w-[var(--sidebar-width)]'
        }`}
      >
        {renderBody(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[272px] flex-col border-e border-[var(--line-soft)] bg-[var(--paper-2)] shadow-[var(--sh-lg)]">
            {renderBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
