import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";

/** Same key and format as the CFA companion (public/cfa/site.js), so one
    choice covers the portfolio and every CFA page. */
const KEY = "cfa1site:theme";
/** Page colour per theme, for the browser's own chrome. */
const PAPER: Record<Theme, string> = { light: "#f7f4ec", dark: "#0a0b0d" };

const listeners = new Set<() => void>();

function saved(): Theme | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

/** The theme on the page now. index.html sets it before first paint. */
function current(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", PAPER[theme]);
  listeners.forEach((listener) => listener());
}

export function toggleTheme() {
  const next: Theme = current() === "light" ? "dark" : "light";
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode: the choice still applies to this page
  }
  const reduce = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (!reduce && "startViewTransition" in document) {
    document.startViewTransition(() => apply(next));
  } else {
    apply(next);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // keep other open tabs, and the CFA pages, in step
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) apply(saved() ?? "light");
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Light unless the reader has switched the dark theme on. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, current, () => "light");
}
