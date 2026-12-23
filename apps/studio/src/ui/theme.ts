import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

/** Same key and format as the portfolio and its CFA pages, so one choice covers the whole site. */
const KEY = 'cfa1site:theme';
/** Page colour per theme, for the browser's own chrome. */
const PAPER: Record<Theme, string> = { light: '#f7f4ec', dark: '#0a0b0d' };

const listeners = new Set<() => void>();

function saved(): Theme | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

/** The theme on the page now. index.html sets it before first paint. */
const current = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAPER[theme]);
  colors = null;
  listeners.forEach((listener) => listener());
}

export function toggleTheme() {
  const next: Theme = current() === 'light' ? 'dark' : 'light';
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode: the choice still applies to this page.
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'startViewTransition' in document) document.startViewTransition(() => apply(next));
  else apply(next);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep other open tabs, and the rest of the site, in step.
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) apply(saved() ?? 'light');
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Light unless the reader has switched the dark theme on. */
export const useTheme = (): Theme => useSyncExternalStore(subscribe, current);

// --- colours for canvas drawing ----------------------------------------------

const TOKENS = ['accent', 'sage', 'ink', 'ink-3', 'line', 'line-strong'] as const;
type Token = (typeof TOKENS)[number];
export type Palette = Record<Token, string> & { theme: Theme };

let colors: Palette | null = null;

/** The stylesheet's colours for the theme on the page now. Canvases cannot use CSS variables. */
export function palette(): Palette {
  if (colors) return colors;
  const css = getComputedStyle(document.documentElement);
  const read = (t: Token) => css.getPropertyValue(`--color-${t}`).trim();
  colors = { theme: current(), ...(Object.fromEntries(TOKENS.map((t) => [t, read(t)])) as Record<Token, string>) };
  return colors;
}

/** A #rrggbb colour at the given opacity. */
export function fade(hex: string, opacity: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16} ${(n >> 8) & 255} ${n & 255} / ${opacity})`;
}
