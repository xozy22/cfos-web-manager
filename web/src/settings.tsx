// Globale Einstellungen: Theme (dark/light) und Sprache (en/de).
// Beide werden in localStorage persistiert. Default: System-Theme, Sprache Englisch.

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Theme = 'dark' | 'light';
export type Lang = 'en' | 'de';

interface SettingsCtx {
  theme: Theme;
  toggleTheme: () => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Uebersetzungs-Helfer: t(englisch, deutsch) -> je nach Sprache. */
  t: (en: string, de: string) => string;
}

const Ctx = createContext<SettingsCtx | null>(null);

function initialTheme(): Theme {
  const saved = localStorage.getItem('cfos.theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
function initialLang(): Lang {
  return localStorage.getItem('cfos.lang') === 'de' ? 'de' : 'en';
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cfos.theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
    localStorage.setItem('cfos.lang', lang);
  }, [lang]);

  const t = useCallback((en: string, de: string) => (lang === 'de' ? de : en), [lang]);
  const toggleTheme = useCallback(() => setTheme((p) => (p === 'dark' ? 'light' : 'dark')), []);
  const setLang = useCallback((l: Lang) => setLangState(l), []);

  return (
    <Ctx.Provider value={{ theme, toggleTheme, lang, setLang, t }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSettings(): SettingsCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSettings muss innerhalb von SettingsProvider verwendet werden');
  return c;
}

/** Bequemer Hook nur fuer die Uebersetzungsfunktion. */
export function useT() {
  return useSettings().t;
}
