export type ThemeMode = "light" | "dark";

export const THEME_KEY = "nate-theme";

export function getPreferredTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  return window.localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
}

export function applyAppearance(theme: ThemeMode) {
  document.documentElement.dataset.theme = theme;
}
