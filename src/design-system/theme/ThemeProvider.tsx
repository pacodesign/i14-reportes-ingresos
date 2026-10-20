import { createContext, useContext, useInsertionEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { brandConfig as defaultConfig, type BrandConfig } from './brand.config';
import { createTheme, themeToCss, type GeneratedTheme } from './createScheme';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  config: BrandConfig;
  setConfig: (config: BrandConfig) => void;
  theme: GeneratedTheme;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = 'ds-theme-mode';

function readStoredMode(): ThemeMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    /* almacenamiento no disponible */
  }
  return 'system';
}

export function ThemeProvider({ children, config: initialConfig = defaultConfig }: { children: ReactNode; config?: BrandConfig }) {
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
  const [config, setConfig] = useState(initialConfig);
  const theme = useMemo(() => createTheme(config), [config]);

  useInsertionEffect(() => {
    let el = document.getElementById('ds-theme') as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = 'ds-theme';
      document.head.prepend(el);
    }
    el.textContent = themeToCss(theme);
  }, [theme]);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    try {
      localStorage.setItem(STORAGE_KEY, m);
    } catch {
      /* almacenamiento no disponible */
    }
  };

  return <ThemeContext.Provider value={{ mode, setMode, config, setConfig, theme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de <ThemeProvider>');
  return ctx;
}
