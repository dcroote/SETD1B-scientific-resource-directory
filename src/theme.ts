// The build sets this to themeStorageKey from content/config.ts. Importing the config here
// would put all of it in this small script, which runs before the page renders.
declare const THEME_STORAGE_KEY: string;

try {
  const theme = localStorage.getItem(THEME_STORAGE_KEY);
  if (theme === "dark" || theme === "light")
    document.documentElement.setAttribute("data-theme", theme);
} catch {
  // Storage may be unavailable. The stylesheet follows the OS preference.
}
