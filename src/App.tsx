import { useCallback, useEffect, useState } from 'react';
import { Sidebar, type ActiveRoute } from './components/Sidebar';
import { Header } from './components/Header';
import { SearchModal } from './components/SearchModal';
import { HomeView } from './components/HomeView';
import { ToolShell } from './components/ToolShell';
import { useTheme, useToolCollections } from './hooks/usePreferences';
import { useI18n } from './i18n';
import { CATEGORIES, getToolById } from './tools/registry';
import type { CategoryId } from './types/tool';

function parseHashRoute(): ActiveRoute {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { type: 'home' };
  const [segment, param] = hash.split('/');
  if (segment === 'tool' && param && getToolById(param)) {
    return { type: 'tool', toolId: param };
  }
  if (segment === 'category' && param && CATEGORIES.some((c) => c.id === param)) {
    return { type: 'category', category: param as CategoryId };
  }
  if (segment === 'favorites') return { type: 'favorites' };
  if (segment === 'recent') return { type: 'recent' };
  return { type: 'home' };
}

function serializeRoute(route: ActiveRoute): string {
  switch (route.type) {
    case 'home':
      return '#/';
    case 'category':
      return `#/category/${route.category}`;
    case 'favorites':
      return '#/favorites';
    case 'recent':
      return '#/recent';
    case 'tool':
      return `#/tool/${route.toolId}`;
  }
}

export default function App() {
  const { t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { favorites, recent, toggleFavorite, recordRecent, clearRecent } = useToolCollections();

  const [route, setRoute] = useState<ActiveRoute>(parseHashRoute);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const navigate = useCallback(
    (next: ActiveRoute) => {
      setRoute(next);
      const targetHash = serializeRoute(next);
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      if (next.type === 'tool') {
        recordRecent(next.toolId);
      }
    },
    [recordRecent],
  );

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute();
      setRoute(next);
      if (next.type === 'tool') recordRecent(next.toolId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [recordRecent]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentTool = route.type === 'tool' ? getToolById(route.toolId) : undefined;

  const headerTitle =
    route.type === 'tool' && currentTool
      ? t.tools[currentTool.id]?.title ?? currentTool.id
      : route.type === 'category'
        ? t.categories[route.category].name
        : route.type === 'favorites'
          ? t.nav.favorites
          : route.type === 'recent'
            ? t.nav.recent
            : t.meta.appTagline;

  useEffect(() => {
    document.title =
      route.type === 'tool' && currentTool
        ? `${t.tools[currentTool.id]?.title ?? currentTool.id} · Freetools.io`
        : t.meta.appTitle;
  }, [route, currentTool, t]);

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--paper)] text-[var(--ink)]">
      <Sidebar
        route={route}
        onNavigate={navigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        favoritesCount={favorites.length}
        recentCount={recent.length}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          title={headerTitle}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main id="main" className="flex-1 overflow-y-auto">
          {route.type === 'tool' && currentTool ? (
            <ToolShell
              tool={currentTool}
              isFavorite={favorites.includes(currentTool.id)}
              onToggleFavorite={() => toggleFavorite(currentTool.id)}
              onBackHome={() => navigate({ type: 'home' })}
            />
          ) : (
            <HomeView
              mode={route.type === 'tool' ? 'home' : route.type}
              selectedCategory={route.type === 'category' ? route.category : undefined}
              favorites={favorites}
              recent={recent}
              onSelectTool={(toolId) => navigate({ type: 'tool', toolId })}
              onToggleFavorite={toggleFavorite}
              onSelectCategory={(category) =>
                navigate(category ? { type: 'category', category } : { type: 'home' })
              }
              onClearRecent={clearRecent}
            />
          )}
        </main>
      </div>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectTool={(toolId) => navigate({ type: 'tool', toolId })}
      />
    </div>
  );
}
