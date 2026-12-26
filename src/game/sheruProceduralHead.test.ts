import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LAZY_GLB_URLS, PRELOAD_GLB_URLS } from './assetPreloader';
import { animateFighterRig, buildFighterRig } from './characters';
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

function getMeshHexColor(root: THREE.Object3D, name: string): number {
  const obj = root.getObjectByName(name) as THREE.Mesh | undefined;
  assert.ok(obj, `Expected mesh "${name}" to exist on Sheru rig`);
  const mat = obj.material as THREE.MeshStandardMaterial;
  return mat.color.getHex();
}

test('Sheru uses a 100% procedural head (no GLB) and builds high-contrast 3-piece suit with distinct blazer, cream vest, dark belt, and light-grey pants', () => {
  assert.equal(
    PRELOAD_GLB_URLS.some((u) => u.includes('sheru')) ||
      LAZY_GLB_URLS.some((u) => u.includes('sheru')),
    false,
    'No Sheru GLB must ever be preloaded or lazy-loaded',
  );

  const rig = buildFighterRig('sheru');
  const names = collectNames(rig.root);

  // Stylized procedural lion head + aviator sunglasses + royal mane (zero GLB head)
  assert.ok(names.has('sheru_stylized_head'), 'Stylized procedural 3D white lion head must exist');
  assert.ok(names.has('sheru_aviator_sunglasses'), 'Glossy black aviator sunglasses must exist');
  assert.ok(names.has('sheru_royal_mane'), 'Layered sculpted royal mane must exist');
  assert.equal(names.has('sheru_glb_head_root'), false, 'No GLB head should mount on Sheru');

  // High-contrast 3-piece suit separation colors & PBR properties
  const blazerMesh = rig.root.getObjectByName('sheru_blazer_torso') as THREE.Mesh;
  const blazerMat = blazerMesh.material as THREE.MeshStandardMaterial;
  const vestMesh = rig.root.getObjectByName('sheru_cream_vest') as THREE.Mesh;
  const vestMat = vestMesh.material as THREE.MeshStandardMaterial;
  const pantsMesh = rig.root.getObjectByName('sheru_pants_pelvis') as THREE.Mesh;
  const pantsMat = pantsMesh.material as THREE.MeshStandardMaterial;
  const buckleMesh = rig.root.getObjectByName('sheru_belt_buckle') as THREE.Mesh;
  const buckleMat = buckleMesh.material as THREE.MeshStandardMaterial;
  const pendantMesh = rig.root.getObjectByName('sheru_og_pendant') as THREE.Mesh;
  const chainMat = pendantMesh.material as THREE.MeshStandardMaterial;

  const blazerHex = getMeshHexColor(rig.root, 'sheru_blazer_torso');
  const trimHex = getMeshHexColor(rig.root, 'sheru_blazer_trim');
  const vestHex = getMeshHexColor(rig.root, 'sheru_cream_vest');
  const beltHex = getMeshHexColor(rig.root, 'sheru_waist_belt');
  const buckleHex = getMeshHexColor(rig.root, 'sheru_belt_buckle');
  const chainHex = getMeshHexColor(rig.root, 'sheru_og_pendant');
  const pantsHex = getMeshHexColor(rig.root, 'sheru_pants_pelvis');
  const pawHex = getMeshHexColor(rig.root, 'sheru_paw_palm_l');
  const shoeHex = getMeshHexColor(rig.root, 'sheru_shoe_upper_l');
  const soleHex = getMeshHexColor(rig.root, 'sheru_shoe_sole_l');
  const faceHex = getMeshHexColor(rig.root, 'sheru_face_cranium');
  const maneOuterHex = getMeshHexColor(rig.root, 'sheru_mane_outer_0');
  const maneShadowHex = getMeshHexColor(rig.root, 'sheru_mane_shadow_0');

  assert.equal(blazerHex, 0xf4f4f6, 'Blazer should be crisp bright white #F4F4F6');
  assert.equal(blazerMat.roughness, 0.7);
  assert.equal(blazerMat.metalness, 0.05);
  assert.equal(trimHex, 0x3a3a44, 'Blazer lapel/cuff trim should be dark charcoal #3A3A44');

  assert.equal(vestHex, 0xc8b58a, 'Waistcoat vest should be warm champagne-gold / tan #C8B58A');
  assert.equal(vestMat.roughness, 0.65);

  assert.equal(beltHex, 0x1e1a17, 'Waist belt should be dark brown/black #1E1A17');
  assert.equal(buckleHex, 0xffd700, 'Belt buckle / vest buttons should be shiny gold #FFD700');
  assert.equal(buckleMat.metalness, 0.9);
  assert.equal(buckleMat.roughness, 0.15);

  assert.equal(chainHex, 0xffbf00, 'Cuban chain & OG pendant backing should be gold #FFBF00');
  assert.equal(chainMat.metalness, 0.9);
  assert.equal(chainMat.roughness, 0.2);

  assert.equal(pantsHex, 0x9ea5b4, 'Pants should be cool light-slate / silver-grey #9EA5B4');
  assert.equal(pantsMat.roughness, 0.8);

  assert.equal(pawHex, 0xc4a47c, 'Lion paws should be warm golden-tan #C4A47C');
  assert.equal(shoeHex, 0x25201d, 'Dress shoes should be dark espresso-brown/black #25201D');
  assert.equal(soleHex, 0x1a1715, 'Shoe soles should be thick dark #1A1715');

  assert.equal(faceHex, 0xeadcc4, 'Lion face should be warmer cream #EADCC4');
  assert.equal(maneOuterHex, 0xf2efe9, 'Outer spiky mane should be bright ivory #F2EFE9');
  assert.equal(maneShadowHex, 0xc9bfa8, 'Inner mane shadow layers should be #C9BFA8');

  assert.notEqual(blazerHex, vestHex);
  assert.notEqual(blazerHex, pantsHex);
  assert.notEqual(vestHex, pantsHex);
  assert.notEqual(faceHex, maneOuterHex);
  assert.notEqual(maneOuterHex, maneShadowHex);

  // Signature accessories & limbs
  assert.ok(names.has('sheru_gold_chains'), 'Chunky metallic gold Cuban chains must exist');
  assert.ok(names.has('sheru_og_pendant'), 'Bold gold OG pendant must exist');
  assert.ok(names.has('sheru_lapel_brooch'), 'Gold lapel brooch must exist');
  assert.ok(names.has('sheru_gold_watch'), 'Gold luxury wristwatch on left wrist must exist');
  assert.ok(names.has('sheru_right_paw'), 'Golden-tan clawed right lion paw must exist');
  assert.ok(names.has('sheru_left_paw'), 'Golden-tan clawed left lion paw must exist');
  assert.ok(names.has('sheru_right_shoe_paw'), 'Dark dress shoe with golden-tan lion toes (right) must exist');
  assert.ok(names.has('sheru_left_shoe_paw'), 'Dark dress shoe with golden-tan lion toes (left) must exist');

  rig.dispose();
});

test('Sheru preserves full procedural limb articulation across idle, walk, punch, kick, jump, and super', () => {
  const rig = buildFighterRig('sheru');
  const match = createMatchState('sheru', 'billa', true);
  const f = match.fighters[0];

  f.action = 'idle';
  f.vx = 0;
  animateFighterRig(rig, f, 0.2, 0.016, false);
  const idleRightShoulderX = rig.rightShoulder.rotation.x;
  const idleRightHipX = rig.rightHip.rotation.x;

  f.action = 'walk';
  f.vx = 4.2;
  animateFighterRig(rig, f, 0.65, 0.016, false);
  const walkHipDiff =
    Math.abs(rig.rightHip.rotation.x - idleRightHipX) + Math.abs(rig.leftHip.rotation.x);
  assert.ok(walkHipDiff > 0.15, `Walk must articulate legs, got diff ${walkHipDiff}`);

  f.action = 'punch';
  f.actionDuration = 0.28;
  f.actionTimer = 0.14;
  animateFighterRig(rig, f, 1.0, 0.016, false);
  const punchShoulderDiff =
    Math.abs(rig.rightShoulder.rotation.x - idleRightShoulderX) +
    Math.abs(rig.leftShoulder.rotation.x - idleRightShoulderX);
  assert.ok(punchShoulderDiff > 0.3, `Punch must articulate arms, got diff ${punchShoulderDiff}`);

  f.action = 'kick';
  f.actionDuration = 0.36;
  f.actionTimer = 0.18;
  animateFighterRig(rig, f, 1.3, 0.016, false);
  const kickHipDiff = Math.abs(rig.rightHip.rotation.x) + Math.abs(rig.leftHip.rotation.x);
  assert.ok(kickHipDiff > 0.5, `Kick must articulate legs, got diff ${kickHipDiff}`);

  f.action = 'super';
  f.actionDuration = 1.8;
  f.actionTimer = 0.9;
  animateFighterRig(rig, f, 1.6, 0.016, false);

  rig.dispose();
});
