// Browser storage keys and safe accessors. Each directory is served from its own origin,
// so the keys need not name the directory.
export const THEME_KEY = "directory-theme";
export const STATE_KEY = "directory-state";

export function readStorage(
  window: Pick<Window, "localStorage">,
  key: string,
): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(
  window: Pick<Window, "localStorage">,
  key: string,
  value: string,
): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable or full.
  }
}
