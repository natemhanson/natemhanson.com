"use client";

import { useSyncExternalStore } from "react";
import {
  THEME_KEY,
  applyAppearance,
  getPreferredTheme,
  type ThemeMode,
} from "@/lib/appearance";
import styles from "./appearance-controls.module.css";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  for (const listener of listeners) listener();
}

function getThemeSnapshot(): ThemeMode {
  return getPreferredTheme();
}

function getServerTheme(): ThemeMode {
  return "light";
}

/** A circle half in ink. It turns over when the page does. */
function HalfIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 1.75a7.25 7.25 0 0 1 0 14.5Z" fill="currentColor" />
    </svg>
  );
}

export function AppearanceControls() {
  const theme = useSyncExternalStore(subscribe, getThemeSnapshot, getServerTheme);
  const isDark = theme === "dark";

  function toggleTheme() {
    const next: ThemeMode = isDark ? "light" : "dark";
    window.localStorage.setItem(THEME_KEY, next);
    applyAppearance(next);
    emit();
  }

  return (
    <button
      type="button"
      className={styles.trigger}
      aria-label="Dark mode"
      aria-pressed={isDark}
      onClick={toggleTheme}
    >
      <HalfIcon />
    </button>
  );
}
