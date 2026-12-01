try {
  const theme = localStorage.getItem("setd1b-theme");
  if (theme === "dark" || theme === "light")
    document.documentElement.setAttribute("data-theme", theme);
} catch {
  // Storage may be unavailable. The stylesheet follows the OS preference.
}
