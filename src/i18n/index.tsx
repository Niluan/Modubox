import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type Lang = 'da' | 'en';

const LANG_STORAGE_KEY = 'modubox-studio-lang-v1';

let activeLang: Lang = 'da';

/**
 * Detects initial language with priority:
 * 1. Explicit URL parameter (?lang=da or ?lang=en)
 * 2. Saved manual choice in localStorage
 * 3. Browser language (navigator.languages / navigator.language) -> Danish ('da') if Danish, otherwise English ('en')
 */
export function detectInitialLang(): Lang {
  if (typeof window === 'undefined') return 'da';
  try {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang')?.toLowerCase();
    if (urlLang === 'da' || urlLang === 'en') return urlLang;
  } catch {
    // ignore URL errors
  }

  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'da' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }

  try {
    const langs =
      typeof navigator !== 'undefined'
        ? navigator.languages && navigator.languages.length > 0
          ? navigator.languages
          : [navigator.language || 'en']
        : ['da'];
    for (const entry of langs) {
      const lower = String(entry || '').toLowerCase();
      if (lower.startsWith('da')) return 'da';
      if (lower.startsWith('en')) return 'en';
    }
  } catch {
    // ignore navigator errors
  }

  return 'en';
}

export function getCurrentLang(): Lang {
  return activeLang;
}

export function setCurrentLang(lang: Lang): void {
  activeLang = lang;
}

/**
 * Translates an inline Danish/English string pair using the provided or current active language.
 */
export function tr(da: string, en: string, lang?: Lang): string {
  return (lang ?? activeLang) === 'en' ? en : da;
}

export function formatDurationI18n(minutes: number, lang?: Lang): string {
  const isEn = (lang ?? activeLang) === 'en';
  const rounded = Math.max(1, Math.round(minutes));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return isEn ? `${h}h` : `${h}t`;
  return isEn ? `${h}h ${m}m` : `${h}t ${m}m`;
}

interface I18nContextValue {
  lang: Lang;
  setLang: (next: Lang) => void;
  toggleLang: () => void;
  tr: (da: string, en: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'da',
  setLang: () => {},
  toggleLang: () => {},
  tr: (da) => da,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    const initial = detectInitialLang();
    activeLang = initial;
    return initial;
  });

  const setLang = useCallback((next: Lang) => {
    activeLang = next;
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'da' ? 'en' : 'da');
  }, [lang, setLang]);

  useEffect(() => {
    activeLang = lang;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.title =
        lang === 'en'
          ? 'ModuBox Studio — Modular 3D-Print Storage Configurator'
          : 'ModuBox Studio — Modulær 3D-Print Opbevaringskonfigurator';
    }
  }, [lang]);

  const boundTr = useCallback(
    (da: string, en: string) => (lang === 'en' ? en : da),
    [lang],
  );

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLang, tr: boundTr }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
