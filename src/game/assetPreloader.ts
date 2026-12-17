import * as THREE from 'three';
import {
  ADI_GLB_HEAD_URL,
  FATHER_GLB_HEAD_URL,
  KRISH_GLB_HEAD_URL,
  preloadAdiGlbHead,
  preloadFatherGlbHead,
  preloadKrishGlbHead,
  preloadSamyakGlbHead,
  preloadUtkarshGlbHead,
  SAMYAK_GLB_HEAD_URL,
  UTKARSH_GLB_HEAD_URL,
} from './characters/fatherGlbHead';

/**
 * Optimized Parallel Startup Manifest:
 * At startup, preload ONLY core UI branding (`./logo.png`) and the 5 compressed
 * 3D `.glb` character head models in parallel via the shared `ModelLoader` cache.
 * Character-specific voice lines/super MP3s, arena audio, and extra textures are
 * strictly deferred to on-demand loading via `characterAssetCache.ts`.
 */
export const SPLASH_STAGE1_MIN_MS = 650;
export const PRELOAD_MAX_RETRIES = 2;
export const PRELOAD_RETRY_BACKOFF_MS = 200;
export const STARTUP_PRELOAD_TIMEOUT_MS = 15000;

/** Compressed 3D `.glb` character head models preloaded in parallel at startup. */
export const PRELOAD_GLB_URLS: readonly string[] = [
  FATHER_GLB_HEAD_URL,
  SAMYAK_GLB_HEAD_URL,
  ADI_GLB_HEAD_URL,
  KRISH_GLB_HEAD_URL,
  UTKARSH_GLB_HEAD_URL,
];

/** Backwards-compatible list of all 5 GLB head URLs (excluding procedural Sheru). */
export const LAZY_GLB_URLS: readonly string[] = PRELOAD_GLB_URLS;

/** Portraits stay lightweight and load lazily by browser <img> / character cache. */
export const PRELOAD_PORTRAIT_URLS: readonly string[] = [];

export const PRELOAD_LOGO_URL = './logo.png';

export const PRELOAD_BRAND_URLS: readonly string[] = [PRELOAD_LOGO_URL];

/** Zero character voice lines, super SFX, or arena audio files preloaded on startup. */
export const PRELOAD_AUDIO_URLS: readonly string[] = [];

export const STARTUP_ASSET_MANIFEST = {
  glbModels: PRELOAD_GLB_URLS,
  portraits: PRELOAD_PORTRAIT_URLS,
  brandAssets: PRELOAD_BRAND_URLS,
  audioFiles: PRELOAD_AUDIO_URLS,
} as const;

export const TOTAL_STARTUP_PRELOAD_ASSETS =
  PRELOAD_GLB_URLS.length +
  PRELOAD_PORTRAIT_URLS.length +
  PRELOAD_BRAND_URLS.length +
  PRELOAD_AUDIO_URLS.length;

export interface PreloadProgressInfo {
  percent: number;
  statusText: string;
  timedOut: boolean;
  loadedItems: number;
  totalItems: number;
}

export interface PreloadOptions {
  onProgress?: (info: PreloadProgressInfo) => void;
  runLoader?: (manager: THREE.LoadingManager) => Promise<void>;
  preloadGlb?: (
    url: string,
    onGlbProgress: (percent: number) => void,
  ) => Promise<boolean>;
  maxRetries?: number;
  retryBackoffMs?: number;
  timeoutMs?: number;
}

const preloadedImageCache = new Map<string, HTMLImageElement>();

/**
 * Retries a transiently failing async loader task up to `maxRetries` times
 * with `backoffMs` delay between attempts before falling back cleanly.
 */
export async function withPreloadRetry<T>(
  task: () => Promise<T>,
  maxRetries = PRELOAD_MAX_RETRIES,
  backoffMs = PRELOAD_RETRY_BACKOFF_MS,
): Promise<{ ok: boolean; value?: T; attempts: number }> {
  let attempts = 0;
  for (let i = 0; i <= maxRetries; i++) {
    attempts += 1;
    try {
      const value = await task();
      return { ok: true, value, attempts };
    } catch {
      if (i < maxRetries && backoffMs > 0) {
        await new Promise((resolve) => globalThis.setTimeout(resolve, backoffMs));
      }
    }
  }
  return { ok: false, attempts };
}

async function preloadSingleBrandImage(
  url: string,
  maxRetries = PRELOAD_MAX_RETRIES,
  retryBackoffMs = PRELOAD_RETRY_BACKOFF_MS,
): Promise<void> {
  if (preloadedImageCache.has(url)) return;
  if (typeof fetch !== 'function') return;

  await withPreloadRetry(
    async () => {
      const res = await fetch(url);
      if (!res.ok) {
        if (res.status === 404) return;
        throw new Error(`HTTP ${res.status}`);
      }
      const contentType = (res.headers?.get?.('content-type') ?? '').toLowerCase();
      if (!contentType.startsWith('image/')) {
        return;
      }
      if (typeof Image === 'undefined') return;

      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (typeof img.decode === 'function') {
            img
              .decode()
              .catch(() => undefined)
              .finally(() => {
                preloadedImageCache.set(url, img);
                resolve();
              });
          } else {
            preloadedImageCache.set(url, img);
            resolve();
          }
        };
        img.onerror = () => reject(new Error(`Failed to decode brand asset ${url}`));
        img.src = url;
      });
    },
    maxRetries,
    retryBackoffMs,
  );
}

function preloadStartupGlbByUrl(
  url: string,
  maxRetries: number,
  retryBackoffMs: number,
  onGlbProgress: (percent: number) => void,
): Promise<boolean> {
  const forward = (pct: number) => onGlbProgress(pct);
  switch (url) {
    case FATHER_GLB_HEAD_URL:
      return preloadFatherGlbHead(undefined, maxRetries, retryBackoffMs, forward);
    case SAMYAK_GLB_HEAD_URL:
      return preloadSamyakGlbHead(undefined, maxRetries, retryBackoffMs, forward);
    case ADI_GLB_HEAD_URL:
      return preloadAdiGlbHead(undefined, maxRetries, retryBackoffMs, forward);
    case KRISH_GLB_HEAD_URL:
      return preloadKrishGlbHead(undefined, maxRetries, retryBackoffMs, forward);
    case UTKARSH_GLB_HEAD_URL:
      return preloadUtkarshGlbHead(undefined, maxRetries, retryBackoffMs, forward);
    default:
      return Promise.resolve(false);
  }
}

export function formatPreloadStatusLabel(
  loaded: number,
  total: number,
  percent?: number,
): string {
  const safeTotal = Math.max(1, total);
  const safeLoaded = Math.max(0, Math.min(safeTotal, loaded));
  const pct =
    percent !== undefined
      ? Math.max(0, Math.min(100, Math.round(percent)))
      : Math.round((safeLoaded / safeTotal) * 100);
  return `Loading Fighters... ${pct}%`;
}

/**
 * Parallel Startup Preloader:
 * Downloads ONLY core UI (`./logo.png`) and the 5 compressed `.glb` character models
 * in parallel into the shared `ModelLoader` / GLB cache, streaming live percentage updates.
 * Audio/voice lines and extra face textures stay deferred until character selection/spawn.
 */
export async function preloadStartupAssets(
  options: PreloadOptions = {},
): Promise<PreloadProgressInfo> {
  const onProgress = options.onProgress;
  const maxRetries = options.maxRetries ?? PRELOAD_MAX_RETRIES;
  const retryBackoffMs = options.retryBackoffMs ?? PRELOAD_RETRY_BACKOFF_MS;
  const timeoutMs = options.timeoutMs ?? STARTUP_PRELOAD_TIMEOUT_MS;

  let loadedItems = 0;
  let totalItems = Math.max(1, TOTAL_STARTUP_PRELOAD_ASSETS);
  let lastReportedPct = 0;
  const itemFractions = new Map<string, number>();

  const emitProgress = (statusTextOverride?: string, forcePct?: number) => {
    const fractionSum = Array.from(itemFractions.values()).reduce((sum, v) => sum + v, 0);
    const ratio =
      itemFractions.size > 0
        ? Math.min(1, fractionSum / totalItems)
        : totalItems > 0
          ? Math.min(1, loadedItems / totalItems)
          : 1;
    const computedPct = forcePct !== undefined ? forcePct : Math.round(ratio * 100);
    const clampedPct = Math.max(lastReportedPct, Math.min(100, computedPct));
    lastReportedPct = clampedPct;
    const statusText =
      statusTextOverride ?? formatPreloadStatusLabel(loadedItems, totalItems, clampedPct);
    onProgress?.({
      percent: clampedPct,
      statusText,
      timedOut: false,
      loadedItems: Math.min(loadedItems, totalItems),
      totalItems,
    });
  };

  emitProgress(formatPreloadStatusLabel(0, totalItems, 0), 0);

  const manager = new THREE.LoadingManager();
  if (options.runLoader) {
    manager.onStart = (_url, itemsLoaded, itemsTotal) => {
      loadedItems = itemsLoaded;
      totalItems = Math.max(1, itemsTotal);
      emitProgress(formatPreloadStatusLabel(loadedItems, totalItems));
    };
    manager.onProgress = (_url, itemsLoaded, itemsTotal) => {
      loadedItems = itemsLoaded;
      totalItems = Math.max(1, itemsTotal);
      emitProgress(formatPreloadStatusLabel(loadedItems, totalItems));
    };
    manager.onError = () => {
      emitProgress(formatPreloadStatusLabel(loadedItems, totalItems));
    };
    manager.onLoad = () => {
      loadedItems = totalItems;
      emitProgress('Loading Fighters... 100%', 100);
    };
  }

  const defaultRunLoader = async (): Promise<void> => {
    const preloadGlb =
      options.preloadGlb ??
      ((url: string, onGlbPct: (pct: number) => void) =>
        preloadStartupGlbByUrl(url, maxRetries, retryBackoffMs, onGlbPct));

    for (const url of PRELOAD_BRAND_URLS) {
      itemFractions.set(url, 0);
    }
    for (const url of PRELOAD_GLB_URLS) {
      itemFractions.set(url, 0);
    }

    const brandTasks = PRELOAD_BRAND_URLS.map((url) =>
      preloadSingleBrandImage(url, maxRetries, retryBackoffMs)
        .catch(() => undefined)
        .finally(() => {
          itemFractions.set(url, 1);
          loadedItems += 1;
          emitProgress();
        }),
    );

    const glbTasks = PRELOAD_GLB_URLS.map((url) =>
      preloadGlb(url, (pct) => {
        itemFractions.set(url, Math.max(0, Math.min(1, pct / 100)));
        emitProgress();
      })
        .catch(() => false)
        .finally(() => {
          itemFractions.set(url, 1);
          loadedItems += 1;
          emitProgress();
        }),
    );

    await Promise.all([...brandTasks, ...glbTasks]);
  };

  let timedOut = false;
  let timeoutId: ReturnType<typeof globalThis.setTimeout> | null = null;
  const loaderPromise = (
    options.runLoader ? options.runLoader(manager) : defaultRunLoader()
  ).catch(() => undefined);

  if (timeoutMs > 0) {
    await Promise.race([
      loaderPromise,
      new Promise<void>((resolve) => {
        timeoutId = globalThis.setTimeout(() => {
          timedOut = true;
          resolve();
        }, timeoutMs);
      }),
    ]);
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }
  } else {
    await loaderPromise;
  }

  const finalInfo: PreloadProgressInfo = {
    percent: 100,
    statusText: 'Loading Fighters... 100%',
    timedOut,
    loadedItems: totalItems,
    totalItems,
  };
  onProgress?.(finalInfo);
  return finalInfo;
}
