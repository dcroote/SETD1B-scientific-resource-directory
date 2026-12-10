import { readStorage, THEME_KEY } from "./storage.ts";

const theme = readStorage(window, THEME_KEY);
if (theme === "dark" || theme === "light")
  document.documentElement.setAttribute("data-theme", theme);
