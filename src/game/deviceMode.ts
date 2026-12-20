import type { PlayerProfile } from './playerAccount';
import { cgGetDeviceType } from '../utils/crazyGamesBridge';
import { safeGetItem, safeRemoveItem, safeSetItem } from '../utils/safeStorage';

export type DeviceMode = 'tv' | 'pc' | 'mobile';
export type DeviceModeSource = 'auto' | 'manual';

export const DEVICE_STORAGE_KEY = 'desi_dangal_device';
export const TUTORIAL_DONE_STORAGE_KEY = 'desi_dangal_tutorial_done';

export interface DeviceDetectionEnv {
  userAgent: string;
  maxTouchPoints: number;
  pointerCoarse: boolean;
  hoverNone: boolean;
}

export interface DeviceModeResolution {
  mode: DeviceMode;
  source: DeviceModeSource;
}

/**
 * TV browser / Android TV / Smart TV user-agent signatures (case-insensitive).
 * Evaluated FIRST so TV boxes running Android / Chromium are never misclassified as mobile.
 */
const TV_USER_AGENT_REGEX =
  /smarttv|tizen|web0s|webos|android[\s_-]*tv|googletv|bravia|\baft[a-z0-9]*|firetv|apple[\s_-]*tv|appletv|hbbtv|netcast|viera|roku|crkey/i;

/**
 * Standard mobile & tablet user-agent signatures.
 */
const MOBILE_USER_AGENT_REGEX = /mobi|android|iphone|ipad|ipod|tablet|silk|kindle|mobile/i;

export type CombatKeyAction =
  | 'left'
  | 'right'
  | 'down'
  | 'up'
  | 'punch'
  | 'kick'
  | 'grab'
  | 'special'
  | 'superMove';

export function isValidDeviceMode(value: unknown): value is DeviceMode {
  return value === 'tv' || value === 'pc' || value === 'mobile';
}

export function loadDeviceMode(): DeviceMode | null {
  const raw = safeGetItem(DEVICE_STORAGE_KEY);
  return isValidDeviceMode(raw) ? raw : null;
}

export function saveDeviceMode(mode: DeviceMode): void {
  safeSetItem(DEVICE_STORAGE_KEY, mode);
}

export function clearDeviceMode(): void {
  safeRemoveItem(DEVICE_STORAGE_KEY);
}

export function readBrowserDeviceEnv(): DeviceDetectionEnv {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const maxTouchPoints =
    typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number'
      ? navigator.maxTouchPoints
      : 0;
  const hasMatchMedia = typeof window !== 'undefined' && typeof window.matchMedia === 'function';
  const pointerCoarse = hasMatchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
  const hoverNone = hasMatchMedia ? window.matchMedia('(hover: none)').matches : false;
  return {
    userAgent: ua,
    maxTouchPoints,
    pointerCoarse,
    hoverNone,
  };
}

/**
 * Smart automatic device detection with strict priority order:
 * 1. TV: Matches Smart TV / Android TV / Fire TV / Tizen / WebOS / Roku / Chromecast UA signatures.
 * 2. Mobile (works even in "Desktop Site" mode): Matches mobile UA OR coarse primary touch pointer
 *    OR touch hardware without hover (keeps touchscreen laptops on 'pc' since they report fine pointer + hover).
 * 3. PC / Laptop: Default fallback.
 */
export function detectDeviceMode(env?: DeviceDetectionEnv): DeviceMode {
  if (!env) {
    const cgDevice = cgGetDeviceType();
    if (cgDevice === 'desktop') return 'pc';
    if (cgDevice === 'mobile' || cgDevice === 'tablet') return 'mobile';
  }
  const target = env ?? readBrowserDeviceEnv();
  const ua = target.userAgent || '';

  if (TV_USER_AGENT_REGEX.test(ua)) {
    return 'tv';
  }

  const isIpadOsDesktopUa = /macintosh/i.test(ua) && target.maxTouchPoints > 1;
  const isMobileUa = MOBILE_USER_AGENT_REGEX.test(ua);
  const isMobileTouchHardware =
    target.pointerCoarse || (target.maxTouchPoints > 0 && target.hoverNone);

  if (isIpadOsDesktopUa || isMobileUa || isMobileTouchHardware) {
    return 'mobile';
  }

  return 'pc';
}

export const detectDeviceType = detectDeviceMode;

/**
 * Resolves the active device mode: honors any saved manual user override from
 * Settings -> Switch Device first, otherwise runs automatic device detection.
 */
export function resolveActiveDeviceMode(env?: DeviceDetectionEnv): DeviceModeResolution {
  const saved = loadDeviceMode();
  if (saved) {
    return { mode: saved, source: 'manual' };
  }
  return { mode: detectDeviceMode(env), source: 'auto' };
}

export function loadTutorialDone(): boolean {
  return safeGetItem(TUTORIAL_DONE_STORAGE_KEY) === 'true';
}

export function saveTutorialDone(done: boolean): void {
  if (done) {
    safeSetItem(TUTORIAL_DONE_STORAGE_KEY, 'true');
  } else {
    safeRemoveItem(TUTORIAL_DONE_STORAGE_KEY);
  }
}

/**
 * Touch joystick and circular arcade touch buttons are shown ONLY in Mobile mode.
 * On TV and PC / Laptop, the arena stays completely unobstructed.
 */
export function shouldShowTouchControls(mode: DeviceMode | null): boolean {
  return mode === 'mobile';
}

export interface ActionButtonHints {
  punch: string;
  kick: string;
  grab: string;
  special: string;
  superMove: string;
}

/**
 * Device-specific key/number hints shown cleanly underneath the 5 combat action
 * buttons on PC and TV (matching the actual bound keys in `mapCombatKeyCode`),
 * and `null` on Mobile so touch buttons stay clean.
 */
export function getActionButtonHints(mode: DeviceMode | null): ActionButtonHints | null {
  if (mode === 'pc') {
    return {
      punch: 'J',
      kick: 'K',
      grab: 'I',
      special: 'E',
      superMove: 'L',
    };
  }
  if (mode === 'tv') {
    return {
      punch: '5',
      kick: '8',
      grab: '7',
      special: '9',
      superMove: '0',
    };
  }
  return null;
}

export function getDeviceLabel(mode: DeviceMode | null): string {
  if (mode === 'tv') return 'TV (Remote)';
  if (mode === 'mobile') return 'Mobile (Touch)';
  return 'PC / Laptop';
}

export function getDisplayNameForDevice(
  profile: Pick<PlayerProfile, 'mode' | 'displayName'>,
  deviceMode: DeviceMode | null,
): string {
  if (deviceMode === 'tv' && profile.mode === 'guest') {
    return 'TV Guest';
  }
  return profile.displayName;
}

/**
 * Unified combat key mapper supporting:
 * - PC / Laptop keyboard controls (A/D/W/S/Space/Arrows + J/K/I/E/B/L)
 * - Smart TV / Android TV remote number-pad & D-pad controls:
 *   4 / ArrowLeft: Move Left
 *   6 / ArrowRight: Move Right
 *   2 / ArrowUp: Jump
 *   5 / Enter: Punch
 *   8: Kick
 *   7: Grab
 *   9: Special Move
 *   0: Superpower
 */
export function mapCombatKeyCode(code: string, key?: string): CombatKeyAction | null {
  switch (code) {
    case 'KeyA':
    case 'ArrowLeft':
    case 'Digit4':
    case 'Numpad4':
      return 'left';

    case 'KeyD':
    case 'ArrowRight':
    case 'Digit6':
    case 'Numpad6':
      return 'right';

    case 'KeyS':
    case 'ArrowDown':
      return 'down';

    case 'KeyW':
    case 'ArrowUp':
    case 'Space':
    case 'Digit2':
    case 'Numpad2':
      return 'up';

    case 'KeyJ':
    case 'Digit5':
    case 'Numpad5':
    case 'Enter':
    case 'NumpadEnter':
      return 'punch';

    case 'KeyK':
    case 'Digit8':
    case 'Numpad8':
      return 'kick';

    case 'KeyI':
    case 'Digit7':
    case 'Numpad7':
      return 'grab';

    case 'KeyE':
    case 'KeyB':
    case 'Digit9':
    case 'Numpad9':
      return 'special';

    case 'KeyL':
    case 'Digit0':
    case 'Numpad0':
      return 'superMove';
  }

  // Fallback on event.key for Smart TV / Android TV remotes that omit event.code
  switch (key) {
    case '4':
    case 'ArrowLeft':
    case 'a':
    case 'A':
      return 'left';
    case '6':
    case 'ArrowRight':
    case 'd':
    case 'D':
      return 'right';
    case 'ArrowDown':
    case 's':
    case 'S':
      return 'down';
    case '2':
    case 'ArrowUp':
    case 'w':
    case 'W':
    case ' ':
      return 'up';
    case '5':
    case 'Enter':
    case 'Select':
    case 'j':
    case 'J':
      return 'punch';
    case '8':
    case 'k':
    case 'K':
      return 'kick';
    case '7':
    case 'i':
    case 'I':
      return 'grab';
    case '9':
    case 'e':
    case 'E':
    case 'b':
    case 'B':
      return 'special';
    case '0':
    case 'l':
    case 'L':
      return 'superMove';
    default:
      return null;
  }
}

export function isHeldMovementCode(code: string, key?: string): boolean {
  const action = mapCombatKeyCode(code, key);
  return action === 'left' || action === 'right' || action === 'down';
}

export function hasHeldCombatDirection(
  keysHeld: ReadonlySet<string>,
  dir: 'left' | 'right' | 'down',
): boolean {
  for (const token of keysHeld) {
    if (mapCombatKeyCode(token, token) === dir) return true;
  }
  return false;
}
