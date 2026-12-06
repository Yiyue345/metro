export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'metro-theme';
const THEME_EVENT = 'metro-theme-change';
const THEME_COLORS: Record<ThemeMode, string> = {
  light: '#ffffff',
  dark: '#111716',
};

function savedTheme(): ThemeMode | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

export function getTheme(): ThemeMode {
  const current = document.documentElement.dataset.theme;
  if (current === 'light' || current === 'dark') return current;
  return savedTheme() ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

export function applyTheme(theme: ThemeMode, persist = false) {
  const previous = document.documentElement.dataset.theme;
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = THEME_COLORS[theme];
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      /* Ignore storage failures in restricted browsing modes. */
    }
  }
  if (previous !== theme) {
    window.dispatchEvent(new CustomEvent<ThemeMode>(THEME_EVENT, { detail: theme }));
  }
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = getTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next, true);
  return next;
}

export function subscribeTheme(listener: (theme: ThemeMode) => void, signal?: AbortSignal) {
  const onEvent = (event: Event) => {
    const detail = (event as CustomEvent<ThemeMode>).detail;
    listener(detail === 'dark' || detail === 'light' ? detail : getTheme());
  };
  window.addEventListener(THEME_EVENT, onEvent, { signal });

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (savedTheme()) return;
    applyTheme(event.matches ? 'dark' : 'light', false);
  };
  media.addEventListener('change', onMediaChange, { signal });
}
