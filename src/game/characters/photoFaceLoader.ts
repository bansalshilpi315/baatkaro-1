import * as THREE from 'three';
import type { FighterId } from '../types';

export type PhotoFaceFighterId = 'father' | 'samyak' | 'adi' | 'krish' | 'utkarsh';

/** Natural oval head proportions for the D-shaped hemisphere + flat front face plate */
export const PHOTO_HEAD_OVAL_SCALE = {
  x: 1.0,
  y: 1.12,
  z: 0.92,
} as const;

/** Forward Z offset for the flat oval face plate capping the hemisphere rim */
export const PHOTO_FACE_PLATE_Z = 0.008;

/** Grounded dark-hair PBR color for the 3D back head hemisphere */
export const PHOTO_BACK_DOME_COLOR = 0x1e1e22;

export interface PhotoFaceCropSpec {
  /** Normalized left edge of tight face crop (0..1) */
  sx: number;
  /** Normalized top edge of tight face crop (0..1) */
  sy: number;
  /** Normalized width of tight face crop (0..1) */
  sw: number;
  /** Normalized height of tight face crop (0..1) */
  sh: number;
  /** Matching 3D skin hex for lower neck/ear rim grounding */
  skinHex: number;
}

/**
 * Normalized oval framing specs retained for D-head sizing and skin grounding.
 * All faces and portraits are 100% code-generated via Canvas (`faceCanvas.ts`) with zero photo files.
 */
export const PHOTO_FACE_CROP_SPECS: Record<PhotoFaceFighterId, PhotoFaceCropSpec> = {
  father: {
    sx: 0.105,
    sy: 0.085,
    sw: 0.79,
    sh: 0.835,
    skinHex: 0xb67a54,
  },
  samyak: {
    sx: 0.21,
    sy: 0.135,
    sw: 0.58,
    sh: 0.745,
    skinHex: 0xa67452,
  },
  adi: {
    sx: 0.14,
    sy: 0.08,
    sw: 0.72,
    sh: 0.80,
    skinHex: 0xc28a64,
  },
  krish: {
    sx: 0.14,
    sy: 0.08,
    sw: 0.72,
    sh: 0.80,
    skinHex: 0xbc8662,
  },
  utkarsh: {
    sx: 0.14,
    sy: 0.08,
    sw: 0.72,
    sh: 0.80,
    skinHex: 0xc5906a,
  },
};

export function getPhotoFaceCropRect(
  id: PhotoFaceFighterId,
  srcW: number,
  srcH: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const spec = PHOTO_FACE_CROP_SPECS[id];
  return {
    sx: Math.round(srcW * spec.sx),
    sy: Math.round(srcH * spec.sy),
    sw: Math.max(1, Math.round(srcW * spec.sw)),
    sh: Math.max(1, Math.round(srcH * spec.sh)),
  };
}

/**
 * Builds the 3D back-of-head semi-sphere (`SphereGeometry(r, 24, 16, 0, 2π, 0, π/2)`)
 * rotated so its rounded dome faces backward along `-Z` and its flat circular rim
 * lies in the `Z = 0` plane facing forward along `+Z`.
 * Scaling the resulting mesh by `(1.0, 1.12, 0.92)` produces a clean oval D-shaped head.
 */
export function createBackHeadHemisphereGeometry(radius: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Builds the matching flat circular face plate (`CircleGeometry(r, 32)`) facing `+Z`
 * with zero spherical distortion. Scaled identically `(1.0, 1.12, 1.0)` and placed at `z = 0.008`.
 */
export function createFlatOvalFacePlateGeometry(radius: number): THREE.CircleGeometry {
  return new THREE.CircleGeometry(radius, 32);
}

/**
 * Computes local `head.rotation.y` for GLB / D-head fighters so their front face stays
 * angled ~25°–35° toward the front camera (`+Z`) during Character Select and 2.5D combat
 * (classic 3/4 arcade readability) without overriding front-facing flex/victory poses.
 */
export function computePhotoHeadLocalYaw(
  facing: 1 | -1,
  bodyYaw: number,
  pelvisRotY: number,
  torsoRotY: number,
  animHeadRotY: number,
): number {
  const parentYaw = bodyYaw + pelvisRotY + torsoRotY;
  const rawWorldYaw = parentYaw + animHeadRotY;
  // Classic 3/4 arcade target: ~44°–48° from +Z (~30° more toward camera than the 75.6° body yaw)
  const preferredWorldAbs = 0.74;
  const maxWorldAbs = 0.94; // Never more side-on than ~54° from +Z (~36° toward camera from profile)

  if (facing === 1) {
    if (rawWorldYaw <= preferredWorldAbs) {
      return animHeadRotY;
    }
    const desiredWorld = Math.min(
      maxWorldAbs,
      preferredWorldAbs + (rawWorldYaw - preferredWorldAbs) * 0.16,
    );
    return desiredWorld - parentYaw;
  }

  if (rawWorldYaw >= -preferredWorldAbs) {
    return animHeadRotY;
  }
  const desiredWorld = Math.max(
    -maxWorldAbs,
    -preferredWorldAbs + (rawWorldYaw + preferredWorldAbs) * 0.16,
  );
  return desiredWorld - parentYaw;
}

const failedPortraitUrls = new Set<string>();

export function isPhotoFaceFighter(id: FighterId): id is PhotoFaceFighterId {
  return id === 'father' || id === 'samyak' || id === 'adi' || id === 'krish' || id === 'utkarsh';
}

/**
 * Returns `null` for all fighters: real-human face photos have been retired in favor of
 * 100% code-generated stylized cartoon arcade portraits via `getFighterPortraitDataUrl()`.
 */
export function getRealFacePhotoUrl(_id: FighterId): string | null {
  return null;
}

export function hasPortraitPhotoFailed(url: string): boolean {
  return failedPortraitUrls.has(url);
}

export function markPortraitPhotoFailed(url: string): void {
  failedPortraitUrls.add(url);
}

/**
 * No-op: procedural cartoon Canvas faces (`faceCanvas.ts`) require zero network downloads.
 */
export function preloadSingleRealFaceTexture(
  _id: FighterId,
  _loaderFactory?: () => Pick<THREE.TextureLoader, 'load'>,
): Promise<void> {
  return Promise.resolve();
}

/**
 * No-op: procedural Canvas face textures are disposed directly with each `FighterRig`.
 */
export function disposeUnusedRealFaceTextures(_activeIds: readonly FighterId[]): void {
  // Nothing to dispose from a photo texture cache; zero external face photos are loaded.
}

/**
 * No-op: zero external face photos are loaded at runtime.
 */
export function preloadRealFaceTextures(
  _loaderFactory?: () => Pick<THREE.TextureLoader, 'load'>,
): Promise<void> {
  return Promise.resolve();
}

/**
 * Leaves `facePlateMat` bound directly to `rig.face.texture` (the dynamic, expression-reactive
 * code-generated cartoon arcade Canvas texture from `faceCanvas.ts`).
 */
export function bindRealPhotoFacePlate(
  _id: PhotoFaceFighterId,
  _facePlateMat: THREE.MeshStandardMaterial,
): void {
  // Intentionally no-op: flat face plate uses procedural Canvas artwork directly.
}
