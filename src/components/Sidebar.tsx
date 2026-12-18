import { useEffect, useRef } from 'react';
import { Clock, LayoutGrid, PanelLeftClose, PanelLeftOpen, Star } from 'lucide-react';
import { BrandMark, MenuGlyph } from './BrandMark';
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
  const drawerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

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

  // Drawer: Escape closes it, focus moves in on open and back out on close.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const id = window.setTimeout(() => closeRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [mobileOpen, onCloseMobile]);

  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return;
    if (mobileOpen) el.removeAttribute('inert');
    else el.setAttribute('inert', '');
  }, [mobileOpen]);

  const go = (next: ActiveRoute, isMobile: boolean) => {
    onNavigate(next);
    if (isMobile) onCloseMobile();
  };

  /* ---------- Desktop rail ---------- */
  const railItem = (active: boolean) =>
    `group flex w-full items-center gap-3 rounded-sm px-3 py-2 text-left text-[14px] leading-[20px] transition-colors duration-300 ${
      active ? 'bg-[var(--tint)] text-[var(--ink)]' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
    }`;

  const countCls = (active: boolean) =>
    `ml-auto text-[12px] tabular-nums ${active ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]'}`;

  const showText = !collapsed;

  const rail = (
    <aside
      aria-label="Main navigation"
      className={`tone-raised relative z-10 hidden h-full shrink-0 flex-col border-e border-[var(--line-soft)] transition-[width] duration-300 lg:flex ${
        collapsed ? 'w-[68px]' : 'w-[var(--sidebar-width)]'
      }`}
    >
      <div className="flex h-[var(--header-height)] shrink-0 items-center gap-2 px-5">
        {showText && (
          <button type="button" onClick={() => go({ type: 'home' }, false)} className="min-w-0 text-left">
            <BrandMark />
          </button>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
          className={`flex size-8 items-center justify-center text-[var(--ink-3)] hover:text-[var(--ink)] ${showText ? 'ml-auto' : 'mx-auto'}`}
        >
          {collapsed ? <PanelLeftOpen className="size-4" strokeWidth={1.25} /> : <PanelLeftClose className="size-4" strokeWidth={1.25} />}
        </button>
      </div>

      <nav className="flex-1 space-y-8 overflow-y-auto px-3 pt-4 pb-6">
        <div className="space-y-0.5">
          {[
            { r: { type: 'home' } as ActiveRoute, active: route.type === 'home', Icon: LayoutGrid, label: t.nav.allTools, count: TOOLS.length },
            { r: { type: 'favorites' } as ActiveRoute, active: route.type === 'favorites', Icon: Star, label: t.nav.favorites, count: favoritesCount },
            { r: { type: 'recent' } as ActiveRoute, active: route.type === 'recent', Icon: Clock, label: t.nav.recent, count: recentCount },
          ].map(({ r, active, Icon, label, count }) => (
            <button
              key={label}
              type="button"
              onClick={() => go(r, false)}
              className={railItem(active)}
              title={label}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className={`size-4 shrink-0 ${active ? 'text-[var(--accent)]' : ''}`} strokeWidth={1.25} />
              {showText && (
                <>
                  <span className="truncate">{label}</span>
                  {count > 0 && <span className={countCls(active)}>{count}</span>}
                </>
              )}
            </button>
          ))}
        </div>

        <div>
          {showText && <div className="as-kicker mb-3 px-3 !text-[11px] !leading-[16px]">{t.nav.categories}</div>}
          <div className="space-y-0.5">
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => go({ type: 'category', category: cat.id }, false)}
                  className={railItem(isActive)}
                  title={t.categories[cat.id].name}
                  aria-current={route.type === 'category' && isActive ? 'page' : undefined}
                >
                  <Icon className={`size-4 shrink-0 ${isActive ? 'text-[var(--accent)]' : ''}`} strokeWidth={1.25} />
                  {showText && (
                    <>
                      <span className="truncate">{t.categories[cat.id].name}</span>
                      <span className={countCls(isActive)}>{categoryCounts[cat.id]}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {showText && (
        <div className="border-t border-[var(--line-soft)] px-6 py-4">
          <div className="flex items-center gap-2.5 font-mono text-[10px] tracking-[0.14em] text-[var(--ink-3)] uppercase">
            <span className="inline-block size-1.5 rounded-full bg-[var(--accent)]" />
            <span className="truncate">{t.nav.localBadge}</span>
          </div>
        </div>
      )}
    </aside>
  );

  /* ---------- Mobile drawer: translucent, from the left ---------- */
  const drawerLink = (active: boolean) =>
    `as-nav-link flex w-full items-baseline gap-3 py-2.5 text-left text-[16px] leading-[20px] ${
      active ? 'text-[var(--accent)]' : 'text-[var(--ink)]'
    }`;

  const drawer = (
    <div className="lg:hidden">
      <div
        className="as-scrim fixed inset-0 z-40"
        data-open={mobileOpen}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        ref={drawerRef}
        aria-label="Main navigation"
        aria-hidden={!mobileOpen}
        data-open={mobileOpen}
        className="as-drawer as-drawer-material fixed inset-y-0 left-0 z-50 flex w-[min(408px,88vw)] flex-col"
      >
        <div className="flex h-[var(--header-height)] shrink-0 items-center gap-4 px-[var(--gutter)]">
          <button
            ref={closeRef}
            type="button"
            onClick={onCloseMobile}
            aria-label={t.nav.closeMenu}
            className="-ml-2 flex size-9 items-center justify-center"
          >
            <MenuGlyph open />
          </button>
          <BrandMark />
        </div>

        <nav className="flex-1 overflow-y-auto px-[var(--gutter)] pt-6 pb-8">
          <div className="space-y-1">
            <button type="button" onClick={() => go({ type: 'home' }, true)} className={drawerLink(route.type === 'home')}>
              {t.nav.allTools}
              <span className="text-[12px] text-[var(--ink-3)]">{TOOLS.length}</span>
            </button>
            <button type="button" onClick={() => go({ type: 'favorites' }, true)} className={drawerLink(route.type === 'favorites')}>
              {t.nav.favorites}
              {favoritesCount > 0 && <span className="text-[12px] text-[var(--ink-3)]">{favoritesCount}</span>}
            </button>
            <button type="button" onClick={() => go({ type: 'recent' }, true)} className={drawerLink(route.type === 'recent')}>
              {t.nav.recent}
              {recentCount > 0 && <span className="text-[12px] text-[var(--ink-3)]">{recentCount}</span>}
            </button>
          </div>

          <div className="as-kicker mt-10 mb-3 !text-[11px] !leading-[16px]">{t.nav.categories}</div>
          <div className="space-y-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => go({ type: 'category', category: cat.id }, true)}
                className={drawerLink(activeCategory === cat.id)}
              >
                {t.categories[cat.id].name}
                <span className="text-[12px] text-[var(--ink-3)]">{categoryCounts[cat.id]}</span>
              </button>
            ))}
          </div>
        </nav>

        <div className="border-t border-[var(--line-soft)] px-[var(--gutter)] py-5 font-mono text-[10px] leading-[14px] tracking-[0.14em] text-[var(--ink-3)] uppercase">
          {t.nav.localBadge}
        </div>
      </aside>
    </div>
  );

  return (
    <>
      {rail}
      {drawer}
    </>
  );
}
