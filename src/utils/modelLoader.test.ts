import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  buildFittedKrishGlbHead,
  buildFittedUtkarshGlbHead,
} from '../game/characters/fatherGlbHead';
import {
  clearModelLoaderCacheForTests,
  getCachedModelCount,
  getSharedGltfLoader,
  isModelCached,
  isModelInFlight,
  loadModel,
  type GlbLoaderLike,
} from './modelLoader';

function createSampleGlbScene(): THREE.Group {
  const root = new THREE.Group();
  root.add(new THREE.PointLight(0xffffff, 2));
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 2, 1),
    new THREE.MeshStandardMaterial({ color: 0xfacc15 }),
  );
  root.add(mesh);
  return root;
}

test('ModelLoader reuses a single shared GLTFLoader, deduplicates in-flight loads, streams progress, and returns clean clones from cache', async () => {
  clearModelLoaderCacheForTests();
  const loaderA = getSharedGltfLoader();
  const loaderB = getSharedGltfLoader();
  assert.equal(loaderA, loaderB, 'Must maintain ONE shared GLTFLoader instance');

  let fetchCount = 0;
  let capturedOnLoad: ((gltf: GLTF) => void) | null = null;
  let capturedOnProgress: ((event: ProgressEvent<EventTarget>) => void) | null = null;

  const fakeLoader: GlbLoaderLike = {
    load(_url, onLoad, onProgress) {
      fetchCount += 1;
      capturedOnLoad = onLoad;
      capturedOnProgress = onProgress ?? null;
    },
  };

  const url = './models/utkarsh_head.glb';
  const progressA: number[] = [];
  const progressB: number[] = [];

  const req1 = loadModel(url, (pct) => progressA.push(pct), fakeLoader);
  const req2 = loadModel(url, (pct) => progressB.push(pct), fakeLoader);

  assert.equal(fetchCount, 1, 'Concurrent requests for same GLB must trigger only 1 fetch');
  assert.equal(isModelInFlight(url), true);
  assert.equal(isModelCached(url), false);

  const progressCb = capturedOnProgress as ((event: ProgressEvent<EventTarget>) => void) | null;
  progressCb?.({
    lengthComputable: true,
    loaded: 512,
    total: 1024,
  } as ProgressEvent<EventTarget>);
  assert.equal(progressA[progressA.length - 1], 50);
  assert.equal(progressB[progressB.length - 1], 50);

  const templateScene = createSampleGlbScene();
  const loadCb = capturedOnLoad as ((gltf: GLTF) => void) | null;
  assert.ok(loadCb, 'onLoad callback must be captured');
  loadCb({ scene: templateScene } as GLTF);

  const [clone1, clone2] = await Promise.all([req1, req2]);
  assert.equal(isModelCached(url), true);
  assert.equal(isModelInFlight(url), false);
  assert.equal(getCachedModelCount(), 1);
  assert.equal(progressA[progressA.length - 1], 100);
  assert.equal(progressB[progressB.length - 1], 100);

  // Embedded lights stripped and independent clones returned
  assert.notEqual(clone1, clone2);
  let mesh1: THREE.Mesh | null = null;
  let mesh2: THREE.Mesh | null = null;
  let lightCount = 0;
  clone1.traverse((o) => {
    if ((o as THREE.Light).isLight) lightCount += 1;
    if ((o as THREE.Mesh).isMesh) mesh1 = o as THREE.Mesh;
  });
  clone2.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) mesh2 = o as THREE.Mesh;
  });
  assert.equal(lightCount, 0);
  assert.ok(mesh1 && mesh2);
  assert.equal((mesh1 as THREE.Mesh).userData.sharedGeometry, true);
  assert.notEqual((mesh1 as THREE.Mesh).material, (mesh2 as THREE.Mesh).material);

  // Third call hits cache with zero extra downloads
  const clone3 = await loadModel(url, undefined, fakeLoader);
  assert.equal(fetchCount, 1, 'Cached GLB must return immediately with zero network fetches');
  assert.notEqual(clone3, clone1);

  clearModelLoaderCacheForTests();
});

test('ModelLoader evicts failed requests cleanly for retry and preserves sharedGeometry on Krish & Utkarsh GLB clones', async () => {
  clearModelLoaderCacheForTests();
  let attempts = 0;
  const retryLoader: GlbLoaderLike = {
    load(_url, onLoad, _onProgress, onError) {
      attempts += 1;
      if (attempts === 1) {
        onError?.(new Error('network glitch'));
        return;
      }
      onLoad({ scene: createSampleGlbScene() } as GLTF);
    },
  };

  const url = './models/krish_head.glb';
  await assert.rejects(() => loadModel(url, undefined, retryLoader), /network glitch/);
  assert.equal(isModelCached(url), false);
  assert.equal(isModelInFlight(url), false);

  const recovered = await loadModel(url, undefined, retryLoader);
  assert.equal(attempts, 2);
  assert.equal(isModelCached(url), true);
  assert.ok(recovered.children.length > 0);

  // Ensure Krish and Utkarsh fitted GLB meshes mark userData.sharedGeometry = true
  // so rig.dispose() never frees the shared template BufferGeometry across rematches
  const template = createSampleGlbScene();
  const krishFitted = buildFittedKrishGlbHead(template).glbRoot;
  const utkarshFitted = buildFittedUtkarshGlbHead(template).glbRoot;
  for (const fitted of [krishFitted, utkarshFitted]) {
    let meshCount = 0;
    fitted.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshCount += 1;
        assert.equal((obj as THREE.Mesh).userData.sharedGeometry, true);
      }
    });
    assert.ok(meshCount > 0);
  }

  clearModelLoaderCacheForTests();
});
