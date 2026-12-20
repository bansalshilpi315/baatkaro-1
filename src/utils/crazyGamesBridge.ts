/**
 * CrazyGames SDK v3 Bridge
 *
 * Strictly follows CrazyGames HTML5 SDK v3 requirements:
 * - Calls `window.CrazyGames.SDK.init()` safely without blocking boot.
 * - Exposes `settings.muteAudio` + `addSettingsChangeListener` override hook.
 * - Exposes `user.systemInfo.device.type` and `data` cloud storage module safely.
 * - NEVER shows fake placeholder ads or grants free rewards when the SDK is absent/disabled/errored.
 * - Pauses gameplay immediately on ad request, mutes audio ONLY inside `adStarted`,
 *   unmutes/resumes on `adFinished` / `adError`, and grants rewards ONLY on `adFinished`.
 */

export type CrazyGamesEnvironment = 'crazygames' | 'local' | 'disabled';

export interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

export interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

export interface CrazyGamesDataModule {
  getItem?: (key: string) => string | null;
  setItem?: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
  clear?: () => void;
}

export interface CrazyGamesSystemInfo {
  device?: {
    type?: 'desktop' | 'tablet' | 'mobile' | string;
  };
  locale?: string;
}

export interface CrazyGamesSdkV3 {
  environment?: CrazyGamesEnvironment;
  init?: () => Promise<void>;
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    settings?: CrazyGamesSettings;
    isOfflineMode?: boolean;
    addSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
  };
  ad?: {
    requestAd?: (type: 'midgame' | 'rewarded', callbacks: CrazyGamesAdCallbacks) => void;
    hasAdblock?: () => Promise<boolean>;
  };
  user?: {
    systemInfo?: CrazyGamesSystemInfo;
  };
  data?: CrazyGamesDataModule;
}

interface CrazyGamesWindowGlobal {
  CrazyGames?: {
    SDK?: CrazyGamesSdkV3;
  };
}

export interface CrazyGamesAdLifecycleOptions {
  /** Called immediately when an ad break is requested (pause simulation, block UI). */
  onBeforeStart?: () => void;
  /** Called ONLY inside CrazyGames `adStarted` callback (mute audio here per SDK v3 docs). */
  onAdStarted?: () => void;
  /** Called on `adFinished`, `adError`, or failure (unmute audio, resume UI). */
  onComplete?: () => void;
}

function getCrazyGamesSdk(): CrazyGamesSdkV3 | null {
  if (typeof window === 'undefined') return null;
  const sdk = (window as unknown as CrazyGamesWindowGlobal).CrazyGames?.SDK;
  return sdk && typeof sdk === 'object' ? sdk : null;
}

let initPromise: Promise<CrazyGamesEnvironment> | null = null;
let initialized = false;
let currentEnvironment: CrazyGamesEnvironment = 'disabled';
let gameplayActive = false;
let sentGameplayStart = false;
let loadingState: 'idle' | 'loading' | 'loaded' = 'idle';
let sentLoadingStart = false;
let sentLoadingStop = false;
let adInFlight = false;
let platformMuted = false;
let attachedSettingsListener: ((settings: CrazyGamesSettings) => void) | null = null;
let attachedSettingsSdk: CrazyGamesSdkV3 | null = null;
const platformMuteListeners = new Set<(muted: boolean) => void>();

function emitPlatformMuted(next: boolean): void {
  if (platformMuted === next) return;
  platformMuted = next;
  for (const listener of platformMuteListeners) {
    try {
      listener(next);
    } catch {
      // Ignore subscriber errors
    }
  }
}

function bindSettingsListener(sdk: CrazyGamesSdkV3): void {
  if (attachedSettingsSdk === sdk && attachedSettingsListener) return;
  if (attachedSettingsSdk && attachedSettingsListener) {
    try {
      attachedSettingsSdk.game?.removeSettingsChangeListener?.(attachedSettingsListener);
    } catch {
      // Ignore cleanup errors
    }
  }
  const initialMute = sdk.game?.settings?.muteAudio === true;
  emitPlatformMuted(initialMute);

  const listener = (settings: CrazyGamesSettings) => {
    emitPlatformMuted(settings?.muteAudio === true);
  };
  attachedSettingsListener = listener;
  attachedSettingsSdk = sdk;
  try {
    sdk.game?.addSettingsChangeListener?.(listener);
  } catch {
    // Safe no-op if unavailable in older mock environments
  }
}

function flushQueuedLifecycleEvents(sdk: CrazyGamesSdkV3): void {
  try {
    if ((loadingState === 'loading' || loadingState === 'loaded') && !sentLoadingStart) {
      sentLoadingStart = true;
      sdk.game?.loadingStart?.();
    }
    if (loadingState === 'loaded' && !sentLoadingStop) {
      sentLoadingStop = true;
      sdk.game?.loadingStop?.();
    }
    if (gameplayActive && !sentGameplayStart) {
      sentGameplayStart = true;
      sdk.game?.gameplayStart?.();
    }
  } catch {
    // Safe no-op
  }
}

/**
 * Safely initializes CrazyGames SDK v3 once.
 * Never throws and resolves to `'disabled'` if the SDK script is absent or blocked.
 * Automatically flushes queued loadingStart/loadingStop/gameplayStart events once ready.
 */
export function cgInit(): Promise<CrazyGamesEnvironment> {
  if (initPromise) return initPromise;

  const sdk = getCrazyGamesSdk();
  if (!sdk) {
    initialized = false;
    currentEnvironment = 'disabled';
    return Promise.resolve('disabled');
  }

  initPromise = (async (): Promise<CrazyGamesEnvironment> => {
    try {
      if (typeof sdk.init === 'function') {
        await sdk.init();
      }
      initialized = true;
      currentEnvironment =
        sdk.environment === 'crazygames' || sdk.environment === 'local'
          ? sdk.environment
          : 'disabled';
      if (currentEnvironment !== 'disabled') {
        bindSettingsListener(sdk);
        flushQueuedLifecycleEvents(sdk);
      }
      return currentEnvironment;
    } catch {
      initialized = false;
      currentEnvironment = 'disabled';
      return 'disabled';
    }
  })();

  return initPromise;
}

export function getCrazyGamesEnvironment(): CrazyGamesEnvironment {
  const sdk = getCrazyGamesSdk();
  if (!sdk) return 'disabled';
  if (typeof sdk.init === 'function' && !initialized) {
    return 'disabled';
  }
  if (initialized) return currentEnvironment;
  if (sdk.environment === 'crazygames' || sdk.environment === 'local') {
    return sdk.environment;
  }
  // Treat injected mock SDKs without explicit init/environment fields as local.
  return sdk.environment === 'disabled' ? 'disabled' : 'local';
}

export function isCrazyGamesSdkReady(): boolean {
  const sdk = getCrazyGamesSdk();
  if (!sdk) return false;
  if (typeof sdk.init === 'function') {
    return initialized && currentEnvironment !== 'disabled';
  }
  return sdk.environment !== 'disabled';
}

export function cgIsPlatformMuted(): boolean {
  if (!isCrazyGamesSdkReady()) return platformMuted;
  try {
    const sdk = getCrazyGamesSdk();
    if (sdk?.game?.settings && typeof sdk.game.settings.muteAudio === 'boolean') {
      return sdk.game.settings.muteAudio;
    }
  } catch {
    // Safe fallback if SDK settings getter throws
  }
  return platformMuted;
}

export function cgSubscribePlatformMute(listener: (muted: boolean) => void): () => void {
  platformMuteListeners.add(listener);
  listener(cgIsPlatformMuted());
  return () => {
    platformMuteListeners.delete(listener);
  };
}

/**
 * Returns CrazyGames SDK device type (`'desktop' | 'tablet' | 'mobile'`) when available,
 * otherwise `null` so local fallback detection can run.
 */
export function cgGetDeviceType(): 'desktop' | 'tablet' | 'mobile' | null {
  if (!isCrazyGamesSdkReady()) return null;
  try {
    const raw = getCrazyGamesSdk()?.user?.systemInfo?.device?.type;
    if (raw === 'desktop' || raw === 'tablet' || raw === 'mobile') {
      return raw;
    }
  } catch {
    // Safe fallback
  }
  return null;
}

/**
 * Returns the CrazyGames SDK `data` cloud-storage module when active and ready.
 * Disabled environments and missing modules cleanly return `null`.
 */
export function cgGetDataModule(): CrazyGamesDataModule | null {
  if (!isCrazyGamesSdkReady()) return null;
  try {
    const mod = getCrazyGamesSdk()?.data;
    if (mod && typeof mod.getItem === 'function' && typeof mod.setItem === 'function') {
      return mod;
    }
  } catch {
    // Safe fallback
  }
  return null;
}

export function cgIsAdInFlight(): boolean {
  return adInFlight;
}

export async function cgHasAdblock(): Promise<boolean> {
  if (!isCrazyGamesSdkReady()) return false;
  try {
    const fn = getCrazyGamesSdk()?.ad?.hasAdblock;
    if (typeof fn !== 'function') return false;
    return Boolean(await fn());
  } catch {
    return false;
  }
}

export function cgGameLoadingStart(): void {
  loadingState = 'loading';
  if (!isCrazyGamesSdkReady() || sentLoadingStart) return;
  sentLoadingStart = true;
  try {
    getCrazyGamesSdk()?.game?.loadingStart?.();
  } catch {
    // Safe no-op
  }
}

export function cgGameLoadingStop(): void {
  loadingState = 'loaded';
  if (!isCrazyGamesSdkReady() || sentLoadingStop) return;
  const sdk = getCrazyGamesSdk();
  try {
    if (!sentLoadingStart) {
      sentLoadingStart = true;
      sdk?.game?.loadingStart?.();
    }
    sentLoadingStop = true;
    sdk?.game?.loadingStop?.();
  } catch {
    // Safe no-op
  }
}

export function cgGameplayStart(): void {
  if (gameplayActive) return;
  gameplayActive = true;
  if (!isCrazyGamesSdkReady()) return;
  if (sentGameplayStart) return;
  sentGameplayStart = true;
  try {
    getCrazyGamesSdk()?.game?.gameplayStart?.();
  } catch {
    // Safe no-op
  }
}

export function cgGameplayStop(): void {
  if (!gameplayActive) return;
  gameplayActive = false;
  if (!isCrazyGamesSdkReady() || !sentGameplayStart) return;
  sentGameplayStart = false;
  try {
    getCrazyGamesSdk()?.game?.gameplayStop?.();
  } catch {
    // Safe no-op
  }
}

export function cgHappyTime(): void {
  if (!isCrazyGamesSdkReady()) return;
  try {
    getCrazyGamesSdk()?.game?.happytime?.();
  } catch {
    // Safe no-op
  }
}

function formatAdError(err: unknown): string {
  if (!err) return 'ad-error';
  if (typeof err === 'string') return err;
  if (typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return String(err);
}

/**
 * Requests a CrazyGames midgame ad break at a natural pause/transition.
 * - Never shows fake placeholder ads.
 * - Mutes audio strictly inside `adStarted`.
 * - Ignores cooldown/unfilled errors gracefully and continues gameplay.
 */
export function cgRequestMidgameAd(
  onComplete?: () => void,
  options?: CrazyGamesAdLifecycleOptions,
): Promise<boolean> {
  if (adInFlight) {
    onComplete?.();
    return Promise.resolve(false);
  }

  const sdk = isCrazyGamesSdkReady() ? getCrazyGamesSdk() : null;
  const requestAd = sdk?.ad?.requestAd;
  if (typeof requestAd !== 'function') {
    onComplete?.();
    return Promise.resolve(false);
  }

  adInFlight = true;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (shown: boolean) => {
      if (settled) return;
      settled = true;
      adInFlight = false;
      try {
        options?.onComplete?.();
      } catch {
        // Ignore resume hook errors
      }
      onComplete?.();
      resolve(shown);
    };

    try {
      options?.onBeforeStart?.();
      requestAd('midgame', {
        adStarted: () => {
          try {
            options?.onAdStarted?.();
          } catch {
            // Ignore mute hook errors
          }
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
 * Requests a CrazyGames rewarded ad break strictly following SDK v3 rules.
 * - NEVER shows a fake placeholder modal or grants rewards when SDK is unavailable/errored.
 * - Pauses gameplay & blocks UI immediately on request.
 * - Mutes audio ONLY inside `adStarted`.
 * - Grants reward ONLY inside `adFinished`.
 */
export function cgRequestRewardedAd(
  onSuccess: () => void,
  onError?: (reason?: string) => void,
  options?: CrazyGamesAdLifecycleOptions,
): Promise<boolean> {
  if (adInFlight) {
    onError?.('ad-in-flight');
    return Promise.resolve(false);
  }

  const sdk = isCrazyGamesSdkReady() ? getCrazyGamesSdk() : null;
  const requestAd = sdk?.ad?.requestAd;
  if (typeof requestAd !== 'function') {
    onError?.('sdk-unavailable');
    return Promise.resolve(false);
  }

  adInFlight = true;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (granted: boolean, errReason?: string) => {
      if (settled) return;
      settled = true;
      adInFlight = false;
      try {
        options?.onComplete?.();
      } catch {
        // Ignore resume hook errors
      }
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
          try {
            options?.onAdStarted?.();
          } catch {
            // Ignore mute hook errors
          }
        },
        adFinished: () => finish(true),
        adError: (err) => finish(false, formatAdError(err)),
      });
    } catch (err) {
      finish(false, formatAdError(err));
    }
  });
}

/**
 * Resets internal SDK bridge state for deterministic unit tests.
 */
export function resetCrazyGamesBridgeStateForTests(): void {
  if (attachedSettingsSdk && attachedSettingsListener) {
    try {
      attachedSettingsSdk.game?.removeSettingsChangeListener?.(attachedSettingsListener);
    } catch {
      // Ignore cleanup errors
    }
  }
  attachedSettingsSdk = null;
  attachedSettingsListener = null;
  initPromise = null;
  initialized = false;
  currentEnvironment = 'disabled';
  gameplayActive = false;
  sentGameplayStart = false;
  loadingState = 'idle';
  sentLoadingStart = false;
  sentLoadingStop = false;
  adInFlight = false;
  platformMuted = false;
}
