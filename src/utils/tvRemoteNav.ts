import { useEffect } from 'react';
import type { DeviceMode } from '../game/deviceMode';
import { isFormFieldTarget } from './formTarget';

export type NavDirection = 'up' | 'down' | 'left' | 'right';

export interface FocusRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Pure 2D spatial nearest-neighbor selector for TV D-pad and keyboard arrow menu navigation.
 * Returns the index of the best candidate in the requested direction, or -1 if none exists.
 */
export function pickNextFocusableIndex(
  rects: readonly FocusRect[],
  currentIndex: number,
  direction: NavDirection,
): number {
  if (rects.length === 0) return -1;
  if (currentIndex < 0 || currentIndex >= rects.length) return 0;

  const cur = rects[currentIndex];
  const cx = cur.left + cur.width * 0.5;
  const cy = cur.top + cur.height * 0.5;

  let bestIdx = -1;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 0; i < rects.length; i++) {
    if (i === currentIndex) continue;
    const r = rects[i];
    if (r.width <= 0 || r.height <= 0) continue;

    const rx = r.left + r.width * 0.5;
    const ry = r.top + r.height * 0.5;
    const dx = rx - cx;
    const dy = ry - cy;

    let primary = 0;
    let secondary = 0;

    if (direction === 'right') {
      if (dx <= 4) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === 'left') {
      if (dx >= -4) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === 'down') {
      if (dy <= 4) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -4) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    // Strongly favor aligned items along the primary axis while still allowing angled jumps
    const score = primary + secondary * 2.4;
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function getActiveFocusRoot(): HTMLElement {
  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>('[role="alertdialog"], [role="dialog"]'),
  ).filter((el) => {
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });
  if (dialogs.length > 0) {
    return dialogs[dialogs.length - 1];
  }

  const deviceSelect = document.querySelector<HTMLElement>('[data-testid="device-select-screen"]');
  if (deviceSelect) return deviceSelect;

  const authGate = document.querySelector<HTMLElement>('[data-testid="auth-gate-screen"]');
  if (authGate) return authGate;

  return document.body;
}

function getFocusableElements(root: HTMLElement): HTMLElement[] {
  const nodes = Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]):not([data-tv-ignore="true"]), [data-tv-focusable="true"]:not([aria-disabled="true"])',
    ),
  );
  return nodes.filter((el) => {
    const style = window.getComputedStyle(el);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.pointerEvents === 'none' ||
      Number(style.opacity) === 0
    ) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function toDirection(e: KeyboardEvent): NavDirection | null {
  if (e.code === 'ArrowUp' || e.key === 'ArrowUp') return 'up';
  if (e.code === 'ArrowDown' || e.key === 'ArrowDown') return 'down';
  if (e.code === 'ArrowLeft' || e.key === 'ArrowLeft') return 'left';
  if (e.code === 'ArrowRight' || e.key === 'ArrowRight') return 'right';
  return null;
}

function isTvOkKey(e: KeyboardEvent): boolean {
  // 23 = Android TV DPAD_CENTER, 'Select' = WebOS / Tizen / Smart TV OK button
  return e.key === 'Select' || e.key === 'Accept' || e.keyCode === 23;
}

export interface UseTvSpatialNavOptions {
  enabled: boolean;
  deviceMode: DeviceMode | null;
  autoFocusKey: string;
  forceAutoFocus?: boolean;
  onBack?: () => void;
}

/**
 * Global D-pad / Keyboard arrow spatial focus navigation across all menus & modals.
 * - ArrowUp / ArrowDown / ArrowLeft / ArrowRight move glowing focus between visible buttons.
 * - Enter / OK activates the focused button.
 * - Backspace / Escape (outside text inputs) triggers `onBack`.
 */
export function useTvSpatialNav({
  enabled,
  deviceMode,
  autoFocusKey,
  forceAutoFocus = false,
  onBack,
}: UseTvSpatialNavOptions): void {
  // Auto-focus primary CTA when entering a new menu/modal on TV or Device Selection
  useEffect(() => {
    if (!enabled) return;
    if (deviceMode !== 'tv' && !forceAutoFocus) return;

    const timer = window.setTimeout(() => {
      const root = getActiveFocusRoot();
      const focusables = getFocusableElements(root);
      if (focusables.length === 0) return;

      const active = document.activeElement as HTMLElement | null;
      if (active && focusables.includes(active)) return;

      const preferred =
        focusables.find((el) => el.dataset.tvAutofocus === 'true') ??
        focusables.find((el) => el.dataset.start === 'true') ??
        focusables[0];

      preferred?.focus({ preventScroll: true });
    }, 40);

    return () => window.clearTimeout(timer);
  }, [enabled, deviceMode, autoFocusKey, forceAutoFocus]);

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      // Never hijack typing inside text inputs or textareas
      if (isFormFieldTarget(e.target)) {
        return;
      }

      if (e.code === 'Backspace' || e.key === 'Backspace' || e.key === 'GoBack' || e.keyCode === 461) {
        if (onBack) {
          e.preventDefault();
          onBack();
        }
        return;
      }

      if (e.code === 'Escape' || e.key === 'Escape') {
        if (onBack) {
          e.preventDefault();
          onBack();
        }
        return;
      }

      const dir = toDirection(e);
      if (dir) {
        const root = getActiveFocusRoot();
        const focusables = getFocusableElements(root);
        if (focusables.length === 0) return;

        e.preventDefault();
        const active = document.activeElement as HTMLElement | null;
        const currentIndex = active ? focusables.indexOf(active) : -1;

        let target: HTMLElement | undefined;
        if (currentIndex === -1) {
          target =
            focusables.find((el) => el.dataset.tvAutofocus === 'true') ??
            focusables[0];
        } else {
          const rects = focusables.map((el) => {
            const r = el.getBoundingClientRect();
            return { left: r.left, top: r.top, width: r.width, height: r.height };
          });
          const nextIdx = pickNextFocusableIndex(rects, currentIndex, dir);
          if (nextIdx >= 0) {
            target = focusables[nextIdx];
          }
        }

        if (target) {
          target.focus({ preventScroll: false });
          target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        return;
      }

      if (isTvOkKey(e) || e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (e.defaultPrevented || e.repeat) return;
        const root = getActiveFocusRoot();
        const focusables = getFocusableElements(root);
        if (focusables.length === 0) return;
        const active = document.activeElement as HTMLElement | null;

        if (isTvOkKey(e)) {
          e.preventDefault();
          e.stopPropagation();
          const btn = active && focusables.includes(active) ? active : focusables[0];
          btn?.focus({ preventScroll: true });
          btn?.click();
        } else if (!active || active === document.body || !focusables.includes(active)) {
          // If nothing is focused yet when pressing Enter on a menu, focus & activate the primary button
          const preferred =
            focusables.find((el) => el.dataset.tvAutofocus === 'true') ??
            focusables.find((el) => el.dataset.start === 'true') ??
            focusables[0];
          if (preferred) {
            e.preventDefault();
            e.stopPropagation();
            preferred.focus({ preventScroll: true });
            preferred.click();
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, onBack]);
}
