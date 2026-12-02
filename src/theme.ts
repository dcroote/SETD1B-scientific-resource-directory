import { THEME_KEY } from "./storage.ts";

try {
  const theme = localStorage.getItem(THEME_KEY);
  if (theme === "dark" || theme === "light")
    document.documentElement.setAttribute("data-theme", theme);
} catch {
  // Storage may be unavailable. The stylesheet follows the OS preference.
}
