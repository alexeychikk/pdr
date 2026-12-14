export type ThemePreference = 'system' | 'light' | 'dark';

/** Device-level setting read by the inline script in index.html before first paint. */
export const THEME_STORAGE_KEY = 'pdr.theme';

declare global {
  interface Window {
    __pdrApplyTheme?: () => void;
  }
}

export function getThemePreference(): ThemePreference {
  const value = localStorage.getItem(THEME_STORAGE_KEY);
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function setThemePreference(preference: ThemePreference): void {
  if (preference === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
  else localStorage.setItem(THEME_STORAGE_KEY, preference);
  window.__pdrApplyTheme?.();
}
