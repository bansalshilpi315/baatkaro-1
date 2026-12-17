/**
 * CrazyGames SDK v3 Bridge (Safe Zero-External-URL Wrapper + 5s Pre-Approval Placeholder)
 *
 * - Does NOT require the CrazyGames <script> tag to be present during local dev or pre-upload builds.
 * - When `window.CrazyGames?.SDK?.ad?.requestAd` is present, delegates straight to CrazyGames SDK v3
 *   without showing any placeholder UI.
 * - When `window.CrazyGames?.SDK?.ad?.requestAd` is absent, pauses gameplay & audio and displays
 *   a 5-second CrazyGames Ad Placeholder modal with a live countdown before granting the reward.
 */

export const PLACEHOLDER_AD_DURATION_SECONDS = 5;

export interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

export interface CrazyGamesSdkV3 {
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
  };
  ad?: {
    requestAd?: (type: 'midgame' | 'rewarded', callbacks: CrazyGamesAdCallbacks) => void;
  };
}

interface CrazyGamesWindowGlobal {
  CrazyGames?: {
    SDK?: CrazyGamesSdkV3;
  };
}

export interface CrazyGamesAdLifecycleOptions {
  onBeforeStart?: () => void;
  onComplete?: () => void;
}

export interface PlaceholderAdState {
  active: boolean;
  type: 'midgame' | 'rewarded';
  secondsLeft: number;
  progressPercent: number;
}

const DEFAULT_PLACEHOLDER_STATE: PlaceholderAdState = {
  active: false,
  type: 'rewarded',
  secondsLeft: 0,
  progressPercent: 0,
};

let placeholderDurationMs = PLACEHOLDER_AD_DURATION_SECONDS * 1000;
let currentPlaceholderState: PlaceholderAdState = { ...DEFAULT_PLACEHOLDER_STATE };
let placeholderActiveRun: Promise<boolean> | null = null;
let placeholderIntervalId: ReturnType<typeof globalThis.setInterval> | null = null;
const placeholderListeners = new Set<(state: PlaceholderAdState) => void>();

function emitPlaceholderState(next: PlaceholderAdState): void {
  currentPlaceholderState = next;
  for (const listener of placeholderListeners) {
    try {
      listener(next);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getPlaceholderAdState(): PlaceholderAdState {
  return currentPlaceholderState;
}

export function subscribePlaceholderAdState(
  listener: (state: PlaceholderAdState) => void,
): () => void {
  placeholderListeners.add(listener);
  listener(currentPlaceholderState);
  return () => {
    placeholderListeners.delete(listener);
  };
}

function getCrazyGamesSdk(): CrazyGamesSdkV3 | null {
  if (typeof window === 'undefined') return null;
  const sdk = (window as unknown as CrazyGamesWindowGlobal).CrazyGames?.SDK;
  return sdk && typeof sdk === 'object' ? sdk : null;
}

let gameplayActive = false;

/**
 * Returns true ONLY when the CrazyGames v3 SDK global (`window.CrazyGames.SDK`)
 * is injected into the runtime environment.
 */
export function isCrazyGamesSdkReady(): boolean {
  return getCrazyGamesSdk() !== null;
}

/**
 * Signals CrazyGames that initial loading has started. Safe no-op if SDK is absent.
 */
export function cgGameLoadingStart(): void {
  try {
    getCrazyGamesSdk()?.game?.loadingStart?.();
  } catch {
    // Safe no-op
  }
}

/**
 * Signals CrazyGames that initial loading has finished and the game is playable.
 */
export function cgGameLoadingStop(): void {
  try {
    getCrazyGamesSdk()?.game?.loadingStop?.();
  } catch {
    // Safe no-op
  }
}

/**
 * Signals CrazyGames that active gameplay has started or resumed (deduplicated).
 */
export function cgGameplayStart(): void {
  if (gameplayActive) return;
  gameplayActive = true;
  try {
    getCrazyGamesSdk()?.game?.gameplayStart?.();
  } catch {
    // Safe no-op
  }
}

/**
 * Signals CrazyGames that active gameplay has paused or ended (deduplicated).
 */
export function cgGameplayStop(): void {
  if (!gameplayActive) return;
  gameplayActive = false;
  try {
    getCrazyGamesSdk()?.game?.gameplayStop?.();
  } catch {
    // Safe no-op
  }
}

/**
 * Celebrates a major player milestone (match win, 5+ combo, or new Endless streak).
 */
export function cgHappyTime(): void {
  try {
    getCrazyGamesSdk()?.game?.happytime?.();
  } catch {
    // Safe no-op
  }
}

function runPlaceholderAdBreak(
  type: 'midgame' | 'rewarded',
  onFinished: () => void,
  options?: CrazyGamesAdLifecycleOptions,
): Promise<boolean> {
  if (placeholderActiveRun) {
    return placeholderActiveRun;
  }

  const totalMs = Math.max(10, placeholderDurationMs);
  const startedAt = Date.now();
  const totalSeconds = PLACEHOLDER_AD_DURATION_SECONDS;

  try {
    options?.onBeforeStart?.();
  } catch {
    // Ignore pause hook errors
  }

  emitPlaceholderState({
    active: true,
    type,
    secondsLeft: totalSeconds,
    progressPercent: 0,
  });

  const runPromise = new Promise<boolean>((resolve) => {
    const finishPlaceholder = () => {
      if (placeholderIntervalId !== null) {
        globalThis.clearInterval(placeholderIntervalId);
        placeholderIntervalId = null;
      }
      placeholderActiveRun = null;
      emitPlaceholderState({ ...DEFAULT_PLACEHOLDER_STATE });
      try {
        options?.onComplete?.();
      } catch {
        // Ignore resume hook errors
      }
      onFinished();
      resolve(true);
    };

    const tickIntervalMs = Math.min(80, Math.max(10, Math.floor(totalMs / 10)));
    placeholderIntervalId = globalThis.setInterval(() => {
      const elapsedMs = Date.now() - startedAt;
      if (elapsedMs >= totalMs) {
        finishPlaceholder();
        return;
      }
      const fraction = Math.max(0, Math.min(1, elapsedMs / totalMs));
      const secondsLeft = Math.max(1, Math.ceil((1 - fraction) * totalSeconds));
      emitPlaceholderState({
        active: true,
        type,
        secondsLeft,
        progressPercent: Math.round(fraction * 100),
      });
    }, tickIntervalMs);
  });

  placeholderActiveRun = runPromise;
  return runPromise;
}

/**
 * Requests a CrazyGames midgame ad break with audio/gameplay pause/resume safety.
 * Uses the real CrazyGames SDK when injected; otherwise shows a 5-second CrazyGames Ad Placeholder.
 */
export function cgRequestMidgameAd(
  onComplete?: () => void,
  options?: CrazyGamesAdLifecycleOptions,
): Promise<boolean> {
  const sdk = getCrazyGamesSdk();
  const requestAd = sdk?.ad?.requestAd;
  if (typeof requestAd !== 'function') {
    return runPlaceholderAdBreak(
      'midgame',
      () => {
        onComplete?.();
      },
      options,
    );
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (shown: boolean) => {
      if (settled) return;
      settled = true;
      options?.onComplete?.();
      onComplete?.();
      resolve(shown);
    };

    try {
      options?.onBeforeStart?.();
      requestAd('midgame', {
        adStarted: () => {
          options?.onBeforeStart?.();
        },
        adFinished: () => finish(true),
        adError: () => finish(false),
      });
    } catch {
      finish(false);
    }
  });
}

/**
 * Requests a CrazyGames rewarded ad break safely.
 * - When CrazyGames SDK v3 is loaded: delegates straight to `SDK.ad.requestAd('rewarded', ...)`,
 *   granting reward ONLY on `adFinished`.
 * - When CrazyGames SDK is NOT loaded yet: displays the 5-second CrazyGames Ad Placeholder screen
 *   with live countdown, pauses audio/gameplay during the break, then grants the reward cleanly.
 */
export function cgRequestRewardedAd(
  onSuccess: () => void,
  onError?: (reason?: string) => void,
  options?: CrazyGamesAdLifecycleOptions,
): Promise<boolean> {
  const sdk = getCrazyGamesSdk();
  const requestAd = sdk?.ad?.requestAd;
  if (typeof requestAd !== 'function') {
    return runPlaceholderAdBreak('rewarded', onSuccess, options);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (granted: boolean, errReason?: string) => {
      if (settled) return;
      settled = true;
      options?.onComplete?.();
      if (granted) {
        onSuccess();
      } else {
        onError?.(errReason);
      }
      resolve(granted);
    };

    try {
      options?.onBeforeStart?.();
      requestAd('rewarded', {
        adStarted: () => {
          options?.onBeforeStart?.();
        },
        adFinished: () => finish(true),
        adError: (err) => finish(false, err ? String(err) : 'ad-error'),
      });
    } catch (err) {
      finish(false, err ? String(err) : 'ad-exception');
    }
  });
}

/**
 * Allows unit tests to accelerate the placeholder countdown deterministically without changing prod timing (5s).
 */
export function setPlaceholderAdDurationMsForTests(ms: number | null): void {
  placeholderDurationMs =
    ms === null ? PLACEHOLDER_AD_DURATION_SECONDS * 1000 : Math.max(10, ms);
}

/**
 * Resets internal deduplication & placeholder state for deterministic unit tests.
 */
export function resetCrazyGamesBridgeStateForTests(): void {
  gameplayActive = false;
  placeholderDurationMs = PLACEHOLDER_AD_DURATION_SECONDS * 1000;
  if (placeholderIntervalId !== null) {
    globalThis.clearInterval(placeholderIntervalId);
    placeholderIntervalId = null;
  }
  placeholderActiveRun = null;
  emitPlaceholderState({ ...DEFAULT_PLACEHOLDER_STATE });
}
