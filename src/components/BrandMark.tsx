export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <rect x="1" y="1" width="22" height="22" fill="#000000" />
      <rect x="3" y="3" width="8" height="8" fill="#ff8000" />
      <rect x="13" y="3" width="8" height="8" fill="#ffffff" />
      <rect x="3" y="13" width="8" height="8" fill="#c9c9c9" />
      <rect x="13" y="13" width="8" height="8" fill="#ff8000" />
    </svg>
  );
}
