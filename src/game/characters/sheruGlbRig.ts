import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinnedObject } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { FighterAction, FighterState } from '../types';
import { stripEmbeddedLightsAndCameras } from './fatherGlbHead';

/**
 * Relative URL matching existing head GLBs (`./models/krish_head.glb`, etc.)
 * so local dev, Vercel, and CrazyGames subpath ZIP bundles all resolve cleanly.
 */
export const SHERU_GLB_MODEL_URL = './models/sheru.glb';

/**
 * Local bundled Three.js glTF Draco decoder path (zero external CDN requests).
 */
export const SHERU_DRACO_DECODER_PATH = './draco/gltf/';

/**
 * Target world-space height matching existing arena fighters (Blue Billa 2.58,
 * Laddoo Mausi 2.57, Garib Neta 2.65, Anda Bhai 2.50).
 */
export const SHERU_TARGET_HEIGHT = 2.62;

/**
 * Initial local Y facing offset (0 = model faces +Z, matching arena fighter convention;
 * set to Math.PI if a future model export faces -Z).
 */
export const SHERU_GLB_FACING_Y_OFFSET = 0;

/**
 * Smooth crossfade duration between AnimationMixer clips (0.15s–0.2s spec).
 */
export const SHERU_CROSSFADE_DURATION = 0.16;

export type SheruAnimState =
  | 'idle'
  | 'walk'
  | 'punch'
  | 'super'
  | 'hit'
  | 'jump'
  | 'ko'
  | 'victory';

export type SheruClipMap = Record<SheruAnimState, THREE.AnimationClip | null>;

interface SheruGlbTemplate {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

interface SheruGlbCacheState {
  status: 'idle' | 'loading' | 'loaded' | 'failed';
  template: SheruGlbTemplate | null;
  listeners: Set<(template: SheruGlbTemplate) => void>;
  waiters: Set<(loaded: boolean) => void>;
  activeInstances: number;
  pendingEviction: boolean;
}

const sheruGlbCache: SheruGlbCacheState = {
  status: 'idle',
  template: null,
  listeners: new Set(),
  waiters: new Set(),
  activeInstances: 0,
  pendingEviction: false,
};

let sharedDracoLoader: DRACOLoader | null = null;
let sharedSheruGltfLoader: GLTFLoader | null = null;

// Pre-allocated scratch math helpers (zero per-frame GC inside render loop)
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _hitFlashColor = new THREE.Color(0xef4444);
const _superAuraColor = new THREE.Color(0xfacc15);
const _whiteFlashColor = new THREE.Color(0xffffff);
const _tmpColor = new THREE.Color();

/**
 * Returns a Draco-configured GLTFLoader using the locally bundled decoder in
 * `public/draco/gltf/` so Draco-compressed GLBs work offline and on CrazyGames.
 */
export function getSharedDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath(SHERU_DRACO_DECODER_PATH);
  }
  return sharedDracoLoader;
}

export function createDracoGltfLoader(manager?: THREE.LoadingManager): GLTFLoader {
  const loader = new GLTFLoader(manager);
  loader.setDRACOLoader(getSharedDracoLoader());
  return loader;
}

function getSharedSheruGltfLoader(): GLTFLoader {
  if (!sharedSheruGltfLoader) {
    sharedSheruGltfLoader = createDracoGltfLoader();
  }
  return sharedSheruGltfLoader;
}

/**
 * Case-insensitive fuzzy clip matcher for rigged GLTF animations.
 * Scores exact name matches highest, followed by prefix/substring keyword matches,
 * ensuring e.g. `walk` beats `walk-cartoon` or `run` while still catching `run` if
 * `walk` is absent. Never falls back to T-pose: `idle` falls back to `clips[0]`.
 */
const STATE_KEYWORDS: Record<SheruAnimState, readonly string[]> = {
  idle: ['idle', 'stand', 'breathe', 'fighting'],
  walk: ['walk', 'run', 'move'],
  punch: ['punch', 'attack', 'hit', 'kick', 'combo'],
  super: ['super', 'special', 'roar', 'power', 'ultimate'],
  hit: ['react', 'hurt', 'damage', 'impact'],
  jump: ['jump', 'leap'],
  ko: ['death', 'die', 'ko', 'fall', 'defeat'],
  victory: ['victory', 'win', 'wave', 'cheer', 'celebrate'],
};

function scoreClipMatch(clipName: string, keywords: readonly string[]): number {
  const normalized = clipName.trim().toLowerCase();
  if (!normalized) return 0;

  let best = 0;
  for (let i = 0; i < keywords.length; i++) {
    const kw = keywords[i];
    const priorityBonus = (keywords.length - i) * 10;
    if (normalized === kw) {
      best = Math.max(best, 1000 + priorityBonus);
    } else if (
      normalized.startsWith(`${kw}_`) ||
      normalized.startsWith(`${kw}-`) ||
      normalized.startsWith(`${kw} `) ||
      normalized.endsWith(`_${kw}`) ||
      normalized.endsWith(`-${kw}`) ||
      normalized.endsWith(` ${kw}`)
    ) {
      best = Math.max(best, 500 + priorityBonus);
    } else if (normalized.includes(kw)) {
      best = Math.max(best, 200 + priorityBonus);
    }
  }
  return best;
}

export function matchSheruAnimationClips(
  clips: readonly THREE.AnimationClip[],
): SheruClipMap {
  const matched: SheruClipMap = {
    idle: null,
    walk: null,
    punch: null,
    super: null,
    hit: null,
    jump: null,
    ko: null,
    victory: null,
  };

  const states: SheruAnimState[] = [
    'idle',
    'walk',
    'punch',
    'super',
    'hit',
    'jump',
    'ko',
    'victory',
  ];

  for (const st of states) {
    let bestClip: THREE.AnimationClip | null = null;
    let bestScore = 0;
    for (const clip of clips) {
      const score = scoreClipMatch(clip.name, STATE_KEYWORDS[st]);
      if (score > bestScore) {
        bestScore = score;
        bestClip = clip;
      }
    }
    matched[st] = bestClip;
  }

  // Guarantee `idle` is populated whenever any clip exists so Sheru NEVER freezes in T-pose
  if (!matched.idle && clips.length > 0) {
    matched.idle = clips[0];
  }

  return matched;
}

/**
 * Maps core fighting-game `FighterAction` into Sheru's canonical animation state.
 */
export function mapFighterActionToSheruState(action: FighterAction): SheruAnimState {
  switch (action) {
    case 'walk':
      return 'walk';
    case 'jump':
      return 'jump';
    case 'punch':
    case 'kick':
    case 'sweep':
    case 'grab':
    case 'grab_hold':
      return 'punch';
    case 'special':
    case 'super':
      return 'super';
    case 'hit':
    case 'grabbed':
      return 'hit';
    case 'ko':
    case 'knockdown':
      return 'ko';
    case 'victory':
      return 'victory';
    case 'idle':
    case 'crouch':
    case 'block':
    case 'getup':
    default:
      return 'idle';
  }
}

export interface SheruFallbackPose {
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  emissiveMode: 'none' | 'hit_red' | 'super_gold' | 'wakeup_white';
  emissiveIntensity: number;
  /** Optional additive skeleton bone tweaks (applied after mixer.update) */
  spineRotX: number;
  spineRotY: number;
  rightArmPitch: number;
  leftArmPitch: number;
  koFallProgress: number;
}

/**
 * Synthesizes smooth procedural fallback motion whenever the rigged model does NOT
 * contain a matching clip for the current fighting state (while keeping the `idle`
 * AnimationClip alive in the background so Sheru NEVER T-poses).
 */
export function computeSheruFallbackMotion(
  state: Pick<
    FighterState,
    | 'action'
    | 'actionTimer'
    | 'actionDuration'
    | 'hitFlashTimer'
    | 'invulnTimer'
    | 'y'
    | 'vy'
    | 'comboStep'
    | 'facing'
    | 'slot'
  >,
  hasClipForState: boolean,
  elapsed: number,
  koProgress: number,
): SheruFallbackPose {
  const pose: SheruFallbackPose = {
    posX: 0,
    posY: 0,
    posZ: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    emissiveMode: 'none',
    emissiveIntensity: 0,
    spineRotX: 0,
    spineRotY: 0,
    rightArmPitch: 0,
    leftArmPitch: 0,
    koFallProgress: koProgress,
  };

  const progress =
    state.actionDuration > 0
      ? Math.min(1, Math.max(0, state.actionTimer / state.actionDuration))
      : 0;

  // Hit-flash / wake-up shimmer (works even when a clip IS present)
  if (state.hitFlashTimer > 0) {
    pose.emissiveMode = 'hit_red';
    pose.emissiveIntensity = 0.72;
  } else if (
    state.action !== 'super' &&
    (state.action === 'getup' || (state.invulnTimer > 0 && state.action !== 'knockdown'))
  ) {
    pose.emissiveMode = 'wakeup_white';
    pose.emissiveIntensity = 0.16 + Math.abs(Math.sin(elapsed * 24)) * 0.2;
  }

  // Subtle posture overlays for crouch / block / getup (which always blend on idle)
  if (state.action === 'crouch') {
    pose.scaleY = 0.84;
    pose.scaleX = 1.07;
    pose.scaleZ = 1.07;
    pose.rotX = 0.16;
    pose.spineRotX = 0.2;
    return pose;
  }
  if (state.action === 'block') {
    pose.posZ = -0.08;
    pose.rotX = -0.08;
    pose.scaleY = 0.94;
    pose.leftArmPitch = -0.85;
    pose.rightArmPitch = -0.85;
    return pose;
  }
  if (state.action === 'getup') {
    const rise = 1 - Math.min(1, progress);
    pose.rotX = -Math.PI * 0.42 * rise;
    pose.posY = 0.16 * rise;
    return pose;
  }

  // If the GLB has a real animation clip for this state, let the mixer drive it
  // (keeping only hit-flash / golden super aura tinting as visual feedback)
  if (hasClipForState) {
    if (state.action === 'super' || state.action === 'special') {
      pose.emissiveMode = 'super_gold';
      pose.emissiveIntensity = 0.45 + Math.abs(Math.sin(elapsed * 14)) * 0.3;
    }
    return pose;
  }

  // Procedural fallback synthesis for missing clips:
  switch (state.action) {
    case 'walk': {
      // Subtle forward lean + rhythmic vertical bounce
      const stepPhase = elapsed * 10.5 + state.slot * 1.1;
      pose.rotX = 0.16;
      pose.posY = Math.abs(Math.sin(stepPhase)) * 0.095;
      pose.rotZ = Math.sin(stepPhase) * 0.055;
      pose.spineRotY = Math.sin(stepPhase) * 0.12;
      break;
    }

    case 'punch':
    case 'kick':
    case 'sweep':
    case 'grab':
    case 'grab_hold': {
      // Quick forward lunge + torso twist + fast recovery
      // Attack curve: snappy ramp up (0..0.34), peak hold (0.34..0.52), fast recovery (0.52..1.0)
      let thrust = 0;
      if (progress < 0.34) {
        const u = progress / 0.34;
        thrust = u * u * (3 - 2 * u);
      } else if (progress < 0.55) {
        thrust = 1;
      } else {
        const u = (progress - 0.55) / 0.45;
        thrust = 1 - u * u;
      }

      const isKickOrSweep = state.action === 'kick' || state.action === 'sweep';
      const isLeftCombo = state.comboStep % 2 === 1;
      const twistDir = isLeftCombo ? 1 : -1;

      pose.posZ = (isKickOrSweep ? 0.38 : 0.46) * thrust;
      pose.posY = state.action === 'sweep' ? -0.14 * thrust : 0.04 * thrust;
      pose.rotX = isKickOrSweep ? (state.action === 'sweep' ? 0.24 : -0.18) * thrust : 0.16 * thrust;
      pose.rotY = twistDir * (isKickOrSweep ? 0.44 : 0.54) * thrust;
      pose.spineRotY = twistDir * 0.48 * thrust;
      pose.spineRotX = isKickOrSweep ? -0.12 * thrust : 0.14 * thrust;
      if (isLeftCombo) {
        pose.leftArmPitch = -1.25 * thrust;
        pose.rightArmPitch = 0.32 * thrust;
      } else {
        pose.rightArmPitch = -1.25 * thrust;
        pose.leftArmPitch = 0.32 * thrust;
      }
      break;
    }

    case 'special':
    case 'super': {
      // Brief charge-up crouch + glowing golden emissive aura/scale pulse + dramatic lunge
      pose.emissiveMode = 'super_gold';
      if (state.action === 'super') {
        const t = state.actionTimer;
        if (t < 1.0) {
          // Phase 1: Charge-up crouch + pulsing golden aura
          const c = Math.min(1, t / 0.6);
          const pulse = Math.sin(elapsed * 22) * 0.05;
          pose.scaleX = 1 + 0.07 * c + pulse;
          pose.scaleY = 1 - 0.1 * c + pulse * 0.6;
          pose.scaleZ = 1 + 0.07 * c + pulse;
          pose.rotX = 0.18 * c;
          pose.spineRotX = 0.16 * c;
          pose.emissiveIntensity = 0.55 + Math.abs(Math.sin(elapsed * 18)) * 0.5;
        } else if (t < 3.0) {
          // Phase 2: Rapid combo flurry lunges & alternating torso twists
          const osc = Math.sin((t - 1.0) * 34);
          pose.posZ = 0.34 + Math.abs(osc) * 0.24;
          pose.rotX = 0.22;
          pose.rotY = osc * 0.48;
          pose.spineRotY = osc * 0.52;
          pose.rightArmPitch = -1.1 * Math.max(0, osc);
          pose.leftArmPitch = -1.1 * Math.max(0, -osc);
          const pulse = 1.04 + Math.abs(osc) * 0.06;
          pose.scaleX = pulse;
          pose.scaleY = pulse;
          pose.scaleZ = pulse;
          pose.emissiveIntensity = 0.72 + Math.abs(osc) * 0.35;
        } else if (t < 4.05) {
          // Phase 3: Dramatic power windup -> lunging uppercut/slam
          const isWindup = t < 3.42;
          const u = isWindup ? (t - 3.0) / 0.42 : Math.min(1, (t - 3.42) / 0.3);
          pose.posZ = isWindup ? -0.18 * u : 0.62 * u;
          pose.rotX = isWindup ? -0.14 * u : 0.28 * u;
          pose.rotY = isWindup ? 0.55 * u : -0.62 * u;
          pose.rightArmPitch = isWindup ? 0.45 * u : -1.45 * u;
          pose.scaleX = 1.08;
          pose.scaleY = 1.08;
          pose.scaleZ = 1.08;
          pose.emissiveIntensity = 0.85;
        } else if (t < 5.5) {
          // Phase 4a: Low sweep / swagger strike
          const kickWave = Math.sin(Math.min(1, Math.max(0, (t - 4.1) / 1.1)) * Math.PI * 2);
          pose.posZ = 0.26 + Math.abs(kickWave) * 0.2;
          pose.rotX = -0.22;
          pose.rotY = kickWave * 0.42;
          pose.emissiveIntensity = 0.7;
        } else {
          // Phase 4b: Heroic snap finisher pulse
          const snapped = t >= 6.15;
          const snapBurst = snapped ? Math.exp(-(t - 6.15) * 5.5) : 0;
          const sc = 1.04 + snapBurst * 0.14;
          pose.scaleX = sc;
          pose.scaleY = sc;
          pose.scaleZ = sc;
          pose.posZ = snapped ? 0.24 * snapBurst : -0.05;
          pose.rotX = snapped ? -0.14 * snapBurst : -0.06;
          pose.rightArmPitch = -1.25;
          pose.emissiveIntensity = snapped ? 0.95 * snapBurst + 0.45 : 0.6;
        }
      } else {
        // Paisa Flex Special: brief crouch -> emissive scale pulse -> forward burst lunge
        const isCharge = progress < 0.28;
        const burst = isCharge ? progress / 0.28 : Math.sin(Math.min(1, (progress - 0.28) / 0.72) * Math.PI);
        if (isCharge) {
          pose.scaleY = 1 - 0.12 * burst;
          pose.scaleX = 1 + 0.08 * burst;
          pose.scaleZ = 1 + 0.08 * burst;
          pose.rotX = 0.16 * burst;
          pose.emissiveIntensity = 0.45 * burst;
        } else {
          const sc = 1 + 0.1 * burst;
          pose.scaleX = sc;
          pose.scaleY = sc;
          pose.scaleZ = sc;
          pose.posZ = 0.42 * burst;
          pose.rotX = -0.16 * burst;
          pose.leftArmPitch = -0.95 * burst;
          pose.rightArmPitch = -0.95 * burst;
          pose.emissiveIntensity = 0.88 * burst;
        }
      }
      break;
    }

    case 'hit':
    case 'grabbed': {
      // Backward knockback tilt + brief red emissive hit-flash
      const recoil = Math.sin(Math.min(1, progress) * Math.PI);
      const intensity = state.action === 'grabbed' ? 0.85 : Math.max(0.35, recoil);
      pose.rotX = -0.34 * intensity;
      pose.posZ = -0.22 * intensity;
      pose.rotZ = Math.sin(elapsed * 32) * 0.06 * intensity;
      pose.spineRotX = -0.25 * intensity;
      pose.emissiveMode = 'hit_red';
      pose.emissiveIntensity = Math.max(pose.emissiveIntensity, 0.78 * intensity);
      break;
    }

    case 'jump': {
      // Smooth upward tilt/stretch during air time
      const airLift = Math.min(1, Math.max(0, state.y / 2.2));
      const stretch = state.vy > 0 ? 0.09 * Math.min(1, state.vy / 9) : -0.04 * airLift;
      pose.scaleY = 1 + stretch;
      pose.scaleX = 1 - stretch * 0.45;
      pose.scaleZ = 1 - stretch * 0.45;
      pose.rotX = state.vy > 0 ? -0.14 : 0.12;
      break;
    }

    case 'ko':
    case 'knockdown': {
      // Smooth 90-degree backward fall onto the ground (y = 0) and stay flat
      const eased = 1 - Math.pow(1 - Math.min(1, Math.max(0, koProgress)), 3);
      pose.rotX = -(Math.PI / 2) * eased;
      // Lift pivot gently by half torso thickness (~0.24) as body rotates flat so back rests cleanly on y = 0
      pose.posY = 0.24 * eased;
      pose.posZ = -0.28 * eased;
      pose.koFallProgress = eased;
      break;
    }

    case 'victory': {
      // Celebration bounce if no `wave`/`victory` clip exists
      const bounce = Math.abs(Math.sin(elapsed * 5.8));
      pose.posY = bounce * 0.14;
      pose.rotZ = Math.sin(elapsed * 5.8) * 0.06;
      pose.rightArmPitch = -1.35 + bounce * 0.22;
      break;
    }

    case 'idle':
    default: {
      // Subtle alive breathing fallback if somehow even idle clip wasn't loaded
      const breathe = Math.sin(elapsed * 3.2 + state.slot);
      pose.scaleY = 1 + breathe * 0.015;
      pose.scaleX = 1 - breathe * 0.008;
      break;
    }
  }

  return pose;
}

/**
 * Normalizes a cloned GLB scene using exact `THREE.Box3` bounds:
 * - Scales uniformly so total height equals `targetHeight`
 * - Centers horizontally on (0, 0)
 * - Aligns feet cleanly on `y = 0`
 * - Applies initial facing Y rotation (`facingYOffset`)
 * - Enables `castShadow = true` and `receiveShadow = true` on all meshes without breaking textures
 */
export function normalizeSheruGlbScene(
  rootScene: THREE.Object3D,
  targetHeight = SHERU_TARGET_HEIGHT,
  facingYOffset = SHERU_GLB_FACING_Y_OFFSET,
): {
  wrapper: THREE.Group;
  scale: number;
  clonedMaterials: THREE.Material[];
  skinnedMeshes: THREE.SkinnedMesh[];
} {
  stripEmbeddedLightsAndCameras(rootScene);

  rootScene.position.set(0, 0, 0);
  rootScene.rotation.set(0, facingYOffset, 0);
  rootScene.scale.set(1, 1, 1);

  const clonedMaterials: THREE.Material[] = [];
  const skinnedMeshes: THREE.SkinnedMesh[] = [];

  rootScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Prevent SkinnedMesh bounds from culling when animated away from bind pose
      mesh.frustumCulled = false;

      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        skinnedMeshes.push(mesh as THREE.SkinnedMesh);
      }

      // Clone materials per instance so per-fighter hit-flash/super-aura & disposal never collide
      const cloneSingleMat = (mat: THREE.Material): THREE.Material => {
        const cloned = mat.clone();
        const std = cloned as THREE.MeshStandardMaterial;
        if (std.emissive && std.emissive.isColor) {
          cloned.userData.origEmissiveHex = std.emissive.getHex();
          cloned.userData.origEmissiveIntensity =
            typeof std.emissiveIntensity === 'number' ? std.emissiveIntensity : 0;
        }
        clonedMaterials.push(cloned);
        return cloned;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(cloneSingleMat);
      } else if (mesh.material) {
        mesh.material = cloneSingleMat(mesh.material);
      }
    }
  });

  const wrapper = new THREE.Group();
  wrapper.name = 'sheru_glb_normalized_wrapper';
  wrapper.add(rootScene);
  wrapper.updateMatrixWorld(true);

  _box.setFromObject(rootScene);
  _box.getSize(_size);
  const rawHeight = _size.y > 1e-4 ? _size.y : 1;
  const scale = targetHeight / rawHeight;

  rootScene.scale.setScalar(scale);
  wrapper.updateMatrixWorld(true);

  _box.setFromObject(rootScene);
  _box.getCenter(_center);

  // Align feet cleanly to y = 0 and center horizontally on (0, 0)
  rootScene.position.set(-_center.x, -_box.min.y, -_center.z);
  wrapper.updateMatrixWorld(true);

  return { wrapper, scale, clonedMaterials, skinnedMeshes };
}

/**
 * Disposes all geometries, materials, and embedded textures on an Object3D subtree.
 */
export function disposeObjectSubtreeResources(
  root: THREE.Object3D,
  options: { disposeGeometries: boolean; disposeTextures: boolean },
): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  const seenTexs = new Set<THREE.Texture>();

  const collectTextures = (mat: THREE.Material) => {
    const rec = mat as unknown as Record<string, unknown>;
    const textureKeys = [
      'map',
      'alphaMap',
      'aoMap',
      'bumpMap',
      'displacementMap',
      'emissiveMap',
      'envMap',
      'lightMap',
      'metalnessMap',
      'normalMap',
      'roughnessMap',
      'specularMap',
    ];
    for (const key of textureKeys) {
      const val = rec[key];
      if (val && (val as THREE.Texture).isTexture) {
        seenTexs.add(val as THREE.Texture);
      }
    }
  };

  root.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      sm.skeleton?.dispose();
    }
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (options.disposeGeometries && m.geometry) {
        seenGeos.add(m.geometry);
      }
      if (Array.isArray(m.material)) {
        for (const mat of m.material) {
          seenMats.add(mat);
          if (options.disposeTextures) collectTextures(mat);
        }
      } else if (m.material) {
        seenMats.add(m.material);
        if (options.disposeTextures) collectTextures(m.material);
      }
    }
  });

  if (options.disposeTextures) {
    seenTexs.forEach((tex) => tex.dispose());
  }
  seenMats.forEach((mat) => mat.dispose());
  if (options.disposeGeometries) {
    seenGeos.forEach((geo) => geo.dispose());
  }
}

/**
 * Immediately disposes the cached Sheru GLB template (geometries, materials, textures)
 * and resets cache status to idle. Used automatically when no Sheru rigs remain active
 * or on full engine teardown to prevent mobile GPU memory leaks.
 */
export function disposeSheruGlbCache(): void {
  if (sheruGlbCache.template) {
    disposeObjectSubtreeResources(sheruGlbCache.template.scene, {
      disposeGeometries: true,
      disposeTextures: true,
    });
    sheruGlbCache.template = null;
  }
  sheruGlbCache.status = 'idle';
  sheruGlbCache.pendingEviction = false;
}

function scheduleCacheEvictionIfUnused(): void {
  if (sheruGlbCache.activeInstances > 0 || sheruGlbCache.pendingEviction) return;
  sheruGlbCache.pendingEviction = true;
  // Microtask delay allows synchronous match restarts (oldRig.dispose(); buildFighterRig('sheru'))
  // to reuse the cached template with zero flicker while freeing GPU memory immediately when
  // switching away from Sheru to another character or unmounting the engine.
  queueMicrotask(() => {
    sheruGlbCache.pendingEviction = false;
    if (sheruGlbCache.activeInstances <= 0 && sheruGlbCache.template) {
      disposeSheruGlbCache();
    }
  });
}

function ensureSheruGlbLoadStarted(
  loaderFactory?: () => Pick<GLTFLoader, 'load'>,
  maxRetries = 2,
  retryBackoffMs = 300,
): void {
  if (sheruGlbCache.status === 'loaded' || sheruGlbCache.status === 'loading') {
    return;
  }
  sheruGlbCache.status = 'loading';

  const attemptLoad = (attempt: number) => {
    try {
      const loader = loaderFactory ? loaderFactory() : getSharedSheruGltfLoader();
      loader.load(
        SHERU_GLB_MODEL_URL,
        (gltf: GLTF) => {
          stripEmbeddedLightsAndCameras(gltf.scene);
          const template: SheruGlbTemplate = {
            scene: gltf.scene,
            animations: gltf.animations ?? [],
          };
          sheruGlbCache.template = template;
          sheruGlbCache.status = 'loaded';
          sheruGlbCache.listeners.forEach((cb) => cb(template));
          sheruGlbCache.listeners.clear();
          sheruGlbCache.waiters.forEach((resolve) => resolve(true));
          sheruGlbCache.waiters.clear();
        },
        undefined,
        () => {
          if (attempt < maxRetries) {
            globalThis.setTimeout(() => attemptLoad(attempt + 1), retryBackoffMs);
            return;
          }
          sheruGlbCache.status = 'failed';
          sheruGlbCache.listeners.clear();
          sheruGlbCache.waiters.forEach((resolve) => resolve(false));
          sheruGlbCache.waiters.clear();
        },
      );
    } catch {
      if (attempt < maxRetries) {
        globalThis.setTimeout(() => attemptLoad(attempt + 1), retryBackoffMs);
        return;
      }
      sheruGlbCache.status = 'failed';
      sheruGlbCache.listeners.clear();
      sheruGlbCache.waiters.forEach((resolve) => resolve(false));
      sheruGlbCache.waiters.clear();
    }
  };

  attemptLoad(0);
}

/**
 * Preloads and caches `./models/sheru.glb` during startup so Sheru's rigged 3D model
 * appears immediately on the Title Screen, Character Select, and Arena with zero pop-in.
 */
export function preloadSheruGlbModel(
  loaderFactory?: () => Pick<GLTFLoader, 'load'>,
  maxRetries = 2,
  retryBackoffMs = 300,
): Promise<boolean> {
  if (sheruGlbCache.status === 'loaded') return Promise.resolve(true);
  if (sheruGlbCache.status === 'failed') {
    sheruGlbCache.status = 'idle';
  }
  return new Promise<boolean>((resolve) => {
    sheruGlbCache.waiters.add(resolve);
    ensureSheruGlbLoadStarted(loaderFactory, maxRetries, retryBackoffMs);
  });
}

export interface SheruGlbController {
  readonly isReady: boolean;
  readonly motionGroup: THREE.Group;
  readonly mixer: THREE.AnimationMixer | null;
  readonly clipMap: SheruClipMap | null;
  readonly activeState: SheruAnimState;
  readonly handLeftBone: THREE.Object3D | null;
  readonly handRightBone: THREE.Object3D | null;
  readonly footLeftBone: THREE.Object3D | null;
  readonly footRightBone: THREE.Object3D | null;
  update: (state: FighterState, elapsed: number, dt: number) => void;
  dispose: (forceDisposeCache?: boolean) => void;
}

interface SheruBoneHandles {
  spine: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  upperArmL: THREE.Object3D | null;
  upperArmR: THREE.Object3D | null;
  handL: THREE.Object3D | null;
  handR: THREE.Object3D | null;
  footL: THREE.Object3D | null;
  footR: THREE.Object3D | null;
}

function findBoneByPatterns(
  root: THREE.Object3D,
  patterns: readonly RegExp[],
): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    const name = obj.name || '';
    for (const pat of patterns) {
      if (pat.test(name)) {
        found = obj;
        return;
      }
    }
  });
  return found;
}

/**
 * Instantiates a live `SheruGlbController` from a loaded template (`scene` + `animations`).
 * Exported directly so unit tests can instantiate & verify AnimationMixer, crossFadeTo,
 * fallback motion, Box3 normalization, and resource disposal deterministically.
 */
export function createSheruGlbControllerFromTemplate(
  template: SheruGlbTemplate,
  options: {
    ownsTemplateResources?: boolean;
    targetHeight?: number;
    facingYOffset?: number;
  } = {},
): SheruGlbController {
  const ownsTemplateResources = options.ownsTemplateResources ?? false;
  const targetHeight = options.targetHeight ?? SHERU_TARGET_HEIGHT;
  const facingYOffset = options.facingYOffset ?? SHERU_GLB_FACING_Y_OFFSET;

  const clonedRoot = cloneSkinnedObject(template.scene);
  const { wrapper, clonedMaterials } = normalizeSheruGlbScene(
    clonedRoot,
    targetHeight,
    facingYOffset,
  );

  const motionGroup = new THREE.Group();
  motionGroup.name = 'sheru_glb_motion_group';
  motionGroup.rotation.order = 'YXZ';
  motionGroup.add(wrapper);

  const mixer = new THREE.AnimationMixer(clonedRoot);
  const clipMap = matchSheruAnimationClips(template.animations);

  const actions: Record<SheruAnimState, THREE.AnimationAction | null> = {
    idle: null,
    walk: null,
    punch: null,
    super: null,
    hit: null,
    jump: null,
    ko: null,
    victory: null,
  };

  const oneShotStates = new Set<SheruAnimState>(['punch', 'super', 'hit', 'ko', 'jump']);

  (Object.keys(clipMap) as SheruAnimState[]).forEach((st) => {
    const clip = clipMap[st];
    if (!clip) return;
    const act = mixer.clipAction(clip);
    if (oneShotStates.has(st)) {
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = st === 'ko';
    } else {
      act.setLoop(THREE.LoopRepeat, Infinity);
      act.clampWhenFinished = false;
    }
    actions[st] = act;
  });

  // Immediately start `idle` so Sheru NEVER renders in a T-pose even on frame 0
  let currentAction: THREE.AnimationAction | null = actions.idle;
  let activeState: SheruAnimState = 'idle';
  if (currentAction) {
    currentAction.reset().setEffectiveWeight(1).play();
    mixer.update(0.016);
  }

  const bones: SheruBoneHandles = {
    spine: findBoneByPatterns(clonedRoot, [/^spine$/i, /spine/i]),
    chest: findBoneByPatterns(clonedRoot, [/^chest$/i, /spine2/i, /upperchest/i]),
    upperArmL: findBoneByPatterns(clonedRoot, [/^upperarm\.l$/i, /left.*arm/i, /arm\.l/i]),
    upperArmR: findBoneByPatterns(clonedRoot, [/^upperarm\.r$/i, /right.*arm/i, /arm\.r/i]),
    handL: findBoneByPatterns(clonedRoot, [/^hand\.l$/i, /left.*hand/i]),
    handR: findBoneByPatterns(clonedRoot, [/^hand\.r$/i, /right.*hand/i]),
    footL: findBoneByPatterns(clonedRoot, [/^foot\.l$/i, /left.*foot/i]),
    footR: findBoneByPatterns(clonedRoot, [/^foot\.r$/i, /right.*foot/i]),
  };

  let lastFighterAction: FighterAction = 'idle';
  let lastActionTimer = 0;
  let koFallProgress = 0;
  let smoothPosX = 0;
  let smoothPosY = 0;
  let smoothPosZ = 0;
  let smoothRotX = 0;
  let smoothRotY = 0;
  let smoothRotZ = 0;
  let smoothScaleX = 1;
  let smoothScaleY = 1;
  let smoothScaleZ = 1;
  let disposed = false;

  const transitionToAction = (nextState: SheruAnimState, forceRestart: boolean) => {
    const targetClipAction = actions[nextState] ?? actions.idle;
    activeState = nextState;

    if (!targetClipAction) return;
    if (targetClipAction === currentAction && !forceRestart) {
      if (!targetClipAction.isRunning()) {
        targetClipAction.reset().play();
      }
      return;
    }

    targetClipAction.enabled = true;
    targetClipAction.reset();
    targetClipAction.setEffectiveTimeScale(1);
    targetClipAction.setEffectiveWeight(1);
    targetClipAction.play();

    if (currentAction && currentAction !== targetClipAction) {
      currentAction.crossFadeTo(targetClipAction, SHERU_CROSSFADE_DURATION, false);
    }
    currentAction = targetClipAction;
  };

  const update = (state: FighterState, elapsed: number, dt: number) => {
    if (disposed) return;

    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const desiredState = mapFighterActionToSheruState(state.action);
    const hasExactClip = Boolean(actions[desiredState]);

    // Detect re-triggered one-shot attacks (e.g. punch -> punch combo reset where actionTimer drops)
    const actionRestarted =
      state.action === lastFighterAction &&
      state.actionTimer < lastActionTimer - 0.02 &&
      oneShotStates.has(desiredState);

    const effectiveClipState: SheruAnimState = hasExactClip ? desiredState : 'idle';
    if (
      effectiveClipState !== activeState ||
      (hasExactClip && actionRestarted)
    ) {
      transitionToAction(effectiveClipState, hasExactClip && actionRestarted);
    }

    // Track KO fall progress smoothly over ~0.42s and hold flat at 1.0 until recovery
    if (state.action === 'ko' || state.action === 'knockdown') {
      koFallProgress = Math.min(1, koFallProgress + safeDt * 2.6);
    } else {
      koFallProgress = Math.max(0, koFallProgress - safeDt * 4.5);
    }

    // Advance AnimationMixer every frame
    mixer.update(safeDt);

    // Compute procedural fallback motion for missing clips & hit/super feedback
    const fallback = computeSheruFallbackMotion(
      state,
      hasExactClip,
      elapsed,
      koFallProgress,
    );

    // Smooth exponential damping on motionGroup transform so transitions never pop
    const lerpFactor = 1 - Math.exp(-20 * Math.max(safeDt, 0.008));
    smoothPosX += (fallback.posX - smoothPosX) * lerpFactor;
    smoothPosY += (fallback.posY - smoothPosY) * lerpFactor;
    smoothPosZ += (fallback.posZ - smoothPosZ) * lerpFactor;
    smoothRotX += (fallback.rotX - smoothRotX) * lerpFactor;
    smoothRotY += (fallback.rotY - smoothRotY) * lerpFactor;
    smoothRotZ += (fallback.rotZ - smoothRotZ) * lerpFactor;
    smoothScaleX += (fallback.scaleX - smoothScaleX) * lerpFactor;
    smoothScaleY += (fallback.scaleY - smoothScaleY) * lerpFactor;
    smoothScaleZ += (fallback.scaleZ - smoothScaleZ) * lerpFactor;

    motionGroup.position.set(smoothPosX, smoothPosY, smoothPosZ);
    motionGroup.rotation.set(smoothRotX, smoothRotY, smoothRotZ);
    motionGroup.scale.set(smoothScaleX, smoothScaleY, smoothScaleZ);

    // Layer subtle additive bone motion AFTER mixer.update() for punch/block/hit expressiveness
    if (bones.spine) {
      bones.spine.rotation.x += fallback.spineRotX;
      bones.spine.rotation.y += fallback.spineRotY;
    }
    if (bones.chest && fallback.spineRotY !== 0) {
      bones.chest.rotation.y += fallback.spineRotY * 0.5;
    }
    if (bones.upperArmR && fallback.rightArmPitch !== 0) {
      bones.upperArmR.rotation.x += fallback.rightArmPitch;
    }
    if (bones.upperArmL && fallback.leftArmPitch !== 0) {
      bones.upperArmL.rotation.x += fallback.leftArmPitch;
    }

    // Apply per-instance emissive hit-flash (red) / super aura (gold) / wake-up shimmer
    for (let i = 0; i < clonedMaterials.length; i++) {
      const std = clonedMaterials[i] as THREE.MeshStandardMaterial;
      if (!std.emissive || !std.emissive.isColor) continue;
      const origHex =
        typeof std.userData.origEmissiveHex === 'number'
          ? std.userData.origEmissiveHex
          : 0x000000;
      const origIntensity =
        typeof std.userData.origEmissiveIntensity === 'number'
          ? std.userData.origEmissiveIntensity
          : 0;

      if (fallback.emissiveMode === 'hit_red' && fallback.emissiveIntensity > 0) {
        std.emissive.copy(_hitFlashColor);
        std.emissiveIntensity = fallback.emissiveIntensity;
      } else if (fallback.emissiveMode === 'super_gold' && fallback.emissiveIntensity > 0) {
        std.emissive.copy(_superAuraColor);
        std.emissiveIntensity = fallback.emissiveIntensity;
      } else if (fallback.emissiveMode === 'wakeup_white' && fallback.emissiveIntensity > 0) {
        std.emissive.copy(_whiteFlashColor);
        std.emissiveIntensity = fallback.emissiveIntensity;
      } else {
        _tmpColor.setHex(origHex);
        std.emissive.copy(_tmpColor);
        std.emissiveIntensity = origIntensity;
      }
    }

    lastFighterAction = state.action;
    lastActionTimer = state.actionTimer;
  };

  const dispose = (forceDisposeCache = false) => {
    if (disposed) return;
    disposed = true;

    mixer.stopAllAction();
    mixer.uncacheRoot(clonedRoot);

    disposeObjectSubtreeResources(clonedRoot, {
      disposeGeometries: ownsTemplateResources,
      disposeTextures: ownsTemplateResources,
    });

    if (motionGroup.parent) {
      motionGroup.parent.remove(motionGroup);
    }

    if (forceDisposeCache) {
      disposeSheruGlbCache();
    }
  };

  return {
    get isReady() {
      return !disposed;
    },
    motionGroup,
    mixer,
    clipMap,
    get activeState() {
      return activeState;
    },
    handLeftBone: bones.handL,
    handRightBone: bones.handR,
    footLeftBone: bones.footL,
    footRightBone: bones.footR,
    update,
    dispose,
  };
}

/**
 * Attaches Sheru's rigged GLB model (`./models/sheru.glb`) into `bodyGroup` while keeping
 * `fallbackPelvis` visible until the GLB finishes loading (or if loading fails).
 * Returns a proxy controller whose `.update()` and `.dispose()` manage the async lifecycle,
 * AnimationMixer, and clean GPU memory release when switching characters or restarting.
 */
export function attachSheruGlbModel(
  bodyGroup: THREE.Group,
  fallbackPelvis: THREE.Group,
  isRigDisposed: () => boolean,
  loaderFactory?: () => Pick<GLTFLoader, 'load'>,
): SheruGlbController {
  const placeholderGroup = new THREE.Group();
  placeholderGroup.name = 'sheru_glb_mount_anchor';
  bodyGroup.add(placeholderGroup);

  let inner: SheruGlbController | null = null;
  let controllerDisposed = false;
  let countedInstance = false;

  const mountTemplate = (template: SheruGlbTemplate) => {
    if (controllerDisposed || isRigDisposed()) return;
    sheruGlbCache.activeInstances += 1;
    countedInstance = true;

    inner = createSheruGlbControllerFromTemplate(template, {
      ownsTemplateResources: false,
    });
    placeholderGroup.add(inner.motionGroup);
    // Hide the procedural lion fallback once the rigged GLB is mounted
    fallbackPelvis.visible = false;
  };

  const onTemplateLoaded = (template: SheruGlbTemplate) => {
    mountTemplate(template);
  };

  if (sheruGlbCache.status === 'loaded' && sheruGlbCache.template) {
    mountTemplate(sheruGlbCache.template);
  } else {
    sheruGlbCache.listeners.add(onTemplateLoaded);
    ensureSheruGlbLoadStarted(loaderFactory);
  }

  return {
    get isReady() {
      return Boolean(inner && inner.isReady && !controllerDisposed);
    },
    get motionGroup() {
      return inner ? inner.motionGroup : placeholderGroup;
    },
    get mixer() {
      return inner ? inner.mixer : null;
    },
    get clipMap() {
      return inner ? inner.clipMap : null;
    },
    get activeState() {
      return inner ? inner.activeState : 'idle';
    },
    get handLeftBone() {
      return inner ? inner.handLeftBone : null;
    },
    get handRightBone() {
      return inner ? inner.handRightBone : null;
    },
    get footLeftBone() {
      return inner ? inner.footLeftBone : null;
    },
    get footRightBone() {
      return inner ? inner.footRightBone : null;
    },
    update(state: FighterState, elapsed: number, dt: number) {
      if (controllerDisposed || !inner) return;
      inner.update(state, elapsed, dt);
    },
    dispose(forceDisposeCache = false) {
      if (controllerDisposed) return;
      controllerDisposed = true;
      sheruGlbCache.listeners.delete(onTemplateLoaded);
      if (inner) {
        inner.dispose(false);
        inner = null;
      }
      if (placeholderGroup.parent) {
        placeholderGroup.parent.remove(placeholderGroup);
      }
      if (countedInstance) {
        sheruGlbCache.activeInstances = Math.max(0, sheruGlbCache.activeInstances - 1);
        countedInstance = false;
      }
      if (forceDisposeCache) {
        disposeSheruGlbCache();
      } else {
        scheduleCacheEvictionIfUnused();
      }
    },
  };
}

/**
 * Resets Sheru GLB module cache (used in unit tests).
 */
export function resetSheruGlbCacheForTests(): void {
  disposeSheruGlbCache();
  sheruGlbCache.listeners.clear();
  sheruGlbCache.waiters.clear();
  sheruGlbCache.activeInstances = 0;
  sheruGlbCache.pendingEviction = false;
}
