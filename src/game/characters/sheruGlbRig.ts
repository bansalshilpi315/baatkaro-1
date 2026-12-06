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
  | 'kick'
  | 'super'
  | 'hit'
  | 'jump'
  | 'ko'
  | 'victory';

export type SheruClipMap = Record<SheruAnimState, THREE.AnimationClip | null>;

export type SheruBoneKey =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'head'
  | 'leftUpperArm'
  | 'leftForeArm'
  | 'rightUpperArm'
  | 'rightForeArm'
  | 'leftThigh'
  | 'leftShin'
  | 'rightThigh'
  | 'rightShin';

export const SHERU_BONE_KEYS: readonly SheruBoneKey[] = [
  'hips',
  'spine',
  'chest',
  'head',
  'leftUpperArm',
  'leftForeArm',
  'rightUpperArm',
  'rightForeArm',
  'leftThigh',
  'leftShin',
  'rightThigh',
  'rightShin',
] as const;

export interface SheruBoneRecord {
  bone: THREE.Object3D;
  restQuaternion: THREE.Quaternion;
  restRotation: THREE.Euler;
  restCharQuaternion: THREE.Quaternion;
  invRestCharQuaternion: THREE.Quaternion;
  /** Direction of bone local +Y in character space at rest pose (used to detect T-pose vs A/I-pose). */
  restDirY: THREE.Vector3;
}

export type SheruSkeletonMap = Record<SheruBoneKey, SheruBoneRecord | null>;

export interface BoneEulerTarget {
  x: number;
  y: number;
  z: number;
}

export interface SheruProceduralRigPose {
  /** Root motionGroup offsets in Sheru's local facing space (+Z = forward, +Y = up). */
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
  /** Per-bone character-space Euler deltas applied smoothly relative to each bone's rest pose. */
  bones: Record<SheruBoneKey, BoneEulerTarget>;
  /** Exponential blend speed (higher = snappier punches/kicks/hit-reacts). */
  blendRate: number;
  koFallProgress: number;
}

// Keep backward-compatible type alias for existing callers/tests
export type SheruFallbackPose = SheruProceduralRigPose;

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
let hasLoggedSheruBones = false;

// Pre-allocated scratch math helpers (zero per-frame GC inside render loop)
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _hitFlashColor = new THREE.Color(0xef4444);
const _superAuraColor = new THREE.Color(0xfacc15);
const _whiteFlashColor = new THREE.Color(0xffffff);
const _tmpColor = new THREE.Color();
const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qChar = new THREE.Quaternion();
const _qLocalDelta = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _qWrapWorld = new THREE.Quaternion();
const _qWrapInv = new THREE.Quaternion();
const _qBoneWorld = new THREE.Quaternion();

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
 * Generic single-clip placeholder names exported by auto-riggers (e.g. `mixamo.com`,
 * `Take 001`) that must NEVER be mistaken for dedicated fighting clips.
 */
const GENERIC_CLIP_NAME_PATTERNS: readonly RegExp[] = [
  /^mixamo\.com$/i,
  /armature\|mixamo\.com/i,
  /^take\s*0*1$/i,
  /^animation$/i,
  /^default$/i,
];

function isGenericPlaceholderClipName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return true;
  return GENERIC_CLIP_NAME_PATTERNS.some((re) => re.test(trimmed));
}

/**
 * Case-insensitive fuzzy clip matcher for rigged GLTF animations.
 * Ignores generic single-clip placeholders like `mixamo.com`.
 */
const STATE_KEYWORDS: Record<SheruAnimState, readonly string[]> = {
  idle: ['fighting', 'fight_idle', 'boxing_idle', 'combat_idle', 'idle', 'stand', 'breathe'],
  walk: ['walk', 'run', 'move'],
  punch: ['punch', 'jab', 'cross', 'attack', 'combo', 'strike'],
  kick: ['kick', 'sweep', 'roundhouse'],
  super: ['super', 'special', 'roar', 'power', 'ultimate'],
  hit: ['react', 'hurt', 'damage', 'impact', 'hit_react', 'stagger'],
  jump: ['jump', 'leap'],
  ko: ['death', 'die', 'ko', 'fall', 'defeat'],
  victory: ['victory', 'win', 'wave', 'cheer', 'celebrate'],
};

function scoreClipMatch(clipName: string, keywords: readonly string[]): number {
  if (isGenericPlaceholderClipName(clipName)) return 0;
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
    kick: null,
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
    'kick',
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

  return matched;
}

/**
 * Determines whether a given matched clip is a genuine dedicated combat clip that
 * should be played by `THREE.AnimationMixer` instead of our Procedural Bone Animator.
 * Generic non-combat locomotion/standing clips (`idle`, `walk`, `run`, `walk-cartoon`)
 * in Grab3D/auto-rigged models do NOT place Sheru in a fighting guard or martial-arts
 * stride, so our Procedural Skeleton Bone Animator drives `idle`, `walk`, `punch`,
 * `kick`, `super`, `hit`, and `ko` unless a genuinely dedicated combat clip exists.
 */
export function isDedicatedCombatClip(
  state: SheruAnimState,
  clip: THREE.AnimationClip | null,
): boolean {
  if (!clip || isGenericPlaceholderClipName(clip.name)) return false;
  const n = clip.name.trim().toLowerCase();
  if (state === 'idle') {
    return /fight|box|guard|combat/.test(n);
  }
  if (state === 'walk') {
    return /fight|box|combat|strafe/.test(n);
  }
  // Dedicated clips for punch, kick, super, hit, ko, jump, victory are genuine
  return true;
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
    case 'grab':
    case 'grab_hold':
      return 'punch';
    case 'kick':
    case 'sweep':
      return 'kick';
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

/**
 * Pattern definitions for automatic, case-insensitive skeleton bone discovery.
 * Supports Grab3D (`upperArm.L`, `lowerArm.L`, `upperLeg.L`, `lowerLeg.L`),
 * Mixamo (`mixamorigLeftArm`, `mixamorigLeftForeArm`, `mixamorigLeftUpLeg`, `mixamorigLeftLeg`),
 * and Blender/standard rig conventions (`Arm_L`, `ForeArm_L`, `UpLeg_L`, `Leg_L`).
 */
const BONE_PATTERNS: Record<
  SheruBoneKey,
  { include: readonly RegExp[]; exclude?: readonly RegExp[] }
> = {
  hips: {
    include: [/^(?:mixamorig:?)?hips$/i, /hips/i, /pelvis/i],
    exclude: [/end$/i],
  },
  spine: {
    include: [/^(?:mixamorig:?)?spine$/i, /^(?:mixamorig:?)?spine[_-]?0?1$/i, /^spine/i],
    exclude: [/spine2|spine_02|end$/i],
  },
  chest: {
    include: [
      /^(?:mixamorig:?)?chest$/i,
      /^(?:mixamorig:?)?spine[_-]?0?2$/i,
      /upper[_-]?chest/i,
      /chest/i,
    ],
    exclude: [/end$/i],
  },
  head: {
    include: [/^(?:mixamorig:?)?head$/i, /head/i],
    exclude: [/end$|top|tip|jaw|eye/i],
  },
  leftUpperArm: {
    include: [
      /^(?:mixamorig:?)?leftarm$/i,
      /^upper[_-]?arm[._-]?l$/i,
      /^arm[._-]?l$/i,
      /left[_-]?upper[_-]?arm/i,
      /upper[_-]?arm.*left/i,
      /l[_-]?upper[_-]?arm/i,
    ],
    exclude: [/fore|lower|hand|shoulder|clavicle|end$/i],
  },
  leftForeArm: {
    include: [
      /^(?:mixamorig:?)?leftforearm$/i,
      /^lower[_-]?arm[._-]?l$/i,
      /^fore[_-]?arm[._-]?l$/i,
      /left[_-]?(?:fore|lower)[_-]?arm/i,
      /(?:fore|lower)[_-]?arm.*left/i,
      /l[_-]?(?:fore|lower)[_-]?arm/i,
    ],
    exclude: [/hand|wrist|end$/i],
  },
  rightUpperArm: {
    include: [
      /^(?:mixamorig:?)?rightarm$/i,
      /^upper[_-]?arm[._-]?r$/i,
      /^arm[._-]?r$/i,
      /right[_-]?upper[_-]?arm/i,
      /upper[_-]?arm.*right/i,
      /r[_-]?upper[_-]?arm/i,
    ],
    exclude: [/fore|lower|hand|shoulder|clavicle|end$/i],
  },
  rightForeArm: {
    include: [
      /^(?:mixamorig:?)?rightforearm$/i,
      /^lower[_-]?arm[._-]?r$/i,
      /^fore[_-]?arm[._-]?r$/i,
      /right[_-]?(?:fore|lower)[_-]?arm/i,
      /(?:fore|lower)[_-]?arm.*right/i,
      /r[_-]?(?:fore|lower)[_-]?arm/i,
    ],
    exclude: [/hand|wrist|end$/i],
  },
  leftThigh: {
    include: [
      /^(?:mixamorig:?)?leftupleg$/i,
      /^upper[_-]?leg[._-]?l$/i,
      /^up[_-]?leg[._-]?l$/i,
      /^thigh[._-]?l$/i,
      /left[_-]?(?:up[_-]?leg|upper[_-]?leg|thigh)/i,
      /(?:up[_-]?leg|upper[_-]?leg|thigh).*left/i,
      /l[_-]?thigh/i,
    ],
    exclude: [/lower|shin|calf|foot|toe|end$/i],
  },
  leftShin: {
    include: [
      /^(?:mixamorig:?)?leftleg$/i,
      /^lower[_-]?leg[._-]?l$/i,
      /^leg[._-]?l$/i,
      /^shin[._-]?l$/i,
      /^calf[._-]?l$/i,
      /left[_-]?(?:lower[_-]?leg|shin|calf)/i,
      /(?:lower[_-]?leg|shin|calf).*left/i,
      /l[_-]?(?:shin|calf)/i,
    ],
    exclude: [/up|upper|thigh|foot|toe|end$/i],
  },
  rightThigh: {
    include: [
      /^(?:mixamorig:?)?rightupleg$/i,
      /^upper[_-]?leg[._-]?r$/i,
      /^up[_-]?leg[._-]?r$/i,
      /^thigh[._-]?r$/i,
      /right[_-]?(?:up[_-]?leg|upper[_-]?leg|thigh)/i,
      /(?:up[_-]?leg|upper[_-]?leg|thigh).*right/i,
      /r[_-]?thigh/i,
    ],
    exclude: [/lower|shin|calf|foot|toe|end$/i],
  },
  rightShin: {
    include: [
      /^(?:mixamorig:?)?rightleg$/i,
      /^lower[_-]?leg[._-]?r$/i,
      /^leg[._-]?r$/i,
      /^shin[._-]?r$/i,
      /^calf[._-]?r$/i,
      /right[_-]?(?:lower[_-]?leg|shin|calf)/i,
      /(?:lower[_-]?leg|shin|calf).*right/i,
      /r[_-]?(?:shin|calf)/i,
    ],
    exclude: [/up|upper|thigh|foot|toe|end$/i],
  },
};

function findMatchingBone(
  bones: readonly THREE.Object3D[],
  spec: { include: readonly RegExp[]; exclude?: readonly RegExp[] },
): THREE.Object3D | null {
  for (const pat of spec.include) {
    for (const bone of bones) {
      const name = bone.name || '';
      if (!name) continue;
      if (spec.exclude?.some((ex) => ex.test(name))) continue;
      if (pat.test(name)) {
        return bone;
      }
    }
  }
  return null;
}

/**
 * Traverses the loaded GLB scene to collect all `THREE.Bone` nodes, logs their names once
 * for debugging, maps all 12 core fighting bones across Mixamo / Grab3D / standard rig
 * naming conventions, and captures each bone's exact rest quaternion, rest Euler rotation,
 * and character-space rest basis so procedural poses NEVER twist limbs into broken angles.
 */
export function collectAndMapSheruSkeleton(
  wrapper: THREE.Object3D,
  logOnce = true,
): {
  boneNames: string[];
  skeleton: SheruSkeletonMap;
  tPoseArmDropRad: number;
  handLeftBone: THREE.Object3D | null;
  handRightBone: THREE.Object3D | null;
  footLeftBone: THREE.Object3D | null;
  footRightBone: THREE.Object3D | null;
} {
  wrapper.updateMatrixWorld(true);
  wrapper.getWorldQuaternion(_qWrapWorld);
  _qWrapInv.copy(_qWrapWorld).invert();

  const allBones: THREE.Object3D[] = [];
  const boneNames: string[] = [];

  wrapper.traverse((obj) => {
    if ((obj as THREE.Bone).isBone || obj.type === 'Bone') {
      allBones.push(obj);
      if (obj.name) boneNames.push(obj.name);
    }
  });

  const makeRecord = (bone: THREE.Object3D | null): SheruBoneRecord | null => {
    if (!bone) return null;
    bone.getWorldQuaternion(_qBoneWorld);
    const restCharQuaternion = _qWrapInv.clone().multiply(_qBoneWorld).normalize();
    const invRestCharQuaternion = restCharQuaternion.clone().invert();
    const restDirY = new THREE.Vector3(0, 1, 0).applyQuaternion(restCharQuaternion).normalize();
    return {
      bone,
      restQuaternion: bone.quaternion.clone(),
      restRotation: bone.rotation.clone(),
      restCharQuaternion,
      invRestCharQuaternion,
      restDirY,
    };
  };

  const skeleton: SheruSkeletonMap = {
    hips: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.hips)),
    spine: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.spine)),
    chest: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.chest)),
    head: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.head)),
    leftUpperArm: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.leftUpperArm)),
    leftForeArm: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.leftForeArm)),
    rightUpperArm: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.rightUpperArm)),
    rightForeArm: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.rightForeArm)),
    leftThigh: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.leftThigh)),
    leftShin: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.leftShin)),
    rightThigh: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.rightThigh)),
    rightShin: makeRecord(findMatchingBone(allBones, BONE_PATTERNS.rightShin)),
  };

  if (logOnce && !hasLoggedSheruBones && boneNames.length > 0) {
    hasLoggedSheruBones = true;
    const mappedSummary = Object.fromEntries(
      SHERU_BONE_KEYS.map((k) => [k, skeleton[k]?.bone.name ?? null]),
    );
    console.log('[SheruGLB] Discovered skeleton bones:', boneNames);
    console.log('[SheruGLB] Mapped 12 fighting bones:', mappedSummary);
  }

  // Auto-detect T-pose (arms horizontal in bind pose, restDirY.y > -0.5) vs downward A/I-pose
  let tPoseArmDropRad = 0;
  const armSample = skeleton.leftUpperArm ?? skeleton.rightUpperArm;
  if (armSample) {
    const downDot = -armSample.restDirY.y; // 1.0 = straight down, 0.0 = horizontal T-pose
    if (downDot < 0.7) {
      tPoseArmDropRad = Math.acos(THREE.MathUtils.clamp(downDot, -1, 1));
    }
  }

  const handLeftBone = findMatchingBone(allBones, {
    include: [/^hand[._-]?l$/i, /^(?:mixamorig:?)?lefthand$/i, /left.*hand/i],
  });
  const handRightBone = findMatchingBone(allBones, {
    include: [/^hand[._-]?r$/i, /^(?:mixamorig:?)?righthand$/i, /right.*hand/i],
  });
  const footLeftBone = findMatchingBone(allBones, {
    include: [/^foot[._-]?l$/i, /^(?:mixamorig:?)?leftfoot$/i, /left.*foot/i],
  });
  const footRightBone = findMatchingBone(allBones, {
    include: [/^foot[._-]?r$/i, /^(?:mixamorig:?)?rightfoot$/i, /right.*foot/i],
  });

  return {
    boneNames,
    skeleton,
    tPoseArmDropRad,
    handLeftBone,
    handRightBone,
    footLeftBone,
    footRightBone,
  };
}

/**
 * Applies a character-space Euler rotation `(x, y, z)` smoothly onto a rigged bone
 * relative to its exact captured rest pose:
 *   qTarget = qRestLocal * inv(qRestChar) * qChar * qRestChar
 *
 * Character space convention (+X = character Left, +Y = Up, +Z = Forward toward opponent):
 * - For downward limbs (`upperArm`, `foreArm`, `thigh`, `shin`):
 *   - negative `x` swings FORWARD (`+Z`); positive `x` swings BACKWARD (`-Z`, e.g. knee bend)
 *   - `+z` rotates limb toward `+X` (left arm outward / right arm inward)
 * - For upward torso/head (`hips`, `spine`, `chest`, `head`):
 *   - positive `x` leans FORWARD (`+Z`); negative `x` leans BACKWARD (`-Z`)
 *   - `+y` twists right shoulder FORWARD (`+Z`); `-y` twists left shoulder FORWARD (`+Z`)
 */
export function applyCharacterSpaceEulerToBone(
  record: SheruBoneRecord,
  rx: number,
  ry: number,
  rz: number,
): void {
  _tmpEuler.set(rx, ry, rz, 'YXZ');
  _qChar.setFromEuler(_tmpEuler);
  _qLocalDelta
    .copy(record.invRestCharQuaternion)
    .multiply(_qChar)
    .multiply(record.restCharQuaternion);
  _qTarget.copy(record.restQuaternion).multiply(_qLocalDelta);
  record.bone.quaternion.copy(_qTarget);
}

function createZeroBonePoseMap(): Record<SheruBoneKey, BoneEulerTarget> {
  return {
    hips: { x: 0, y: 0, z: 0 },
    spine: { x: 0, y: 0, z: 0 },
    chest: { x: 0, y: 0, z: 0 },
    head: { x: 0, y: 0, z: 0 },
    leftUpperArm: { x: 0, y: 0, z: 0 },
    leftForeArm: { x: 0, y: 0, z: 0 },
    rightUpperArm: { x: 0, y: 0, z: 0 },
    rightForeArm: { x: 0, y: 0, z: 0 },
    leftThigh: { x: 0, y: 0, z: 0 },
    leftShin: { x: 0, y: 0, z: 0 },
    rightThigh: { x: 0, y: 0, z: 0 },
    rightShin: { x: 0, y: 0, z: 0 },
  };
}

function setBoneTarget(
  bones: Record<SheruBoneKey, BoneEulerTarget>,
  key: SheruBoneKey,
  x: number,
  y: number,
  z: number,
): void {
  const b = bones[key];
  b.x = x;
  b.y = y;
  b.z = z;
}

/**
 * Computes full-body fighting skeleton bone targets (hands, forearms, thighs, shins,
 * spine, chest, head, hips) + root motion & emissive feedback for every combat state.
 *
 * All arm/leg rotations are authored in clean character space relative to the rig's
 * captured rest pose, bringing Sheru into an unmistakable boxer's fighting guard and
 * giving him expressive martial-arts motion across Idle, Walk, Punch, Kick, Super,
 * Hit React, Jump, Block, Crouch, and KO.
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
  hasDedicatedMixerClip: boolean,
  elapsed: number,
  koProgress: number,
  tPoseArmDropRad = 0,
): SheruProceduralRigPose {
  const bones = createZeroBonePoseMap();

  const pose: SheruProceduralRigPose = {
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
    bones,
    blendRate: 16,
    koFallProgress: koProgress,
  };

  const progress =
    state.actionDuration > 0
      ? Math.min(1, Math.max(0, state.actionTimer / state.actionDuration))
      : 0;

  // Hit-flash & wake-up shimmer (works across both mixer and procedural states)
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

  // If a dedicated combat clip is driving the skeleton via AnimationMixer, keep root clean
  if (hasDedicatedMixerClip) {
    if (state.action === 'super' || state.action === 'special') {
      pose.emissiveMode = 'super_gold';
      pose.emissiveIntensity = 0.45 + Math.abs(Math.sin(elapsed * 14)) * 0.3;
    }
    return pose;
  }

  // T-pose compensation (0 for downward-arm rigs like sheru.glb; lowers arms cleanly for Mixamo T-pose)
  const dropL = -tPoseArmDropRad;
  const dropR = tPoseArmDropRad;

  // Base Boxer's Fighting Guard pose (used for idle and as smooth return base for attacks)
  const breathe = Math.sin(elapsed * 3.8 + state.slot * 1.4);
  const guardBounce = Math.sin(elapsed * 7.6 + state.slot * 1.4);

  const applyBoxerGuard = () => {
    pose.posY = -0.04 + guardBounce * 0.014;
    setBoneTarget(bones, 'hips', 0.04, -0.16, 0);
    setBoneTarget(bones, 'spine', 0.12 + breathe * 0.035, -0.14, 0);
    setBoneTarget(bones, 'chest', 0.05 + breathe * 0.025, -0.08, 0);
    setBoneTarget(bones, 'head', -0.06 - breathe * 0.02, 0.34, 0);

    // Lead (left) & rear (right) upper arms angled forward/down, forearms bent up to chin/chest guard!
    setBoneTarget(bones, 'leftUpperArm', -0.78 + breathe * 0.05, 0.12, 0.28 + dropL);
    setBoneTarget(bones, 'leftForeArm', -1.42 + breathe * 0.06, 0, -0.34);
    setBoneTarget(bones, 'rightUpperArm', -0.62 - breathe * 0.04, -0.12, -0.26 + dropR);
    setBoneTarget(bones, 'rightForeArm', -1.56 - breathe * 0.05, 0, 0.36);

    // Athletic slight knee bend fighting stance
    setBoneTarget(bones, 'leftThigh', -0.32, 0.06, 0.06);
    setBoneTarget(bones, 'leftShin', 0.44, 0, 0);
    setBoneTarget(bones, 'rightThigh', 0.22, -0.08, -0.06);
    setBoneTarget(bones, 'rightShin', 0.36, 0, 0);
  };

  applyBoxerGuard();

  switch (state.action) {
    case 'idle': {
      pose.blendRate = 12;
      break;
    }

    case 'crouch': {
      pose.blendRate = 18;
      pose.posY = -0.22;
      setBoneTarget(bones, 'hips', 0.14, -0.18, 0);
      setBoneTarget(bones, 'spine', 0.28, -0.12, 0);
      setBoneTarget(bones, 'head', -0.18, 0.26, 0);
      setBoneTarget(bones, 'leftUpperArm', -0.88, 0.15, 0.22 + dropL);
      setBoneTarget(bones, 'leftForeArm', -1.55, 0, -0.38);
      setBoneTarget(bones, 'rightUpperArm', -0.76, -0.15, -0.22 + dropR);
      setBoneTarget(bones, 'rightForeArm', -1.62, 0, 0.38);
      setBoneTarget(bones, 'leftThigh', -0.82, 0.08, 0.1);
      setBoneTarget(bones, 'leftShin', 1.24, 0, 0);
      setBoneTarget(bones, 'rightThigh', -0.58, -0.08, -0.1);
      setBoneTarget(bones, 'rightShin', 1.18, 0, 0);
      break;
    }

    case 'block': {
      pose.blendRate = 22;
      pose.posY = -0.09;
      pose.posZ = -0.08;
      setBoneTarget(bones, 'spine', 0.16, -0.08, 0);
      setBoneTarget(bones, 'chest', 0.08, 0, 0);
      setBoneTarget(bones, 'head', 0.08, 0.12, 0);
      // Tight high boxing shell guarding face
      setBoneTarget(bones, 'leftUpperArm', -1.18, 0.24, 0.14 + dropL);
      setBoneTarget(bones, 'leftForeArm', -1.68, 0, -0.46);
      setBoneTarget(bones, 'rightUpperArm', -1.18, -0.24, -0.14 + dropR);
      setBoneTarget(bones, 'rightForeArm', -1.68, 0, 0.46);
      setBoneTarget(bones, 'leftThigh', -0.42, 0.05, 0.08);
      setBoneTarget(bones, 'leftShin', 0.58, 0, 0);
      setBoneTarget(bones, 'rightThigh', 0.28, -0.05, -0.08);
      setBoneTarget(bones, 'rightShin', 0.46, 0, 0);
      break;
    }

    case 'walk': {
      // Smooth alternating leg stride (thighs & bent knees) + opposite arm swing + forward lean
      pose.blendRate = 16;
      const phase = elapsed * 9.8 + state.slot * 1.1;
      const stride = Math.sin(phase);
      const liftL = Math.max(0, -stride);
      const liftR = Math.max(0, stride);

      pose.posY = -0.03 + Math.abs(Math.cos(phase)) * 0.085;
      pose.rotX = 0.06;

      setBoneTarget(bones, 'hips', 0.06, -stride * 0.16, Math.cos(phase) * 0.04);
      setBoneTarget(bones, 'spine', 0.18, stride * 0.14, -Math.cos(phase) * 0.03);
      setBoneTarget(bones, 'chest', 0.06, stride * 0.12, 0);
      setBoneTarget(bones, 'head', -0.1, -stride * 0.08, 0);

      // Alternating thigh swing + anatomical backward knee flexion on swing phase
      setBoneTarget(bones, 'leftThigh', -0.12 + stride * 0.68, 0, 0.05);
      setBoneTarget(bones, 'leftShin', 0.18 + liftL * 0.78, 0, 0);
      setBoneTarget(bones, 'rightThigh', -0.12 - stride * 0.68, 0, -0.05);
      setBoneTarget(bones, 'rightShin', 0.18 + liftR * 0.78, 0, 0);

      // Opposite fighter arm swing (arms stay bent & active, never hanging stiffly)
      setBoneTarget(bones, 'leftUpperArm', -0.68 - stride * 0.52, 0.06, 0.24 + dropL);
      setBoneTarget(bones, 'leftForeArm', -1.24 - Math.max(0, stride) * 0.25, 0, -0.22);
      setBoneTarget(bones, 'rightUpperArm', -0.68 + stride * 0.52, -0.06, -0.24 + dropR);
      setBoneTarget(bones, 'rightForeArm', -1.24 - Math.max(0, -stride) * 0.25, 0, 0.22);
      break;
    }

    case 'punch':
    case 'grab':
    case 'grab_hold': {
      // Alternate snappy jab / cross: extend punching upperArm + foreArm straight forward,
      // twist spine into the punch, pull opposite hand tight to guard, then smoothly return!
      pose.blendRate = 28;
      let thrust = 0;
      if (state.action === 'grab_hold') {
        thrust = 0.85;
      } else if (progress < 0.28) {
        const u = progress / 0.28;
        thrust = u * u * (3 - 2 * u);
      } else if (progress < 0.56) {
        thrust = 1;
      } else {
        const u = (progress - 0.56) / 0.44;
        thrust = 1 - u * u;
      }

      const isLeftJab = state.comboStep % 2 === 1;
      const isDoubleGrab = state.action === 'grab' || state.action === 'grab_hold';

      pose.posZ = 0.34 * thrust;
      pose.posY = -0.05;

      if (isDoubleGrab) {
        setBoneTarget(bones, 'spine', 0.22 * thrust + 0.08, 0, 0);
        setBoneTarget(bones, 'chest', 0.1 * thrust, 0, 0);
        setBoneTarget(bones, 'head', -0.1 * thrust, 0, 0);
        setBoneTarget(bones, 'leftUpperArm', THREE.MathUtils.lerp(-0.78, -1.52, thrust), 0.16, THREE.MathUtils.lerp(0.28, 0.12, thrust) + dropL);
        setBoneTarget(bones, 'leftForeArm', THREE.MathUtils.lerp(-1.42, -0.35, thrust), 0, -0.18);
        setBoneTarget(bones, 'rightUpperArm', THREE.MathUtils.lerp(-0.62, -1.52, thrust), -0.16, THREE.MathUtils.lerp(-0.26, -0.12, thrust) + dropR);
        setBoneTarget(bones, 'rightForeArm', THREE.MathUtils.lerp(-1.56, -0.35, thrust), 0, 0.18);
      } else if (isLeftJab) {
        // Left Jab: twist spine right (-Y) to thrust left shoulder forward, extend left arm fully
        setBoneTarget(bones, 'hips', 0.06, THREE.MathUtils.lerp(-0.16, -0.34, thrust), 0);
        setBoneTarget(bones, 'spine', THREE.MathUtils.lerp(0.12, 0.22, thrust), THREE.MathUtils.lerp(-0.14, -0.52, thrust), 0);
        setBoneTarget(bones, 'chest', 0.06, THREE.MathUtils.lerp(-0.08, -0.34, thrust), 0);
        setBoneTarget(bones, 'head', -0.06, THREE.MathUtils.lerp(0.34, 0.72, thrust), 0);

        setBoneTarget(bones, 'leftUpperArm', THREE.MathUtils.lerp(-0.78, -1.62, thrust), 0.08, THREE.MathUtils.lerp(0.28, 0.06, thrust) + dropL);
        setBoneTarget(bones, 'leftForeArm', THREE.MathUtils.lerp(-1.42, -0.05, thrust), 0, THREE.MathUtils.lerp(-0.34, -0.04, thrust));
        // Opposite hand pulled tight to jaw guard
        setBoneTarget(bones, 'rightUpperArm', THREE.MathUtils.lerp(-0.62, -0.42, thrust), -0.15, -0.24 + dropR);
        setBoneTarget(bones, 'rightForeArm', THREE.MathUtils.lerp(-1.56, -1.82, thrust), 0, 0.42);
      } else {
        // Right Cross: twist spine left (+Y) to drive right shoulder forward, extend right arm fully
        setBoneTarget(bones, 'hips', 0.06, THREE.MathUtils.lerp(-0.16, 0.34, thrust), 0);
        setBoneTarget(bones, 'spine', THREE.MathUtils.lerp(0.12, 0.24, thrust), THREE.MathUtils.lerp(-0.14, 0.56, thrust), 0);
        setBoneTarget(bones, 'chest', 0.06, THREE.MathUtils.lerp(-0.08, 0.36, thrust), 0);
        setBoneTarget(bones, 'head', -0.06, THREE.MathUtils.lerp(0.34, -0.64, thrust), 0);

        setBoneTarget(bones, 'rightUpperArm', THREE.MathUtils.lerp(-0.62, -1.64, thrust), -0.08, THREE.MathUtils.lerp(-0.26, -0.06, thrust) + dropR);
        setBoneTarget(bones, 'rightForeArm', THREE.MathUtils.lerp(-1.56, -0.05, thrust), 0, THREE.MathUtils.lerp(0.36, 0.04, thrust));
        // Opposite hand pulled tight to guard
        setBoneTarget(bones, 'leftUpperArm', THREE.MathUtils.lerp(-0.78, -0.45, thrust), 0.15, 0.24 + dropL);
        setBoneTarget(bones, 'leftForeArm', THREE.MathUtils.lerp(-1.42, -1.82, thrust), 0, -0.42);
      }

      // Planted wide punching stance legs
      setBoneTarget(bones, 'leftThigh', -0.46 * thrust - 0.28 * (1 - thrust), 0.06, 0.08);
      setBoneTarget(bones, 'leftShin', 0.56, 0, 0);
      setBoneTarget(bones, 'rightThigh', 0.36 * thrust + 0.2 * (1 - thrust), -0.08, -0.08);
      setBoneTarget(bones, 'rightShin', 0.42, 0, 0);
      break;
    }

    case 'kick':
    case 'sweep': {
      // Heavy Kick: lean spine back for balance, chamber knee -> snap rightThigh high forward &
      // rightShin straight out into a powerful front/roundhouse kick, raise arms for balance!
      pose.blendRate = 26;
      const isSweep = state.action === 'sweep';

      // Chamber (0..0.24), Full Snap Extension (0.24..0.58), Smooth Retract (0.58..1.0)
      let lift = 0;
      let snap = 0;
      if (progress < 0.24) {
        const u = progress / 0.24;
        lift = u * u * (3 - 2 * u);
        snap = 0;
      } else if (progress < 0.58) {
        const u = Math.min(1, (progress - 0.24) / 0.16);
        lift = 1;
        snap = u * u * (3 - 2 * u);
      } else {
        const u = (progress - 0.58) / 0.42;
        lift = 1 - u * u;
        snap = Math.max(0, 1 - u * 1.6);
      }

      pose.posZ = (isSweep ? 0.28 : 0.22) * lift;
      pose.posY = isSweep ? -0.26 * lift : -0.02 * lift;

      if (isSweep) {
        // Low spinning leg sweep
        setBoneTarget(bones, 'hips', 0.16 * lift, 0.36 * lift, 0);
        setBoneTarget(bones, 'spine', 0.34 * lift, 0.42 * lift, -0.14 * lift);
        setBoneTarget(bones, 'head', -0.22 * lift, -0.52 * lift, 0);
        setBoneTarget(bones, 'leftThigh', -0.88 * lift - 0.24 * (1 - lift), 0, 0.12);
        setBoneTarget(bones, 'leftShin', 1.32 * lift + 0.36 * (1 - lift), 0, 0);
        setBoneTarget(bones, 'rightThigh', THREE.MathUtils.lerp(0.22, -1.02, lift), -0.32 * snap, -0.26 * lift);
        setBoneTarget(bones, 'rightShin', THREE.MathUtils.lerp(0.36, 0.06, snap), 0, 0);
        setBoneTarget(bones, 'leftUpperArm', -0.45, 0, 0.82 * lift + 0.28 * (1 - lift) + dropL);
        setBoneTarget(bones, 'leftForeArm', -0.85, 0, -0.2);
        setBoneTarget(bones, 'rightUpperArm', -0.35, 0, -0.82 * lift - 0.26 * (1 - lift) + dropR);
        setBoneTarget(bones, 'rightForeArm', -0.85, 0, 0.2);
      } else {
        // High martial-arts front / roundhouse kick
        setBoneTarget(bones, 'hips', -0.14 * lift, 0.26 * lift, 0.12 * lift);
        setBoneTarget(bones, 'spine', THREE.MathUtils.lerp(0.12, -0.32, lift), 0.28 * lift, -0.14 * lift);
        setBoneTarget(bones, 'chest', -0.12 * lift, 0.18 * lift, 0);
        setBoneTarget(bones, 'head', 0.18 * lift, -0.38 * lift, 0);

        // Standing left leg braced solidly
        setBoneTarget(bones, 'leftThigh', THREE.MathUtils.lerp(-0.32, 0.1, lift), 0.12 * lift, 0.06);
        setBoneTarget(bones, 'leftShin', THREE.MathUtils.lerp(0.44, 0.14, lift), 0, 0);

        // Kicking right leg: thigh swings HIGH forward (-1.62 rad), shin chambers (+1.35) then SNAPS straight (+0.04)!
        const chamberShin = THREE.MathUtils.lerp(0.36, 1.38, lift);
        const kickedShin = THREE.MathUtils.lerp(chamberShin, 0.04, snap);
        setBoneTarget(bones, 'rightThigh', THREE.MathUtils.lerp(0.22, -1.62, lift), -0.14 * snap, -0.16 * lift);
        setBoneTarget(bones, 'rightShin', kickedShin, 0, 0);

        // Arms flared out & raised for crisp martial-arts balance
        setBoneTarget(bones, 'leftUpperArm', THREE.MathUtils.lerp(-0.78, -0.92, lift), 0, THREE.MathUtils.lerp(0.28, 0.78, lift) + dropL);
        setBoneTarget(bones, 'leftForeArm', THREE.MathUtils.lerp(-1.42, -1.05, lift), 0, -0.2);
        setBoneTarget(bones, 'rightUpperArm', THREE.MathUtils.lerp(-0.62, -0.28, lift), 0, THREE.MathUtils.lerp(-0.26, -0.84, lift) + dropR);
        setBoneTarget(bones, 'rightForeArm', THREE.MathUtils.lerp(-1.56, -0.92, lift), 0, 0.2);
      }
      break;
    }

    case 'special':
    case 'super': {
      // Dramatic wind-up (crouched thighs/knees, arms pulled back & wide, chest tilted back + golden aura)
      // followed by explosive double-arm forward slam/roar thrust & combo flurry!
      pose.blendRate = 26;
      pose.emissiveMode = 'super_gold';

      const applyPowerWindup = (c: number) => {
        const pulse = Math.sin(elapsed * 22) * 0.04 * c;
        pose.posY = -0.2 * c;
        pose.posZ = -0.14 * c;
        pose.scaleX = 1 + 0.06 * c + pulse;
        pose.scaleY = 1 - 0.04 * c + pulse;
        pose.scaleZ = 1 + 0.06 * c + pulse;
        pose.emissiveIntensity = 0.55 + Math.abs(Math.sin(elapsed * 18)) * 0.5;

        setBoneTarget(bones, 'hips', 0.14 * c, 0, 0);
        setBoneTarget(bones, 'spine', -0.2 * c, 0, 0);
        setBoneTarget(bones, 'chest', -0.28 * c, 0, 0);
        setBoneTarget(bones, 'head', -0.26 * c, 0, 0);

        // Both arms pulled wide & back in dramatic roar/charge windup
        setBoneTarget(bones, 'leftUpperArm', 0.42 * c - 0.4 * (1 - c), -0.2 * c, 1.05 * c + dropL);
        setBoneTarget(bones, 'leftForeArm', -1.08, 0, -0.18);
        setBoneTarget(bones, 'rightUpperArm', 0.42 * c - 0.4 * (1 - c), 0.2 * c, -1.05 * c + dropR);
        setBoneTarget(bones, 'rightForeArm', -1.08, 0, 0.18);

        // Deep power crouch thighs & knees
        setBoneTarget(bones, 'leftThigh', -0.74 * c - 0.2 * (1 - c), 0.15 * c, 0.18 * c);
        setBoneTarget(bones, 'leftShin', 1.12 * c + 0.3 * (1 - c), 0, 0);
        setBoneTarget(bones, 'rightThigh', -0.74 * c - 0.2 * (1 - c), -0.15 * c, -0.18 * c);
        setBoneTarget(bones, 'rightShin', 1.12 * c + 0.3 * (1 - c), 0, 0);
      };

      const applyDoubleSlamThrust = (b: number) => {
        const sc = 1 + 0.1 * b;
        pose.posY = 0.04 * b;
        pose.posZ = 0.52 * b;
        pose.scaleX = sc;
        pose.scaleY = sc;
        pose.scaleZ = sc;
        pose.emissiveIntensity = 0.92 * b + 0.35;

        setBoneTarget(bones, 'hips', 0.12 * b, 0, 0);
        setBoneTarget(bones, 'spine', 0.34 * b, 0, 0);
        setBoneTarget(bones, 'chest', 0.18 * b, 0, 0);
        setBoneTarget(bones, 'head', -0.18 * b, 0, 0);

        // Explosive double-arm straight-forward power slam thrust!
        setBoneTarget(bones, 'leftUpperArm', -1.64 * b - 0.5 * (1 - b), 0.18 * b, 0.16 + dropL);
        setBoneTarget(bones, 'leftForeArm', -0.08 * b - 1.0 * (1 - b), 0, -0.1);
        setBoneTarget(bones, 'rightUpperArm', -1.64 * b - 0.5 * (1 - b), -0.18 * b, -0.16 + dropR);
        setBoneTarget(bones, 'rightForeArm', -0.08 * b - 1.0 * (1 - b), 0, 0.1);

        // Explosive forward lunge stance
        setBoneTarget(bones, 'leftThigh', -0.62 * b, 0.06, 0.1);
        setBoneTarget(bones, 'leftShin', 0.72 * b, 0, 0);
        setBoneTarget(bones, 'rightThigh', 0.54 * b, -0.06, -0.1);
        setBoneTarget(bones, 'rightShin', 0.24 * b, 0, 0);
      };

      if (state.action === 'super') {
        const t = state.actionTimer;
        if (t < 1.0) {
          applyPowerWindup(Math.min(1, t / 0.55));
        } else if (t < 3.0) {
          // Phase 2: Rapid full-arm alternating boxing flurry!
          pose.blendRate = 36;
          const osc = Math.sin((t - 1.0) * 32);
          const rPunch = Math.max(0, osc);
          const lPunch = Math.max(0, -osc);
          pose.posZ = 0.34 + Math.abs(osc) * 0.18;
          pose.posY = -0.06;
          pose.emissiveIntensity = 0.72 + Math.abs(osc) * 0.35;

          setBoneTarget(bones, 'spine', 0.22, osc * 0.55, 0);
          setBoneTarget(bones, 'chest', 0.1, osc * 0.35, 0);
          setBoneTarget(bones, 'head', -0.1, -osc * 0.45, 0);
          setBoneTarget(bones, 'rightUpperArm', THREE.MathUtils.lerp(-0.45, -1.68, rPunch), 0, -0.16 + dropR);
          setBoneTarget(bones, 'rightForeArm', THREE.MathUtils.lerp(-1.65, -0.04, rPunch), 0, 0.16);
          setBoneTarget(bones, 'leftUpperArm', THREE.MathUtils.lerp(-0.45, -1.68, lPunch), 0, 0.16 + dropL);
          setBoneTarget(bones, 'leftForeArm', THREE.MathUtils.lerp(-1.65, -0.04, lPunch), 0, -0.16);
          setBoneTarget(bones, 'leftThigh', -0.46, 0.08, 0.1);
          setBoneTarget(bones, 'leftShin', 0.58, 0, 0);
          setBoneTarget(bones, 'rightThigh', 0.34, -0.08, -0.1);
          setBoneTarget(bones, 'rightShin', 0.42, 0, 0);
        } else if (t < 4.05) {
          // Phase 3: Dramatic windup -> explosive double-arm slam thrust
          if (t < 3.42) {
            applyPowerWindup((t - 3.0) / 0.42);
          } else {
            applyDoubleSlamThrust(Math.min(1, (t - 3.42) / 0.26));
          }
        } else if (t < 5.5) {
          // Phase 4a: Power high kick + haymaker slap
          const kickWave = Math.max(0, Math.sin(((t - 4.05) / 0.72) * Math.PI));
          pose.posZ = 0.24;
          pose.emissiveIntensity = 0.75;
          setBoneTarget(bones, 'spine', -0.28 * kickWave, 0.32 * kickWave, 0);
          setBoneTarget(bones, 'rightThigh', -1.55 * kickWave, 0, -0.12);
          setBoneTarget(bones, 'rightShin', 0.12, 0, 0);
          setBoneTarget(bones, 'leftThigh', 0.12, 0, 0.06);
          setBoneTarget(bones, 'leftShin', 0.2, 0, 0);
          setBoneTarget(bones, 'rightUpperArm', -1.55 * (1 - kickWave) - 0.4 * kickWave, 0, -0.55 + dropR);
          setBoneTarget(bones, 'rightForeArm', -0.25, 0, 0.12);
          setBoneTarget(bones, 'leftUpperArm', -0.75, 0, 0.65 + dropL);
          setBoneTarget(bones, 'leftForeArm', -1.15, 0, -0.2);
        } else {
          // Phase 4b: Heroic skyward snap finisher
          const snapped = t >= 6.15;
          const burst = snapped ? Math.exp(-(t - 6.15) * 5.0) : 0;
          const sc = 1.04 + burst * 0.12;
          pose.scaleX = sc;
          pose.scaleY = sc;
          pose.scaleZ = sc;
          pose.emissiveIntensity = snapped ? 0.95 * burst + 0.45 : 0.62;
          setBoneTarget(bones, 'spine', -0.14, snapped ? -0.22 : 0.14, 0);
          setBoneTarget(bones, 'head', -0.06, snapped ? 0.2 : -0.1, 0);
          setBoneTarget(bones, 'rightUpperArm', -2.55 + burst * 0.3, 0, -0.32 + dropR);
          setBoneTarget(bones, 'rightForeArm', snapped ? -0.55 : -0.2, 0, 0.18);
          setBoneTarget(bones, 'leftUpperArm', -0.45, 0, 0.42 + dropL);
          setBoneTarget(bones, 'leftForeArm', -1.45, 0, -0.3);
        }
      } else {
        // Paisa Flex Special: windup crouch -> explosive double-arm forward burst!
        if (progress < 0.3) {
          applyPowerWindup(progress / 0.3);
        } else {
          const burst = Math.sin(Math.min(1, (progress - 0.3) / 0.7) * Math.PI);
          applyDoubleSlamThrust(burst);
        }
      }
      break;
    }

    case 'hit':
    case 'grabbed': {
      // Snap spine & head backward, fling both arms slightly outward, vivid red emissive flash!
      pose.blendRate = 30;
      const recoil = Math.sin(Math.min(1, progress) * Math.PI);
      const amt = state.action === 'grabbed' ? 0.85 : Math.max(0.42, recoil);

      pose.posZ = -0.2 * amt;
      pose.rotZ = Math.sin(elapsed * 32) * 0.05 * amt;
      pose.emissiveMode = 'hit_red';
      pose.emissiveIntensity = Math.max(pose.emissiveIntensity, 0.82 * amt);

      setBoneTarget(bones, 'hips', -0.1 * amt, 0, 0);
      setBoneTarget(bones, 'spine', -0.38 * amt, 0.14 * amt, 0);
      setBoneTarget(bones, 'chest', -0.24 * amt, 0, 0);
      setBoneTarget(bones, 'head', -0.42 * amt, 0, Math.sin(elapsed * 28) * 0.12 * amt);

      // Fling both arms outward & slightly back/up in recoil
      setBoneTarget(bones, 'leftUpperArm', -0.48 * amt, -0.25 * amt, 0.92 * amt + dropL);
      setBoneTarget(bones, 'leftForeArm', -0.55 * amt, 0, -0.15);
      setBoneTarget(bones, 'rightUpperArm', -0.48 * amt, 0.25 * amt, -0.92 * amt + dropR);
      setBoneTarget(bones, 'rightForeArm', -0.55 * amt, 0, 0.15);

      // Staggered knees
      setBoneTarget(bones, 'leftThigh', -0.22 * amt, 0, 0.1);
      setBoneTarget(bones, 'leftShin', 0.42 * amt, 0, 0);
      setBoneTarget(bones, 'rightThigh', 0.18 * amt, 0, -0.1);
      setBoneTarget(bones, 'rightShin', 0.34 * amt, 0, 0);
      break;
    }

    case 'jump': {
      // Athletic airborne tuck: knees tucked cleanly, guard arms lifted, slight upward stretch
      pose.blendRate = 18;
      const rising = state.vy > 0;
      const stretch = rising ? 0.07 * Math.min(1, state.vy / 9) : -0.03;
      pose.scaleY = 1 + stretch;
      pose.scaleX = 1 - stretch * 0.4;
      pose.scaleZ = 1 - stretch * 0.4;

      setBoneTarget(bones, 'spine', rising ? 0.18 : 0.08, -0.1, 0);
      setBoneTarget(bones, 'head', rising ? -0.12 : 0.12, 0.18, 0);
      setBoneTarget(bones, 'leftUpperArm', rising ? -1.18 : -0.82, 0.1, 0.48 + dropL);
      setBoneTarget(bones, 'leftForeArm', -1.48, 0, -0.28);
      setBoneTarget(bones, 'rightUpperArm', rising ? -1.05 : -0.72, -0.1, -0.48 + dropR);
      setBoneTarget(bones, 'rightForeArm', -1.52, 0, 0.28);
      // Tucked airborne martial-arts legs
      setBoneTarget(bones, 'leftThigh', rising ? -1.05 : -0.52, 0, 0.08);
      setBoneTarget(bones, 'leftShin', rising ? 1.52 : 0.85, 0, 0);
      setBoneTarget(bones, 'rightThigh', rising ? -0.68 : -0.28, 0, -0.08);
      setBoneTarget(bones, 'rightShin', rising ? 1.25 : 0.56, 0, 0);
      break;
    }

    case 'ko':
    case 'knockdown': {
      // Smoothly fall 90° backward onto floor (y = 0) with relaxed splayed limbs and stay flat!
      pose.blendRate = 14;
      const eased = 1 - Math.pow(1 - Math.min(1, Math.max(0, koProgress)), 3);
      pose.rotX = -(Math.PI / 2) * eased;
      pose.posY = 0.24 * eased;
      pose.posZ = -0.28 * eased;
      pose.koFallProgress = eased;

      setBoneTarget(bones, 'hips', 0, 0, 0);
      setBoneTarget(bones, 'spine', -0.08 * eased, 0, 0);
      setBoneTarget(bones, 'chest', -0.05 * eased, 0, 0);
      setBoneTarget(bones, 'head', -0.14 * eased, 0.22 * eased, 0.18 * eased);

      // Relaxed limbs splayed outward on the floor
      setBoneTarget(bones, 'leftUpperArm', -0.12 * eased, 0, 0.62 * eased + dropL);
      setBoneTarget(bones, 'leftForeArm', -0.26 * eased, 0, 0.1 * eased);
      setBoneTarget(bones, 'rightUpperArm', -0.18 * eased, 0, -0.58 * eased + dropR);
      setBoneTarget(bones, 'rightForeArm', -0.22 * eased, 0, -0.1 * eased);
      setBoneTarget(bones, 'leftThigh', -0.08 * eased, 0.12 * eased, 0.16 * eased);
      setBoneTarget(bones, 'leftShin', 0.22 * eased, 0, 0);
      setBoneTarget(bones, 'rightThigh', -0.05 * eased, -0.1 * eased, -0.14 * eased);
      setBoneTarget(bones, 'rightShin', 0.16 * eased, 0, 0);
      break;
    }

    case 'getup': {
      pose.blendRate = 14;
      const rise = 1 - Math.min(1, progress);
      pose.rotX = -(Math.PI * 0.45) * rise;
      pose.posY = 0.16 * rise;
      setBoneTarget(bones, 'spine', 0.28 * rise + 0.12 * (1 - rise), 0, 0);
      setBoneTarget(bones, 'leftThigh', -0.55 * rise - 0.32 * (1 - rise), 0, 0.08);
      setBoneTarget(bones, 'leftShin', 0.85 * rise + 0.44 * (1 - rise), 0, 0);
      setBoneTarget(bones, 'rightThigh', -0.35 * rise + 0.22 * (1 - rise), 0, -0.08);
      setBoneTarget(bones, 'rightShin', 0.72 * rise + 0.36 * (1 - rise), 0, 0);
      break;
    }

    case 'victory': {
      pose.blendRate = 12;
      const pump = Math.sin(elapsed * 5.6);
      pose.posY = Math.abs(pump) * 0.1;
      setBoneTarget(bones, 'spine', -0.1, Math.sin(elapsed * 2.8) * 0.14, 0);
      setBoneTarget(bones, 'head', -0.06, 0, Math.sin(elapsed * 5.6) * 0.08);
      setBoneTarget(bones, 'rightUpperArm', -2.45 + pump * 0.25, 0, -0.32 + dropR);
      setBoneTarget(bones, 'rightForeArm', -0.38 + pump * 0.12, 0, 0.16);
      setBoneTarget(bones, 'leftUpperArm', -0.45, 0, 0.42 + dropL);
      setBoneTarget(bones, 'leftForeArm', -1.35, 0, -0.25);
      setBoneTarget(bones, 'leftThigh', -0.18, 0, 0.08);
      setBoneTarget(bones, 'leftShin', 0.24, 0, 0);
      setBoneTarget(bones, 'rightThigh', 0.14, 0, -0.08);
      setBoneTarget(bones, 'rightShin', 0.2, 0, 0);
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
  readonly skeleton: SheruSkeletonMap | null;
  readonly boneNames: readonly string[];
  readonly activeState: SheruAnimState;
  readonly usingProceduralBones: boolean;
  readonly handLeftBone: THREE.Object3D | null;
  readonly handRightBone: THREE.Object3D | null;
  readonly footLeftBone: THREE.Object3D | null;
  readonly footRightBone: THREE.Object3D | null;
  update: (state: FighterState, elapsed: number, dt: number) => void;
  dispose: (forceDisposeCache?: boolean) => void;
}

/**
 * Instantiates a live `SheruGlbController` from a loaded template (`scene` + `animations`).
 * Captures every bone's exact rest pose BEFORE any mixer playback, drives all fighting
 * states smoothly via Procedural Skeleton Bone Animation (pausing AnimationMixer so it
 * NEVER overrides bone rotations), and uses AnimationMixer cleanly for dedicated clips.
 */
export function createSheruGlbControllerFromTemplate(
  template: SheruGlbTemplate,
  options: {
    ownsTemplateResources?: boolean;
    targetHeight?: number;
    facingYOffset?: number;
    logBones?: boolean;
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

  // Capture all THREE.Bone nodes and exact bind/rest pose BEFORE any AnimationMixer runs!
  const {
    boneNames,
    skeleton,
    tPoseArmDropRad,
    handLeftBone,
    handRightBone,
    footLeftBone,
    footRightBone,
  } = collectAndMapSheruSkeleton(wrapper, options.logBones ?? true);

  const motionGroup = new THREE.Group();
  motionGroup.name = 'sheru_glb_motion_group';
  motionGroup.rotation.order = 'YXZ';
  motionGroup.add(wrapper);

  const mixer = new THREE.AnimationMixer(clonedRoot);
  const clipMap = matchSheruAnimationClips(template.animations);

  const dedicatedActions: Record<SheruAnimState, THREE.AnimationAction | null> = {
    idle: null,
    walk: null,
    punch: null,
    kick: null,
    super: null,
    hit: null,
    jump: null,
    ko: null,
    victory: null,
  };

  const oneShotStates = new Set<SheruAnimState>(['punch', 'kick', 'super', 'hit', 'ko', 'jump']);

  (Object.keys(clipMap) as SheruAnimState[]).forEach((st) => {
    const clip = clipMap[st];
    if (!clip || !isDedicatedCombatClip(st, clip)) return;
    const act = mixer.clipAction(clip);
    if (oneShotStates.has(st)) {
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = st === 'ko';
    } else {
      act.setLoop(THREE.LoopRepeat, Infinity);
      act.clampWhenFinished = false;
    }
    dedicatedActions[st] = act;
  });

  // Smoothed per-bone character-space Euler angles (interpolated via THREE.MathUtils.lerp)
  const currentBoneEulers = createZeroBonePoseMap();

  // Initialize immediately into Boxer's Fighting Guard pose so Sheru NEVER renders in T-pose on Frame 0!
  const initialGuard = computeSheruFallbackMotion(
    {
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      hitFlashTimer: 0,
      invulnTimer: 0,
      y: 0,
      vy: 0,
      comboStep: 0,
      facing: 1,
      slot: 0,
    },
    Boolean(dedicatedActions.idle),
    0,
    0,
    tPoseArmDropRad,
  );

  let currentAction: THREE.AnimationAction | null = null;
  let activeState: SheruAnimState = 'idle';
  let usingProceduralBones = !dedicatedActions.idle;

  if (dedicatedActions.idle) {
    currentAction = dedicatedActions.idle;
    currentAction.reset().setEffectiveWeight(1).play();
    mixer.update(0.016);
  } else {
    for (const key of SHERU_BONE_KEYS) {
      const target = initialGuard.bones[key];
      currentBoneEulers[key].x = target.x;
      currentBoneEulers[key].y = target.y;
      currentBoneEulers[key].z = target.z;
      const rec = skeleton[key];
      if (rec) {
        applyCharacterSpaceEulerToBone(rec, target.x, target.y, target.z);
      }
    }
    motionGroup.position.set(initialGuard.posX, initialGuard.posY, initialGuard.posZ);
  }

  let lastFighterAction: FighterAction = 'idle';
  let lastActionTimer = 0;
  let koFallProgress = 0;
  let smoothPosX = initialGuard.posX;
  let smoothPosY = initialGuard.posY;
  let smoothPosZ = initialGuard.posZ;
  let smoothRotX = initialGuard.rotX;
  let smoothRotY = initialGuard.rotY;
  let smoothRotZ = initialGuard.rotZ;
  let smoothScaleX = initialGuard.scaleX;
  let smoothScaleY = initialGuard.scaleY;
  let smoothScaleZ = initialGuard.scaleZ;
  let disposed = false;

  const stopMixerForProcedural = () => {
    if (currentAction) {
      mixer.stopAllAction();
      currentAction = null;
    }
  };

  const transitionToDedicatedClip = (nextState: SheruAnimState, forceRestart: boolean) => {
    const targetAction = dedicatedActions[nextState];
    if (!targetAction) return;

    if (targetAction === currentAction && !forceRestart) {
      if (!targetAction.isRunning()) {
        targetAction.reset().play();
      }
      return;
    }

    targetAction.enabled = true;
    targetAction.reset();
    targetAction.setEffectiveTimeScale(1);
    targetAction.setEffectiveWeight(1);
    targetAction.play();

    if (currentAction && currentAction !== targetAction) {
      currentAction.crossFadeTo(targetAction, SHERU_CROSSFADE_DURATION, false);
    }
    currentAction = targetAction;
  };

  const update = (state: FighterState, elapsed: number, dt: number) => {
    if (disposed) return;

    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const desiredState = mapFighterActionToSheruState(state.action);
    const hasDedicatedClip = Boolean(dedicatedActions[desiredState]);

    // Detect re-triggered one-shot attacks (e.g. punch -> punch combo reset where actionTimer drops)
    const actionRestarted =
      state.action === lastFighterAction &&
      state.actionTimer < lastActionTimer - 0.02 &&
      oneShotStates.has(desiredState);

    activeState = desiredState;
    usingProceduralBones = !hasDedicatedClip;

    if (hasDedicatedClip) {
      transitionToDedicatedClip(desiredState, actionRestarted);
      mixer.update(safeDt);
    } else {
      // Pause/stop AnimationMixer during procedural states so it NEVER overrides our bone poses!
      stopMixerForProcedural();
    }

    // Track KO fall progress smoothly over ~0.42s and hold flat at 1.0 until recovery
    if (state.action === 'ko' || state.action === 'knockdown') {
      koFallProgress = Math.min(1, koFallProgress + safeDt * 2.6);
    } else {
      koFallProgress = Math.max(0, koFallProgress - safeDt * 4.5);
    }

    // Compute full-body procedural bone targets + root motion + emissive hit/super feedback
    const pose = computeSheruFallbackMotion(
      state,
      hasDedicatedClip,
      elapsed,
      koFallProgress,
      tPoseArmDropRad,
    );

    // Smoothly blend root motionGroup & all 12 skeleton bones via THREE.MathUtils.lerp
    const blendAlpha = 1 - Math.exp(-pose.blendRate * Math.max(safeDt, 0.008));

    smoothPosX = THREE.MathUtils.lerp(smoothPosX, pose.posX, blendAlpha);
    smoothPosY = THREE.MathUtils.lerp(smoothPosY, pose.posY, blendAlpha);
    smoothPosZ = THREE.MathUtils.lerp(smoothPosZ, pose.posZ, blendAlpha);
    smoothRotX = THREE.MathUtils.lerp(smoothRotX, pose.rotX, blendAlpha);
    smoothRotY = THREE.MathUtils.lerp(smoothRotY, pose.rotY, blendAlpha);
    smoothRotZ = THREE.MathUtils.lerp(smoothRotZ, pose.rotZ, blendAlpha);
    smoothScaleX = THREE.MathUtils.lerp(smoothScaleX, pose.scaleX, blendAlpha);
    smoothScaleY = THREE.MathUtils.lerp(smoothScaleY, pose.scaleY, blendAlpha);
    smoothScaleZ = THREE.MathUtils.lerp(smoothScaleZ, pose.scaleZ, blendAlpha);

    motionGroup.position.set(smoothPosX, smoothPosY, smoothPosZ);
    motionGroup.rotation.set(smoothRotX, smoothRotY, smoothRotZ);
    motionGroup.scale.set(smoothScaleX, smoothScaleY, smoothScaleZ);

    if (usingProceduralBones) {
      for (let i = 0; i < SHERU_BONE_KEYS.length; i++) {
        const key = SHERU_BONE_KEYS[i];
        const rec = skeleton[key];
        if (!rec) continue;
        const cur = currentBoneEulers[key];
        const tgt = pose.bones[key];
        cur.x = THREE.MathUtils.lerp(cur.x, tgt.x, blendAlpha);
        cur.y = THREE.MathUtils.lerp(cur.y, tgt.y, blendAlpha);
        cur.z = THREE.MathUtils.lerp(cur.z, tgt.z, blendAlpha);
        applyCharacterSpaceEulerToBone(rec, cur.x, cur.y, cur.z);
      }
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

      if (pose.emissiveMode === 'hit_red' && pose.emissiveIntensity > 0) {
        std.emissive.copy(_hitFlashColor);
        std.emissiveIntensity = pose.emissiveIntensity;
      } else if (pose.emissiveMode === 'super_gold' && pose.emissiveIntensity > 0) {
        std.emissive.copy(_superAuraColor);
        std.emissiveIntensity = pose.emissiveIntensity;
      } else if (pose.emissiveMode === 'wakeup_white' && pose.emissiveIntensity > 0) {
        std.emissive.copy(_whiteFlashColor);
        std.emissiveIntensity = pose.emissiveIntensity;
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
    skeleton,
    boneNames,
    get activeState() {
      return activeState;
    },
    get usingProceduralBones() {
      return usingProceduralBones;
    },
    handLeftBone,
    handRightBone,
    footLeftBone,
    footRightBone,
    update,
    dispose,
  };
}

/**
 * Attaches Sheru's rigged GLB model (`./models/sheru.glb`) into `bodyGroup` while keeping
 * `fallbackPelvis` visible until the GLB finishes loading (or if loading fails).
 * Returns a proxy controller whose `.update()` and `.dispose()` manage the async lifecycle,
 * Procedural Skeleton Bone Animation, AnimationMixer, and clean GPU memory release.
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
    get skeleton() {
      return inner ? inner.skeleton : null;
    },
    get boneNames() {
      return inner ? inner.boneNames : [];
    },
    get activeState() {
      return inner ? inner.activeState : 'idle';
    },
    get usingProceduralBones() {
      return inner ? inner.usingProceduralBones : false;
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
  hasLoggedSheruBones = false;
}
