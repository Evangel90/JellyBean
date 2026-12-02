'use client';
import { createContext, createElement, useContext, useSyncExternalStore } from 'react';

const QUERY = '(prefers-color-scheme: dark)';
const KEY = 'jb-theme';
const listeners = new Set();

// The theme the server rendered this page with. It reads the `jb-theme` cookie (see app/layout.tsx),
// which the script in <head> and `remember` below keep equal to what `read` returns. So the first
// paint already has the right theme, and hydration sees the same value the server used.
const ServerTheme = createContext('light');

export function ThemeProvider({ theme, children }) {
  return createElement(ServerTheme.Provider, { value: theme === 'dark' ? 'dark' : 'light' }, children);
}

function read() {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Storage can be blocked; fall back to the system setting.
  }
  return window.matchMedia(QUERY).matches ? 'dark' : 'light';
}

/** Tells the server which theme to render next time, and colours the page canvas to match. */
function remember() {
  const theme = read();
  try {
    document.cookie = `${KEY}=${theme}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.setAttribute('data-jb-theme', theme);
  } catch {
    // Cookies can be blocked; the page then corrects itself after it loads.
  }
}

function subscribe(listener) {
  const changed = () => {
    remember();
    listener();
  };
  listeners.add(listener);
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', changed);
  window.addEventListener('storage', changed);
  return () => {
    listeners.delete(listener);
    media.removeEventListener('change', changed);
    window.removeEventListener('storage', changed);
  };
}

/** 'light' or 'dark'. Follows the system unless the person has chosen one. */
export function useTheme() {
  const server = useContext(ServerTheme);
  return useSyncExternalStore(subscribe, read, () => server);
}

export function setTheme(theme) {
  try {
    if (theme) window.localStorage.setItem(KEY, theme);
    else window.localStorage.removeItem(KEY);
  } catch {
    // Ignore: the choice just won't be remembered.
  }
  remember();
  listeners.forEach((listener) => listener());
}
