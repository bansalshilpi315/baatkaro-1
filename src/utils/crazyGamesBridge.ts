/**
 * CrazyGames SDK v3 Bridge (Safe Zero-External-URL Wrapper)
 *
 * - Does NOT require the CrazyGames <script> tag to be present during local dev or pre-upload builds.
 * - All lifecycle methods gracefully no-op when `window.CrazyGames?.SDK` is absent.
 * - `isCrazyGamesSdkReady()` lets UI hide "Watch Ad" buttons until the CrazyGames SDK is injected,
 *   ensuring zero dead buttons while keeping working Coin options always visible.
 */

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

/**
 * Requests a CrazyGames midgame ad break with audio pause/resume safety.
 * Calls `onComplete` immediately when SDK is absent so flow never stalls.
 */
export function cgRequestMidgameAd(
  onComplete?: () => void,
  options?: CrazyGamesAdLifecycleOptions,
): Promise<boolean> {
  const sdk = getCrazyGamesSdk();
  const requestAd = sdk?.ad?.requestAd;
  if (typeof requestAd !== 'function') {
    onComplete?.();
    return Promise.resolve(false);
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
 * Invokes `onSuccess` ONLY when the ad finishes completely; calls `onError` and returns `false`
 * safely without throwing when SDK is unavailable or the ad errors.
 */
export function cgRequestRewardedAd(
  onSuccess: () => void,
  onError?: (reason?: string) => void,
  options?: CrazyGamesAdLifecycleOptions,
): Promise<boolean> {
  const sdk = getCrazyGamesSdk();
  const requestAd = sdk?.ad?.requestAd;
  if (typeof requestAd !== 'function') {
    onError?.('sdk-unavailable');
    return Promise.resolve(false);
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
 * Resets internal deduplication state for deterministic unit tests.
 */
export function resetCrazyGamesBridgeStateForTests(): void {
  gameplayActive = false;
}
