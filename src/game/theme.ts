import { SaveStore } from '../utils/safeStorage';

export type ThemeId =
  | 'royal-gold'
  | 'cyber-neon'
  | 'street-crimson'
  | 'emerald-pulse'
  | 'plasma-pink';

export interface ArcadeThemeConfig {
  id: ThemeId;
  name: string;
  shortName: string;
  primary: string;
  secondary: string;
  glow: string;
  bgTint: string;
  textOnPrimary: string;
  borderSoft: string;
}

export const THEME_STORAGE_KEY = 'desi_dangal_theme_v1';
export const DEFAULT_THEME_ID: ThemeId = 'royal-gold';

export const ARCADE_THEMES: readonly ArcadeThemeConfig[] = [
  {
    id: 'royal-gold',
    name: 'Royal Gold',
    shortName: 'Gold',
    primary: '#facc15',
    secondary: '#f59e0b',
    glow: 'rgba(250, 204, 21, 0.45)',
    bgTint: 'rgba(250, 204, 21, 0.14)',
    textOnPrimary: '#110b08',
    borderSoft: 'rgba(250, 204, 21, 0.36)',
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    shortName: 'Cyber',
    primary: '#22d3ee',
    secondary: '#a855f7',
    glow: 'rgba(34, 211, 238, 0.45)',
    bgTint: 'rgba(34, 211, 238, 0.14)',
    textOnPrimary: '#04131c',
    borderSoft: 'rgba(34, 211, 238, 0.38)',
  },
  {
    id: 'street-crimson',
    name: 'Street Crimson',
    shortName: 'Crimson',
    primary: '#ef4444',
    secondary: '#f97316',
    glow: 'rgba(239, 68, 68, 0.48)',
    bgTint: 'rgba(239, 68, 68, 0.15)',
    textOnPrimary: '#ffffff',
    borderSoft: 'rgba(248, 113, 113, 0.4)',
  },
  {
    id: 'emerald-pulse',
    name: 'Emerald Pulse',
    shortName: 'Emerald',
    primary: '#10b981',
    secondary: '#14b8a6',
    glow: 'rgba(16, 185, 129, 0.46)',
    bgTint: 'rgba(16, 185, 129, 0.14)',
    textOnPrimary: '#031a12',
    borderSoft: 'rgba(52, 211, 153, 0.38)',
  },
  {
    id: 'plasma-pink',
    name: 'Plasma Pink',
    shortName: 'Plasma',
    primary: '#ec4899',
    secondary: '#8b5cf6',
    glow: 'rgba(236, 72, 153, 0.46)',
    bgTint: 'rgba(236, 72, 153, 0.15)',
    textOnPrimary: '#ffffff',
    borderSoft: 'rgba(244, 114, 182, 0.4)',
  },
] as const;

const THEME_MAP: Record<ThemeId, ArcadeThemeConfig> = Object.fromEntries(
  ARCADE_THEMES.map((t) => [t.id, t]),
) as Record<ThemeId, ArcadeThemeConfig>;

export function isValidThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(THEME_MAP, value);
}

export function getThemeConfig(id: ThemeId | string | null | undefined): ArcadeThemeConfig {
  if (isValidThemeId(id)) {
    return THEME_MAP[id];
  }
  return THEME_MAP[DEFAULT_THEME_ID];
}

export function cycleNextTheme(current: ThemeId): ThemeId {
  const idx = ARCADE_THEMES.findIndex((t) => t.id === current);
  if (idx < 0) return DEFAULT_THEME_ID;
  return ARCADE_THEMES[(idx + 1) % ARCADE_THEMES.length].id;
}

export function loadThemePreference(storage?: Pick<Storage, 'getItem'> | null): ThemeId {
  const raw = SaveStore.getItem(THEME_STORAGE_KEY, storage);
  return isValidThemeId(raw) ? raw : DEFAULT_THEME_ID;
}

export function saveThemePreference(
  themeId: ThemeId,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  const safeId = isValidThemeId(themeId) ? themeId : DEFAULT_THEME_ID;
  SaveStore.setItem(THEME_STORAGE_KEY, safeId, storage);
}

export function getThemeCssVars(themeId: ThemeId): Record<string, string> {
  const theme = getThemeConfig(themeId);
  return {
    '--theme-primary': theme.primary,
    '--theme-secondary': theme.secondary,
    '--theme-glow': theme.glow,
    '--theme-bg-tint': theme.bgTint,
    '--theme-text-on-primary': theme.textOnPrimary,
    '--theme-border-soft': theme.borderSoft,
  };
}

export function applyThemeToDocument(themeId: ThemeId): ArcadeThemeConfig {
  const theme = getThemeConfig(themeId);
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    root.dataset.theme = theme.id;
    const vars = getThemeCssVars(theme.id);
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
  }
  return theme;
}
