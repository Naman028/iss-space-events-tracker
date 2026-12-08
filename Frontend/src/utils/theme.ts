// The theme is stored on <html data-theme="..."> so CSS and canvas code can both read it.

export type Theme = "light" | "dark";

/** The last theme chosen on this device; dark on a first visit. */
export function storedTheme(): Theme {
  try {
    return localStorage.getItem("theme") === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** Switches the page to a theme and remembers it. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // private window: the choice lasts until reload
  }
}

export const isLightTheme = () => document.documentElement.dataset.theme === "light";
