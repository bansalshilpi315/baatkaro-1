import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatPreloadStatusLabel,
  LAZY_GLB_URLS,
  PRELOAD_AUDIO_URLS,
  PRELOAD_GLB_URLS,
  PRELOAD_MAX_RETRIES,
  PRELOAD_PORTRAIT_URLS,
  PRELOAD_RETRY_BACKOFF_MS,
  preloadStartupAssets,
  SPLASH_STAGE1_MIN_MS,
  STARTUP_ASSET_MANIFEST,
  TOTAL_STARTUP_PRELOAD_ASSETS,
  withPreloadRetry,
} from './assetPreloader';

test('startup preloader loads ./logo.png + 5 compressed GLB heads in parallel with ZERO startup audio or portraits', () => {
  assert.equal(SPLASH_STAGE1_MIN_MS, 650);
  assert.equal(PRELOAD_MAX_RETRIES, 2);
  assert.equal(PRELOAD_RETRY_BACKOFF_MS, 200);

  // Startup preloads all 5 GLB head models + ./logo.png (6 total), ZERO audio/portraits
  assert.equal(STARTUP_ASSET_MANIFEST.glbModels.length, 5);
  assert.equal(PRELOAD_GLB_URLS.length, 5);
  assert.equal(STARTUP_ASSET_MANIFEST.portraits.length, 0);
  assert.equal(PRELOAD_PORTRAIT_URLS.length, 0);
  assert.equal(STARTUP_ASSET_MANIFEST.audioFiles.length, 0);
  assert.equal(PRELOAD_AUDIO_URLS.length, 0);

  assert.equal(STARTUP_ASSET_MANIFEST.brandAssets.length, 1);
  assert.equal(TOTAL_STARTUP_PRELOAD_ASSETS, 6);
  assert.ok(STARTUP_ASSET_MANIFEST.brandAssets.includes('./logo.png'));

  // All 5 GLB head models are included in PRELOAD_GLB_URLS & LAZY_GLB_URLS (excluding procedural Sheru)
  assert.equal(LAZY_GLB_URLS.length, 5);
  assert.equal(LAZY_GLB_URLS.includes('./models/sheru_head.glb'), false);
  assert.ok(LAZY_GLB_URLS.includes('./models/father_head.glb'));
  assert.ok(LAZY_GLB_URLS.includes('./models/samyak_head.glb'));
  assert.ok(LAZY_GLB_URLS.includes('./models/adi_head.glb'));
  assert.ok(LAZY_GLB_URLS.includes('./models/krish_head.glb'));
  assert.ok(LAZY_GLB_URLS.includes('./models/utkarsh_head.glb'));

  assert.equal(formatPreloadStatusLabel(1, 2), 'Loading Fighters... 50%');
  assert.equal(formatPreloadStatusLabel(6, 6), 'Loading Fighters... 100%');
});

test('preloadStartupAssets strictly waits until lightweight core + parallel GLB assets finish cleanly', async () => {
  const seenPercents: number[] = [];
  let releasePendingAsset: () => void = () => {};
  let resolvedEarly = false;

  const preloadPromise = preloadStartupAssets({
    onProgress: (info) => {
      seenPercents.push(info.percent);
    },
    runLoader: async (manager) => {
      manager.onStart?.('./logo.png', 0, 2);
      manager.onProgress?.('./logo.png', 1, 2);
      await new Promise<void>((resolve) => {
        releasePendingAsset = resolve;
      });
      manager.onProgress?.('./models/father_head.glb', 2, 2);
      manager.onLoad?.();
    },
  }).then((res) => {
    resolvedEarly = true;
    return res;
  });

  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(resolvedEarly, false, 'Preloader must wait for startup assets to finish');
  assert.equal(seenPercents[seenPercents.length - 1], 50);

  releasePendingAsset();
  const res = await preloadPromise;

  assert.equal(res.timedOut, false);
  assert.equal(res.percent, 100);
  assert.equal(res.loadedItems, 2);
  assert.equal(res.totalItems, 2);
  assert.equal(res.statusText, 'Loading Fighters... 100%');
  assert.equal(seenPercents[seenPercents.length - 1], 100);
});

test('withPreloadRetry retries transient failures up to 2 times before succeeding or falling back cleanly', async () => {
  let attemptCount = 0;
  const recovered = await withPreloadRetry(
    async () => {
      attemptCount += 1;
      if (attemptCount < 3) {
        throw new Error('transient network error');
      }
      return 'loaded-ok';
    },
    2,
    5,
  );
  assert.equal(recovered.ok, true);
  assert.equal(recovered.value, 'loaded-ok');
  assert.equal(recovered.attempts, 3);

  let failAttempts = 0;
  const failed = await withPreloadRetry(
    async () => {
      failAttempts += 1;
      throw new Error('permanent failure');
    },
    2,
    5,
  );
  assert.equal(failed.ok, false);
  assert.equal(failed.attempts, 3);
  assert.equal(failAttempts, 3);
});
