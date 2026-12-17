import {
  ADI_SUPER_AUDIO_URL,
  ANDA_SUPER_AUDIO_URL,
  audioEngine,
  BILLA_SUPER_AUDIO_URL,
  FATHER_SUPER_AUDIO_URL,
  KRISH_SUPER_AUDIO_URL,
  MAUSI_SUPER_AUDIO_URL,
  NETA_SUPER_AUDIO_URL,
  SAMYAK_SUPER_AUDIO_URL,
  SHERU_SUPER_AUDIO_URL,
  UTKARSH_SUPER_AUDIO_URL,
} from './audio';
import { FIGHTER_CONFIGS } from './characters/configs';
import {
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

export interface CachedCharacterEntry {
  id: FighterId;
  hasGlbModel: boolean;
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
  labelOverride?: string;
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
 * In-memory cache of loaded character assets so re-selecting a previously
 * loaded fighter is 100% instant with zero network requests or overlay delay.
 */
const characterAssetCache = new Map<FighterId, CachedCharacterEntry>();
const inFlightLoads = new Map<FighterId, Promise<void>>();

export function hasLazyGlbModel(id: FighterId): boolean {
  return LAZY_GLB_FIGHTER_IDS.includes(id);
}

export function isCharacterCached(id: FighterId): boolean {
  return characterAssetCache.has(id);
}

export function getCachedCharacterIds(): FighterId[] {
  return Array.from(characterAssetCache.keys());
}

export function needsCharacterLoadingOverlay(ids: readonly FighterId[]): boolean {
  for (const id of ids) {
    if (hasLazyGlbModel(id) && !characterAssetCache.has(id)) {
      return true;
    }
  }
  return false;
}

export function formatCharacterLoadingLabel(ids: readonly FighterId[]): string {
  const uncachedGlb = ids.filter((id) => hasLazyGlbModel(id) && !characterAssetCache.has(id));
  const targetIds = uncachedGlb.length > 0 ? uncachedGlb : ids;
  const uniqueNames = Array.from(
    new Set(targetIds.map((id) => FIGHTER_CONFIGS[id]?.name ?? id)),
  );
  if (uniqueNames.length === 0) return 'Loading Fighter...';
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
 * Downloads and parses ONLY the requested character(s)' `.glb` head, face texture,
 * and super audio on demand. Cached fighters return immediately with zero delay.
 */
export async function loadCharacterAssets(
  ids: readonly FighterId[],
  onProgress?: (info: CharacterLoadProgress) => void,
  hooks?: CharacterAssetLoaderHooks,
): Promise<void> {
  const uniqueIds = Array.from(new Set(ids));
  const pendingIds = uniqueIds.filter((id) => !characterAssetCache.has(id));

  if (pendingIds.length === 0) {
    return;
  }

  const label = hooks?.labelOverride ?? formatCharacterLoadingLabel(pendingIds);
  const loadGlb = hooks?.loadGlb ?? defaultLoadGlbForFighter;
  const loadFaceTexture =
    hooks?.loadFaceTexture ?? ((id: FighterId) => preloadSingleRealFaceTexture(id));
  const loadSuperAudio =
    hooks?.loadSuperAudio ?? ((url: string) => audioEngine.preloadSuperAudio(url, 1, 200));

  let completedNonGlbSubtasks = 0;
  const glbFractionMap = new Map<FighterId, number>();
  const totalWeight = pendingIds.reduce(
    (sum, id) => sum + (hasLazyGlbModel(id) ? 3 : 1),
    0,
  );

  const report = (forcePct?: number) => {
    const glbProgressUnits = Array.from(glbFractionMap.values()).reduce(
      (sum, frac) => sum + frac,
      0,
    );
    const computedUnits = completedNonGlbSubtasks + glbProgressUnits;
    const pct =
      forcePct !== undefined
        ? forcePct
        : totalWeight > 0
          ? Math.min(99, Math.max(8, Math.round((computedUnits / totalWeight) * 100)))
          : 100;
    onProgress?.({
      percent: pct,
      label,
      fighterIds: pendingIds,
    });
  };

  report(8);

  const loadOne = (id: FighterId): Promise<void> => {
    const existing = inFlightLoads.get(id);
    if (existing) return existing;

    const audioUrl = CHARACTER_SUPER_AUDIO_URLS[id];
    const isGlb = hasLazyGlbModel(id);

    const task = (async () => {
      const jobs: Array<Promise<unknown>> = [];

      if (isGlb) {
        glbFractionMap.set(id, 0);
        jobs.push(
          loadGlb(id, (glbPct) => {
            glbFractionMap.set(id, Math.max(0, Math.min(1, glbPct / 100)));
            report();
          })
            .catch(() => false)
            .finally(() => {
              glbFractionMap.set(id, 1);
              report();
            }),
        );
        jobs.push(
          loadFaceTexture(id)
            .catch(() => undefined)
            .finally(() => {
              completedNonGlbSubtasks += 1;
              report();
            }),
        );
      }

      jobs.push(
        loadSuperAudio(audioUrl)
          .catch(() => null)
          .finally(() => {
            completedNonGlbSubtasks += 1;
            report();
          }),
      );

      await Promise.all(jobs);

      characterAssetCache.set(id, {
        id,
        hasGlbModel: isGlb,
        loadedAt: Date.now(),
      });
    })().finally(() => {
      inFlightLoads.delete(id);
    });

    inFlightLoads.set(id, task);
    return task;
  };

  await Promise.all(pendingIds.map((id) => loadOne(id)));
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
