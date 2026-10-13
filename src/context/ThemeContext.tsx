/**
 * Theme (light / dark) context.
 *
 * The app ships dark-first. Theme is applied by toggling a class on <html>:
 *   - dark mode  → <html class="dark">
 *   - light mode → <html class="light">
 *
 * Tailwind v4's `dark:` variant is configured (in index.css) to mean "when the
 * .dark class is present", and the light palette is produced by remapping the
 * slate color scale under `.light` (see index.css), so every existing screen
 * flips automatically without per-component rewrites.
 *
 * A no-flash inline script in index.html sets the class before first paint;
 * this provider keeps React state in sync with it and persists the choice.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

export type Theme = 'light' | 'dark';

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const STORAGE_KEY = 'sc_theme_v2'; // v2: v1 may hold an AUTO-detected 'light' the user never chose

/** Resolve the initial theme: saved preference → dark. */
function getInitialTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    // The app is designed dark-first; the light palette is a remap with known
    // rough edges, so an OS "light" preference must NOT silently drop a first
    // visitor into it. Only an explicit in-app toggle switches themes.
    return 'dark';
  } catch {
    return 'dark';
  }
}

/** Put the theme class + color-scheme + meta tags on the root document. */
function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
  root.style.colorScheme = theme;
  if (typeof document !== 'undefined') {
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', theme === 'light' ? '#f8fafc' : '#020617');
    }
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (colorSchemeMeta) {
      colorSchemeMeta.setAttribute('content', theme);
    }
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(getInitialTheme);

  // After the first paint, enable the smooth colour transition so subsequent
  // toggles animate (without this the initial load would transition too).
  useEffect(() => {
    const id = window.setTimeout(() => document.documentElement.classList.add('theme-ready'), 60);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* storage blocked (private mode) — theme still works for the session */
    }
  }, [theme]);

  const setTheme = useCallback((t: Theme) => setThemeState(t), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
    []
  );

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

/** Optional access for isolated surfaces/tests that can render without the app shell. */
export function useOptionalTheme(): ThemeContextValue | undefined {
  return useContext(ThemeContext);
}

/** Access the current theme and toggle/setter. Must be used inside ThemeProvider. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
