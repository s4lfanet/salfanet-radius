'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

/**
 * Theme mode shared by every portal. Stored in localStorage.theme as
 * 'light' | 'dark' | 'system' (no value = system). The inline script in
 * app/layout.tsx applies the same rule before first paint, so there is no
 * flash of the wrong theme; this hook only keeps React in step with it.
 */
export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme';
const EVENT = 'salfanet-theme-change';

function readMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function resolve(mode: ThemeMode): boolean {
  return mode === 'dark' || (mode === 'system' && systemPrefersDark());
}

function applyToDocument(mode: ThemeMode) {
  const dark = resolve(mode);
  const html = document.documentElement;
  html.classList.add('theme-no-transition');
  html.classList.toggle('dark', dark);
  html.dataset.theme = dark ? 'dark' : 'light';
  html.dataset.themeMode = mode;
  html.style.colorScheme = dark ? 'dark' : 'light';
  requestAnimationFrame(() => html.classList.remove('theme-no-transition'));
  return dark;
}

export function useTheme() {
  // Stable server value; the real one is read before paint below.
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [isDark, setIsDark] = useState<boolean>(true);

  useLayoutEffect(() => {
    const m = readMode();
    setModeState(m);
    setIsDark(applyToDocument(m));
  }, []);

  // Follow the OS while in system mode, and stay in sync with other
  // useTheme instances (header switcher + login page, other tabs).
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onSystem = () => {
      if (readMode() === 'system') setIsDark(applyToDocument('system'));
    };
    const onChange = () => {
      const m = readMode();
      setModeState(m);
      setIsDark(resolve(m));
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const m = readMode();
        setModeState(m);
        setIsDark(applyToDocument(m));
      }
    };
    mq?.addEventListener?.('change', onSystem);
    window.addEventListener(EVENT, onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      mq?.removeEventListener?.('change', onSystem);
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    try {
      if (next === 'system') window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, next);
    } catch { /* private mode: theme still applies for this page */ }
    setModeState(next);
    setIsDark(applyToDocument(next));
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    setMode(isDark ? 'light' : 'dark');
  }, [isDark, setMode]);

  return { mode, isDark, setMode, toggleTheme };
}
