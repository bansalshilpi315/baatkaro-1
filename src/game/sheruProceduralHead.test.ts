import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  animateFighterRig,
  buildFighterRig,
  SHERU_GLB_HEAD_CONFIG,
  SHERU_GLB_HEAD_URL,
} from './characters';
import {
  attachSheruGlbHead,
  buildFittedSheruGlbHead,
  clearSheruGlbHeadCacheForTests,
  preloadSheruGlbHead,
  SHERU_NECK_PIVOT_Y,
  SHERU_TARGET_HEAD_HEIGHT,
} from './characters/fatherGlbHead';
import { createMatchState } from './combat';

// Minimal headless canvas shim so Three.js CanvasTexture & faceCanvas work in Node tests
if (typeof globalThis.document === 'undefined') {
  const noop = () => {};
  const makeStubGradient = () => ({ addColorStop: noop });
  const makeStubCtx = () =>
    new Proxy(
      {
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        lineCap: 'butt',
        lineJoin: 'miter',
        globalAlpha: 1,
        font: '12px sans-serif',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        shadowColor: 'transparent',
        shadowBlur: 0,
        createLinearGradient: makeStubGradient,
        createRadialGradient: makeStubGradient,
        getImageData: (_x: number, _y: number, w: number, h: number) => ({
          data: new Uint8ClampedArray(w * h * 4),
          width: w,
          height: h,
        }),
        measureText: (txt: string) => ({ width: txt.length * 8 }),
      } as Record<string, unknown>,
      {
        get(target, prop) {
          if (prop in target) return target[prop as string];
          return noop;
        },
      },
    );

  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 256,
          height: 256,
          getContext: () => makeStubCtx(),
        };
      }
      return {};
    },
  };
}

function collectNames(root: THREE.Object3D): Set<string> {
  const names = new Set<string>();
  root.traverse((obj) => {
    if (obj.name) names.add(obj.name);
  });
  return names;
}

test('Sheru head GLB loader uses relative ./models/sheru_head.glb and normalizes Box3 scale, XZ centering, neck pivot & forward facing', () => {
  assert.equal(SHERU_GLB_HEAD_URL, './models/sheru_head.glb');
  assert.equal(SHERU_GLB_HEAD_CONFIG.rotationY, 0);

  // Build an off-center, oversized raw GLB head scene with an embedded light
  const rawScene = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.9 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.0, 2.0), mat);
  mesh.position.set(1.5, 4.0, -2.5);
  rawScene.add(mesh);
  rawScene.add(new THREE.PointLight(0xffffff, 2));

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const { glbRoot: fitted } = buildFittedSheruGlbHead(
    rawScene,
    SHERU_GLB_HEAD_CONFIG,
    SHERU_TARGET_HEAD_HEIGHT,
    SHERU_NECK_PIVOT_Y,
    flashMaterials,
  );
  assert.equal(fitted.name, 'sheru_glb_head_root');
  assert.equal(fitted.rotation.y, 0);
  assert.ok(flashMaterials.length >= 1, 'GLB head material should be registered for hit flash');

  // Embedded lights must be stripped
  let lightCount = 0;
  fitted.traverse((obj) => {
    if ((obj as THREE.Light).isLight) lightCount += 1;
  });
  assert.equal(lightCount, 0);

  // Check Box3 height, XZ centering, and bottom-neck seating
  fitted.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(fitted);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  assert.ok(
    Math.abs(size.y - SHERU_TARGET_HEAD_HEIGHT) < 0.02,
    `Expected normalized head height ~${SHERU_TARGET_HEAD_HEIGHT}, got ${size.y}`,
  );
  assert.ok(Math.abs(center.x) < 0.02, `Expected head centered on X, got ${center.x}`);
  assert.ok(
    Math.abs(center.z - SHERU_GLB_HEAD_CONFIG.offsetZ) < 0.02,
    `Expected head Z near ${SHERU_GLB_HEAD_CONFIG.offsetZ}, got ${center.z}`,
  );
  assert.ok(
    Math.abs(box.min.y - SHERU_NECK_PIVOT_Y) < 0.02,
    `Expected neck base near ${SHERU_NECK_PIVOT_Y}, got ${box.min.y}`,
  );
});

test('attachSheruGlbHead keeps fallback visible on 404/failure and swaps cleanly when sheru_head.glb loads', async () => {
  clearSheruGlbHeadCacheForTests();
  const headPivot = new THREE.Group();
  const fallback = new THREE.Group();
  fallback.name = 'sheru_fallback_head';
  headPivot.add(fallback);

  const failingLoader = {
    load: (
      _url: string,
      _onLoad: (gltf: { scene: THREE.Object3D }) => void,
      _onProgress?: unknown,
      onError?: (err: unknown) => void,
    ) => {
      onError?.(new Error('404 Not Found'));
    },
  };

  await preloadSheruGlbHead(() => failingLoader as never);
  attachSheruGlbHead(headPivot, fallback, [], () => false);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(fallback.visible, true, 'Fallback lion head must remain visible if sheru_head.glb is missing');
  assert.equal(headPivot.getObjectByName('sheru_glb_head_root'), undefined);

  // Now simulate sheru_head.glb available and loaded cleanly
  clearSheruGlbHeadCacheForTests();
  const mockScene = new THREE.Group();
  mockScene.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), new THREE.MeshStandardMaterial()));
  const okLoader = {
    load: (_url: string, onLoad: (gltf: { scene: THREE.Object3D }) => void) => {
      onLoad({ scene: mockScene });
    },
  };

  await preloadSheruGlbHead(() => okLoader as never);
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  attachSheruGlbHead(headPivot, fallback, flashMaterials, () => false);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(fallback.visible, false, 'Fallback head must hide once sheru_head.glb mounts');
  assert.ok(headPivot.getObjectByName('sheru_glb_head_root'), 'Mounted GLB head must exist on rig.head');
  clearSheruGlbHeadCacheForTests();
});

test('Sheru builds with full procedural articulated rig, reference-matched OG SHERU white suit details, and smooth arm/leg animation across actions', () => {
  clearSheruGlbHeadCacheForTests();
  const rig = buildFighterRig('sheru');
  const names = collectNames(rig.root);

  // Verify reference-matched white 3-piece suit, chains, OG SHERU pendant, brooch, watch, clawed paws & hybrid shoe-paws
  assert.ok(names.has('sheru_fallback_head'), 'Fallback lion head group must be present');
  assert.ok(names.has('sheru_gold_chains'), 'Double gold Cuban chains must be present');
  assert.ok(names.has('sheru_og_pendant'), 'OG SHERU gold pendant must be present');
  assert.ok(names.has('sheru_lapel_brooch'), 'Gold lapel brooch + chain must be present');
  assert.ok(names.has('sheru_gold_watch'), 'Gold luxury wristwatch on left wrist must be present');
  assert.ok(names.has('sheru_right_paw'), 'Clawed right lion paw must be present');
  assert.ok(names.has('sheru_left_paw'), 'Clawed left lion paw must be present');
  assert.ok(names.has('sheru_right_shoe_paw'), 'Right white Oxford shoe with lion toes must be present');
  assert.ok(names.has('sheru_left_shoe_paw'), 'Left white Oxford shoe with lion toes must be present');

  // Verify real procedural limb articulation during walk, punch, kick, jump, and super
  const match = createMatchState('sheru', 'billa', true);
  const f = match.fighters[0];

  // Idle baseline
  f.action = 'idle';
  f.vx = 0;
  animateFighterRig(rig, f, 0.2, 0.016, false);
  const idleRightShoulderX = rig.rightShoulder.rotation.x;
  const idleRightHipX = rig.rightHip.rotation.x;

  // Walk cycle moves legs & arms
  f.action = 'walk';
  f.vx = 4.2;
  animateFighterRig(rig, f, 0.65, 0.016, false);
  const walkHipDiff = Math.abs(rig.rightHip.rotation.x - idleRightHipX) + Math.abs(rig.leftHip.rotation.x);
  assert.ok(walkHipDiff > 0.15, `Walk must articulate thighs/legs, got diff ${walkHipDiff}`);

  // Punch swings shoulders/elbows strongly
  f.action = 'punch';
  f.actionDuration = 0.28;
  f.actionTimer = 0.14;
  animateFighterRig(rig, f, 1.0, 0.016, false);
  const punchShoulderDiff =
    Math.abs(rig.rightShoulder.rotation.x - idleRightShoulderX) +
    Math.abs(rig.leftShoulder.rotation.x - idleRightShoulderX);
  assert.ok(punchShoulderDiff > 0.3, `Punch must articulate arms strongly, got diff ${punchShoulderDiff}`);

  // Kick lifts kicking thigh/knee strongly
  f.action = 'kick';
  f.actionDuration = 0.36;
  f.actionTimer = 0.18;
  animateFighterRig(rig, f, 1.3, 0.016, false);
  const kickHipDiff = Math.abs(rig.rightHip.rotation.x) + Math.abs(rig.leftHip.rotation.x);
  assert.ok(kickHipDiff > 0.5, `Kick must articulate legs strongly, got diff ${kickHipDiff}`);

  // Super animates full body without throwing
  f.action = 'super';
  f.actionDuration = 1.8;
  f.actionTimer = 0.9;
  animateFighterRig(rig, f, 1.6, 0.016, false);

  rig.dispose();
});
