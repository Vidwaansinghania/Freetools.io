import { Menu, Moon, Search, Sun } from 'lucide-react';
import { useI18n } from '../i18n';
import type { ThemeMode } from '../hooks/usePreferences';

interface HeaderProps {
  title: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
}

export function Header({
  title,
  theme,
  onToggleTheme,
  onOpenSearch,
  onOpenMobileMenu,
}: HeaderProps) {
  const { t } = useI18n();

  return (
    <header className="jk-nav flex h-[var(--header-height)] shrink-0 items-center gap-2.5 bg-[var(--paper-2)] px-4">
      <button
        type="button"
        onClick={onOpenMobileMenu}
        aria-label={t.nav.openMenu}
        className="jk-btn size-9 p-0 md:hidden"
      >
        <Menu className="size-4" />
      </button>

      <div className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold tracking-tight">{title}</span>
      </div>

      <button
        type="button"
        onClick={onOpenSearch}
        className="flex h-9 w-36 items-center gap-2 border border-[var(--line-mid)] bg-[var(--field)] px-3 text-xs font-medium text-[var(--ink-3)] transition-colors hover:border-[var(--ink)] sm:w-60 lg:w-76"
      >
        <Search className="size-3.5 shrink-0 text-[var(--ink)]" />
        <span className="truncate">{t.nav.searchPlaceholder}</span>
        <kbd className="ms-auto hidden bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)] sm:inline-block">
          {t.nav.searchShortcut}
        </kbd>
      </button>

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={t.nav.toggleTheme}
        title={t.nav.toggleTheme}
        className="jk-btn size-9 p-0"
      >
        {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </button>
    </header>
  );
}
