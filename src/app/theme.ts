import { useDeviceValue, writeDeviceValue } from './deviceStorage';

export type ThemePreference = 'system' | 'light' | 'dark';

/** Device-level setting read by the inline script in index.html before first paint. */
export const THEME_STORAGE_KEY = 'pdr.theme';

declare global {
  interface Window {
    /** Defined by the inline script in index.html; applies the given (or stored) preference. */
    __pdrApplyTheme?: (preference?: ThemePreference) => void;
  }
}

function parseThemePreference(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

/** The theme preference, updated when it changes here or in another tab. */
export function useThemePreference(): ThemePreference {
  return parseThemePreference(useDeviceValue(THEME_STORAGE_KEY));
}

export function setThemePreference(preference: ThemePreference): void {
  writeDeviceValue(THEME_STORAGE_KEY, preference === 'system' ? null : preference);
  window.__pdrApplyTheme?.(preference);
}
