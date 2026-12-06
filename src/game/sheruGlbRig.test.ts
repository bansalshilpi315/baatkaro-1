import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import {
  attachSheruGlbModel,
  computeSheruFallbackMotion,
  createSheruGlbControllerFromTemplate,
  disposeObjectSubtreeResources,
  mapFighterActionToSheruState,
  matchSheruAnimationClips,
  normalizeSheruGlbScene,
  resetSheruGlbCacheForTests,
  SHERU_GLB_MODEL_URL,
  SHERU_TARGET_HEIGHT,
} from './characters/sheruGlbRig';
import { createMatchState } from './combat';

function makeClip(name: string, duration = 1): THREE.AnimationClip {
  const track = new THREE.NumberKeyframeTrack('hips.position[y]', [0, duration], [0, 0.05]);
  return new THREE.AnimationClip(name, duration, [track]);
}

function makeMockRigScene(): THREE.Group {
  const scene = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'hips';
  const spine = new THREE.Bone();
  spine.name = 'spine';
  const chest = new THREE.Bone();
  chest.name = 'chest';
  const upperArmR = new THREE.Bone();
  upperArmR.name = 'upperArm.R';
  const upperArmL = new THREE.Bone();
  upperArmL.name = 'upperArm.L';
  hips.add(spine);
  spine.add(chest);
  chest.add(upperArmR, upperArmL);
  scene.add(hips);

  // Off-center, oddly scaled body mesh (height = 0.85, bottom at y = 0.35, offset in X/Z)
  const geo = new THREE.BoxGeometry(0.4, 0.85, 0.3);
  const tex = new THREE.DataTexture(new Uint8Array([255, 200, 120, 255]), 1, 1);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sheru_body';
  mesh.position.set(0.25, 0.35 + 0.425, -0.18);
  scene.add(mesh);

  // Embedded light that must be stripped
  const embeddedLight = new THREE.PointLight(0xffffff, 2);
  scene.add(embeddedLight);

  return scene;
}

test('public/models/sheru.glb and local Draco decoder assets exist on disk', () => {
  const rootDir = process.cwd();
  assert.equal(SHERU_GLB_MODEL_URL, './models/sheru.glb');
  assert.equal(fs.existsSync(path.join(rootDir, 'public', 'models', 'sheru.glb')), true);
  assert.equal(
    fs.existsSync(path.join(rootDir, 'public', 'draco', 'gltf', 'draco_decoder.wasm')),
    true,
  );
  assert.equal(
    fs.existsSync(path.join(rootDir, 'public', 'draco', 'gltf', 'draco_wasm_wrapper.js')),
    true,
  );
});

test('normalizeSheruGlbScene scales height via Box3, grounds feet at y=0, centers XZ, and enables shadows', () => {
  const raw = makeMockRigScene();
  const { wrapper, scale, clonedMaterials } = normalizeSheruGlbScene(raw, SHERU_TARGET_HEIGHT, 0);

  assert.ok(Math.abs(scale - SHERU_TARGET_HEIGHT / 0.85) < 0.01);
  assert.equal(clonedMaterials.length, 1);

  wrapper.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrapper);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  assert.ok(Math.abs(size.y - SHERU_TARGET_HEIGHT) < 0.01, `expected height ~${SHERU_TARGET_HEIGHT}, got ${size.y}`);
  assert.ok(Math.abs(box.min.y) < 0.005, `expected feet on y=0, got minY=${box.min.y}`);
  assert.ok(Math.abs(center.x) < 0.005, `expected centered X, got ${center.x}`);
  assert.ok(Math.abs(center.z) < 0.005, `expected centered Z, got ${center.z}`);

  let meshCount = 0;
  let lightCount = 0;
  wrapper.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      meshCount += 1;
      assert.equal(obj.castShadow, true);
      assert.equal(obj.receiveShadow, true);
      assert.equal(obj.frustumCulled, false);
      const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
      assert.ok(mat.map, 'texture map must remain intact');
    }
    if ((obj as THREE.Light).isLight) {
      lightCount += 1;
    }
  });
  assert.equal(meshCount, 1);
  assert.equal(lightCount, 0);

  disposeObjectSubtreeResources(wrapper, { disposeGeometries: true, disposeTextures: true });
});

test('matchSheruAnimationClips fuzzy-matches embedded clips and handles missing combat clips cleanly', () => {
  // Exact clip list present inside public/models/sheru.glb
  const sheruGlbClips = [
    makeClip('idle', 2.0),
    makeClip('walk', 1.0),
    makeClip('run', 0.625),
    makeClip('walk-cartoon', 1.0),
    makeClip('run-cartoon', 0.667),
    makeClip('wave', 1.6),
    makeClip('jump', 1.1),
  ];

  const mapped = matchSheruAnimationClips(sheruGlbClips);
  assert.equal(mapped.idle?.name, 'idle');
  assert.equal(mapped.walk?.name, 'walk');
  assert.equal(mapped.jump?.name, 'jump');
  assert.equal(mapped.victory?.name, 'wave');
  // Missing clips resolve to null so procedural fallback kicks in
  assert.equal(mapped.punch, null);
  assert.equal(mapped.super, null);
  assert.equal(mapped.hit, null);
  assert.equal(mapped.ko, null);

  // Full fighting clip set fuzzy-matching (case-insensitive)
  const fullClips = [
    makeClip('Fighting_Stance_Breathe'),
    makeClip('Fast_Run_Loop'),
    makeClip('Combo_Kick_Heavy'),
    makeClip('Lion_Roar_Ultimate'),
    makeClip('Hurt_Impact_Back'),
    makeClip('High_Leap'),
    makeClip('Defeat_Fall_Back'),
  ];
  const mappedFull = matchSheruAnimationClips(fullClips);
  assert.equal(mappedFull.idle?.name, 'Fighting_Stance_Breathe');
  assert.equal(mappedFull.walk?.name, 'Fast_Run_Loop');
  assert.equal(mappedFull.punch?.name, 'Combo_Kick_Heavy');
  assert.equal(mappedFull.super?.name, 'Lion_Roar_Ultimate');
  assert.equal(mappedFull.hit?.name, 'Hurt_Impact_Back');
  assert.equal(mappedFull.jump?.name, 'High_Leap');
  assert.equal(mappedFull.ko?.name, 'Defeat_Fall_Back');
});

test('computeSheruFallbackMotion synthesizes smooth non-T-pose motion for every missing animation state', () => {
  const match = createMatchState('sheru', 'billa', true);
  const f = match.fighters[0];

  // Missing walk -> forward lean + vertical bounce
  f.action = 'walk';
  const walkPose = computeSheruFallbackMotion(f, false, 0.25, 0);
  assert.ok(walkPose.rotX > 0.1);
  assert.ok(walkPose.posY >= 0);

  // Missing punch -> forward lunge + torso twist
  f.action = 'punch';
  f.actionDuration = 0.36;
  f.actionTimer = 0.16;
  const punchPose = computeSheruFallbackMotion(f, false, 1.0, 0);
  assert.ok(punchPose.posZ > 0.35, `expected forward lunge, got ${punchPose.posZ}`);
  assert.ok(Math.abs(punchPose.rotY) > 0.35, `expected torso twist, got ${punchPose.rotY}`);

  // Missing super -> crouch charge, golden emissive pulse, dramatic lunge
  f.action = 'super';
  f.actionDuration = 7.5;
  f.actionTimer = 0.5;
  const superCharge = computeSheruFallbackMotion(f, false, 2.0, 0);
  assert.equal(superCharge.emissiveMode, 'super_gold');
  assert.ok(superCharge.emissiveIntensity > 0.4);
  assert.ok(superCharge.scaleY < 1.0, 'charge phase should crouch slightly');

  f.actionTimer = 3.68;
  const superLunge = computeSheruFallbackMotion(f, false, 3.68, 0);
  assert.ok(superLunge.posZ > 0.4, 'super lunge phase should drive forward');

  // Missing hit -> backward knockback tilt + red emissive hit-flash
  f.action = 'hit';
  f.actionDuration = 0.3;
  f.actionTimer = 0.14;
  f.hitFlashTimer = 0.12;
  const hitPose = computeSheruFallbackMotion(f, false, 4.0, 0);
  assert.ok(hitPose.rotX < -0.2);
  assert.ok(hitPose.posZ < -0.1);
  assert.equal(hitPose.emissiveMode, 'hit_red');
  assert.ok(hitPose.emissiveIntensity > 0.5);

  // Missing jump -> upward stretch & tilt
  f.action = 'jump';
  f.y = 1.2;
  f.vy = 6.5;
  f.hitFlashTimer = 0;
  const jumpPose = computeSheruFallbackMotion(f, false, 5.0, 0);
  assert.ok(jumpPose.scaleY > 1.02);

  // Missing KO -> smooth 90-degree backward fall resting flat at y=0
  f.action = 'ko';
  f.y = 0;
  f.vy = 0;
  const koPose = computeSheruFallbackMotion(f, false, 6.0, 1.0);
  assert.ok(Math.abs(koPose.rotX - -Math.PI / 2) < 0.01);
  assert.ok(koPose.posY > 0.15 && koPose.posY < 0.35);
});

test('SheruGlbController configures LoopOnce + clampWhenFinished for KO, crossFades cleanly, and disposes mixer/resources', () => {
  resetSheruGlbCacheForTests();
  const templateScene = makeMockRigScene();
  const clips = [
    makeClip('idle', 2.0),
    makeClip('walk', 1.0),
    makeClip('punch', 0.4),
    makeClip('death', 1.2),
  ];

  const ctrl = createSheruGlbControllerFromTemplate(
    { scene: templateScene, animations: clips },
    { ownsTemplateResources: true },
  );

  assert.equal(ctrl.isReady, true);
  assert.equal(ctrl.activeState, 'idle');
  assert.equal(mapFighterActionToSheruState('punch'), 'punch');

  // Verify LoopOnce & clampWhenFinished on KO action
  const koAction = ctrl.mixer!.existingAction(ctrl.clipMap!.ko!);
  const punchAction = ctrl.mixer!.existingAction(ctrl.clipMap!.punch!);
  assert.equal(koAction?.loop, THREE.LoopOnce);
  assert.equal(koAction?.clampWhenFinished, true);
  assert.equal(punchAction?.loop, THREE.LoopOnce);
  assert.equal(punchAction?.clampWhenFinished, false);

  const match = createMatchState('sheru', 'billa', true);
  const f = match.fighters[0];

  // Transition idle -> walk -> punch -> super (fallback) -> ko
  f.action = 'walk';
  ctrl.update(f, 0.2, 0.016);
  assert.equal(ctrl.activeState, 'walk');

  f.action = 'punch';
  f.actionDuration = 0.36;
  f.actionTimer = 0.1;
  ctrl.update(f, 0.4, 0.016);
  assert.equal(ctrl.activeState, 'punch');

  // Super is missing in `clips` -> mixer safely blends back to `idle` while fallback synthesizes motion
  f.action = 'super';
  f.actionDuration = 7.5;
  f.actionTimer = 0.4;
  ctrl.update(f, 0.8, 0.016);
  assert.equal(ctrl.activeState, 'idle');

  f.action = 'ko';
  ctrl.update(f, 1.2, 0.016);
  assert.equal(ctrl.activeState, 'ko');

  // Verify disposal stops mixer and disposes geometry, material, and texture cleanly
  let geoDisposed = 0;
  let matDisposed = 0;
  let texDisposed = 0;
  ctrl.motionGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const origGeoDispose = m.geometry.dispose.bind(m.geometry);
      m.geometry.dispose = () => {
        geoDisposed += 1;
        origGeoDispose();
      };
      const mat = m.material as THREE.MeshStandardMaterial;
      const origMatDispose = mat.dispose.bind(mat);
      mat.dispose = () => {
        matDisposed += 1;
        origMatDispose();
      };
      if (mat.map) {
        const origTexDispose = mat.map.dispose.bind(mat.map);
        mat.map.dispose = () => {
          texDisposed += 1;
          origTexDispose();
        };
      }
    }
  });

  ctrl.dispose(true);
  assert.equal(ctrl.isReady, false);
  assert.equal(geoDisposed, 1);
  assert.equal(matDisposed, 1);
  assert.equal(texDisposed, 1);
});

test('attachSheruGlbModel hides procedural fallback on load and cleans up when switching fighters', () => {
  resetSheruGlbCacheForTests();
  const bodyGroup = new THREE.Group();
  const fallbackPelvis = new THREE.Group();
  fallbackPelvis.visible = true;
  bodyGroup.add(fallbackPelvis);

  const templateScene = makeMockRigScene();
  const mockLoaderFactory = () => ({
    load: (_url: string, onLoad: (gltf: any) => void) => {
      onLoad({
        scene: templateScene,
        animations: [makeClip('idle', 2.0), makeClip('walk', 1.0)],
      });
    },
  });

  const controller = attachSheruGlbModel(
    bodyGroup,
    fallbackPelvis,
    () => false,
    mockLoaderFactory as any,
  );

  assert.equal(controller.isReady, true);
  assert.equal(fallbackPelvis.visible, false, 'procedural Sheru pelvis must hide once GLB attaches');

  controller.dispose(true);
  assert.equal(controller.isReady, false);
});
