import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import {
  attachSheruGlbModel,
  collectAndMapSheruSkeleton,
  computeSheruFallbackMotion,
  createSheruGlbControllerFromTemplate,
  disposeObjectSubtreeResources,
  isDedicatedCombatClip,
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

function makeMockRigScene(naming: 'grab3d' | 'mixamo' = 'grab3d'): THREE.Group {
  const scene = new THREE.Group();
  const names =
    naming === 'mixamo'
      ? {
          hips: 'mixamorigHips',
          spine: 'mixamorigSpine',
          chest: 'mixamorigSpine2',
          head: 'mixamorigHead',
          lArm: 'mixamorigLeftArm',
          lFore: 'mixamorigLeftForeArm',
          rArm: 'mixamorigRightArm',
          rFore: 'mixamorigRightForeArm',
          lThigh: 'mixamorigLeftUpLeg',
          lShin: 'mixamorigLeftLeg',
          rThigh: 'mixamorigRightUpLeg',
          rShin: 'mixamorigRightLeg',
        }
      : {
          hips: 'hips',
          spine: 'spine',
          chest: 'chest',
          head: 'head',
          lArm: 'upperArm.L',
          lFore: 'lowerArm.L',
          rArm: 'upperArm.R',
          rFore: 'lowerArm.R',
          lThigh: 'upperLeg.L',
          lShin: 'lowerLeg.L',
          rThigh: 'upperLeg.R',
          rShin: 'lowerLeg.R',
        };

  const makeBone = (name: string, rotZ = 0) => {
    const b = new THREE.Bone();
    b.name = name;
    b.rotation.z = rotZ;
    return b;
  };

  const hips = makeBone(names.hips);
  const spine = makeBone(names.spine);
  const chest = makeBone(names.chest);
  const head = makeBone(names.head);
  // Downward arms (rotZ = Math.PI) for Grab3D or T-pose (±Math.PI/2) for Mixamo
  const armRestZ = naming === 'mixamo' ? -Math.PI / 2 : Math.PI;
  const lArm = makeBone(names.lArm, armRestZ);
  const lFore = makeBone(names.lFore, 0);
  const rArm = makeBone(names.rArm, -armRestZ);
  const rFore = makeBone(names.rFore, 0);
  const lThigh = makeBone(names.lThigh, Math.PI);
  const lShin = makeBone(names.lShin, 0);
  const rThigh = makeBone(names.rThigh, Math.PI);
  const rShin = makeBone(names.rShin, 0);

  hips.add(spine, lThigh, rThigh);
  spine.add(chest);
  chest.add(head, lArm, rArm);
  lArm.add(lFore);
  rArm.add(rFore);
  lThigh.add(lShin);
  rThigh.add(rShin);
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

test('collectAndMapSheruSkeleton maps all 12 fighting bones for both Grab3D and Mixamo rigs and detects T-pose', () => {
  const grab3d = makeMockRigScene('grab3d');
  const gMap = collectAndMapSheruSkeleton(grab3d, false);
  assert.equal(gMap.boneNames.length, 12);
  assert.equal(gMap.skeleton.hips?.bone.name, 'hips');
  assert.equal(gMap.skeleton.spine?.bone.name, 'spine');
  assert.equal(gMap.skeleton.chest?.bone.name, 'chest');
  assert.equal(gMap.skeleton.head?.bone.name, 'head');
  assert.equal(gMap.skeleton.leftUpperArm?.bone.name, 'upperArm.L');
  assert.equal(gMap.skeleton.leftForeArm?.bone.name, 'lowerArm.L');
  assert.equal(gMap.skeleton.rightUpperArm?.bone.name, 'upperArm.R');
  assert.equal(gMap.skeleton.rightForeArm?.bone.name, 'lowerArm.R');
  assert.equal(gMap.skeleton.leftThigh?.bone.name, 'upperLeg.L');
  assert.equal(gMap.skeleton.leftShin?.bone.name, 'lowerLeg.L');
  assert.equal(gMap.skeleton.rightThigh?.bone.name, 'upperLeg.R');
  assert.equal(gMap.skeleton.rightShin?.bone.name, 'lowerLeg.R');
  assert.equal(gMap.tPoseArmDropRad, 0, 'downward-arm Grab3D bind pose needs 0 T-pose drop');

  const mixamo = makeMockRigScene('mixamo');
  const mMap = collectAndMapSheruSkeleton(mixamo, false);
  assert.equal(mMap.skeleton.leftUpperArm?.bone.name, 'mixamorigLeftArm');
  assert.equal(mMap.skeleton.leftForeArm?.bone.name, 'mixamorigLeftForeArm');
  assert.equal(mMap.skeleton.rightUpperArm?.bone.name, 'mixamorigRightArm');
  assert.equal(mMap.skeleton.rightForeArm?.bone.name, 'mixamorigRightForeArm');
  assert.equal(mMap.skeleton.leftThigh?.bone.name, 'mixamorigLeftUpLeg');
  assert.equal(mMap.skeleton.leftShin?.bone.name, 'mixamorigLeftLeg');
  assert.equal(mMap.skeleton.rightThigh?.bone.name, 'mixamorigRightUpLeg');
  assert.equal(mMap.skeleton.rightShin?.bone.name, 'mixamorigRightLeg');
  assert.ok(mMap.tPoseArmDropRad > 1.2, 'horizontal Mixamo T-pose must auto-detect arm drop angle');

  // Also verify Three.js GLTFLoader sanitized names where '.' is stripped (upperArm.L -> upperArmL)
  const sanitized = makeMockRigScene('grab3d');
  sanitized.traverse((obj) => {
    if (obj.name.includes('.')) obj.name = obj.name.replace(/\./g, '');
  });
  const sMap = collectAndMapSheruSkeleton(sanitized, false);
  assert.equal(sMap.skeleton.leftUpperArm?.bone.name, 'upperArmL');
  assert.equal(sMap.skeleton.leftForeArm?.bone.name, 'lowerArmL');
  assert.equal(sMap.skeleton.rightUpperArm?.bone.name, 'upperArmR');
  assert.equal(sMap.skeleton.rightForeArm?.bone.name, 'lowerArmR');
  assert.equal(sMap.skeleton.leftThigh?.bone.name, 'upperLegL');
  assert.equal(sMap.skeleton.leftShin?.bone.name, 'lowerLegL');
  assert.equal(sMap.skeleton.rightThigh?.bone.name, 'upperLegR');
  assert.equal(sMap.skeleton.rightShin?.bone.name, 'lowerLegR');

  disposeObjectSubtreeResources(grab3d, { disposeGeometries: true, disposeTextures: true });
  disposeObjectSubtreeResources(mixamo, { disposeGeometries: true, disposeTextures: true });
  disposeObjectSubtreeResources(sanitized, { disposeGeometries: true, disposeTextures: true });
});

test('normalizeSheruGlbScene scales height via Box3, grounds feet at y=0, centers XZ, and enables shadows', () => {
  const raw = makeMockRigScene('grab3d');
  const { wrapper, scale, clonedMaterials } = normalizeSheruGlbScene(raw, SHERU_TARGET_HEIGHT, 0);

  assert.ok(Math.abs(scale - SHERU_TARGET_HEIGHT / 0.85) < 0.01);
  assert.equal(clonedMaterials.length, 1);

  wrapper.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrapper);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  assert.ok(Math.abs(size.y - SHERU_TARGET_HEIGHT) < 0.01);
  assert.ok(Math.abs(box.min.y) < 0.005);
  assert.ok(Math.abs(center.x) < 0.005);
  assert.ok(Math.abs(center.z) < 0.005);

  disposeObjectSubtreeResources(wrapper, { disposeGeometries: true, disposeTextures: true });
});

test('matchSheruAnimationClips ignores mixamo.com placeholders and routes non-combat clips to procedural skeleton animation', () => {
  const mixamoOnly = [makeClip('mixamo.com', 2.0)];
  const mixamoMapped = matchSheruAnimationClips(mixamoOnly);
  assert.equal(mixamoMapped.idle, null);
  assert.equal(mixamoMapped.walk, null);
  assert.equal(mixamoMapped.punch, null);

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
  assert.equal(mapped.punch, null);
  assert.equal(mapped.kick, null);
  assert.equal(mapped.super, null);
  assert.equal(mapped.hit, null);
  assert.equal(mapped.ko, null);

  // Generic idle/walk are NOT dedicated combat clips -> Procedural Boxer Guard & Stride take over!
  assert.equal(isDedicatedCombatClip('idle', mapped.idle), false);
  assert.equal(isDedicatedCombatClip('walk', mapped.walk), false);
  // Dedicated combat clips ARE respected if supplied
  assert.equal(isDedicatedCombatClip('idle', makeClip('Fighting_Guard_Idle')), true);
  assert.equal(isDedicatedCombatClip('punch', makeClip('Right_Cross_Punch')), true);
  assert.equal(isDedicatedCombatClip('kick', makeClip('Roundhouse_Kick')), true);
});

test('computeSheruFallbackMotion drives real arm, forearm, thigh, shin, spine, and head bone rotations for every fighting state', () => {
  const match = createMatchState('sheru', 'billa', true);
  const f = match.fighters[0];

  // 1. Idle / Boxer's Fighting Guard: both arms forward, elbows bent upward, knees slightly bent
  f.action = 'idle';
  const guardPose = computeSheruFallbackMotion(f, false, 0.2, 0);
  assert.ok(guardPose.bones.leftUpperArm.x < -0.5, 'left upper arm raised forward in guard');
  assert.ok(guardPose.bones.leftForeArm.x < -1.1, 'left forearm bent upward to chin guard');
  assert.ok(guardPose.bones.rightUpperArm.x < -0.4, 'right upper arm raised forward in guard');
  assert.ok(guardPose.bones.rightForeArm.x < -1.2, 'right forearm bent upward to jaw guard');
  assert.ok(guardPose.bones.leftShin.x > 0.25, 'athletic knee bend in guard');

  // 2. Walk: alternating opposite thigh swings + knee bend + opposite arm swing + forward lean
  f.action = 'walk';
  const walkPose = computeSheruFallbackMotion(f, false, 0.16, 0);
  assert.ok(walkPose.bones.spine.x > 0.1, 'forward torso lean during walk');
  assert.ok(
    walkPose.bones.leftThigh.x * walkPose.bones.rightThigh.x < 0 ||
      Math.abs(walkPose.bones.leftThigh.x - walkPose.bones.rightThigh.x) > 0.5,
    'thighs must swing opposite each other while walking',
  );
  assert.ok(
    walkPose.bones.leftShin.x > 0.15 && walkPose.bones.rightShin.x > 0.15,
    'shins bend anatomically while walking',
  );

  // 3. Punch (Right Cross & Left Jab): snapping full arm extension + straight forearm + spine twist
  f.action = 'punch';
  f.comboStep = 0;
  f.actionDuration = 0.36;
  f.actionTimer = 0.14;
  const crossPose = computeSheruFallbackMotion(f, false, 1.0, 0);
  assert.ok(crossPose.bones.rightUpperArm.x < -1.4, 'right upper arm extends straight forward on cross');
  assert.ok(Math.abs(crossPose.bones.rightForeArm.x) < 0.2, 'right forearm straightens fully into punch');
  assert.ok(crossPose.bones.spine.y > 0.35, 'spine twists into right cross');
  assert.ok(crossPose.bones.leftForeArm.x < -1.4, 'opposite left hand stays tucked in guard');

  f.comboStep = 1;
  const jabPose = computeSheruFallbackMotion(f, false, 1.2, 0);
  assert.ok(jabPose.bones.leftUpperArm.x < -1.4, 'left upper arm extends straight forward on jab');
  assert.ok(Math.abs(jabPose.bones.leftForeArm.x) < 0.2, 'left forearm straightens fully into jab');
  assert.ok(jabPose.bones.spine.y < -0.35, 'spine twists into left jab');

  // 4. Kick: spine leans back, rightThigh swings high forward, rightShin snaps straight out!
  f.action = 'kick';
  f.actionDuration = 0.42;
  f.actionTimer = 0.2;
  const kickPose = computeSheruFallbackMotion(f, false, 2.0, 0);
  assert.ok(kickPose.bones.spine.x < -0.2, 'spine leans back for kick balance');
  assert.ok(kickPose.bones.rightThigh.x < -1.35, 'right thigh swings high forward');
  assert.ok(kickPose.bones.rightShin.x < 0.2, 'right shin snaps straight out into front/roundhouse kick');

  // 5. Superpower: dramatic crouched wide-arm wind-up -> explosive double-arm forward slam!
  f.action = 'super';
  f.actionDuration = 7.5;
  f.actionTimer = 0.55;
  const superWindup = computeSheruFallbackMotion(f, false, 3.0, 0);
  assert.equal(superWindup.emissiveMode, 'super_gold');
  assert.ok(superWindup.bones.leftThigh.x < -0.5 && superWindup.bones.leftShin.x > 0.8, 'deep power crouch on windup');
  assert.ok(superWindup.bones.chest.x < -0.15, 'chest tilts back during roar windup');
  assert.ok(superWindup.bones.leftUpperArm.z > 0.7 && superWindup.bones.rightUpperArm.z < -0.7, 'arms pull wide back');

  f.actionTimer = 3.7;
  const superSlam = computeSheruFallbackMotion(f, false, 3.7, 0);
  assert.ok(superSlam.bones.leftUpperArm.x < -1.4 && superSlam.bones.rightUpperArm.x < -1.4, 'explosive double-arm forward slam');
  assert.ok(superSlam.posZ > 0.4);

  // 6. Hit React: spine & head snap back, arms flung outward, red emissive flash
  f.action = 'hit';
  f.actionDuration = 0.3;
  f.actionTimer = 0.14;
  f.hitFlashTimer = 0.12;
  const hitPose = computeSheruFallbackMotion(f, false, 4.0, 0);
  assert.ok(hitPose.bones.spine.x < -0.25);
  assert.ok(hitPose.bones.head.x < -0.25);
  assert.ok(hitPose.bones.leftUpperArm.z > 0.6 && hitPose.bones.rightUpperArm.z < -0.6);
  assert.equal(hitPose.emissiveMode, 'hit_red');

  // 7. KO: smooth 90-degree backward fall onto y=0 with relaxed splayed limbs
  f.action = 'ko';
  f.hitFlashTimer = 0;
  const koPose = computeSheruFallbackMotion(f, false, 5.0, 1.0);
  assert.ok(Math.abs(koPose.rotX - -Math.PI / 2) < 0.01);
  assert.ok(koPose.posY > 0.15 && koPose.posY < 0.35);
  assert.ok(koPose.bones.leftUpperArm.z > 0.4 && koPose.bones.rightUpperArm.z < -0.4);
});

test('SheruGlbController stops AnimationMixer during procedural combat so bones visibly rotate, and disposes cleanly', () => {
  resetSheruGlbCacheForTests();
  const templateScene = makeMockRigScene('grab3d');
  // Simulate public/models/sheru.glb clips (idle, walk, jump, wave — no punch/kick/super/ko)
  const clips = [
    makeClip('idle', 2.0),
    makeClip('walk', 1.0),
    makeClip('jump', 1.1),
    makeClip('wave', 1.6),
  ];

  const ctrl = createSheruGlbControllerFromTemplate(
    { scene: templateScene, animations: clips },
    { ownsTemplateResources: true, logBones: false },
  );

  assert.equal(ctrl.isReady, true);
  assert.equal(ctrl.usingProceduralBones, true, 'generic idle clip must NOT override Boxer Fighting Guard');
  assert.equal(mapFighterActionToSheruState('kick'), 'kick');

  const rArmRec = ctrl.skeleton!.rightUpperArm!;
  const rThighRec = ctrl.skeleton!.rightThigh!;
  const guardArmQuat = rArmRec.bone.quaternion.clone();
  const guardThighQuat = rThighRec.bone.quaternion.clone();

  // Guard pose must already move rightUpperArm away from straight-down bind restQuaternion
  assert.ok(
    guardArmQuat.angleTo(rArmRec.restQuaternion) > 0.4,
    'Idle guard must lift arm away from rest pose',
  );

  const match = createMatchState('sheru', 'billa', true);
  const f = match.fighters[0];

  // Punch must noticeably rotate rightUpperArm away from guard pose!
  f.action = 'punch';
  f.comboStep = 0;
  f.actionDuration = 0.36;
  f.actionTimer = 0.15;
  for (let i = 0; i < 12; i++) ctrl.update(f, 0.2 + i * 0.016, 0.016);
  assert.equal(ctrl.usingProceduralBones, true);
  assert.ok(
    rArmRec.bone.quaternion.angleTo(guardArmQuat) > 0.6,
    'Punch must visibly snap rightUpperArm forward into cross punch',
  );

  // Kick must noticeably rotate rightThigh away from guard pose!
  f.action = 'kick';
  f.actionDuration = 0.42;
  f.actionTimer = 0.2;
  for (let i = 0; i < 12; i++) ctrl.update(f, 1.0 + i * 0.016, 0.016);
  assert.ok(
    rThighRec.bone.quaternion.angleTo(guardThighQuat) > 1.0,
    'Kick must visibly swing rightThigh high forward',
  );

  // Victory (`wave` clip) cleanly engages AnimationMixer without throwing
  f.action = 'victory';
  ctrl.update(f, 2.0, 0.016);
  assert.equal(ctrl.usingProceduralBones, false);

  // Returning to walk pauses AnimationMixer again so procedural stride drives legs!
  f.action = 'walk';
  ctrl.update(f, 2.2, 0.016);
  assert.equal(ctrl.usingProceduralBones, true);

  // Verify disposal cleans geometry, material, texture, and mixer
  let geoDisposed = 0;
  let matDisposed = 0;
  let texDisposed = 0;
  ctrl.motionGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const origGeo = m.geometry.dispose.bind(m.geometry);
      m.geometry.dispose = () => {
        geoDisposed += 1;
        origGeo();
      };
      const mat = m.material as THREE.MeshStandardMaterial;
      const origMat = mat.dispose.bind(mat);
      mat.dispose = () => {
        matDisposed += 1;
        origMat();
      };
      if (mat.map) {
        const origTex = mat.map.dispose.bind(mat.map);
        mat.map.dispose = () => {
          texDisposed += 1;
          origTex();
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

  const templateScene = makeMockRigScene('grab3d');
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
  assert.equal(fallbackPelvis.visible, false);
  assert.equal(controller.boneNames.length, 12);

  controller.dispose(true);
  assert.equal(controller.isReady, false);
});
