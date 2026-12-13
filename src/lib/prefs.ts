// Display preferences kept on this device only (not synced, not in UserData): dark pages.
import { useSyncExternalStore } from "react";

export type Paper = "light" | "dark";
export interface Prefs { paper: Paper }

const KEY = "calc-practice/prefs";
const DEFAULTS: Prefs = { paper: "light" };
const listeners = new Set<() => void>();

function read(): Prefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { paper: v?.paper === "dark" ? "dark" : "light" };
  } catch {
    return DEFAULTS;
  }
}

let current: Prefs = typeof localStorage === "undefined" ? DEFAULTS : read();

/** Puts the page colors on <html>. main.tsx calls it before the first render, so there's no flash. */
export function applyPrefs(p: Prefs = current) {
  document.documentElement.dataset.paper = p.paper;
}

export function setPaper(paper: Paper) {
  current = { ...current, paper };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private mode: this visit only */ }
  applyPrefs();
  listeners.forEach((l) => l());
}

export function usePrefs(): Prefs {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
}
