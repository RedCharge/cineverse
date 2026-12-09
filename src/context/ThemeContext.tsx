import React, { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ThemeMode } from '../types/cineverse';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = 'cineverse_theme';

function applyThemeClass(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage failure
    }
    return 'dark';
  });

  const themeRef = useRef<ThemeMode>(theme);
  const cleanupTimerRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    applyThemeClass(themeRef.current);
    return () => {
      if (cleanupTimerRef.current !== null) {
        window.clearTimeout(cleanupTimerRef.current);
      }
      document.documentElement.classList.remove('no-theme-transitions');
    };
  }, []);

  const commitTheme = useCallback((next: ThemeMode) => {
    if (next === themeRef.current) return;
    themeRef.current = next;

    const root = document.documentElement;
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    // Suppress CSS transition-* properties while capturing & rendering the theme change
    // so glass cards, icons, and backgrounds never lag or flash asynchronously.
    root.classList.add('no-theme-transitions');

    if (typeof doc.startViewTransition === 'function' && !prefersReducedMotion) {
      try {
        const transition = doc.startViewTransition(() => {
          applyThemeClass(next);
          flushSync(() => {
            setThemeState(next);
          });
          // Force layout/style flush inside the View Transition snapshot
          void root.offsetHeight;
        });

        cleanupTimerRef.current = window.setTimeout(() => {
          root.classList.remove('no-theme-transitions');
          cleanupTimerRef.current = null;
        }, 450);

        transition.finished
          .catch(() => {
            // ignore aborted view transition
          })
          .finally(() => {
            if (cleanupTimerRef.current !== null) {
              window.clearTimeout(cleanupTimerRef.current);
              cleanupTimerRef.current = null;
            }
            root.classList.remove('no-theme-transitions');
          });
        return;
      } catch {
        // Fallback if startViewTransition throws in an inactive document
      }
    }

    applyThemeClass(next);
    setThemeState(next);
    void root.offsetHeight;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove('no-theme-transitions');
      });
    });
  }, []);

  const setTheme = useCallback((next: ThemeMode) => commitTheme(next), [commitTheme]);
  const toggleTheme = useCallback(
    () => commitTheme(themeRef.current === 'dark' ? 'light' : 'dark'),
    [commitTheme],
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
