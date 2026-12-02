'use client';
import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-color-scheme: dark)';
const KEY = 'jb-theme';
const listeners = new Set();

function read() {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Storage can be blocked; fall back to the system setting.
  }
  return window.matchMedia(QUERY).matches ? 'dark' : 'light';
}

function subscribe(listener) {
  listeners.add(listener);
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    media.removeEventListener('change', listener);
    window.removeEventListener('storage', listener);
  };
}

/** 'light' or 'dark'. Follows the system unless the person has chosen one. */
export function useTheme() {
  return useSyncExternalStore(subscribe, read, () => 'light');
}

export function setTheme(theme) {
  try {
    if (theme) window.localStorage.setItem(KEY, theme);
    else window.localStorage.removeItem(KEY);
  } catch {
    // Ignore: the choice just won't be remembered.
  }
  listeners.forEach((listener) => listener());
}
