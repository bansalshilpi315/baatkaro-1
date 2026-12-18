import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearCharacterAssetCacheForTests,
  formatCharacterLoadingLabel,
  formatEndlessChallengerLoadingLabel,
  FUN_LOADING_MESSAGES,
  GAMEPLAY_TIPS,
  hasLazyGlbModel,
  isCharacterCached,
  loadCharacterAssets,
  LOADING_OVERLAY_DELAY_MS,
  needsCharacterAudioOrExtraLoad,
  needsCharacterLoadingOverlay,
  pickRandomGameplayTip,
  pickRandomLoadingMessage,
} from './characterAssetCache';

test('characterAssetCache identifies GLB vs procedural fighters and formats overlay labels cleanly', () => {
  clearCharacterAssetCacheForTests();

  // Procedural-only fighters never need a GLB download overlay
  assert.equal(hasLazyGlbModel('sheru'), false);
  assert.equal(hasLazyGlbModel('billa'), false);
  assert.equal(hasLazyGlbModel('anda'), false);
  assert.equal(hasLazyGlbModel('mausi'), false);
  assert.equal(hasLazyGlbModel('neta'), false);
  assert.equal(needsCharacterLoadingOverlay(['sheru', 'billa']), false);

  // 5 GLB fighters require on-demand loading until cached
  assert.equal(hasLazyGlbModel('father'), true);
  assert.equal(hasLazyGlbModel('samyak'), true);
  assert.equal(hasLazyGlbModel('adi'), true);
  assert.equal(hasLazyGlbModel('krish'), true);
  assert.equal(hasLazyGlbModel('utkarsh'), true);
  assert.equal(needsCharacterLoadingOverlay(['samyak']), true);
  assert.equal(needsCharacterLoadingOverlay(['sheru', 'utkarsh']), true);

  assert.equal(formatCharacterLoadingLabel(['samyak']), 'Loading Samyak...');
  assert.equal(formatCharacterLoadingLabel(['sheru', 'utkarsh']), 'Loading Utkarsh...');
  assert.equal(formatCharacterLoadingLabel(['samyak', 'adi']), 'Loading Samyak & Adi...');
  assert.equal(
    formatEndlessChallengerLoadingLabel('father'),
    'Loading Next Challenger: Principal Man...',
  );

  // Fun loading lines & gameplay tips pools contain zero "Syncing audio..." strings
  assert.ok(FUN_LOADING_MESSAGES.length >= 6);
  assert.ok(GAMEPLAY_TIPS.length >= 4);
  for (const msg of FUN_LOADING_MESSAGES) {
    assert.equal(msg.toLowerCase().includes('syncing'), false);
  }
  const pickedMsg = pickRandomLoadingMessage(() => 0.2);
  const pickedTip = pickRandomGameplayTip(() => 0.5);
  assert.ok(FUN_LOADING_MESSAGES.includes(pickedMsg));
  assert.ok(GAMEPLAY_TIPS.includes(pickedTip));
});

test('characterAssetCache caches loaded characters in Map, deduplicates concurrent loads, and serves instant re-selection', async () => {
  clearCharacterAssetCacheForTests();
  let glbLoadCalls = 0;
  let faceLoadCalls = 0;
  let audioLoadCalls = 0;
  const reportedPercents: number[] = [];
  const reportedLabels: string[] = [];

  const mockDeps = {
    loadGlb: async () => {
      glbLoadCalls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return true;
    },
    loadFaceTexture: async () => {
      faceLoadCalls += 1;
      await new Promise((r) => setTimeout(r, 5));
    },
    loadSuperAudio: async () => {
      audioLoadCalls += 1;
      return null;
    },
  };

  // Opening select with includeAudio: false must NEVER trigger character audio downloads or mark audioLoaded
  await loadCharacterAssets(['samyak'], undefined, { ...mockDeps, includeAudio: false });
  assert.equal(audioLoadCalls, 0, 'Character Select open must not preload character audio');
  assert.equal(isCharacterCached('samyak'), false, 'Audio must remain uncached until character click or match start');
  assert.equal(needsCharacterAudioOrExtraLoad(['samyak'], true), true);

  clearCharacterAssetCacheForTests();
  glbLoadCalls = 0;
  faceLoadCalls = 0;

  // Concurrent requests for the same character deduplicate into a single load
  await Promise.all([
    loadCharacterAssets(
      ['samyak'],
      (p) => {
        reportedPercents.push(p.percent);
      },
      mockDeps,
    ),
    loadCharacterAssets(['samyak'], undefined, mockDeps),
  ]);

  assert.equal(glbLoadCalls, 1, 'GLB loader must only fire once for concurrent loads');
  assert.equal(faceLoadCalls, 1);
  assert.equal(audioLoadCalls, 1);
  assert.equal(isCharacterCached('samyak'), true);
  assert.equal(needsCharacterLoadingOverlay(['samyak']), false);
  assert.equal(reportedPercents[reportedPercents.length - 1], 100);

  // Re-selecting Samyak is an instant cache hit (0 additional network calls)
  await loadCharacterAssets(['samyak'], undefined, mockDeps);
  assert.equal(glbLoadCalls, 1);
  assert.equal(faceLoadCalls, 1);
  assert.equal(audioLoadCalls, 1);

  // Endless mode labelOverride emits custom next-challenger label smoothly
  await loadCharacterAssets(
    ['father'],
    (p) => {
      reportedLabels.push(p.label);
    },
    {
      ...mockDeps,
      labelOverride: formatEndlessChallengerLoadingLabel('father'),
    },
  );
  assert.ok(reportedLabels.includes('Loading Next Challenger: Principal Man...'));

  clearCharacterAssetCacheForTests();
});

test('characterAssetCache exposes 200ms overlay delay and aborts cleanly via AbortSignal', async () => {
  clearCharacterAssetCacheForTests();
  assert.equal(LOADING_OVERLAY_DELAY_MS, 200);
  assert.equal(needsCharacterAudioOrExtraLoad(['sheru']), true);

  const controller = new AbortController();
  const seenPercents: number[] = [];

  const slowPromise = loadCharacterAssets(
    ['adi'],
    (p) => {
      seenPercents.push(p.percent);
    },
    {
      signal: controller.signal,
      loadGlb: async () => {
        await new Promise((r) => setTimeout(r, 120));
        return true;
      },
      loadFaceTexture: async () => {
        await new Promise((r) => setTimeout(r, 120));
      },
      loadSuperAudio: async () => {
        await new Promise((r) => setTimeout(r, 120));
        return null;
      },
    },
  );

  controller.abort();
  await slowPromise;

  assert.equal(seenPercents.includes(100), false, 'Aborted load must not emit 100% completion');

  // Wait for underlying mocked promises to settle cleanly
  await new Promise((r) => setTimeout(r, 140));
  clearCharacterAssetCacheForTests();
});

