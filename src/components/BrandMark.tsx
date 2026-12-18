/** The name set in type. The theme borrows Cornell's visual system, not its marks. */
export function BrandMark({ className = '' }: { className?: string }) {
  return <span className={`as-wordmark whitespace-nowrap ${className}`}>Freetools.io</span>;
}

/** Thin right arrow that follows CTAs (1.25px stroke, square caps). */
export function Arrow({ className = '', back = false }: { className?: string; back?: boolean }) {
  return (
    <svg
      width="18"
      height="12"
      viewBox="0 0 18 12"
      fill="none"
      aria-hidden="true"
      className={`as-arrow ${back ? 'as-arrow-back rotate-180' : ''} shrink-0 ${className}`}
    >
      <path d="M0 6h16.5M11.5 1l5 5-5 5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
    </svg>
  );
}

/** Three-line menu glyph that turns into a cross. */
export function MenuGlyph({ open = false }: { open?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      {open ? (
        <path d="M2.5 2.5l11 11M13.5 2.5l-11 11" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
      ) : (
        <path d="M1 3.5h14M1 8h14M1 12.5h14" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
      )}
    </svg>
  );
}
