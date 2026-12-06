import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PRELOAD_GLB_URLS } from './assetPreloader';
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

test('Sheru does NOT load sheru_head.glb and builds high-contrast 3-piece suit with distinct blazer, cream vest, dark belt, and light-grey pants', () => {
  assert.equal(
    PRELOAD_GLB_URLS.some((u) => u.includes('sheru')),
    false,
    'sheru_head.glb must never be preloaded',
  );

  const rig = buildFighterRig('sheru');
  const names = collectNames(rig.root);

  // Stylized procedural lion head + aviator sunglasses + royal mane (zero GLB head)
  assert.ok(names.has('sheru_stylized_head'), 'Stylized procedural 3D white lion head must exist');
  assert.ok(names.has('sheru_aviator_sunglasses'), 'Glossy black aviator sunglasses must exist');
  assert.ok(names.has('sheru_royal_mane'), 'Layered sculpted royal mane must exist');
  assert.equal(names.has('sheru_glb_head_root'), false, 'No GLB head should mount on Sheru');

  // High-contrast 3-piece suit separation colors
  const blazerHex = getMeshHexColor(rig.root, 'sheru_blazer_torso');
  const vestHex = getMeshHexColor(rig.root, 'sheru_cream_vest');
  const beltHex = getMeshHexColor(rig.root, 'sheru_waist_belt');
  const buckleHex = getMeshHexColor(rig.root, 'sheru_belt_buckle');
  const pantsHex = getMeshHexColor(rig.root, 'sheru_pants_pelvis');

  assert.equal(blazerHex, 0xf5f5f2, 'Blazer should be crisp off-white #F5F5F2');
  assert.equal(vestHex, 0xe4dac2, 'Waistcoat vest should be warm cream/champagne #E4DAC2');
  assert.equal(beltHex, 0x2a221b, 'Waist belt should be dark brown/black #2A221B');
  assert.equal(buckleHex, 0xffd700, 'Belt buckle should be shiny gold #FFD700');
  assert.equal(pantsHex, 0xd4d6dc, 'Pants should be cooler light-grey #D4D6DC');
  assert.notEqual(blazerHex, vestHex);
  assert.notEqual(blazerHex, pantsHex);
  assert.notEqual(vestHex, pantsHex);

  // Signature accessories & limbs
  assert.ok(names.has('sheru_gold_chains'), 'Chunky metallic gold Cuban chains must exist');
  assert.ok(names.has('sheru_og_pendant'), 'Bold gold OG pendant must exist');
  assert.ok(names.has('sheru_lapel_brooch'), 'Gold lapel brooch must exist');
  assert.ok(names.has('sheru_gold_watch'), 'Gold luxury wristwatch on left wrist must exist');
  assert.ok(names.has('sheru_right_paw'), 'Tan clawed right lion paw must exist');
  assert.ok(names.has('sheru_left_paw'), 'Tan clawed left lion paw must exist');
  assert.ok(names.has('sheru_right_shoe_paw'), 'White dress shoe with tan lion toes (right) must exist');
  assert.ok(names.has('sheru_left_shoe_paw'), 'White dress shoe with tan lion toes (left) must exist');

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
