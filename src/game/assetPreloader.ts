import * as THREE from 'three';

/**
 * Fast Startup Manifest (< 3s to Main Menu):
 * At startup, load ONLY lightweight brand/menu assets (`./logo.png`).
 * Heavy 3D character `.glb` models, large face textures, and per-fighter super MP3s
 * are loaded strictly on demand via `characterAssetCache.ts` when a character is chosen.
 */
export const SPLASH_STAGE1_MIN_MS = 650;
export const PRELOAD_MAX_RETRIES = 2;
export const PRELOAD_RETRY_BACKOFF_MS = 200;

/** Zero 3D `.glb` models are preloaded during initial startup. */
export const PRELOAD_GLB_URLS: readonly string[] = [];

/** On-demand `.glb` head models loaded lazily only when their fighter is selected. */
export const LAZY_GLB_URLS: readonly string[] = [
  './models/father_head.glb',
  './models/samyak_head.glb',
  './models/adi_head.glb',
  './models/krish_head.glb',
  './models/utkarsh_head.glb',
];

/** Portraits are loaded lazily by browser <img> / on-demand character cache. */
export const PRELOAD_PORTRAIT_URLS: readonly string[] = [];

export const PRELOAD_LOGO_URL = './logo.png';

export const PRELOAD_BRAND_URLS: readonly string[] = [PRELOAD_LOGO_URL];

/** Audio files stream/load lazily after first gesture or on fighter selection. */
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
  maxRetries?: number;
  retryBackoffMs?: number;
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

export function formatPreloadStatusLabel(loaded: number, total: number): string {
  const safeTotal = Math.max(1, total);
  const safeLoaded = Math.max(0, Math.min(safeTotal, loaded));
  return `Preparing Arena (${safeLoaded} / ${safeTotal})...`;
}

/**
 * Lightweight startup preloader (< 3s to Main Menu).
 * Loads ONLY core UI branding (`./logo.png`). Zero `.glb` models or heavy audio
 * are downloaded at boot — fighters stream on demand via `characterAssetCache.ts`.
 */
export async function preloadStartupAssets(
  options: PreloadOptions = {},
): Promise<PreloadProgressInfo> {
  const onProgress = options.onProgress;
  const maxRetries = options.maxRetries ?? PRELOAD_MAX_RETRIES;
  const retryBackoffMs = options.retryBackoffMs ?? PRELOAD_RETRY_BACKOFF_MS;

  let loadedItems = 0;
  let totalItems = Math.max(1, TOTAL_STARTUP_PRELOAD_ASSETS);
  let lastReportedPct = 0;

  const emitProgress = (statusText: string, forcePct?: number) => {
    const ratio = totalItems > 0 ? Math.min(1, loadedItems / totalItems) : 1;
    const computedPct = forcePct !== undefined ? forcePct : Math.round(ratio * 100);
    const clampedPct = Math.max(lastReportedPct, Math.min(100, computedPct));
    lastReportedPct = clampedPct;
    onProgress?.({
      percent: clampedPct,
      statusText,
      timedOut: false,
      loadedItems: Math.min(loadedItems, totalItems),
      totalItems,
    });
  };

  const trackTask = <T>(promise: Promise<T>): Promise<void> =>
    promise
      .catch(() => undefined)
      .then(() => {
        loadedItems += 1;
        emitProgress(formatPreloadStatusLabel(loadedItems, totalItems));
      });

  emitProgress(formatPreloadStatusLabel(0, totalItems), 0);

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
      emitProgress('Arena Ready!', 100);
    };
  }

  const defaultRunLoader = async (): Promise<void> => {
    const brandTasks = PRELOAD_BRAND_URLS.map((url) =>
      trackTask(preloadSingleBrandImage(url, maxRetries, retryBackoffMs)),
    );
    await Promise.all(brandTasks);
  };

  await (options.runLoader ? options.runLoader(manager) : defaultRunLoader()).catch(
    () => undefined,
  );

  const finalInfo: PreloadProgressInfo = {
    percent: 100,
    statusText: 'Arena Ready!',
    timedOut: false,
    loadedItems: totalItems,
    totalItems,
  };
  onProgress?.(finalInfo);
  return finalInfo;
}
