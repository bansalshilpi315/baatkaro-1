import {
  ADI_SUPER_AUDIO_URL,
  ANDA_SUPER_AUDIO_URL,
  audioEngine,
  BILLA_SUPER_AUDIO_URL,
  FATHER_SUPER_AUDIO_URL,
  isSuperAudioCached,
  KRISH_SUPER_AUDIO_URL,
  MAUSI_SUPER_AUDIO_URL,
  NETA_SUPER_AUDIO_URL,
  SAMYAK_SUPER_AUDIO_URL,
  SHERU_SUPER_AUDIO_URL,
  UTKARSH_SUPER_AUDIO_URL,
} from './audio';
import { FIGHTER_CONFIGS } from './characters/configs';
import {
  getAdiGlbHeadStatus,
  getFatherGlbHeadStatus,
  getKrishGlbHeadStatus,
  getSamyakGlbHeadStatus,
  getUtkarshGlbHeadStatus,
  preloadAdiGlbHead,
  preloadFatherGlbHead,
  preloadKrishGlbHead,
  preloadSamyakGlbHead,
  preloadUtkarshGlbHead,
} from './characters/fatherGlbHead';
import {
  disposeUnusedRealFaceTextures,
  preloadSingleRealFaceTexture,
} from './characters/photoFaceLoader';
import type { FighterId } from './types';

/**
 * Delay (ms) before showing the in-game loading overlay when fetching
 * character-specific audio & extra textures on demand. Loads faster than 200ms
 * complete instantaneously without flashing any loading spinner.
 */
export const LOADING_OVERLAY_DELAY_MS = 200;

export interface CachedCharacterEntry {
  id: FighterId;
  hasGlbModel: boolean;
  audioLoaded: boolean;
  loadedAt: number;
}

export interface CharacterLoadProgress {
  percent: number;
  label: string;
  fighterIds: FighterId[];
}

export interface CharacterAssetLoaderHooks {
  loadGlb?: (id: FighterId, onGlbProgress?: (percent: number) => void) => Promise<boolean>;
  loadFaceTexture?: (id: FighterId) => Promise<void>;
  loadSuperAudio?: (url: string) => Promise<unknown>;
  includeAudio?: boolean;
  labelOverride?: string;
  signal?: AbortSignal;
}

export const LAZY_GLB_FIGHTER_IDS: readonly FighterId[] = [
  'father',
  'samyak',
  'adi',
  'krish',
  'utkarsh',
];

export const CHARACTER_SUPER_AUDIO_URLS: Record<FighterId, string> = {
  sheru: SHERU_SUPER_AUDIO_URL,
  billa: BILLA_SUPER_AUDIO_URL,
  utkarsh: UTKARSH_SUPER_AUDIO_URL,
  neta: NETA_SUPER_AUDIO_URL,
  anda: ANDA_SUPER_AUDIO_URL,
  mausi: MAUSI_SUPER_AUDIO_URL,
  father: FATHER_SUPER_AUDIO_URL,
  samyak: SAMYAK_SUPER_AUDIO_URL,
  adi: ADI_SUPER_AUDIO_URL,
  krish: KRISH_SUPER_AUDIO_URL,
};

/**
 * In-memory cache of loaded character audio & extra assets so re-selecting a
 * previously loaded fighter is 100% instant with zero network requests.
 */
const characterAssetCache = new Map<FighterId, CachedCharacterEntry>();
const inFlightLoads = new Map<FighterId, Promise<void>>();

export function hasLazyGlbModel(id: FighterId): boolean {
  return LAZY_GLB_FIGHTER_IDS.includes(id);
}

export function isCharacterGlbLoaded(id: FighterId): boolean {
  switch (id) {
    case 'father':
      return getFatherGlbHeadStatus() === 'loaded';
    case 'samyak':
      return getSamyakGlbHeadStatus() === 'loaded';
    case 'adi':
      return getAdiGlbHeadStatus() === 'loaded';
    case 'krish':
      return getKrishGlbHeadStatus() === 'loaded';
    case 'utkarsh':
      return getUtkarshGlbHeadStatus() === 'loaded';
    default:
      return true;
  }
}

export const FUN_LOADING_MESSAGES: readonly string[] = [
  "Polishing Sheru's shades...",
  'Warming up the street arena...',
  'Charging Superpower meter...',
  'Lacing up the fighting gloves...',
  'Setting up the 9 PM showdown...',
  'Hyping up the crowd...',
];

export const GAMEPLAY_TIPS: readonly string[] = [
  'Tip: Play Normal Mode for FREE to earn 75 Coins per match!',
  'Tip: Land combos to charge your Superpower faster!',
  'Tip: Use Grab when opponents keep blocking!',
  'Tip: Tap the palette icon anytime to switch UI theme colors!',
];

export function pickRandomLoadingMessage(rng: () => number = Math.random): string {
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * FUN_LOADING_MESSAGES.length);
  return FUN_LOADING_MESSAGES[idx] ?? FUN_LOADING_MESSAGES[0];
}

export function pickRandomGameplayTip(rng: () => number = Math.random): string {
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * GAMEPLAY_TIPS.length);
  return GAMEPLAY_TIPS[idx] ?? GAMEPLAY_TIPS[0];
}

export function isCharacterCached(id: FighterId): boolean {
  return Boolean(characterAssetCache.get(id)?.audioLoaded);
}

export function isCharacterExtraAssetsCached(id: FighterId): boolean {
  if (characterAssetCache.get(id)?.audioLoaded) return true;
  const audioUrl = CHARACTER_SUPER_AUDIO_URLS[id];
  return !hasLazyGlbModel(id) && isSuperAudioCached(audioUrl);
}

export function getCachedCharacterIds(): FighterId[] {
  return Array.from(characterAssetCache.keys());
}

export function needsCharacterAudioOrExtraLoad(
  ids: readonly FighterId[],
  includeAudio = true,
): boolean {
  for (const id of ids) {
    const entry = characterAssetCache.get(id);
    if (includeAudio) {
      if (!entry?.audioLoaded) return true;
    } else if (hasLazyGlbModel(id) && !entry && !isCharacterGlbLoaded(id)) {
      return true;
    }
  }
  return false;
}

export function needsCharacterLoadingOverlay(ids: readonly FighterId[]): boolean {
  for (const id of ids) {
    if (hasLazyGlbModel(id) && !characterAssetCache.get(id)?.audioLoaded) {
      return true;
    }
  }
  return false;
}

export function formatCharacterLoadingLabel(ids: readonly FighterId[]): string {
  const uncachedGlb = ids.filter(
    (id) => hasLazyGlbModel(id) && !characterAssetCache.get(id)?.audioLoaded,
  );
  const targetIds = uncachedGlb.length > 0 ? uncachedGlb : ids;
  const uniqueNames = Array.from(
    new Set(targetIds.map((id) => FIGHTER_CONFIGS[id]?.name ?? id)),
  );
  if (uniqueNames.length === 0) return pickRandomLoadingMessage();
  if (uniqueNames.length === 1) return `Loading ${uniqueNames[0]}...`;
  return `Loading ${uniqueNames[0]} & ${uniqueNames[1]}...`;
}

export function formatEndlessChallengerLoadingLabel(opponentId: FighterId): string {
  const name = FIGHTER_CONFIGS[opponentId]?.name ?? opponentId;
  return `Loading Next Challenger: ${name}...`;
}

async function defaultLoadGlbForFighter(
  id: FighterId,
  onGlbProgress?: (percent: number) => void,
): Promise<boolean> {
  const forward = onGlbProgress ? (pct: number) => onGlbProgress(pct) : undefined;
  switch (id) {
    case 'father':
      return preloadFatherGlbHead(undefined, 2, 250, forward);
    case 'samyak':
      return preloadSamyakGlbHead(undefined, 2, 250, forward);
    case 'adi':
      return preloadAdiGlbHead(undefined, 2, 250, forward);
    case 'krish':
      return preloadKrishGlbHead(undefined, 2, 250, forward);
    case 'utkarsh':
      return preloadUtkarshGlbHead(undefined, 2, 250, forward);
    default:
      return true;
  }
}

/**
 * Loads ONLY character-specific audio (custom Super MP3) on demand (since 3D `.glb`
 * head models are preloaded at startup and cartoon faces/portraits are code-generated).
 * Respects `AbortSignal` so cancelled requests stop updating state safely.
 */
export async function loadCharacterAssets(
  ids: readonly FighterId[],
  onProgress?: (info: CharacterLoadProgress) => void,
  hooks?: CharacterAssetLoaderHooks,
): Promise<void> {
  const signal = hooks?.signal;
  if (signal?.aborted) {
    return;
  }

  const includeAudio = hooks?.includeAudio ?? true;
  const uniqueIds = Array.from(new Set(ids));
  const pendingIds = uniqueIds.filter((id) => {
    const entry = characterAssetCache.get(id);
    if (includeAudio) return !entry?.audioLoaded;
    return hasLazyGlbModel(id) && !entry && !isCharacterGlbLoaded(id);
  });

  if (pendingIds.length === 0) {
    return;
  }

  const label = hooks?.labelOverride ?? formatCharacterLoadingLabel(pendingIds);
  const customLoadGlb = hooks?.loadGlb;
  const loadFaceTexture =
    hooks?.loadFaceTexture ?? ((id: FighterId) => preloadSingleRealFaceTexture(id));
  const loadSuperAudio =
    hooks?.loadSuperAudio ?? ((url: string) => audioEngine.preloadSuperAudio(url, 1, 200));

  let completedNonGlbSubtasks = 0;
  const glbFractionMap = new Map<FighterId, number>();
  const totalWeight = pendingIds.reduce((sum, id) => {
    const needsGlbWork = Boolean(customLoadGlb) || (hasLazyGlbModel(id) && !isCharacterGlbLoaded(id));
    const audioUnit = includeAudio ? 1 : 0;
    if (hasLazyGlbModel(id) && needsGlbWork) {
      return sum + 2 + audioUnit;
    }
    return sum + (hasLazyGlbModel(id) ? 1 + audioUnit : Math.max(1, audioUnit));
  }, 0);

  const report = (forcePct?: number) => {
    if (signal?.aborted) return;
    const glbProgressUnits = Array.from(glbFractionMap.values()).reduce(
      (sum, frac) => sum + frac,
      0,
    );
    const computedUnits = completedNonGlbSubtasks + glbProgressUnits;
    const pct =
      forcePct !== undefined
        ? forcePct
        : totalWeight > 0
          ? Math.min(99, Math.max(12, Math.round((computedUnits / totalWeight) * 100)))
          : 100;
    onProgress?.({
      percent: pct,
      label,
      fighterIds: pendingIds,
    });
  };

  report(12);

  const loadOne = (id: FighterId): Promise<void> => {
    const existing = inFlightLoads.get(id);
    if (existing) return existing;

    const audioUrl = CHARACTER_SUPER_AUDIO_URLS[id];
    const isGlb = hasLazyGlbModel(id);
    const shouldFetchGlb =
      isGlb && (Boolean(customLoadGlb) || !isCharacterGlbLoaded(id));

    const task = (async () => {
      const jobs: Array<Promise<unknown>> = [];

      if (shouldFetchGlb) {
        const glbLoader = customLoadGlb ?? defaultLoadGlbForFighter;
        glbFractionMap.set(id, 0);
        jobs.push(
          glbLoader(id, (glbPct) => {
            glbFractionMap.set(id, Math.max(0, Math.min(1, glbPct / 100)));
            report();
          })
            .catch(() => false)
            .finally(() => {
              glbFractionMap.set(id, 1);
              report();
            }),
        );
      }

      if (isGlb) {
        jobs.push(
          loadFaceTexture(id)
            .catch(() => undefined)
            .finally(() => {
              completedNonGlbSubtasks += 1;
              report();
            }),
        );
      }

      if (includeAudio) {
        jobs.push(
          loadSuperAudio(audioUrl)
            .catch(() => null)
            .finally(() => {
              completedNonGlbSubtasks += 1;
              report();
            }),
        );
      }

      await Promise.all(jobs);

      const prevEntry = characterAssetCache.get(id);
      characterAssetCache.set(id, {
        id,
        hasGlbModel: isGlb,
        audioLoaded: Boolean(prevEntry?.audioLoaded || includeAudio),
        loadedAt: Date.now(),
      });
    })().finally(() => {
      inFlightLoads.delete(id);
    });

    inFlightLoads.set(id, task);
    return task;
  };

  const allLoads = Promise.all(pendingIds.map((id) => loadOne(id)));

  if (signal) {
    await Promise.race([
      allLoads,
      new Promise<void>((resolve) => {
        if (signal.aborted) {
          resolve();
          return;
        }
        signal.addEventListener('abort', () => resolve(), { once: true });
      }),
    ]);
    if (signal.aborted) {
      return;
    }
  } else {
    await allLoads;
  }

  report(100);
}

/**
 * Releases unused off-screen character GPU textures when switching matches
 * so mobile GPU RAM stays low without blocking re-use.
 */
export function releaseUnusedCharacterGpuTextures(activeIds: readonly FighterId[]): void {
  disposeUnusedRealFaceTextures(activeIds);
}

/**
 * Clears the in-memory character asset cache for deterministic unit tests.
 */
export function clearCharacterAssetCacheForTests(): void {
  characterAssetCache.clear();
  inFlightLoads.clear();
}
