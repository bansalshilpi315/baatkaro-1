/**
 * Clean, zero-external-URL Poki SDK integration helper.
 *
 * Pre-Approval Safety:
 * - Never injects external scripts or makes network calls.
 * - `isPokiSdkReady()` detects `window.PokiSDK` at runtime.
 * - When PokiSDK is absent, UI hides "Watch Ad" buttons so reviewers never hit dead buttons.
 * - When PokiSDK is loaded post-approval, rewarded ads work automatically with audio pause/resume.
 */

interface PokiSdkGlobal {
  rewardedBreak?: (onStart?: () => void) => Promise<boolean>;
}

function getPokiSdk(): PokiSdkGlobal | null {
  if (typeof window === 'undefined') return null;
  const sdk = (window as unknown as { PokiSDK?: PokiSdkGlobal }).PokiSDK;
  if (typeof sdk === 'undefined' || sdk === null) return null;
  return sdk;
}

/**
 * Returns true ONLY when the Poki SDK global is present in the page environment.
 */
export function isPokiSdkReady(): boolean {
  return getPokiSdk() !== null;
}

export interface RewardedAdCallbacks {
  onBeforeStart?: () => void;
  onComplete?: (granted: boolean) => void;
}

/**
 * Triggers a Poki rewarded ad break safely.
 * Invokes `onSuccess` ONLY when PokiSDK resolves the rewarded break with `true`.
 * Safely returns `false` without throwing when PokiSDK is unavailable.
 */
export async function triggerRewardedAd(
  onSuccess: () => void,
  callbacks?: RewardedAdCallbacks,
): Promise<boolean> {
  const sdk = getPokiSdk();
  if (!sdk || typeof sdk.rewardedBreak !== 'function') {
    return false;
  }

  let granted = false;
  try {
    callbacks?.onBeforeStart?.();
    const result = await sdk.rewardedBreak(() => {
      callbacks?.onBeforeStart?.();
    });
    granted = Boolean(result);
    if (granted) {
      onSuccess();
    }
  } catch {
    granted = false;
  } finally {
    callbacks?.onComplete?.(granted);
  }
  return granted;
}
