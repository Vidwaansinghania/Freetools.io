import { CATEGORIES } from '../tools/registry';
import { useI18n } from '../i18n';
import { BrandMark } from './BrandMark';
import type { ActiveRoute } from './Sidebar';

/** Footer on the page ground, set off by a hairline. */
export function SiteFooter({ onNavigate }: { onNavigate: (next: ActiveRoute) => void }) {
  const { t } = useI18n();
  const link =
    'text-left text-[14px] leading-[18.9px] text-[var(--ink)] underline-offset-4 decoration-1 hover:underline';

  return (
    <footer className="tone-surface border-t border-[var(--line-soft)]">
      {/* Extra bottom room so the corner theme switch never covers the credit line */}
      <div className="as-wrap pt-[45px] pb-[96px]">
        <div className="grid gap-10 border-b border-[var(--line-soft)] pb-[70px] md:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,3fr)] md:gap-16">
          <div>
            <BrandMark />
            <p className="mt-5 max-w-[420px] text-[14px] leading-[21.7px] text-[var(--ink-3)]">{t.meta.appDescription}</p>
          </div>

          <div>
            <div className="text-[14px] leading-[18.9px] text-[var(--ink-3)]">{t.nav.categories}</div>
            <ul className="mt-4 space-y-[15px]">
              {CATEGORIES.map((cat) => (
                <li key={cat.id}>
                  <button type="button" className={link} onClick={() => onNavigate({ type: 'category', category: cat.id })}>
                    {t.categories[cat.id].name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="text-[14px] leading-[18.9px] text-[var(--ink-3)]">Freetools.io</div>
            <ul className="mt-4 space-y-[15px]">
              <li>
                <button type="button" className={link} onClick={() => onNavigate({ type: 'home' })}>
                  {t.nav.allTools}
                </button>
              </li>
              <li>
                <button type="button" className={link} onClick={() => onNavigate({ type: 'favorites' })}>
                  {t.nav.favorites}
                </button>
              </li>
              <li>
                <button type="button" className={link} onClick={() => onNavigate({ type: 'recent' })}>
                  {t.nav.recent}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 text-[12px] leading-[18px] text-[var(--ink-3)]">
          <span className="font-mono text-[11px] tracking-[0.18em] uppercase">{t.nav.localBadge}</span>
          <span>
            Inspired by{' '}
            <a
              href="https://jellykit.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent)] underline-offset-4 hover:underline"
            >
              Jellykit.org
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
