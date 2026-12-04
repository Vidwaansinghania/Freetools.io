import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { en } from './locales/en';
import type { LocaleMessages } from './types';

/** English only. All user-facing text lives in locales/en.ts. */
export const LOCALES = { en };

interface I18nContextValue {
  t: LocaleMessages;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const t = en;

  useEffect(() => {
    document.documentElement.lang = t.meta.htmlLang;
    document.documentElement.dir = t.meta.dir;
  }, [t.meta.htmlLang, t.meta.dir]);

  const value = useMemo(() => ({ t }), [t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

export type { LocaleMessages };
