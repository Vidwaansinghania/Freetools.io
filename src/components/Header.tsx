import { Search } from 'lucide-react';
import { useI18n } from '../i18n';
import { BrandMark, MenuGlyph } from './BrandMark';

interface HeaderProps {
  title: string;
  scrolled: boolean;
  menuOpen: boolean;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
}

/**
 * Sticky header inside the scrolling page. Transparent over the first band,
 * then a translucent material once content passes underneath it.
 */
export function Header({
  title,
  scrolled,
  menuOpen,
  onOpenSearch,
  onOpenMobileMenu,
}: HeaderProps) {
  const { t } = useI18n();

  return (
    <header
      className={`jk-nav sticky top-0 z-30 h-[var(--header-height)] transition-[background-color,border-color] duration-300 ${
        scrolled ? 'as-material border-b border-[var(--line-soft)]' : 'border-b border-transparent'
      }`}
    >
      <div className="flex h-full items-center gap-4 px-[var(--gutter)]">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label={t.nav.openMenu}
          aria-expanded={menuOpen}
          className="-ml-2 flex size-9 items-center justify-center text-[var(--ink)] lg:hidden"
        >
          <MenuGlyph open={menuOpen} />
        </button>

        <BrandMark className="lg:hidden" />

        <span className="hidden min-w-0 flex-1 truncate font-mono text-[11px] leading-[16px] tracking-[0.18em] text-[var(--ink-3)] uppercase lg:block">
          {title}
        </span>
        <span className="flex-1 lg:hidden" />

        <button type="button" onClick={onOpenSearch} className="as-pill" aria-label={t.nav.searchPlaceholder}>
          <Search className="size-3.5 shrink-0" strokeWidth={1.5} />
          <span className="hidden sm:inline">Search</span>
          <kbd className="hidden font-mono text-[11px] text-[var(--ink-3)] md:inline">{t.nav.searchShortcut}</kbd>
        </button>
      </div>
    </header>
  );
}
