import * as THREE from 'three';
import type { FighterId } from '../types';
import { FIGHTER_CONFIGS } from './configs';
import { createDynamicFace } from './faceCanvas';
import {
  bindRealPhotoFacePlate,
  createBackHeadHemisphereGeometry,
  createFlatOvalFacePlateGeometry,
  PHOTO_BACK_DOME_COLOR,
  PHOTO_FACE_PLATE_Z,
  PHOTO_HEAD_OVAL_SCALE,
  type PhotoFaceFighterId,
} from './photoFaceLoader';
import {
  attachAdiGlbHead,
  attachFatherGlbHead,
  attachKrishGlbHead,
  attachSamyakGlbHead,
  attachUtkarshGlbHead,
  KRISH_GLB_HEAD_CONFIG,
  UTKARSH_GLB_HEAD_CONFIG,
} from './fatherGlbHead';
import { createBaseRigSkeleton, type FighterRig } from './rig';
import {
  createClothPbrMaterial,
  getAdiDenimJeansTextures,
  getAdiOliveTeeTextures,
  getAdiPlaidPanelTextures,
  getAdiPlaidShirtTextures,
  getKrishBackpackTextures,
  getKrishJoggersTextures,
  getKrishRibbedTrimTextures,
  getKrishSweatshirtTextures,
  getKrishWristbandTextures,
  getUtkarshPlaidShirtTextures,
  getUtkarshPocketBiasPlaidTextures,
  getUtkarshTrackpantsTextures,
} from './adiKrishMaterials';

/**
 * Clean D-shaped 3D Hemisphere + Flat Front Face Plate head for photo-mapped fighters
 * (Father Roy Dolphus, Principal Man, Samyak):
 * - Rounded back hemisphere (`#1e1e22`, roughness 0.85) scaled (1.0, 1.12, 0.92) along -Z
 * - Subtle skin-tone lower neck/nape rim + sculpted 3D ears on left/right edges
 * - Flat oval CircleGeometry capped at z = 0.008 facing +Z with tightly cropped 512x512 PNG
 *   and zero spherical distortion.
 */
function buildPhotoHemisphereHead(
  rig: FighterRig,
  id: PhotoFaceFighterId,
  skinMat: THREE.MeshStandardMaterial,
  grayTempleMat?: THREE.MeshStandardMaterial,
): THREE.Group {
  const r = 0.15;
  const headDomeGroup = new THREE.Group();
  // Shift slightly forward over the neck axis so neck & collar sit cleanly inside the D-head base
  headDomeGroup.position.set(0, 0, 0.052);
  rig.head.add(headDomeGroup);

  const domeHairMat = new THREE.MeshStandardMaterial({
    color: PHOTO_BACK_DOME_COLOR,
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(domeHairMat);

  // Back Dome (3D Semi-Sphere facing backward along -Z, flat rim facing +Z)
  const backDome = new THREE.Mesh(createBackHeadHemisphereGeometry(r), domeHairMat);
  backDome.scale.set(
    PHOTO_HEAD_OVAL_SCALE.x,
    PHOTO_HEAD_OVAL_SCALE.y,
    PHOTO_HEAD_OVAL_SCALE.z,
  );
  backDome.castShadow = true;
  headDomeGroup.add(backDome);

  // Solid opaque dark-hair seal closing the hemisphere opening behind the 2-3px feathered face rim
  const backSeal = new THREE.Mesh(createFlatOvalFacePlateGeometry(r * 0.996), domeHairMat);
  backSeal.scale.set(PHOTO_HEAD_OVAL_SCALE.x, PHOTO_HEAD_OVAL_SCALE.y, 1.0);
  backSeal.position.set(0, 0, 0.002);
  headDomeGroup.add(backSeal);

  // Subtle skin-tone lower neck/nape rim using back-facing hemisphere strictly behind z = -0.004
  // (never pokes forward through the flat front face plate at z = +0.008!)
  const napeRim = new THREE.Mesh(createBackHeadHemisphereGeometry(r * 0.94), skinMat);
  napeRim.scale.set(0.88, 0.56, 0.84);
  napeRim.position.set(0, -0.074, -0.004);
  headDomeGroup.add(napeRim);

  // Small sculpted 3D ears & subtle skin-tone ear-base rims flanking the hemisphere strictly behind z = 0
  [-1, 1].forEach((side) => {
    const earRim = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), skinMat);
    earRim.scale.set(0.46, 1.32, 0.52);
    earRim.position.set(side * (r * 0.94), -0.024, -0.028);
    headDomeGroup.add(earRim);

    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.029, 10, 8), skinMat);
    ear.scale.set(0.42, 1.24, 0.66);
    ear.position.set(side * (r * 1.01), -0.012, -0.034);
    headDomeGroup.add(ear);
  });

  // Subtle salt-and-pepper temple accents on the dark hemisphere sides for Principal Man
  if (grayTempleMat) {
    [-1, 1].forEach((side) => {
      const grayStreak = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.044), grayTempleMat);
      grayStreak.position.set(side * (r * 0.95), 0.026, -0.04);
      grayStreak.rotation.y = side * 0.25;
      headDomeGroup.add(grayStreak);
    });
  }

  // Flat Front Face Plate (CircleGeometry scaled 1.0 x 1.12 at z = 0.008 facing +Z)
  // Matte MeshStandardMaterial calibrated to ACESFilmic arena lighting with subtle emissiveMap lift
  const facePlateMat = new THREE.MeshStandardMaterial({
    map: rig.face.texture,
    emissiveMap: rig.face.texture,
    color: 0xd0d0d0,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.05,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.05,
  });
  facePlateMat.userData.baseEmissiveIntensity = 0.05;
  rig.flashMaterials.push(facePlateMat);

  const facePlate = new THREE.Mesh(createFlatOvalFacePlateGeometry(r), facePlateMat);
  facePlate.scale.set(PHOTO_HEAD_OVAL_SCALE.x, PHOTO_HEAD_OVAL_SCALE.y, 1.0);
  facePlate.position.set(0, 0, PHOTO_FACE_PLATE_Z);
  headDomeGroup.add(facePlate);

  bindRealPhotoFacePlate(id, facePlateMat);
  return headDomeGroup;
}

const sharedFabricWeaveCache = new Map<string, THREE.CanvasTexture>();
let sharedSilhouetteOutlineMat: THREE.MeshBasicMaterial | null = null;

function getSilhouetteOutlineMat(): THREE.MeshBasicMaterial {
  if (!sharedSilhouetteOutlineMat) {
    sharedSilhouetteOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x161d29,
      side: THREE.BackSide,
    });
  }
  return sharedSilhouetteOutlineMat;
}

/**
 * Adds a sleek, subtle dark inverted-hull rim outline on key silhouette meshes
 * so characters with light fabrics or warm skin pop sharply against bright stages.
 */
function attachSubtleOutline(
  parent: THREE.Object3D,
  sourceMesh: THREE.Mesh,
  pad = 1.032,
): void {
  const outline = new THREE.Mesh(sourceMesh.geometry, getSilhouetteOutlineMat());
  outline.position.copy(sourceMesh.position);
  outline.rotation.copy(sourceMesh.rotation);
  outline.scale.set(
    sourceMesh.scale.x * pad,
    sourceMesh.scale.y * pad,
    sourceMesh.scale.z * pad,
  );
  outline.castShadow = false;
  outline.receiveShadow = false;
  parent.add(outline);
}

/**
 * Generates and caches a lightweight 128x128 procedural woven cloth CanvasTexture
 * so suits, kurtas, sarees, vests, and jholas read with tactile textile depth
 * rather than flat untextured plastic.
 */
function createFabricWeaveTexture(
  baseHex: string,
  warpHex: string,
  weftHex: string,
  repeat = 3,
): THREE.CanvasTexture {
  const key = `${baseHex}|${warpHex}|${weftHex}|${repeat}`;
  const cached = sharedFabricWeaveCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  // Fine cross-hatch woven threads
  ctx.fillStyle = warpHex;
  for (let x = 0; x < 128; x += 6) {
    ctx.fillRect(x, 0, 2, 128);
  }
  ctx.fillStyle = weftHex;
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 128, 2);
  }

  // Subtle diagonal twill sheen lines for tailored depth
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1.5;
  for (let d = -128; d < 256; d += 12) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + 128, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  sharedFabricWeaveCache.set(key, tex);
  return tex;
}

function makeMat(
  color: number | string,
  roughness: number,
  metalness: number,
  flashList?: THREE.MeshStandardMaterial[],
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  if (flashList) flashList.push(mat);
  return mat;
}

function addStandardLimbs(
  rig: FighterRig,
  opts: {
    sleeveColor: number;
    skinColor: string;
    pantColor: number;
    shoeColor: number;
    limbScale?: number;
    sleeveRoughness?: number;
    shoeAccentColor?: number;
  },
): void {
  const s = opts.limbScale ?? 1;
  const sleeveMat = makeMat(
    opts.sleeveColor,
    opts.sleeveRoughness ?? 0.68,
    0.05,
    rig.flashMaterials,
  );
  const skinMat = makeMat(opts.skinColor, 0.42, 0.02, rig.flashMaterials);
  const pantMat = makeMat(opts.pantColor, 0.78, 0.02, rig.flashMaterials);
  const shoeMat = makeMat(opts.shoeColor, 0.28, 0.12, rig.flashMaterials);
  const soleMat = makeMat(opts.shoeAccentColor ?? 0xf8fafc, 0.5, 0.05);

  const upperArmGeo = new THREE.CapsuleGeometry(0.115 * s, 0.22 * s, 6, 12);
  const lowerArmGeo = new THREE.CapsuleGeometry(0.1 * s, 0.2 * s, 6, 12);
  const handGeo = new THREE.SphereGeometry(0.13 * s, 12, 10);

  // Arms
  [
    [rig.leftShoulder, rig.leftElbow],
    [rig.rightShoulder, rig.rightElbow],
  ].forEach(([shoulder, elbow]) => {
    const upper = new THREE.Mesh(upperArmGeo, sleeveMat);
    upper.position.y = -0.17 * s;
    upper.castShadow = true;
    shoulder.add(upper);

    const lower = new THREE.Mesh(lowerArmGeo, skinMat);
    lower.position.y = -0.15 * s;
    lower.castShadow = true;
    elbow.add(lower);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.31 * s;
    hand.castShadow = true;
    elbow.add(hand);
  });

  // Legs
  const upperLegGeo = new THREE.CapsuleGeometry(0.14 * s, 0.24 * s, 6, 12);
  const lowerLegGeo = new THREE.CapsuleGeometry(0.12 * s, 0.22 * s, 6, 12);
  const shoeGeo = new THREE.BoxGeometry(0.24 * s, 0.14 * s, 0.36 * s);
  const soleGeo = new THREE.BoxGeometry(0.25 * s, 0.05 * s, 0.38 * s);

  [
    [rig.leftHip, rig.leftKnee],
    [rig.rightHip, rig.rightKnee],
  ].forEach(([hip, knee]) => {
    const thigh = new THREE.Mesh(upperLegGeo, pantMat);
    thigh.position.y = -0.22 * s;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(lowerLegGeo, pantMat);
    shin.position.y = -0.21 * s;
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.38 * s, 0.07 * s);
    shoe.castShadow = true;
    knee.add(shoe);

    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.44 * s, 0.07 * s);
    knee.add(sole);
  });
}

function createHeadMesh(faceTex: THREE.CanvasTexture, radius = 0.36): THREE.Mesh {
  // Orient sphere UV so center of CanvasTexture (u=0.5) faces +Z directly
  const geo = new THREE.SphereGeometry(radius, 22, 18);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: faceTex,
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.24,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.y = -Math.PI / 2;
  mesh.castShadow = true;
  return mesh;
}

let sharedOgSheruPendantTex: THREE.Texture | null = null;

function createOgSheruPendantTexture(): THREE.Texture {
  if (sharedOgSheruPendantTex) return sharedOgSheruPendantTex;
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 196, 0, 255]), 1, 1);
    tex.needsUpdate = true;
    sharedOgSheruPendantTex = tex;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Gleaming rich gold border frame (#FFC400 -> #D99600)
  const grad = ctx.createLinearGradient(0, 0, 512, 384);
  grad.addColorStop(0, '#FFF1A8');
  grad.addColorStop(0.45, '#FFC400');
  grad.addColorStop(1, '#C98A00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);

  // Deep espresso-bronze recessed medallion center so bold "OG" letters pop sharply at fight distance
  ctx.fillStyle = '#2B1B04';
  ctx.fillRect(24, 24, 464, 336);

  ctx.strokeStyle = '#FFD700';
  ctx.lineWidth = 14;
  ctx.strokeRect(32, 32, 448, 320);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Bold hero "OG" typography
  ctx.font = '900 176px Impact, Arial Black, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#7A4F00';
  ctx.strokeText('OG', 256, 152);
  ctx.fillStyle = '#FFE45E';
  ctx.fillText('OG', 256, 152);

  // Crisp "SHERU" signature bar below
  ctx.font = '900 84px Impact, Arial Black, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#7A4F00';
  ctx.strokeText('SHERU', 256, 286);
  ctx.fillStyle = '#FFF3A3';
  ctx.fillText('SHERU', 256, 286);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  sharedOgSheruPendantTex = tex;
  return tex;
}

function createSheruAviatorLensGeometry(side: -1 | 1): THREE.ExtrudeGeometry {
  // Classic sleek teardrop aviator lens silhouette (mirrored cleanly for left/right eyes)
  const s = side;
  const shape = new THREE.Shape();
  shape.moveTo(-0.082 * s, 0.052);
  shape.quadraticCurveTo(0.015 * s, 0.068, 0.095 * s, 0.044);
  shape.quadraticCurveTo(0.118 * s, 0.012, 0.096 * s, -0.048);
  shape.quadraticCurveTo(0.064 * s, -0.095, -0.014 * s, -0.088);
  shape.quadraticCurveTo(-0.088 * s, -0.074, -0.098 * s, -0.01);
  shape.quadraticCurveTo(-0.102 * s, 0.032, -0.082 * s, 0.052);

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 14,
  });
}

function makeLionMat(
  color: number | string,
  roughness: number,
  metalness = 0,
  envMapIntensity = 0.22,
  flashList?: THREE.MeshStandardMaterial[],
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  if (flashList) flashList.push(mat);
  return mat;
}

function addLionSuitLimbs(
  rig: FighterRig,
  blazerMat: THREE.MeshStandardMaterial,
  trouserMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  cuffMat: THREE.MeshStandardMaterial,
  pawFurMat: THREE.MeshStandardMaterial,
  pawShadeMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  clawMat: THREE.MeshStandardMaterial,
  shoeLeatherMat: THREE.MeshStandardMaterial,
  shoeSoleMat: THREE.MeshStandardMaterial,
): void {
  // Tailored bright-white blazer sleeves + dark charcoal cuff trim + gold wristwatch + golden-tan clawed paws
  const upperArmGeo = new THREE.CapsuleGeometry(0.125, 0.23, 6, 12);
  const lowerArmGeo = new THREE.CapsuleGeometry(0.108, 0.21, 6, 12);
  const cuffGeo = new THREE.CylinderGeometry(0.114, 0.108, 0.068, 12);
  const cuffTrimGeo = new THREE.TorusGeometry(0.112, 0.013, 6, 16);
  const wristFurGeo = new THREE.TorusGeometry(0.094, 0.03, 6, 12);
  const pawPalmGeo = new THREE.SphereGeometry(0.132, 12, 10);
  const pawFingerGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const clawGeo = new THREE.ConeGeometry(0.02, 0.072, 6);

  const armSides: Array<{ shoulder: THREE.Group; elbow: THREE.Group; side: -1 | 1 }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, side: -1 },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, side: 1 },
  ];

  for (const { shoulder, elbow, side } of armSides) {
    // Broad structured off-white suit shoulder cap
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 10), blazerMat);
    shoulderCap.scale.set(1.06, 0.92, 1.04);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upper = new THREE.Mesh(upperArmGeo, blazerMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    shoulder.add(upper);

    const lower = new THREE.Mesh(lowerArmGeo, blazerMat);
    lower.position.y = -0.145;
    lower.castShadow = true;
    elbow.add(lower);

    // Tailored suit sleeve cuff + thin darker cuff seam trim so sleeve separates sharply from wrist
    const cuff = new THREE.Mesh(cuffGeo, cuffMat);
    cuff.position.y = -0.252;
    elbow.add(cuff);

    const cuffTrim = new THREE.Mesh(cuffTrimGeo, trimMat);
    cuffTrim.rotation.x = Math.PI / 2;
    cuffTrim.position.y = -0.282;
    elbow.add(cuffTrim);

    const cuffButton = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), goldMat);
    cuffButton.position.set(side * 0.106, -0.245, -0.025);
    elbow.add(cuffButton);

    // Chunky metallic gold wristwatch on character's left wrist (+X, matching reference image)
    if (side === 1) {
      const watchBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.116, 0.028, 8, 16),
        goldMat,
      );
      watchBand.rotation.x = Math.PI / 2;
      watchBand.position.y = -0.285;
      watchBand.name = 'sheru_gold_watch';
      elbow.add(watchBand);

      const watchBezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.038, 14),
        goldMat,
      );
      watchBezel.rotation.z = Math.PI / 2;
      watchBezel.position.set(0.124, -0.285, 0.024);
      elbow.add(watchBezel);

      const watchDial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.041, 12),
        clawMat,
      );
      watchDial.rotation.z = Math.PI / 2;
      watchDial.position.set(0.126, -0.285, 0.024);
      elbow.add(watchDial);
    }

    // Warm beige/tan furry lion wrist ruff + broad clawed lion paw
    const wristFur = new THREE.Mesh(wristFurGeo, pawShadeMat);
    wristFur.rotation.x = Math.PI / 2;
    wristFur.position.y = -0.302;
    elbow.add(wristFur);

    const pawGroup = new THREE.Group();
    pawGroup.position.set(0, -0.36, 0.02);
    pawGroup.name = side === -1 ? 'sheru_right_paw' : 'sheru_left_paw';
    elbow.add(pawGroup);

    const palm = new THREE.Mesh(pawPalmGeo, pawFurMat);
    palm.scale.set(1.06, 0.94, 1.04);
    palm.castShadow = true;
    palm.name = side === -1 ? 'sheru_paw_palm_r' : 'sheru_paw_palm_l';
    pawGroup.add(palm);

    // 3 sculpted furry lion paw fingers with curved dark claws
    [-0.072, 0, 0.072].forEach((fx) => {
      const finger = new THREE.Mesh(pawFingerGeo, pawFurMat);
      finger.position.set(fx, -0.078, 0.066);
      finger.scale.set(0.95, 1.18, 1.12);
      pawGroup.add(finger);

      const claw = new THREE.Mesh(clawGeo, clawMat);
      claw.position.set(fx, -0.145, 0.092);
      claw.rotation.x = Math.PI * 0.82;
      pawGroup.add(claw);
    });

    // Opposable lion thumb + dark claw
    const thumb = new THREE.Mesh(pawFingerGeo, pawShadeMat);
    thumb.position.set(-side * 0.112, -0.02, 0.055);
    thumb.scale.set(1.02, 0.95, 1.04);
    pawGroup.add(thumb);

    const thumbClaw = new THREE.Mesh(clawGeo, clawMat);
    thumbClaw.position.set(-side * 0.145, -0.068, 0.074);
    thumbClaw.rotation.x = Math.PI * 0.85;
    thumbClaw.rotation.z = side * 0.45;
    pawGroup.add(thumbClaw);
  }

  // Legs: Distinct cooler light-grey/off-white trousers (#D4D6DC) + white Oxford shoes (#EFEFEF) with dark soles (#221C18) & tan lion toes (#D6C5A9)
  const upperLegGeo = new THREE.CapsuleGeometry(0.145, 0.25, 6, 12);
  const lowerLegGeo = new THREE.CapsuleGeometry(0.124, 0.22, 6, 12);
  const trouserHemGeo = new THREE.CylinderGeometry(0.132, 0.136, 0.075, 12);
  const trouserHemTrimGeo = new THREE.TorusGeometry(0.134, 0.008, 6, 16);
  const shoeUpperGeo = new THREE.BoxGeometry(0.225, 0.135, 0.27);
  const shoeSoleGeo = new THREE.BoxGeometry(0.244, 0.05, 0.365);
  const shoeHeelGeo = new THREE.BoxGeometry(0.232, 0.056, 0.14);
  const shoeLaceGeo = new THREE.BoxGeometry(0.092, 0.013, 0.015);
  const toeGeo = new THREE.SphereGeometry(0.058, 10, 8);
  const toeClawGeo = new THREE.ConeGeometry(0.019, 0.064, 6);

  [
    [rig.leftHip, rig.leftKnee],
    [rig.rightHip, rig.rightKnee],
  ].forEach(([hip, knee], legIdx) => {
    const thigh = new THREE.Mesh(upperLegGeo, trouserMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(lowerLegGeo, trouserMat);
    shin.position.y = -0.185;
    shin.castShadow = true;
    knee.add(shin);

    const hem = new THREE.Mesh(trouserHemGeo, trouserMat);
    hem.position.y = -0.305;
    knee.add(hem);

    const hemTrim = new THREE.Mesh(trouserHemTrimGeo, trimMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = -0.34;
    knee.add(hemTrim);

    // Hybrid Dark Espresso Dress Shoe (#25201D) + White Trim/Laces (#F4F4F6) + Thick Dark Sole (#1A1715) + Golden-Tan Lion Toes (#C4A47C)
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.39, 0.055);
    footGroup.name = legIdx === 0 ? 'sheru_right_shoe_paw' : 'sheru_left_shoe_paw';
    knee.add(footGroup);

    const shoeUpper = new THREE.Mesh(shoeUpperGeo, shoeLeatherMat);
    shoeUpper.position.set(0, 0.014, -0.025);
    shoeUpper.castShadow = true;
    shoeUpper.name = legIdx === 0 ? 'sheru_shoe_upper_r' : 'sheru_shoe_upper_l';
    footGroup.add(shoeUpper);

    // Crisp white collar trim & white shoelaces contrasting sharply against dark espresso leather
    const shoeCollarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.018, 0.276), blazerMat);
    shoeCollarTrim.position.set(0, 0.074, -0.025);
    footGroup.add(shoeCollarTrim);

    for (let i = 0; i < 3; i++) {
      const lace = new THREE.Mesh(shoeLaceGeo, blazerMat);
      lace.position.set(0, 0.086 - i * 0.006, 0.012 + i * 0.032);
      footGroup.add(lace);
    }

    // Thick dark dress sole & stacked heel (#1A1715)
    const sole = new THREE.Mesh(shoeSoleGeo, shoeSoleMat);
    sole.position.set(0, -0.062, 0.024);
    sole.name = legIdx === 0 ? 'sheru_shoe_sole_r' : 'sheru_shoe_sole_l';
    footGroup.add(sole);

    const heel = new THREE.Mesh(shoeHeelGeo, shoeSoleMat);
    heel.position.set(0, -0.072, -0.09);
    footGroup.add(heel);

    // Warm tan furry lion paw toes peeking out the open front of the white dress shoe
    const forefootPad = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), pawFurMat);
    forefootPad.position.set(0, -0.002, 0.118);
    forefootPad.scale.set(1.08, 0.68, 0.96);
    forefootPad.castShadow = true;
    footGroup.add(forefootPad);

    [-0.082, -0.028, 0.028, 0.082].forEach((tx, idx) => {
      const isOuter = idx === 0 || idx === 3;
      const toe = new THREE.Mesh(toeGeo, isOuter ? pawShadeMat : pawFurMat);
      toe.position.set(tx, -0.016, isOuter ? 0.168 : 0.198);
      toe.scale.set(0.88, 0.78, 1.15);
      toe.castShadow = true;
      footGroup.add(toe);

      const claw = new THREE.Mesh(toeClawGeo, clawMat);
      claw.position.set(tx, -0.044, isOuter ? 0.222 : 0.252);
      claw.rotation.x = Math.PI * 0.64;
      footGroup.add(claw);
    });
  });
}

/**
 * Sharp, expressive, stylized procedural 3D white lion head for Sheru Bhai
 * matching both reference images and Sheru's portrait icon (zero blurry textures, zero GLB):
 * - Generous readable arcade head-to-body ratio matching Billa Boss
 * - Layered spiky/fluffy royal mane in off-white (#F0ECE1) + warm shadow depth (#DCD5C5)
 * - Light cream sculpted lion face (#F7F3E8), strong snout, dark lion nose (#3A2626),
 *   rounded ears with tan inner ear, expressive mouth & strong chin/beard tuft
 * - Glossy black aviator sunglasses (#111111) with thin metallic dark-grey double-bridge frames
 */
function buildSheruStylizedHead(
  rig: FighterRig,
  furFaceMat: THREE.MeshStandardMaterial,
  maneOuterMat: THREE.MeshStandardMaterial,
  maneShadowMat: THREE.MeshStandardMaterial,
  noseMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  innerEarMat: THREE.MeshStandardMaterial,
  pawShadeMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const headRoot = new THREE.Group();
  headRoot.name = 'sheru_stylized_head';
  // Generous stylized arcade head scale matching Billa Boss's expressive silhouette readability
  headRoot.scale.setScalar(1.1);
  rig.head.add(headRoot);

  // === 1. SCULPTED WARM-CREAM LION CRANIUM, BROW, SNOUT & EXPRESSIVE JAW (#EADCC4) ===
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.39, 18, 16), furFaceMat);
  cranium.position.set(0, 0.23, 0.02);
  cranium.scale.set(0.98, 1.02, 1.04);
  cranium.castShadow = true;
  cranium.name = 'sheru_face_cranium';
  headRoot.add(cranium);

  // Sculpted proud lion brow ridge above sunglasses
  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.18), furFaceMat);
  browRidge.position.set(0, 0.36, 0.33);
  browRidge.rotation.x = 0.14;
  browRidge.castShadow = true;
  headRoot.add(browRidge);

  // Subtle warm-ivory forehead ridge between brows
  const foreheadCrest = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), maneShadowMat);
  foreheadCrest.position.set(0, 0.37, 0.35);
  foreheadCrest.scale.set(0.55, 0.9, 0.65);
  headRoot.add(foreheadCrest);

  // Strong sculpted snout / nose bridge tapering forward
  const snoutBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.165, 0.26, 12), furFaceMat);
  snoutBridge.rotation.x = Math.PI * 0.44;
  snoutBridge.position.set(0, 0.195, 0.37);
  snoutBridge.scale.set(1.06, 1.0, 0.88);
  snoutBridge.castShadow = true;
  headRoot.add(snoutBridge);

  // Dual plump lion whisker muzzle pads + subtle crisp whisker dot accents
  const whiskerDotGeo = new THREE.SphereGeometry(0.012, 6, 6);
  [-1, 1].forEach((side) => {
    const cheekPad = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), furFaceMat);
    cheekPad.position.set(side * 0.108, 0.11, 0.425);
    cheekPad.scale.set(1.05, 0.82, 0.92);
    cheekPad.castShadow = true;
    headRoot.add(cheekPad);

    // 3 crisp stylized whisker dimple dots per muzzle pad
    [
      [0.06, 0.018, 0.092],
      [0.088, -0.008, 0.076],
      [0.056, -0.028, 0.088],
    ].forEach(([dx, dy, dz]) => {
      const dot = new THREE.Mesh(whiskerDotGeo, darkMat);
      dot.position.set(side * (0.108 + dx), 0.11 + dy, 0.425 + dz);
      headRoot.add(dot);
    });
  });

  // Sculpted dark pink/black lion nose (#3A2626) with clean philtrum split
  const noseUpper = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), noseMat);
  noseUpper.position.set(0, 0.188, 0.495);
  noseUpper.scale.set(1.22, 0.72, 0.68);
  noseUpper.castShadow = true;
  headRoot.add(noseUpper);

  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.075, 8), noseMat);
  noseTip.rotation.x = Math.PI;
  noseTip.position.set(0, 0.155, 0.498);
  noseTip.scale.set(1.1, 0.9, 0.52);
  headRoot.add(noseTip);

  // Crisp dark upper-lip & expressive confident lion mouth + subtle white fang hints
  const mouthLine = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.036, 0.075), darkMat);
  mouthLine.position.set(0, 0.056, 0.468);
  headRoot.add(mouthLine);

  const fangMat = makeLionMat(0xfdfcf8, 0.3, 0.05, 0.25);
  const fangGeo = new THREE.ConeGeometry(0.017, 0.044, 6);
  [-0.062, 0.062].forEach((fx) => {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.rotation.x = Math.PI;
    fang.position.set(fx, 0.052, 0.496);
    headRoot.add(fang);
  });

  // Strong sculpted chin & layered off-white lion beard tuft
  const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), furFaceMat);
  lowerJaw.position.set(0, 0.008, 0.415);
  lowerJaw.scale.set(1.08, 0.72, 0.94);
  headRoot.add(lowerJaw);

  const chinBeard = new THREE.Mesh(new THREE.ConeGeometry(0.118, 0.21, 8), maneOuterMat);
  chinBeard.rotation.x = Math.PI;
  chinBeard.position.set(0, -0.078, 0.395);
  chinBeard.scale.set(1.06, 1.0, 0.78);
  chinBeard.castShadow = true;
  headRoot.add(chinBeard);

  // === 2. ROUNDED LION EARS WITH DARK OUTER TRIM & TAN INNER EAR (CLEARLY PEEKING OUT OF MANE) ===
  [-1, 1].forEach((side) => {
    const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.132, 12, 10), maneOuterMat);
    earOuter.position.set(side * 0.355, 0.545, 0.145);
    earOuter.scale.set(0.96, 1.02, 0.56);
    earOuter.castShadow = true;
    headRoot.add(earOuter);

    const earDarkBack = new THREE.Mesh(new THREE.SphereGeometry(0.126, 10, 8), pawShadeMat);
    earDarkBack.position.set(side * 0.365, 0.555, 0.118);
    earDarkBack.scale.set(0.95, 0.98, 0.46);
    headRoot.add(earDarkBack);

    const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), innerEarMat);
    innerEar.position.set(side * 0.352, 0.54, 0.192);
    innerEar.scale.set(0.86, 0.92, 0.42);
    headRoot.add(innerEar);
  });

  // === 3. BOLD SLEEK GLOSSY BLACK AVIATOR SUNGLASSES (#111111) WITH METALLIC DARK-GREY FRAMES ===
  const sunglassesGroup = new THREE.Group();
  sunglassesGroup.name = 'sheru_aviator_sunglasses';
  sunglassesGroup.position.set(0, 0.282, 0.398);
  headRoot.add(sunglassesGroup);

  const aviatorLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x111111,
    roughness: 0.08,
    metalness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.85,
  });
  const aviatorFrameMat = new THREE.MeshStandardMaterial({
    color: 0x52575e,
    roughness: 0.22,
    metalness: 0.92,
    envMapIntensity: 1.4,
  });

  ([-1, 1] as const).forEach((side) => {
    const lensGeo = createSheruAviatorLensGeometry(side);
    const lensMesh = new THREE.Mesh(lensGeo, aviatorLensMat);
    lensMesh.position.set(side * 0.145, 0, 0.008);
    lensMesh.rotation.y = -side * 0.14;
    lensMesh.castShadow = true;
    sunglassesGroup.add(lensMesh);

    // Thin metallic dark-grey teardrop frame rim hugging the lens edge cleanly
    const rimMesh = new THREE.Mesh(lensGeo, aviatorFrameMat);
    rimMesh.position.set(side * 0.145, 0, 0.002);
    rimMesh.rotation.y = -side * 0.14;
    rimMesh.scale.set(1.09, 1.09, 0.85);
    sunglassesGroup.add(rimMesh);

    // Sleek thin metallic temple arms extending cleanly back into the lion mane
    const templeArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0085, 0.34, 8),
      aviatorFrameMat,
    );
    templeArm.rotation.x = Math.PI / 2;
    templeArm.position.set(side * 0.255, 0.036, -0.155);
    sunglassesGroup.add(templeArm);

    // Tiny metallic temple hinge lug
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.022), aviatorFrameMat);
    hinge.position.set(side * 0.248, 0.036, 0.014);
    sunglassesGroup.add(hinge);
  });

  // Classic aviator double brow-bar + nose bridge
  const topBrowBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.0085, 0.29, 8),
    aviatorFrameMat,
  );
  topBrowBar.rotation.z = Math.PI / 2;
  topBrowBar.position.set(0, 0.058, 0.032);
  sunglassesGroup.add(topBrowBar);

  const noseBridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.125, 8),
    aviatorFrameMat,
  );
  noseBridge.rotation.z = Math.PI / 2;
  noseBridge.position.set(0, 0.022, 0.036);
  sunglassesGroup.add(noseBridge);

  // === 4. LAYERED SPIKY/FLUFFY SCULPTED ROYAL MANE (#F0ECE1 + WARM SHADOW #DCD5C5) ===
  const maneGroup = new THREE.Group();
  maneGroup.position.set(0, 0.22, -0.02);
  maneGroup.name = 'sheru_royal_mane';
  headRoot.add(maneGroup);
  rig.maneGroup = maneGroup;

  const innerPuffGeo = new THREE.SphereGeometry(0.175, 10, 8);
  const outerPuffGeo = new THREE.SphereGeometry(0.205, 10, 8);
  const spikeLockGeo = new THREE.ConeGeometry(0.142, 0.34, 7);

  // Inner warm-shadow depth ring (#DCD5C5) hugging face contour for crisp sculptural separation
  const innerCount = 14;
  for (let i = 0; i < innerCount; i++) {
    const angle = (i / innerCount) * Math.PI * 2;
    const r = 0.385;
    const ix = Math.cos(angle) * r;
    const iy = Math.sin(angle) * (r * 1.05) - 0.01;
    const iz = Math.sin(angle) < -0.25 ? 0.075 : 0.015;
    const shadowPuff = new THREE.Mesh(innerPuffGeo, maneShadowMat);
    shadowPuff.position.set(ix, iy, iz);
    shadowPuff.scale.set(0.96, 1.06, 0.86);
    shadowPuff.castShadow = true;
    if (i === 0) shadowPuff.name = 'sheru_mane_shadow_0';
    maneGroup.add(shadowPuff);
  }

  // Outer lush fluffy + spiky bright ivory crown ring (#F2EFE9)
  const outerCount = 16;
  for (let i = 0; i < outerCount; i++) {
    const angle = (i / outerCount) * Math.PI * 2 + Math.PI / outerCount;
    const isLowerDrape = Math.sin(angle) < -0.35;
    const r = isLowerDrape ? 0.42 : 0.445;
    const tx = Math.cos(angle) * r;
    const ty = Math.sin(angle) * (r * 1.08) - (isLowerDrape ? 0.06 : 0.0);
    const tz = isLowerDrape ? 0.045 : -0.065;

    const puff = new THREE.Mesh(outerPuffGeo, i % 4 === 0 ? maneShadowMat : maneOuterMat);
    puff.position.set(tx, ty, tz);
    puff.scale.set(0.98, 1.12, 0.9);
    puff.castShadow = true;
    maneGroup.add(puff);

    // Sculpted radiating royal fur-lock spikes sweeping back subtly
    const spike = new THREE.Mesh(spikeLockGeo, maneOuterMat);
    spike.position.set(tx * 1.24, ty * 1.22, tz - 0.065);
    spike.rotation.z = angle - Math.PI / 2;
    spike.rotation.x = -0.24;
    spike.castShadow = true;
    if (i === 0) spike.name = 'sheru_mane_outer_0';
    maneGroup.add(spike);
  }

  // Thick royal back-mane dome & shoulder-draping locks so Sheru looks full from every 3/4 angle
  const backManeOffsets: Array<[number, number, number, number, boolean]> = [
    [0, 0.4, -0.24, 1.24, false],
    [-0.28, 0.28, -0.24, 1.18, true],
    [0.28, 0.28, -0.24, 1.18, true],
    [-0.35, -0.02, -0.24, 1.22, false],
    [0.35, -0.02, -0.24, 1.22, false],
    [0, 0.06, -0.35, 1.36, false],
    [-0.25, -0.28, -0.2, 1.2, true],
    [0.25, -0.28, -0.2, 1.2, true],
    [0, -0.36, -0.1, 1.24, false],
  ];
  backManeOffsets.forEach(([x, y, z, sc, isShadow]) => {
    const backPuff = new THREE.Mesh(outerPuffGeo, isShadow ? maneShadowMat : maneOuterMat);
    backPuff.position.set(x, y, z);
    backPuff.scale.set(sc, sc * 1.06, sc * 0.92);
    backPuff.castShadow = true;
    maneGroup.add(backPuff);
  });

  return headRoot;
}

function buildSheruBhai(rig: FighterRig): void {
  // Athletic, broad-shouldered boss proportions matching reference image & Billa Boss readability
  rig.leftShoulder.position.set(-0.46, 0.68, 0);
  rig.rightShoulder.position.set(0.46, 0.68, 0);
  rig.head.position.set(0, 0.87, 0);

  // === HIGH-CONTRAST 3-PIECE SUIT PALETTE (CLEAR SEPARATION UNDER BRIGHT GAME LIGHTING) ===
  // 1. Crisp Bright White Outer Blazer / Coat (#F4F4F6, roughness 0.7, metalness 0.05) + Dark Charcoal Trim (#3A3A44)
  const blazerMat = makeLionMat(0xf4f4f6, 0.7, 0.05, 0.1, rig.flashMaterials);
  const lapelMat = makeLionMat(0xefeff2, 0.7, 0.05, 0.1, rig.flashMaterials);
  const seamTrimMat = makeLionMat(0x3a3a44, 0.72, 0.08, 0.14);

  // 2. Clearly Darker Warm Champagne-Gold / Tan Inner Waistcoat / Vest (#C8B58A, roughness 0.65)
  const vestMat = makeLionMat(0xc8b58a, 0.65, 0.04, 0.1, rig.flashMaterials);
  const vestPlacketMat = makeLionMat(0x8e7b54, 0.72, 0.04, 0.1);
  const pocketSquareMat = makeLionMat(0xc8b58a, 0.65, 0.05, 0.14);

  // 3. Bold Dark Brown/Black Waist Belt (#1E1A17) separating torso/vest from slate-grey pants
  const beltMat = makeLionMat(0x1e1a17, 0.42, 0.08, 0.22);

  // 4. Distinct Cool Light-Slate / Silver-Grey Pants (#9EA5B4, roughness 0.8)
  const trouserMat = makeLionMat(0x9ea5b4, 0.8, 0.02, 0.06, rig.flashMaterials);

  // 5. Warm Golden-Tan Lion Paws & Toes (#C4A47C) + Dark Claws (#221D1A)
  const pawFurMat = makeLionMat(0xc4a47c, 0.78, 0.0, 0.08, rig.flashMaterials);
  const pawShadeMat = makeLionMat(0xa0825b, 0.82, 0.0, 0.08, rig.flashMaterials);
  const clawMat = makeLionMat(0x221d1a, 0.4, 0.08, 0.24);

  // 6. Dark Espresso-Brown/Black Dress Shoes (#25201D) + Thick Dark Soles (#1A1715) (with white trim/laces)
  const shoeLeatherMat = makeLionMat(0x25201d, 0.44, 0.08, 0.22, rig.flashMaterials);
  const shoeSoleMat = makeLionMat(0x1a1715, 0.78, 0.05, 0.12);

  // 7. Distinct Lion Head Depth: Warmer Cream Face (#EADCC4) vs Bright Ivory Mane (#F2EFE9) & Shadow Mane (#C9BFA8)
  const furFaceMat = makeLionMat(0xeadcc4, 0.72, 0.0, 0.1, rig.flashMaterials);
  const maneOuterMat = makeLionMat(0xf2efe9, 0.78, 0.0, 0.08, rig.flashMaterials);
  const maneShadowMat = makeLionMat(0xc9bfa8, 0.85, 0.0, 0.05, rig.flashMaterials);
  const noseMat = makeLionMat(0x3a2626, 0.38, 0.04, 0.26);
  const innerEarMat = makeLionMat(0xb8946e, 0.74, 0.0, 0.08);

  // 8. Shiny Metallic Gold Buttons/Buckle (#FFD700, metalness 0.9, roughness 0.15) & Chunky Cuban Chains (#FFBF00, metalness 0.9, roughness 0.2)
  const goldButtonMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    roughness: 0.15,
    metalness: 0.9,
    envMapIntensity: 1.6,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });

  const goldChainMat = new THREE.MeshStandardMaterial({
    color: 0xffbf00,
    roughness: 0.2,
    metalness: 0.9,
    envMapIntensity: 1.7,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });

  const pendantFrontMat = new THREE.MeshStandardMaterial({
    map: createOgSheruPendantTexture(),
    color: 0xffffff,
    roughness: 0.26,
    metalness: 0.45,
    envMapIntensity: 1.05,
    emissive: new THREE.Color(0x2c1d04),
    emissiveIntensity: 0.16,
  });

  // === 1. PELVIS (COOL SLATE-GREY PANTS), BOLD DARK WAIST BELT + GOLD BUCKLE, OPEN BLAZER HEM & TAIL ===
  const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.25, 16), trouserMat);
  pelvisMesh.scale.set(1.05, 1, 0.86);
  pelvisMesh.name = 'sheru_pants_pelvis';
  rig.pelvis.add(pelvisMesh);

  // Bold dark brown/black waist belt (#1E1A17) clearly separating upper body from slate-grey pants
  const waistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.354, 0.354, 0.092, 18), beltMat);
  waistBelt.position.set(0, 0.095, 0);
  waistBelt.scale.set(1.06, 1, 0.888);
  waistBelt.name = 'sheru_waist_belt';
  rig.pelvis.add(waistBelt);

  // Shiny metallic gold rectangular belt buckle + pin at center front
  const beltBuckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.092, 0.036), goldButtonMat);
  beltBuckleFrame.position.set(0, 0.095, 0.318);
  beltBuckleFrame.name = 'sheru_belt_buckle';
  rig.pelvis.add(beltBuckleFrame);

  const beltBuckleInset = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.052, 0.04), beltMat);
  beltBuckleInset.position.set(0, 0.095, 0.319);
  rig.pelvis.add(beltBuckleInset);

  const beltBuckleProng = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.068, 0.042), goldButtonMat);
  beltBuckleProng.position.set(0, 0.095, 0.321);
  rig.pelvis.add(beltBuckleProng);

  // Open-front off-white blazer skirt framing the belt & light-grey pants cleanly
  const blazerSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.362, 0.398, 0.26, 16, 1, false, Math.PI * 0.22, Math.PI * 1.56),
    blazerMat,
  );
  blazerSkirt.position.set(0, -0.045, 0);
  blazerSkirt.scale.set(1.075, 1, 0.885);
  blazerSkirt.castShadow = true;
  rig.pelvis.add(blazerSkirt);

  // Flush darker blazer bottom hem band matching blazerSkirt's exact open-front arc
  const blazerHemTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.397, 0.402, 0.022, 16, 1, false, Math.PI * 0.22, Math.PI * 1.56),
    seamTrimMat,
  );
  blazerHemTrim.position.set(0, -0.17, 0);
  blazerHemTrim.scale.set(1.076, 1, 0.886);
  rig.pelvis.add(blazerHemTrim);

  [-1, 1].forEach((side) => {
    const hipFlap = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.034, 0.02), lapelMat);
    hipFlap.position.set(side * 0.262, -0.015, 0.262);
    hipFlap.rotation.y = side * 0.56;
    rig.pelvis.add(hipFlap);

    const hipFlapTrim = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.01, 0.023), seamTrimMat);
    hipFlapTrim.position.set(side * 0.262, -0.035, 0.263);
    hipFlapTrim.rotation.y = side * 0.56;
    rig.pelvis.add(hipFlapTrim);
  });

  // Animated Off-White Lion Tail peeking behind blazer
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.02, -0.32);
  rig.pelvis.add(tailPivot);
  rig.tailPivot = tailPivot;

  const tailSeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.35, 8), maneOuterMat);
  tailSeg1.position.set(0, -0.04, -0.15);
  tailSeg1.rotation.x = Math.PI * 0.38;
  tailPivot.add(tailSeg1);

  const tailSeg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.31, 8), maneOuterMat);
  tailSeg2.position.set(0, 0.06, -0.39);
  tailSeg2.rotation.x = Math.PI * 0.62;
  tailPivot.add(tailSeg2);

  const tailTuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.21, 8), maneShadowMat);
  tailTuft.position.set(0, 0.17, -0.52);
  tailTuft.rotation.x = -Math.PI * 0.35;
  tailPivot.add(tailTuft);

  // === 2. HIGH-CONTRAST 3-PIECE TORSO: OFF-WHITE BLAZER (#F5F5F2) + CREAM VEST (#E4DAC2) + GOLD BUTTONS ===
  const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.335, 0.76, 16), blazerMat);
  torsoMesh.position.y = 0.38;
  torsoMesh.scale.set(1.08, 1, 0.85);
  torsoMesh.castShadow = true;
  torsoMesh.name = 'sheru_blazer_torso';
  rig.torso.add(torsoMesh);

  // Distinct warm cream/champagne inner waistcoat (#E4DAC2) clearly separated from off-white blazer
  const vestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.088), vestMat);
  vestPanel.position.set(0, 0.35, 0.324);
  vestPanel.name = 'sheru_cream_vest';
  rig.torso.add(vestPanel);

  // Subtle vertical placket seam down the cream vest center
  const vestSeam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.54, 0.092), vestPlacketMat);
  vestSeam.position.set(0, 0.32, 0.327);
  rig.torso.add(vestSeam);

  // 4 shiny metallic gold waistcoat buttons (#FFD700, metalness 0.85, roughness 0.2)
  const vestButtonGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.022, 12);
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(vestButtonGeo, goldButtonMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.455 - i * 0.118, 0.376);
    rig.torso.add(btn);
  }

  // 2 shiny gold buttons along Sheru's right open blazer edge (-X)
  const jacketButtonGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.024, 12);
  [0.24, 0.085].forEach((by) => {
    const jBtn = new THREE.Mesh(jacketButtonGeo, goldButtonMat);
    jBtn.rotation.x = Math.PI / 2;
    jBtn.position.set(-0.185, by, 0.366);
    rig.torso.add(jBtn);
  });

  // Sculpted Off-White Notched Lapels + Darker Open-Coat Seam Trim + Structured Shoulder Pads
  [-1, 1].forEach((side) => {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.6, 0.096), lapelMat);
    lapel.position.set(side * 0.222, 0.42, 0.336);
    lapel.rotation.z = side * 0.175;
    lapel.rotation.y = -side * 0.18;
    lapel.castShadow = true;
    rig.torso.add(lapel);

    // Distinct dark charcoal inner edge trim (#3A3A44) outlining open white blazer against warm champagne-gold vest
    const lapelInnerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.615, 0.104), seamTrimMat);
    lapelInnerTrim.position.set(side * 0.148, 0.42, 0.344);
    lapelInnerTrim.rotation.z = side * 0.175;
    lapelInnerTrim.rotation.y = -side * 0.18;
    if (side === -1) lapelInnerTrim.name = 'sheru_blazer_trim';
    rig.torso.add(lapelInnerTrim);

    // Subtle dark charcoal outer lapel crease line
    const lapelOuterTrim = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.52, 0.1), seamTrimMat);
    lapelOuterTrim.position.set(side * 0.292, 0.45, 0.326);
    lapelOuterTrim.rotation.z = side * 0.175;
    lapelOuterTrim.rotation.y = -side * 0.18;
    rig.torso.add(lapelOuterTrim);

    // Lower open jacket front vertical charcoal trim below lapel down to belt
    const lowerCoatTrim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.25, 0.094), seamTrimMat);
    lowerCoatTrim.position.set(side * 0.165, 0.09, 0.338);
    rig.torso.add(lowerCoatTrim);

    // Structured tailored shoulder pad
    const shoulderPad = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.105, 0.355), blazerMat);
    shoulderPad.position.set(side * 0.39, 0.72, 0.0);
    shoulderPad.rotation.z = -side * 0.12;
    shoulderPad.castShadow = true;
    rig.torso.add(shoulderPad);
  });

  // Off-white suit jacket collar wrapping behind neck
  const suitCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.265, 0.055, 8, 18, Math.PI * 1.25),
    lapelMat,
  );
  suitCollar.rotation.x = Math.PI / 2;
  suitCollar.rotation.z = Math.PI * 0.875;
  suitCollar.position.set(0, 0.745, 0.015);
  rig.torso.add(suitCollar);

  // === LEFT CHEST (+X): CHAMPAGNE POCKET SQUARE + GOLD ROSETTE BROOCH & HANGING POCKET CHAIN ===
  const pocketWelt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.028), seamTrimMat);
  pocketWelt.position.set(0.262, 0.512, 0.348);
  pocketWelt.rotation.y = -0.28;
  rig.torso.add(pocketWelt);

  const pocketSquare = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.098, 4), pocketSquareMat);
  pocketSquare.position.set(0.266, 0.56, 0.35);
  pocketSquare.rotation.y = -0.28 + Math.PI * 0.25;
  pocketSquare.rotation.z = -0.2;
  pocketSquare.scale.set(1.1, 1.0, 0.38);
  rig.torso.add(pocketSquare);

  // Ornate gold rosette lapel brooch pin above left pocket
  const broochCore = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.024, 12), goldButtonMat);
  broochCore.rotation.x = Math.PI / 2;
  broochCore.position.set(0.21, 0.625, 0.39);
  broochCore.name = 'sheru_lapel_brooch';
  rig.torso.add(broochCore);

  // Double-draped metallic gold hanging pocket chains looping from brooch down to left pocket
  [0.072, 0.098].forEach((drop) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.21, 0.612, 0.39),
      new THREE.Vector3(0.24, 0.52 - (drop - 0.072), 0.386),
      new THREE.Vector3(0.286, 0.508 - (drop - 0.072) * 0.5, 0.368),
      new THREE.Vector3(0.318, 0.535, 0.348),
    ]);
    const chainTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0075, 6, false), goldChainMat);
    rig.torso.add(chainTube);
  });

  // === 3. THICK CHUNKY LAYERED METALLIC GOLD CUBAN CHAINS (#FFC400) + BOLD GOLD "OG" PENDANT ===
  const chainGroup = new THREE.Group();
  chainGroup.name = 'sheru_gold_chains';
  rig.torso.add(chainGroup);
  const linkGeo = new THREE.TorusGeometry(0.042, 0.021, 8, 14);

  const chainConfigs = [
    { count: 13, radiusX: 0.195, dropY: 0.155, baseY: 0.75, baseZ: 0.285 },
    { count: 15, radiusX: 0.225, dropY: 0.215, baseY: 0.745, baseZ: 0.295 },
  ];
  for (const cfg of chainConfigs) {
    for (let i = 0; i < cfg.count; i++) {
      const t = i / (cfg.count - 1);
      const angle = (t - 0.5) * Math.PI * 0.92;
      const x = Math.sin(angle) * cfg.radiusX;
      const y = cfg.baseY - Math.cos(angle) * cfg.dropY;
      const z = cfg.baseZ + Math.cos(angle) * 0.132;
      const link = new THREE.Mesh(linkGeo, goldChainMat);
      link.position.set(x, y, z);
      link.rotation.y = i % 2 === 0 ? 0.38 : -0.38;
      link.rotation.z = -angle * 0.85;
      chainGroup.add(link);
    }
  }

  // Gold bail ring linking lower Cuban chain cleanly above the bold "OG" pendant (zero overlap!)
  const pendantBail = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.01, 8, 12), goldChainMat);
  pendantBail.position.set(0, 0.505, 0.422);
  pendantBail.rotation.y = Math.PI / 2;
  chainGroup.add(pendantBail);

  // Bold sculpted metallic gold "OG" / "OG SHERU" pendant plaque hanging unobstructed over cream vest
  const pendantBacking = new THREE.Mesh(new THREE.BoxGeometry(0.224, 0.156, 0.03), goldChainMat);
  pendantBacking.position.set(0, 0.412, 0.422);
  pendantBacking.name = 'sheru_og_pendant';
  chainGroup.add(pendantBacking);

  const pendantFace = new THREE.Mesh(new THREE.PlaneGeometry(0.208, 0.142), pendantFrontMat);
  pendantFace.position.set(0, 0.412, 0.439);
  chainGroup.add(pendantFace);

  // === 4. SHARP STYLIZED PROCEDURAL 3D WHITE LION HEAD WITH GLOSSY BLACK AVIATORS (NO GLB) ===
  buildSheruStylizedHead(
    rig,
    furFaceMat,
    maneOuterMat,
    maneShadowMat,
    noseMat,
    clawMat,
    innerEarMat,
    pawShadeMat,
  );

  // === 5. HIGH-CONTRAST SUIT LIMBS, GOLD WRISTWATCH, TAN CLAWED PAWS & HYBRID OXFORD SHOE-PAWS ===
  addLionSuitLimbs(
    rig,
    blazerMat,
    trouserMat,
    seamTrimMat,
    lapelMat,
    pawFurMat,
    pawShadeMat,
    goldChainMat,
    clawMat,
    shoeLeatherMat,
    shoeSoleMat,
  );

  // === 6. PAISA FLEX CURRENCY STACK PROP IN RIGHT PAW ===
  const cashBundle = new THREE.Group();
  const noteMat = makeMat(0x22c55e, 0.5, 0.08);
  const stack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.15), noteMat);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.16), goldButtonMat);
  cashBundle.add(stack, band);
  cashBundle.position.set(0, -0.4, 0.14);
  cashBundle.visible = false;
  rig.rightElbow.add(cashBundle);
  rig.handProp = cashBundle;
}

let sharedBillaFurTex: THREE.CanvasTexture | null = null;
let sharedBillaVestTex: THREE.CanvasTexture | null = null;
let sharedSwatterMeshTex: THREE.CanvasTexture | null = null;

function createBillaTabbyFurTexture(): THREE.CanvasTexture {
  if (sharedBillaFurTex) return sharedBillaFurTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Vibrant ginger-orange tabby fur base (#F28C28)
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#FB9E3A');
  bg.addColorStop(0.5, '#F28C28');
  bg.addColorStop(1, '#DC7618');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm tabby fur grain
  ctx.fillStyle = 'rgba(255, 241, 214, 0.12)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 2);
  }

  // Bold burnt-sienna tiger-stripe bands (#8C340B) for unmistakable street tabby look
  ctx.fillStyle = '#8C340B';
  const stripeYs = [28, 76, 128, 178, 224];
  for (let i = 0; i < stripeYs.length; i++) {
    const sy = stripeYs[i];
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.quadraticCurveTo(64, sy - 10, 128, sy + 2);
    ctx.quadraticCurveTo(192, sy + 12, 256, sy - 2);
    ctx.lineTo(256, sy + 14);
    ctx.quadraticCurveTo(192, sy + 24, 128, sy + 16);
    ctx.quadraticCurveTo(64, sy + 4, 0, sy + 14);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  sharedBillaFurTex = tex;
  return tex;
}

function createBillaVestTexture(): THREE.CanvasTexture {
  if (sharedBillaVestTex) return sharedBillaVestTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Sleek dark street-brawler vest (#231F36) with warm cream tabby chest V-neck (zero spiral!)
  ctx.fillStyle = '#231F36';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle stitched denim/canvas weave
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Center warm cream tabby chest fur peeking down open V-neck street vest
  ctx.fillStyle = '#FFF1D6';
  ctx.beginPath();
  ctx.moveTo(86, 14);
  ctx.lineTo(170, 14);
  ctx.quadraticCurveTo(156, 136, 128, 224);
  ctx.quadraticCurveTo(100, 136, 86, 14);
  ctx.closePath();
  ctx.fill();

  // Soft ginger chest tuft marks inside cream fur
  ctx.fillStyle = '#F28C28';
  ctx.beginPath();
  ctx.moveTo(128, 72);
  ctx.lineTo(116, 92);
  ctx.lineTo(128, 86);
  ctx.lineTo(140, 92);
  ctx.closePath();
  ctx.fill();

  // Bold crimson & gold street vest lapels/trim flanking the cream chest
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(82, 14);
  ctx.quadraticCurveTo(96, 136, 128, 228);
  ctx.quadraticCurveTo(160, 136, 174, 14);
  ctx.stroke();

  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(78, 232);
  ctx.moveTo(192, 24);
  ctx.lineTo(178, 232);
  ctx.stroke();

  // Gold brawler star emblem on left chest pocket
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(46, 114, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(46, 114, 7, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedBillaVestTex = tex;
  return tex;
}

function createSwatterMeshTexture(): THREE.CanvasTexture {
  if (sharedSwatterMeshTex) return sharedSwatterMeshTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Vibrant neon-green flyswatter base
  ctx.fillStyle = '#4ADE80';
  ctx.fillRect(0, 0, 128, 128);

  // Dark perforated flyswatter mesh holes
  ctx.fillStyle = '#14532D';
  const cols = 6;
  const rows = 5;
  const padX = 14;
  const padY = 14;
  const cellW = (128 - padX * 2) / cols;
  const cellH = (128 - padY * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = padX + c * cellW + 3;
      const y = padY + r * cellH + 3;
      ctx.beginPath();
      ctx.roundRect(x, y, cellW - 6, cellH - 6, 3);
      ctx.fill();
    }
  }

  // Bright yellow cartoon border frame
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedSwatterMeshTex = tex;
  return tex;
}

function addBillaTabbyLimbs(
  rig: FighterRig,
  gingerFurMat: THREE.MeshStandardMaterial,
  creamPawMat: THREE.MeshStandardMaterial,
  wrapMat: THREE.MeshStandardMaterial,
  bandanaRedMat: THREE.MeshStandardMaterial,
  darkLineMat: THREE.MeshStandardMaterial,
): void {
  // === ATHLETIC GINGER TABBY ARMS + STREET-FIGHTER FINGERLESS WRAPS & CREAM CAT PAWS ===
  const upperArmGeo = new THREE.CapsuleGeometry(0.072, 0.25, 6, 10);
  const lowerArmGeo = new THREE.CapsuleGeometry(0.065, 0.24, 6, 10);
  const wristTapeGeo = new THREE.TorusGeometry(0.082, 0.026, 8, 12);
  const palmGeo = new THREE.SphereGeometry(0.138, 12, 10);
  const fingerGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const knuckleGeo = new THREE.BoxGeometry(0.13, 0.055, 0.06);

  const armSides: Array<{ shoulder: THREE.Group; elbow: THREE.Group; side: -1 | 1 }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, side: -1 },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, side: 1 },
  ];

  for (const { shoulder, elbow, side } of armSides) {
    const upper = new THREE.Mesh(upperArmGeo, gingerFurMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    shoulder.add(upper);

    const lower = new THREE.Mesh(lowerArmGeo, gingerFurMat);
    lower.position.y = -0.15;
    lower.castShadow = true;
    elbow.add(lower);

    // Crimson street-fighter wrist tape
    const cuff = new THREE.Mesh(wristTapeGeo, bandanaRedMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.275;
    elbow.add(cuff);

    const gloveGroup = new THREE.Group();
    gloveGroup.position.set(0, -0.375, 0.025);
    elbow.add(gloveGroup);

    // Dark street fingerless brawler wrap over palm
    const palm = new THREE.Mesh(palmGeo, wrapMat);
    palm.scale.set(1.06, 0.92, 1.04);
    palm.castShadow = true;
    gloveGroup.add(palm);

    const knucklePad = new THREE.Mesh(knuckleGeo, bandanaRedMat);
    knucklePad.position.set(0, -0.02, 0.115);
    gloveGroup.add(knucklePad);

    // Warm cream tabby paw fingers peeking from fingerless wraps
    [-0.072, 0, 0.072].forEach((fx) => {
      const finger = new THREE.Mesh(fingerGeo, creamPawMat);
      finger.position.set(fx, -0.09, 0.065);
      finger.scale.set(0.92, 1.18, 1.04);
      gloveGroup.add(finger);
    });
    const thumb = new THREE.Mesh(fingerGeo, creamPawMat);
    thumb.position.set(-side * 0.12, -0.01, 0.058);
    thumb.scale.set(1.0, 0.94, 1.0);
    gloveGroup.add(thumb);
  }

  // === ATHLETIC GINGER TABBY LEGS + CRIMSON-AND-CREAM STREET SNEAKERS ===
  const thighGeo = new THREE.CapsuleGeometry(0.092, 0.16, 6, 10);
  const shinGeo = new THREE.CapsuleGeometry(0.08, 0.15, 6, 10);
  const soleGeo = new THREE.CylinderGeometry(0.132, 0.146, 0.065, 14);
  const shoeUpperGeo = new THREE.SphereGeometry(0.132, 12, 10);
  const laceStripeGeo = new THREE.BoxGeometry(0.085, 0.024, 0.09);

  [
    [rig.leftHip, rig.leftKnee],
    [rig.rightHip, rig.rightKnee],
  ].forEach(([hip, knee]) => {
    const thigh = new THREE.Mesh(thighGeo, gingerFurMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(shinGeo, gingerFurMat);
    shin.position.y = -0.13;
    shin.castShadow = true;
    knee.add(shin);

    // Street-fighter red-and-cream sneaker
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.31, 0.085);
    knee.add(footGroup);

    const sole = new THREE.Mesh(soleGeo, creamPawMat);
    sole.position.y = -0.022;
    sole.scale.set(0.98, 1.0, 1.62);
    sole.castShadow = true;
    footGroup.add(sole);

    const shoeUpper = new THREE.Mesh(shoeUpperGeo, bandanaRedMat);
    shoeUpper.position.set(0, 0.032, 0.01);
    shoeUpper.scale.set(0.95, 0.62, 1.48);
    shoeUpper.castShadow = true;
    footGroup.add(shoeUpper);

    const laceStrip = new THREE.Mesh(laceStripeGeo, creamPawMat);
    laceStrip.position.set(0, 0.082, 0.075);
    laceStrip.rotation.x = 0.25;
    footGroup.add(laceStrip);

    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.06), darkLineMat);
    toeCap.position.set(0, 0.02, 0.195);
    footGroup.add(toeCap);
  });
}

function buildBillaBoss(rig: FighterRig): void {
  // Grounded agile street-cat proportions (exact bone hierarchy & hitboxes preserved)
  rig.pelvis.position.set(0, 0.68, 0);
  rig.torso.position.set(0, 0.1, 0);
  rig.head.position.set(0, 0.84, 0);
  rig.leftShoulder.position.set(-0.3, 0.65, 0);
  rig.rightShoulder.position.set(0.3, 0.65, 0);
  rig.leftElbow.position.set(0, -0.34, 0);
  rig.rightElbow.position.set(0, -0.34, 0);
  rig.leftHip.position.set(-0.17, -0.02, 0);
  rig.rightHip.position.set(0.17, -0.02, 0);
  rig.leftKnee.position.set(0, -0.28, 0);
  rig.rightKnee.position.set(0, -0.28, 0);

  // Original Vibrant Ginger-Orange Tabby Fur (#F28C28) + Burnt-Sienna Stripes (#8C340B)
  const billaFurTex = createBillaTabbyFurTexture();
  const gingerFurMat = new THREE.MeshStandardMaterial({
    map: billaFurTex,
    color: 0xffffff,
    roughness: 0.64,
    metalness: 0,
    envMapIntensity: 0.24,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(gingerFurMat);

  const solidGingerMat = new THREE.MeshStandardMaterial({
    color: 0xf28c28,
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.24,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(solidGingerMat);

  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x8c340b,
    roughness: 0.68,
    metalness: 0,
    envMapIntensity: 0.2,
  });

  const creamFurMat = new THREE.MeshStandardMaterial({
    color: 0xfff1d6,
    roughness: 0.78,
    metalness: 0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(creamFurMat);

  const darkCharcoalMat = new THREE.MeshStandardMaterial({
    color: 0x231a17,
    roughness: 0.42,
    metalness: 0.05,
    envMapIntensity: 0.35,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });

  const vestClothMat = new THREE.MeshStandardMaterial({
    color: 0x231f36,
    roughness: 0.76,
    metalness: 0.04,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(vestClothMat);

  const bandanaRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.65,
    metalness: 0.04,
    envMapIntensity: 0.26,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(bandanaRedMat);

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.24,
    metalness: 0.82,
    envMapIntensity: 1.15,
  });

  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0,
    envMapIntensity: 0.25,
  });

  const amberGreenIrisMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.22,
    metalness: 0.06,
    envMapIntensity: 0.55,
  });
  rig.billaEyeGlowMats = [eyeWhiteMat, amberGreenIrisMat];

  // === ATHLETIC GINGER TABBY TORSO + SLEEK STREET BRAWLER VEST (ZERO BELLY SPIRAL!) ===
  const torsoProfile = [
    new THREE.Vector2(0.02, -0.14),
    new THREE.Vector2(0.28, -0.12),
    new THREE.Vector2(0.39, 0.02),
    new THREE.Vector2(0.41, 0.18),
    new THREE.Vector2(0.38, 0.36),
    new THREE.Vector2(0.33, 0.54),
    new THREE.Vector2(0.25, 0.72),
    new THREE.Vector2(0.18, 0.84),
    new THREE.Vector2(0.02, 0.85),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 18);
  const torsoMesh = new THREE.Mesh(torsoGeo, vestClothMat);
  torsoMesh.scale.set(1.02, 1.0, 0.94);
  torsoMesh.castShadow = true;
  rig.torso.add(torsoMesh);

  // Street Vest Front Panel with Warm Cream Chest Fur & Gold Trim (NO spiral!)
  const vestTex = createBillaVestTexture();
  const vestFrontMat = new THREE.MeshStandardMaterial({
    map: vestTex,
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.04,
    envMapIntensity: 0.24,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const vestPanel = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), vestFrontMat);
  vestPanel.rotation.y = -Math.PI / 2;
  vestPanel.position.set(0, 0.28, 0.255);
  vestPanel.scale.set(0.46, 0.98, 0.88);
  rig.torso.add(vestPanel);

  // Raised Street Vest Collar + Gold Waist Belt Buckle
  const vestCollar = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.042, 8, 16), bandanaRedMat);
  vestCollar.rotation.x = Math.PI / 2 + 0.16;
  vestCollar.position.set(0, 0.74, 0.02);
  rig.torso.add(vestCollar);

  const beltBand = new THREE.Mesh(new THREE.CylinderGeometry(0.395, 0.395, 0.095, 16), darkCharcoalMat);
  beltBand.position.set(0, 0.03, 0);
  beltBand.scale.set(1.03, 1, 0.95);
  rig.torso.add(beltBand);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.095, 0.06), goldTrimMat);
  beltBuckle.position.set(0, 0.03, 0.375);
  rig.torso.add(beltBuckle);

  // === STRIPED GINGER TABBY TAIL WITH CREAM TIP ===
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.04, -0.35);
  rig.pelvis.add(tailPivot);
  rig.tailPivot = tailPivot;

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.02, -0.22),
    new THREE.Vector3(0.06, 0.14, -0.44),
    new THREE.Vector3(0.02, 0.36, -0.54),
    new THREE.Vector3(-0.04, 0.52, -0.48),
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.058, 8, false), gingerFurMat);
  tailMesh.castShadow = true;
  tailPivot.add(tailMesh);

  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), creamFurMat);
  tailTip.position.set(-0.04, 0.52, -0.48);
  tailPivot.add(tailTip);

  // === ORIGINAL GINGER STREET TABBY HEAD, CRIMSON BANDANA, POINTED TABBY EARS & DARK CAT NOSE ===
  const headMesh = createHeadMesh(rig.face.texture, 0.38);
  headMesh.position.y = 0.21;
  headMesh.scale.set(1.18, 0.9, 0.92);
  const headMat = headMesh.material as THREE.MeshStandardMaterial;
  headMat.roughness = 0.62;
  headMat.metalness = 0;
  headMat.envMapIntensity = 0.24;
  rig.flashMaterials.push(headMat);
  rig.head.add(headMesh);

  // Sculpted Warm Cream Cat Muzzle Puffs + Dark Triangular Cat Nose (#231A17 — ZERO red nose!)
  [-1, 1].forEach((side) => {
    const muzzlePuff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), creamFurMat);
    muzzlePuff.position.set(side * 0.088, 0.185, 0.325);
    muzzlePuff.scale.set(1.12, 0.85, 0.78);
    rig.head.add(muzzlePuff);
  });

  const darkCatNose = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.09, 6), darkCharcoalMat);
  darkCatNose.position.set(0, 0.255, 0.39);
  darkCatNose.rotation.x = Math.PI * 0.55;
  darkCatNose.rotation.z = Math.PI;
  darkCatNose.scale.set(1.22, 0.85, 0.82);
  darkCatNose.castShadow = true;
  rig.head.add(darkCatNose);

  // Tufted Ginger Tabby Cheeks + Dark Whiskers + Gold Street Earring
  const cheekTuftGeo = new THREE.ConeGeometry(0.155, 0.28, 10);
  const whiskerGeo = new THREE.ConeGeometry(0.012, 0.3, 6);

  [-1, 1].forEach((side) => {
    const cheekTuft = new THREE.Mesh(cheekTuftGeo, solidGingerMat);
    cheekTuft.position.set(side * 0.42, 0.16, 0.04);
    cheekTuft.rotation.z = -side * Math.PI * 0.52;
    cheekTuft.scale.set(0.95, 1.0, 0.72);
    cheekTuft.castShadow = true;
    rig.head.add(cheekTuft);

    // Burnt-sienna cheek stripe accent
    const cheekStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.04), stripeMat);
    cheekStripe.position.set(side * 0.35, 0.2, 0.23);
    cheekStripe.rotation.z = -side * 0.18;
    rig.head.add(cheekStripe);

    [-1, 1].forEach((wy) => {
      const whisker = new THREE.Mesh(whiskerGeo, darkCharcoalMat);
      whisker.position.set(side * 0.52, 0.18 + wy * 0.045, 0.18);
      whisker.rotation.z = -side * (Math.PI * 0.5 - wy * 0.22);
      rig.head.add(whisker);
    });
  });

  // Crimson Street-Fighter Forehead Bandana (hugs skull flush at forehead above eyes) + Knot & Trailing Tails
  const bandanaRing = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.044, 10, 24), bandanaRedMat);
  bandanaRing.rotation.x = Math.PI / 2 + 0.06;
  bandanaRing.position.set(0, 0.445, -0.005);
  bandanaRing.scale.set(1.08, 0.86, 1.0);
  rig.head.add(bandanaRing);

  const bandanaGoldBadge = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.058, 0.04), goldTrimMat);
  bandanaGoldBadge.position.set(0, 0.46, 0.285);
  rig.head.add(bandanaGoldBadge);

  const bandanaKnot = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), bandanaRedMat);
  bandanaKnot.position.set(0, 0.435, -0.285);
  rig.head.add(bandanaKnot);

  [-1, 1].forEach((side) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.25, 0.022), bandanaRedMat);
    tail.position.set(side * 0.072, 0.32, -0.36);
    tail.rotation.x = 0.45;
    tail.rotation.z = side * 0.3;
    rig.head.add(tail);
  });

  // Natural Wide-Set Pointed Ginger Tabby Cat Ears (Seated flush above bandana)
  const outerEarGeo = new THREE.ConeGeometry(0.122, 0.34, 8);
  const innerEarGeo = new THREE.ConeGeometry(0.07, 0.22, 6);
  const earTipGeo = new THREE.ConeGeometry(0.056, 0.115, 6);
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(outerEarGeo, solidGingerMat);
    ear.position.set(side * 0.23, 0.58, -0.015);
    ear.rotation.z = -side * 0.32;
    ear.scale.set(1.0, 1.0, 0.64);
    ear.castShadow = true;
    rig.head.add(ear);

    const innerEar = new THREE.Mesh(innerEarGeo, creamFurMat);
    innerEar.position.set(side * 0.22, 0.56, 0.032);
    innerEar.rotation.z = -side * 0.32;
    innerEar.scale.set(1.0, 1.0, 0.45);
    rig.head.add(innerEar);

    const earTip = new THREE.Mesh(earTipGeo, stripeMat);
    earTip.position.set(side * 0.275, 0.705, -0.015);
    earTip.rotation.z = -side * 0.32;
    earTip.scale.set(1.0, 1.0, 0.64);
    rig.head.add(earTip);
  });

  // Gold Street Hoop Earring on Left Ear
  const hoopEarring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 8, 12), goldTrimMat);
  hoopEarring.position.set(-0.33, 0.5, 0.02);
  hoopEarring.rotation.y = Math.PI * 0.35;
  rig.head.add(hoopEarring);

  // Expressive Street-Cat Eyes (Preserves billaEyesGroup, billaPupils, billaEyeGlowMats for Super VFX!)
  const eyesGroup = new THREE.Group();
  eyesGroup.position.set(0, 0.38, 0.295);
  rig.head.add(eyesGroup);
  rig.billaEyesGroup = eyesGroup;

  const rimGeo = new THREE.SphereGeometry(0.098, 12, 10);
  const scleraGeo = new THREE.SphereGeometry(0.088, 14, 12);
  const irisGeo = new THREE.SphereGeometry(0.054, 12, 10);
  const pupilGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const glintGeo = new THREE.SphereGeometry(0.015, 8, 8);

  [-1, 1].forEach((side) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.135, 0, 0);
    eyesGroup.add(eyeSocket);

    const rim = new THREE.Mesh(rimGeo, darkCharcoalMat);
    rim.scale.set(1.08, 1.28, 0.36);
    eyeSocket.add(rim);

    const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
    sclera.position.z = 0.012;
    sclera.scale.set(1.02, 1.22, 0.44);
    eyeSocket.add(sclera);

    // Determined tabby fighter brow hood
    const eyelidHood = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.072, 0.072), solidGingerMat);
    eyelidHood.position.set(0, 0.095, 0.032);
    eyelidHood.rotation.z = side * 0.26;
    eyeSocket.add(eyelidHood);

    const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.032, 0.082), stripeMat);
    browRidge.position.set(0, 0.068, 0.044);
    browRidge.rotation.z = side * 0.26;
    eyeSocket.add(browRidge);

    const pupilGroup = new THREE.Group();
    pupilGroup.position.set(-side * 0.01, -0.01, 0.044);
    eyeSocket.add(pupilGroup);
    rig.billaPupils.push(pupilGroup);

    const iris = new THREE.Mesh(irisGeo, amberGreenIrisMat);
    iris.scale.set(1.04, 1.32, 0.36);
    pupilGroup.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, darkCharcoalMat);
    pupil.position.z = 0.012;
    pupil.scale.set(0.75, 1.38, 0.3);
    pupilGroup.add(pupil);

    const glint = new THREE.Mesh(glintGeo, eyeWhiteMat);
    glint.position.set(-0.015, 0.028, 0.02);
    pupilGroup.add(glint);
  });

  // === ATHLETIC GINGER TABBY LIMBS, FINGERLESS WRAPS & STREET SNEAKERS ===
  addBillaTabbyLimbs(rig, gingerFurMat, creamFurMat, vestClothMat, bandanaRedMat, darkCharcoalMat);

  // === CHUNKY 3D NEON-GREEN & YELLOW GIANT FLYSWATTER PROP ("SWATTER SMASH") ===
  const swatter = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.3,
    metalness: 0.1,
    envMapIntensity: 0.6,
  });
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.32,
    metalness: 0.08,
    envMapIntensity: 0.5,
  });
  const paddleSideMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    roughness: 0.28,
    metalness: 0.1,
    emissive: new THREE.Color(0x22c55e),
    emissiveIntensity: 0.16,
  });
  const paddleFaceMat = new THREE.MeshStandardMaterial({
    map: createSwatterMeshTexture(),
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.05,
    emissive: new THREE.Color(0x4ade80),
    emissiveIntensity: 0.14,
  });

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.34, 10), handleMat);
  grip.position.y = 0.12;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 1.15, 10), shaftMat);
  shaft.position.y = 0.82;
  const neckCollar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.09), handleMat);
  neckCollar.position.y = 1.32;

  const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.66, 0.075), [
    paddleSideMat,
    paddleSideMat,
    paddleSideMat,
    paddleSideMat,
    paddleFaceMat,
    paddleFaceMat,
  ]);
  paddle.position.y = 1.66;
  paddle.castShadow = true;

  swatter.add(grip, shaft, neckCollar, paddle);
  swatter.position.set(0, -0.38, 0.12);
  swatter.rotation.x = Math.PI * 0.5;
  swatter.visible = false;
  rig.rightElbow.add(swatter);
  rig.handProp = swatter;
}

let sharedNetaHairTex: THREE.CanvasTexture | null = null;
let sharedNetaKurtaTex: THREE.CanvasTexture | null = null;
let sharedNetaGamchaTex: THREE.CanvasTexture | null = null;
let sharedDharnaBannerTex: THREE.CanvasTexture | null = null;

function createNetaHairTexture(): THREE.CanvasTexture {
  if (sharedNetaHairTex) return sharedNetaHairTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Short salt-and-pepper base (#55595E)
  ctx.fillStyle = '#55595E';
  ctx.fillRect(0, 0, 256, 256);

  // Combed directional dark & silver-grey salt-and-pepper hair strands
  for (let i = 0; i < 140; i++) {
    const x = (i * 19) % 256;
    const y = (i * 37) % 256;
    ctx.strokeStyle = i % 3 === 0 ? '#CBD5E1' : i % 3 === 1 ? '#94A3B8' : '#33373B';
    ctx.lineWidth = i % 4 === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 34, y + 10);
    ctx.stroke();
  }

  // Subtle neat side-part seam line
  ctx.strokeStyle = '#9E6E4F';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 42);
  ctx.lineTo(108, 165);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  sharedNetaHairTex = tex;
  return tex;
}

function createNetaKurtaTexture(): THREE.CanvasTexture {
  if (sharedNetaKurtaTex) return sharedNetaKurtaTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Warm dusty beige / off-white humble khadi cotton (#D5C9B6 so it contrasts clearly against Sheru's suit)
  ctx.fillStyle = '#D5C9B6';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic handloom khadi weave texture
  ctx.fillStyle = 'rgba(115, 100, 80, 0.11)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = 'rgba(255, 248, 236, 0.15)';
  for (let x = 0; x < 256; x += 8) {
    ctx.fillRect(x, 0, 2, 256);
  }

  // Front Kurta Placket & Collar Stitch centered at u = 0.5 (x = 128)
  const cx = 128;
  ctx.fillStyle = '#C2B49E';
  ctx.fillRect(cx - 12, 6, 24, 118);
  ctx.strokeStyle = '#7A6E5C';
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 12, 6, 24, 118);

  // Subtle top collar neckband border
  ctx.strokeStyle = '#857865';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(256, 14);
  ctx.stroke();

  // 3 modest wooden/off-white kurta buttons down the placket
  [36, 68, 100].forEach((by) => {
    ctx.fillStyle = '#EFE7D8';
    ctx.strokeStyle = '#5C5144';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, by, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedNetaKurtaTex = tex;
  return tex;
}

function createNetaGamchaTexture(): THREE.CanvasTexture {
  if (sharedNetaGamchaTex) return sharedNetaGamchaTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Warm off-white base weave (#EDE6DA)
  ctx.fillStyle = '#EDE6DA';
  ctx.fillRect(0, 0, 256, 256);

  // Authentic sharp red-and-white checkered gamcha weave (#C84B42)
  const step = 32;
  ctx.fillStyle = '#C84B42';
  for (let x = 0; x < 256; x += step) {
    ctx.fillRect(x, 0, 15, 256);
  }
  ctx.fillStyle = 'rgba(200, 75, 66, 0.72)';
  for (let y = 0; y < 256; y += step) {
    ctx.fillRect(0, y, 256, 15);
  }

  // Deep crimson thread intersections for authentic handloom depth
  ctx.fillStyle = '#9E322B';
  for (let x = 0; x < 256; x += step) {
    for (let y = 0; y < 256; y += step) {
      ctx.fillRect(x, y, 15, 15);
    }
  }

  // Fine off-white pinstripe highlight
  ctx.strokeStyle = 'rgba(237, 230, 218, 0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 7; i < 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  sharedNetaGamchaTex = tex;
  return tex;
}

function createDharnaBannerTexture(): THREE.CanvasTexture {
  if (sharedDharnaBannerTex) return sharedDharnaBannerTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Translucent golden-saffron protest placard band
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(245, 158, 11, 0.92)');
  grad.addColorStop(0.5, 'rgba(253, 224, 71, 0.96)');
  grad.addColorStop(1, 'rgba(234, 88, 12, 0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 12, 512, 104);

  // Crisp saffron/crimson placard borders
  ctx.fillStyle = '#7C2D12';
  ctx.fillRect(0, 12, 512, 10);
  ctx.fillRect(0, 106, 512, 10);

  // Bold repeating "DHARNA!" protest typography
  ctx.fillStyle = '#450A0A';
  ctx.font = '900 44px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ DHARNA! ★ DHARNA! ★', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  sharedDharnaBannerTex = tex;
  return tex;
}

function addNetaLimbs(
  rig: FighterRig,
  kurtaMat: THREE.MeshStandardMaterial,
  pajamaMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
  chappalMat: THREE.MeshStandardMaterial,
  kalavaRedMat: THREE.MeshStandardMaterial,
  kalavaOrangeMat: THREE.MeshStandardMaterial,
): void {
  // === HALF-SLEEVE LOOSE KURTA UPPER ARMS + BARE MEDIUM-BROWN FOREARMS + RIGHT WRIST KALAVA ===
  const sleeveGeo = new THREE.CylinderGeometry(0.118, 0.132, 0.3, 12);
  const forearmGeo = new THREE.CapsuleGeometry(0.088, 0.21, 6, 10);
  const handGeo = new THREE.SphereGeometry(0.118, 10, 10);

  const armSides: Array<{ shoulder: THREE.Group; elbow: THREE.Group; side: -1 | 1 }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, side: -1 },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, side: 1 },
  ];

  for (const { shoulder, elbow, side } of armSides) {
    // Loose dusty off-white half-sleeve kurta arm
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), kurtaMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(sleeveGeo, kurtaMat);
    upperSleeve.position.y = -0.15;
    upperSleeve.castShadow = true;
    shoulder.add(upperSleeve);

    // Bare brown forearm
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.y = -0.14;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Thin Red-Orange Sacred Thread (Kalava) wrapped around his right wrist
    if (side === 1) {
      const k1 = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.019, 6, 14), kalavaRedMat);
      k1.rotation.x = Math.PI / 2;
      k1.position.y = -0.228;
      elbow.add(k1);

      const k2 = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.016, 6, 14), kalavaOrangeMat);
      k2.rotation.x = Math.PI / 2 + 0.16;
      k2.position.y = -0.248;
      elbow.add(k2);
    }

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.3;
    hand.scale.set(0.95, 1.05, 1.02);
    hand.castShadow = true;
    elbow.add(hand);
  }

  // === LOOSE DUSTY OFF-WHITE PAJAMA LEGS + BARE FEET IN CRISS-CROSS LEATHER DESI CHAPPALS ===
  const thighGeo = new THREE.CapsuleGeometry(0.142, 0.24, 6, 12);
  const shinGeo = new THREE.CapsuleGeometry(0.126, 0.19, 6, 12);
  const cuffGeo = new THREE.CylinderGeometry(0.128, 0.136, 0.07, 12);
  const ankleGeo = new THREE.CylinderGeometry(0.078, 0.082, 0.11, 10);
  const bareFootGeo = new THREE.BoxGeometry(0.185, 0.075, 0.28);
  const toeBumpGeo = new THREE.SphereGeometry(0.036, 8, 8);
  const chappalSoleGeo = new THREE.BoxGeometry(0.23, 0.044, 0.37);
  const strapGeo = new THREE.BoxGeometry(0.235, 0.026, 0.052);

  [
    [rig.leftHip, rig.leftKnee],
    [rig.rightHip, rig.rightKnee],
  ].forEach(([hip, knee]) => {
    const thigh = new THREE.Mesh(thighGeo, pajamaMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(shinGeo, pajamaMat);
    shin.position.y = -0.17;
    shin.castShadow = true;
    knee.add(shin);

    const cuff = new THREE.Mesh(cuffGeo, pajamaMat);
    cuff.position.y = -0.295;
    knee.add(cuff);

    // Bare medium-brown ankle & foot resting on desi chappal
    const ankle = new THREE.Mesh(ankleGeo, skinMat);
    ankle.position.set(0, -0.355, 0.01);
    knee.add(ankle);

    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.415, 0.065);
    knee.add(footGroup);

    // Flat dark brown/charcoal leather desi chappal sole (#3A332E)
    const sole = new THREE.Mesh(chappalSoleGeo, chappalMat);
    sole.position.set(0, -0.032, 0.015);
    sole.castShadow = true;
    footGroup.add(sole);

    // Bare brown foot resting on top of the chappal sole
    const bareFoot = new THREE.Mesh(bareFootGeo, skinMat);
    bareFoot.position.set(0, 0.015, 0.01);
    bareFoot.castShadow = true;
    footGroup.add(bareFoot);

    // Subtle bare toes peeking out front of chappal
    [-0.052, 0, 0.052].forEach((tx) => {
      const toe = new THREE.Mesh(toeBumpGeo, skinMat);
      toe.position.set(tx, 0.008, 0.155);
      toe.scale.set(0.9, 0.78, 1.05);
      footGroup.add(toe);
    });

    // Criss-cross dark leather chappal straps arching across bare foot
    [-1, 1].forEach((dir) => {
      const strap = new THREE.Mesh(strapGeo, chappalMat);
      strap.position.set(0, 0.054, 0.045);
      strap.rotation.y = dir * 0.44;
      footGroup.add(strap);
    });
  });
}

function buildGaribSenaNeta(rig: FighterRig): void {
  // Lean everyday grassroots activist proportions
  rig.leftShoulder.position.set(-0.39, 0.65, 0);
  rig.rightShoulder.position.set(0.39, 0.65, 0);
  rig.head.position.set(0, 0.87, 0);

  // Humble Matte Cotton & Earthy Materials (zero pure white washout under studio spotlights!)
  const kurtaPlainMat = new THREE.MeshStandardMaterial({
    color: 0xd5c9b6, // Warm slightly dusty beige/off-white cotton (distinct from Sheru's crisp white suit)
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(kurtaPlainMat);

  const kurtaPlacketMat = new THREE.MeshStandardMaterial({
    map: createNetaKurtaTexture(),
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(kurtaPlacketMat);

  const pajamaWeaveTex = createFabricWeaveTexture('#CBBFA9', 'rgba(92,80,62,0.12)', 'rgba(255,248,236,0.10)', 3);
  const jholaWeaveTex = createFabricWeaveTexture('#A8977C', 'rgba(66,54,38,0.16)', 'rgba(235,222,198,0.10)', 4);

  const pajamaMat = new THREE.MeshStandardMaterial({
    map: pajamaWeaveTex,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(pajamaMat);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xb87d56, // Warm medium-brown skin (#B87D56) in satin-matte finish
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.24,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(skinMat);

  const gamchaMat = new THREE.MeshStandardMaterial({
    map: createNetaGamchaTexture(),
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(gamchaMat);

  const fringeCreamMat = new THREE.MeshStandardMaterial({
    color: 0xede6da,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.18,
  });
  const fringeRedMat = new THREE.MeshStandardMaterial({
    color: 0xc84b42,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.18,
  });

  const jholaMat = new THREE.MeshStandardMaterial({
    map: jholaWeaveTex,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.14,
  });
  const jholaStrapMat = new THREE.MeshStandardMaterial({
    color: 0x877459,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.14,
  });
  const jholaInsideMat = new THREE.MeshStandardMaterial({
    color: 0x423a2e,
    roughness: 0.95,
    metalness: 0,
    envMapIntensity: 0.1,
  });

  const chappalMat = new THREE.MeshStandardMaterial({
    color: 0x3a332e, // Dark brown/charcoal leather desi chappals (#3A332E)
    roughness: 0.72,
    metalness: 0.05,
    envMapIntensity: 0.25,
  });

  const kalavaRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.82,
    metalness: 0,
    envMapIntensity: 0.2,
  });
  const kalavaOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.82,
    metalness: 0,
    envMapIntensity: 0.2,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    map: createNetaHairTexture(),
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0,
    envMapIntensity: 0.18,
  });

  const wireFrameMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563, // Sleek gunmetal-silver wire frame so rectangular glasses pop cleanly
    roughness: 0.22,
    metalness: 0.85,
    envMapIntensity: 1.0,
  });

  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  // === WORN DUSTY OFF-WHITE HALF-SLEEVE KURTA & FLOWING LOWER HEM ===
  const kurtaSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.41, 0.44, 16), kurtaPlainMat);
  kurtaSkirt.position.y = -0.07;
  kurtaSkirt.scale.set(1.0, 1.0, 0.88);
  kurtaSkirt.castShadow = true;
  rig.pelvis.add(kurtaSkirt);

  const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.34, 0.74, 16), kurtaPlacketMat);
  torsoMesh.position.y = 0.36;
  torsoMesh.rotation.y = Math.PI; // Place canvas u=0.5 front placket directly at +Z
  torsoMesh.scale.set(1.0, 1.0, 0.88);
  torsoMesh.castShadow = true;
  rig.torso.add(torsoMesh);

  // Crisp tailored mandarin kurta collar with subtle dark top-stitch rim
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.212, 0.115, 14), kurtaPlainMat);
  collar.position.y = 0.74;
  rig.torso.add(collar);

  const collarEdgeTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.188, 0.012, 6, 16),
    jholaStrapMat,
  );
  collarEdgeTrim.rotation.x = Math.PI / 2;
  collarEdgeTrim.position.y = 0.795;
  rig.torso.add(collarEdgeTrim);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 12), skinMat);
  neck.position.y = 0.8;
  rig.torso.add(neck);

  // === SIGNATURE RED-AND-WHITE CHECKERED GAMCHA WITH FRINGED ENDS ===
  // Sculpted cloth collar loop loosely wrapped around neck
  const gamchaNeck = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 18), gamchaMat);
  gamchaNeck.rotation.x = Math.PI / 2 + 0.14;
  gamchaNeck.position.set(0, 0.72, 0.02);
  gamchaNeck.scale.set(1.08, 1.02, 0.92);
  gamchaNeck.castShadow = true;
  rig.torso.add(gamchaNeck);

  // Long flat checkered gamcha strip hanging down his left chest (-X, faces camera in P1 stance!)
  const gamchaFrontStrip = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.74, 0.042), gamchaMat);
  gamchaFrontStrip.position.set(-0.18, 0.36, 0.335);
  gamchaFrontStrip.rotation.z = -0.1;
  gamchaFrontStrip.rotation.y = -0.24;
  gamchaFrontStrip.castShadow = true;
  rig.torso.add(gamchaFrontStrip);
  rig.gamchaFront = gamchaFrontStrip;

  // Tiny cotton fringe tassels along the bottom edge of the front hanging gamcha strip
  const fringeGeo = new THREE.CylinderGeometry(0.009, 0.006, 0.08, 5);
  for (let i = -2; i <= 2; i++) {
    const tassel = new THREE.Mesh(fringeGeo, i % 2 === 0 ? fringeCreamMat : fringeRedMat);
    tassel.position.set(-0.215 + i * 0.036, -0.035, 0.335 - i * 0.008);
    tassel.rotation.z = -0.08;
    rig.torso.add(tassel);
  }

  // Shorter checkered gamcha tail draping behind left shoulder
  const gamchaBackStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.042), gamchaMat);
  gamchaBackStrip.position.set(-0.17, 0.45, -0.31);
  gamchaBackStrip.rotation.z = -0.08;
  rig.torso.add(gamchaBackStrip);
  rig.gamchaBack = gamchaBackStrip;

  for (let i = -2; i <= 2; i++) {
    const backTassel = new THREE.Mesh(fringeGeo, i % 2 === 0 ? fringeCreamMat : fringeRedMat);
    backTassel.position.set(-0.19 + i * 0.034, 0.16, -0.31);
    rig.torso.add(backTassel);
  }

  // === ICONIC STUFFED CLOTH JHOLA (SLING BAG) + DIAGONAL STRAP + BOBBING COLORFUL PAMPHLETS ===
  // Diagonal worn khaki strap running clearly proud of the torso from right shoulder (+X) to left hip (-X)
  const frontStrap = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.94, 0.03), jholaStrapMat);
  frontStrap.position.set(-0.04, 0.37, 0.316);
  frontStrap.rotation.z = -0.64;
  frontStrap.castShadow = true;
  rig.torso.add(frontStrap);

  const backStrap = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.94, 0.03), jholaStrapMat);
  backStrap.position.set(-0.04, 0.37, -0.31);
  backStrap.rotation.z = -0.64;
  rig.torso.add(backStrap);

  const shoulderStrapPad = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.055, 0.64), jholaStrapMat);
  shoulderStrapPad.position.set(0.24, 0.72, 0.0);
  rig.torso.add(shoulderStrapPad);

  // Bulky, slightly sagging cloth jhola bag hanging at left hip (-X)
  const jholaPivot = new THREE.Group();
  jholaPivot.position.set(-0.37, 0.05, 0.02);
  rig.torso.add(jholaPivot);
  rig.jholaPivot = jholaPivot;

  // Slightly sagging plump cloth sack (wider at bottom, soft rounded belly)
  const jholaBody = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.37, 12), jholaMat);
  jholaBody.position.set(-0.04, -0.18, 0);
  jholaBody.scale.set(0.7, 1.0, 1.2);
  jholaBody.castShadow = true;
  jholaPivot.add(jholaBody);

  // Darker khaki front pocket band on the outer side of the jhola for textile detail
  const jholaPocket = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.16, 0.22), jholaStrapMat);
  jholaPocket.position.set(-0.155, -0.2, 0.0);
  jholaPivot.add(jholaPocket);

  const jholaBottomSag = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 8), jholaMat);
  jholaBottomSag.position.set(-0.045, -0.34, 0);
  jholaBottomSag.scale.set(0.7, 0.54, 1.2);
  jholaPivot.add(jholaBottomSag);

  // Dark inner opening rim at top of jhola
  const jholaRim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.042, 10), jholaInsideMat);
  jholaRim.position.set(-0.04, -0.005, 0);
  jholaRim.scale.set(0.64, 1.0, 1.14);
  jholaPivot.add(jholaRim);

  // 4 Colorful Miniature Paper Stacks / Pamphlets / Notebooks peeking proudly out of open jhola top!
  const jholaPapersGroup = new THREE.Group();
  jholaPapersGroup.position.set(-0.04, 0.025, 0);
  jholaPivot.add(jholaPapersGroup);
  rig.jholaPapersGroup = jholaPapersGroup;

  const paperSpecs: Array<{
    color: number;
    size: [number, number, number];
    pos: [number, number, number];
    rot: [number, number, number];
  }> = [
    { color: 0xfacc15, size: [0.048, 0.22, 0.145], pos: [-0.025, 0.075, 0.065], rot: [0.22, 0.12, 0.14] }, // Yellow manifesto notebook
    { color: 0x38bdf8, size: [0.038, 0.24, 0.135], pos: [0.012, 0.095, -0.015], rot: [-0.16, -0.08, -0.1] }, // Sky-blue petition folder
    { color: 0xf43f5e, size: [0.034, 0.19, 0.12], pos: [-0.035, 0.06, -0.085], rot: [-0.28, 0.16, 0.18] }, // Crimson-pink rally pamphlets
    { color: 0x22c55e, size: [0.036, 0.2, 0.11], pos: [0.022, 0.068, 0.105], rot: [0.28, -0.14, -0.15] }, // Green leaflet stack
  ];
  for (const spec of paperSpecs) {
    const pMat = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: 0.72,
      metalness: 0,
      envMapIntensity: 0.24,
    });
    const paper = new THREE.Mesh(new THREE.BoxGeometry(...spec.size), pMat);
    paper.position.set(...spec.pos);
    paper.rotation.set(...spec.rot);
    jholaPapersGroup.add(paper);
  }

  // === HEAD, SHORT NEATLY PARTED SALT-AND-PEPPER HAIR & WIRE-FRAME RECTANGULAR SPECTACLES ===
  const headMesh = createHeadMesh(rig.face.texture, 0.36);
  headMesh.position.y = 0.2;
  headMesh.scale.set(0.95, 1.05, 0.96);
  const headMat = headMesh.material as THREE.MeshStandardMaterial;
  headMat.roughness = 0.62;
  headMat.metalness = 0;
  headMat.envMapIntensity = 0.24;
  rig.flashMaterials.push(headMat);
  rig.head.add(headMesh);

  // Subtle sculpted nose & ears matching warm medium-brown skin
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
  nose.position.set(0, 0.185, 0.352);
  nose.scale.set(0.85, 1.05, 0.92);
  rig.head.add(nose);

  [-0.335, 0.335].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), skinMat);
    ear.position.set(ex, 0.2, 0.0);
    ear.scale.set(0.55, 1.1, 0.8);
    rig.head.add(ear);
  });

  // Sculpted Short, Neatly Parted Salt-and-Pepper Hair Cap tilted back cleanly above eyebrows
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.376, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.49),
    hairMat,
  );
  hairCap.position.set(0, 0.235, -0.032);
  hairCap.rotation.x = -0.36; // Exposes forehead, expressive eyebrows & spectacles cleanly while covering back of head!
  hairCap.scale.set(0.97, 1.04, 0.99);
  hairCap.castShadow = true;
  rig.head.add(hairCap);

  // Subtle neatly combed side-part crown crest tucked closely to the top of skull
  const hairWave = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hairMat);
  hairWave.position.set(0.05, 0.525, 0.07);
  hairWave.scale.set(1.22, 0.34, 0.78);
  hairWave.rotation.z = -0.12;
  rig.head.add(hairWave);

  // Tapered salt-and-pepper sideburns
  [-0.315, 0.315].forEach((tx) => {
    const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.15, 0.11), hairMat);
    sideburn.position.set(tx, 0.265, 0.005);
    rig.head.add(sideburn);
  });

  // Thin, Understated Wire-Frame Rectangular Spectacles with Translucent Lenses
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.242, 0.362);
  rig.head.add(glassesGroup);

  const frameW = 0.152;
  const frameH = 0.094;
  const barT = 0.013;
  const horizBarGeo = new THREE.BoxGeometry(frameW, barT, barT);
  const vertBarGeo = new THREE.BoxGeometry(barT, frameH, barT);
  const lensGeo = new THREE.PlaneGeometry(frameW - 0.012, frameH - 0.012);
  const templeArmGeo = new THREE.BoxGeometry(0.012, 0.012, 0.34);

  [-1, 1].forEach((side) => {
    const lx = side * 0.116;

    const topBar = new THREE.Mesh(horizBarGeo, wireFrameMat);
    topBar.position.set(lx, frameH / 2, 0);
    const botBar = new THREE.Mesh(horizBarGeo, wireFrameMat);
    botBar.position.set(lx, -frameH / 2, 0);
    const innerBar = new THREE.Mesh(vertBarGeo, wireFrameMat);
    innerBar.position.set(lx - side * (frameW / 2), 0, 0);
    const outerBar = new THREE.Mesh(vertBarGeo, wireFrameMat);
    outerBar.position.set(lx + side * (frameW / 2), 0, 0);

    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(lx, 0, -0.002);

    const temple = new THREE.Mesh(templeArmGeo, wireFrameMat);
    temple.position.set(lx + side * (frameW / 2 + 0.014), 0.012, -0.17);
    temple.rotation.y = side * 0.14;

    glassesGroup.add(topBar, botBar, innerBar, outerBar, lens, temple);
  });

  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.086, barT, barT), wireFrameMat);
  noseBridge.position.set(0, 0.016, 0.002);
  glassesGroup.add(noseBridge);

  // === HALF-SLEEVE KURTA ARMS, KALAVA WRIST THREAD, PAJAMA LEGS & BARE FEET IN DESI CHAPPALS ===
  addNetaLimbs(
    rig,
    kurtaPlainMat,
    pajamaMat,
    skinMat,
    chappalMat,
    kalavaRedMat,
    kalavaOrangeMat,
  );

  // === GLOWING GOLDEN-SAFFRON "DHARNA!" PLACARD RING ATTACHED TO HIS SHIELD AURA ===
  const dharnaRingGroup = new THREE.Group();
  dharnaRingGroup.position.y = 0.62;

  const placardBandMat = new THREE.MeshStandardMaterial({
    map: createDharnaBannerTexture(),
    color: 0xffffff,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.92,
    roughness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const placardCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.18, 0.34, 28, 1, true),
    placardBandMat,
  );
  dharnaRingGroup.add(placardCylinder);

  const glowRingMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  [-0.18, 0.18].forEach((ry) => {
    const energyRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.028, 8, 32), glowRingMat);
    energyRim.rotation.x = Math.PI / 2;
    energyRim.position.y = ry;
    dharnaRingGroup.add(energyRim);
  });

  rig.shieldAura.add(dharnaRingGroup);
  rig.dharnaRing = dharnaRingGroup;
}

let sharedAndaStripeTex: THREE.CanvasTexture | null = null;

function createAndaStripeTexture(): THREE.CanvasTexture {
  if (sharedAndaStripeTex) return sharedAndaStripeTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Crisp horizontal navy-blue (#1B3B6F) and white (#F4F4F4) shirt stripes
  const stripeH = 16;
  for (let y = 0; y < 128; y += stripeH) {
    const isNavy = (y / stripeH) % 2 === 0;
    ctx.fillStyle = isNavy ? '#1B3B6F' : '#F4F4F4';
    ctx.fillRect(0, y, 128, stripeH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1.5);
  tex.needsUpdate = true;
  sharedAndaStripeTex = tex;
  return tex;
}

function addAndaLimbs(
  rig: FighterRig,
  stripeMat: THREE.MeshStandardMaterial,
  cuffRedMat: THREE.MeshStandardMaterial,
  peachSkinMat: THREE.MeshStandardMaterial,
  navyLegMat: THREE.MeshStandardMaterial,
  tealBootMat: THREE.MeshStandardMaterial,
  whiteRimMat: THREE.MeshStandardMaterial,
  redSoleMat: THREE.MeshStandardMaterial,
): void {
  // === SKINNY HORIZONTAL-STRIPED ARMS + RED WRIST CUFFS + PEACH CARTOON HANDS ===
  const upperArmGeo = new THREE.CylinderGeometry(0.064, 0.058, 0.28, 10);
  const forearmGeo = new THREE.CylinderGeometry(0.058, 0.054, 0.24, 10);
  const cuffGeo = new THREE.CylinderGeometry(0.076, 0.08, 0.068, 12);
  const handGeo = new THREE.SphereGeometry(0.105, 10, 10);
  const thumbGeo = new THREE.SphereGeometry(0.044, 8, 8);

  const armPairs: Array<{ shoulder: THREE.Group; elbow: THREE.Group; side: -1 | 1 }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, side: -1 },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, side: 1 },
  ];

  for (const { shoulder, elbow, side } of armPairs) {
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), stripeMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(upperArmGeo, stripeMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), stripeMat);
    elbow.add(elbowCap);

    const forearm = new THREE.Mesh(forearmGeo, stripeMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    elbow.add(forearm);

    // Small crisp red wrist cuff (#D92323)
    const wristCuff = new THREE.Mesh(cuffGeo, cuffRedMat);
    wristCuff.position.y = -0.22;
    wristCuff.castShadow = true;
    elbow.add(wristCuff);

    // Expressive peach cartoon hand + little thumb
    const hand = new THREE.Mesh(handGeo, peachSkinMat);
    hand.position.y = -0.31;
    hand.scale.set(0.95, 1.05, 1.02);
    hand.castShadow = true;
    elbow.add(hand);

    const thumb = new THREE.Mesh(thumbGeo, peachSkinMat);
    thumb.position.set(-side * 0.085, -0.285, 0.055);
    elbow.add(thumb);
  }

  // === THIN DARK NAVY-BLUE LEGS (#183059) + CHUNKY TEAL-GREEN BOOTS (#269484) WITH WHITE RIMS & RED SOLES ===
  const thighGeo = new THREE.CylinderGeometry(0.068, 0.06, 0.34, 10);
  const shinGeo = new THREE.CylinderGeometry(0.058, 0.054, 0.21, 10);
  const bootShaftGeo = new THREE.CylinderGeometry(0.112, 0.122, 0.17, 12);
  const bootCuffGeo = new THREE.TorusGeometry(0.112, 0.024, 8, 14);
  const bootBodyGeo = new THREE.BoxGeometry(0.215, 0.125, 0.31);
  const bootToeGeo = new THREE.SphereGeometry(0.115, 12, 10);
  const whiteRimGeo = new THREE.BoxGeometry(0.238, 0.036, 0.39);
  const redSoleGeo = new THREE.BoxGeometry(0.244, 0.028, 0.396);

  [
    [rig.leftHip, rig.leftKnee],
    [rig.rightHip, rig.rightKnee],
  ].forEach(([hip, knee]) => {
    const thigh = new THREE.Mesh(thighGeo, navyLegMat);
    thigh.position.y = -0.16;
    thigh.castShadow = true;
    hip.add(thigh);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), navyLegMat);
    knee.add(kneeJoint);

    const shin = new THREE.Mesh(shinGeo, navyLegMat);
    shin.position.y = -0.1;
    shin.castShadow = true;
    knee.add(shin);

    // Chunky Teal-Green Boot anchored cleanly so red sole bottom rests flush at y = 0
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, -0.24, 0.02);
    knee.add(bootGroup);

    const shaft = new THREE.Mesh(bootShaftGeo, tealBootMat);
    shaft.position.set(0, 0.0, 0);
    shaft.castShadow = true;
    bootGroup.add(shaft);

    const topLip = new THREE.Mesh(bootCuffGeo, tealBootMat);
    topLip.rotation.x = Math.PI / 2;
    topLip.position.set(0, 0.082, 0);
    bootGroup.add(topLip);

    const body = new THREE.Mesh(bootBodyGeo, tealBootMat);
    body.position.set(0, -0.065, 0.055);
    body.castShadow = true;
    bootGroup.add(body);

    const toeCap = new THREE.Mesh(bootToeGeo, tealBootMat);
    toeCap.position.set(0, -0.065, 0.195);
    toeCap.scale.set(0.95, 0.68, 1.04);
    toeCap.castShadow = true;
    bootGroup.add(toeCap);

    // Crisp white sole rim (#F4F4F4)
    const whiteRim = new THREE.Mesh(whiteRimGeo, whiteRimMat);
    whiteRim.position.set(0, -0.125, 0.075);
    bootGroup.add(whiteRim);

    const whiteToeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.036, 12), whiteRimMat);
    whiteToeRim.position.set(0, -0.125, 0.21);
    bootGroup.add(whiteToeRim);

    // Bright red boot bottom sole (#D92323)
    const redSole = new THREE.Mesh(redSoleGeo, redSoleMat);
    redSole.position.set(0, -0.152, 0.075);
    redSole.castShadow = true;
    bootGroup.add(redSole);

    const redToeSole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.028, 12), redSoleMat);
    redToeSole.position.set(0, -0.152, 0.21);
    bootGroup.add(redToeSole);
  });
}

function buildAndaBhai(rig: FighterRig): void {
  // === 1. POINTED-TOP WARM PEACH-TAN EGG BODY (LatheGeometry) ===
  // Exact profile helper so 3D nose, folded white collar, bow tie, buttons & hat sit flush on surface!
  const evalAndaEgg = (t: number): { y: number; r: number } => {
    const s = -Math.cos(t * Math.PI); // -1 (bottom) .. +1 (pointed top)
    const y = -0.04 + 0.69 * (1 + s); // spans y = -0.04 .. 1.34 (height 1.38)
    const rSphere = Math.sqrt(Math.max(0, 1 - s * s));
    const taper = 1.0 - 0.21 * s - 0.05 * s * s; // Chunky plump lower half, softly pointed oval top
    const r = Math.max(0.002, 0.53 * rSphere * taper);
    return { y, r };
  };

  const lathePts: THREE.Vector2[] = [];
  const profileSteps = 24;
  for (let i = 0; i <= profileSteps; i++) {
    const t = i / profileSteps;
    const { y, r } = evalAndaEgg(t);
    lathePts.push(new THREE.Vector2(i === 0 || i === profileSteps ? 0.001 : r, y));
  }

  const eggGeo = new THREE.LatheGeometry(lathePts, 24);
  eggGeo.computeVertexNormals();

  // Warm Peach-Tan Satin-Matte Eggshell + Lower Red Vest Canvas Material (roughness: 0.60, no shiny plastic look!)
  const eggMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rig.face.texture,
    roughness: 0.6,
    metalness: 0,
    envMapIntensity: 0.24,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(eggMat);

  const eggMesh = new THREE.Mesh(eggGeo, eggMat);
  eggMesh.rotation.y = Math.PI; // Maps Canvas u = 0.5 (face, bow tie front, suspenders) directly to +Z!
  eggMesh.castShadow = true;
  rig.torso.add(eggMesh);

  // Grounded satin-matte eggshell & woven matte cloth materials for Anda Bhai
  const redVestWeaveTex = createFabricWeaveTexture('#D92323', 'rgba(127,29,29,0.18)', 'rgba(255,210,210,0.08)', 3);
  const topHatFeltTex = createFabricWeaveTexture('#1B3B6F', 'rgba(15,23,42,0.22)', 'rgba(148,163,184,0.08)', 3);

  const peachNoseMat = new THREE.MeshStandardMaterial({
    color: 0xf0ba88,
    roughness: 0.6,
    metalness: 0,
    envMapIntensity: 0.24,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(peachNoseMat);

  const topHatNavyMat = new THREE.MeshStandardMaterial({
    map: topHatFeltTex,
    color: 0xffffff,
    roughness: 0.78, // Tailored wool felt top hat instead of shiny plastic
    metalness: 0,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(topHatNavyMat);

  const ribbonRedMat = new THREE.MeshStandardMaterial({
    color: 0xc82323,
    roughness: 0.72,
    metalness: 0,
    envMapIntensity: 0.22,
  });

  const redVestMat = new THREE.MeshStandardMaterial({
    map: redVestWeaveTex,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(redVestMat);

  const whiteCollarMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f4,
    roughness: 0.84,
    metalness: 0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(whiteCollarMat);

  const bowTieYellowMat = new THREE.MeshStandardMaterial({
    color: 0xf5c518,
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.24,
  });

  const greenButtonMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.28,
    metalness: 0.25,
    envMapIntensity: 0.55,
  });

  const navySuspenderMat = new THREE.MeshStandardMaterial({
    color: 0x183059,
    roughness: 0.86,
    metalness: 0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(navySuspenderMat);

  const stripeSleeveMat = new THREE.MeshStandardMaterial({
    map: createAndaStripeTexture(),
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(stripeSleeveMat);

  const tealBootMat = new THREE.MeshStandardMaterial({
    color: 0x228476,
    roughness: 0.52,
    metalness: 0.04,
    envMapIntensity: 0.28,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(tealBootMat);

  // === 2. SCULPTED 3D POINTY PEACH NOSE ===
  // Sits at t = 0.58 (between big white-and-blue eyes and puckered whistling mouth!)
  const nosePos = evalAndaEgg(0.58);
  const noseGroup = new THREE.Group();
  noseGroup.position.set(0, nosePos.y, nosePos.r - 0.015);
  rig.torso.add(noseGroup);

  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.15, 12), peachNoseMat);
  noseCone.rotation.x = Math.PI / 2 + 0.1;
  noseCone.position.set(0, 0.004, 0.055);
  noseCone.castShadow = true;
  noseGroup.add(noseCone);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), peachNoseMat);
  noseTip.position.set(0, 0.008, 0.118);
  noseGroup.add(noseTip);

  // === 3. DAPPER TILTED DARK NAVY-BLUE TOP HAT WITH BRIGHT RED RIBBON BAND ===
  const hatPivot = new THREE.Group();
  hatPivot.position.set(-0.065, 1.215, -0.045);
  hatPivot.rotation.set(-0.24, 0, 0.26); // Playfully tilted on upper-back/side of pointed egg crown
  rig.torso.add(hatPivot);
  rig.hatPivot = hatPivot;

  // Curved navy top hat brim + subtle lip
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.405, 0.036, 20), topHatNavyMat);
  hatBrim.castShadow = true;
  hatPivot.add(hatBrim);

  const hatBrimRim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.02, 8, 22), topHatNavyMat);
  hatBrimRim.rotation.x = Math.PI / 2;
  hatBrimRim.position.y = 0.01;
  hatPivot.add(hatBrimRim);

  // Classic slightly flared top hat crown
  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.222, 0.44, 18), topHatNavyMat);
  hatCrown.position.y = 0.23;
  hatCrown.castShadow = true;
  hatPivot.add(hatCrown);

  // Bright red ribbon band wrapped snugly around hat crown base + metallic gold buckle clasp
  const hatRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.246, 0.232, 0.105, 18), ribbonRedMat);
  hatRibbon.position.y = 0.075;
  hatPivot.add(hatRibbon);

  const hatBuckleMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.86,
    envMapIntensity: 1.3,
  });
  const hatClasp = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.078, 0.026), hatBuckleMat);
  hatClasp.position.set(0, 0.075, 0.242);
  hatPivot.add(hatClasp);

  // === 4. WIDE CRISP WHITE FOLDED COLLAR, CHUNKY 3D YELLOW BOW TIE, 2 GREEN BUTTONS & VEST HEM ===
  const collarPos = evalAndaEgg(0.42); // Right on the egg-to-red-vest seam!

  // Flaring crisp white collar ring wrapping around midsection
  const collarRing = new THREE.Mesh(
    new THREE.TorusGeometry(collarPos.r + 0.012, 0.052, 10, 26),
    whiteCollarMat,
  );
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = collarPos.y + 0.01;
  collarRing.scale.set(1.02, 1.02, 0.72);
  collarRing.castShadow = true;
  rig.torso.add(collarRing);

  // Wide, crisp front folded shirt collar wings flaring left & right under the chin!
  const collarWingGeo = new THREE.BoxGeometry(0.24, 0.145, 0.045);
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(collarWingGeo, whiteCollarMat);
    wing.position.set(side * 0.165, collarPos.y - 0.015, collarPos.r + 0.015);
    wing.rotation.y = side * 0.34;
    wing.rotation.z = -side * 0.36;
    wing.rotation.x = 0.22;
    wing.castShadow = true;
    rig.torso.add(wing);
  });

  // Chunky 3D Bright Yellow Bow Tie (#FFD426) centered right under the folded white collar!
  const bowTieGroup = new THREE.Group();
  bowTieGroup.position.set(0, collarPos.y - 0.032, collarPos.r + 0.055);
  rig.torso.add(bowTieGroup);

  const bowWingGeo = new THREE.ConeGeometry(0.11, 0.18, 4);
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(bowWingGeo, bowTieYellowMat);
    wing.position.set(side * 0.1, 0, 0);
    wing.rotation.z = side * (Math.PI / 2);
    wing.rotation.y = side * 0.15;
    wing.scale.set(1.0, 1.0, 0.48);
    wing.castShadow = true;
    bowTieGroup.add(wing);
  });

  const bowKnot = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.095, 0.072), bowTieYellowMat);
  bowKnot.castShadow = true;
  bowTieGroup.add(bowKnot);

  // Two Small Glossy Green Buttons vertically down the front of the red vest underneath the bow tie!
  const buttonGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.026, 12);
  [0.33, 0.24].forEach((bt) => {
    const bp = evalAndaEgg(bt);
    const btn = new THREE.Mesh(buttonGeo, greenButtonMat);
    btn.position.set(0, bp.y, bp.r + 0.01);
    btn.rotation.x = Math.PI / 2 + (0.42 - bt) * 1.45;
    rig.torso.add(btn);
  });

  // Subtle raised 3D dark-blue suspender clips flanking the buttons so suspenders catch 3D side light
  const goldClipMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.25,
    metalness: 0.78,
  });
  const clipPos = evalAndaEgg(0.35);
  [-1, 1].forEach((side) => {
    const angle = side * 0.52;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.042, 0.03), goldClipMat);
    clip.position.set(
      Math.sin(angle) * (clipPos.r + 0.012),
      clipPos.y,
      Math.cos(angle) * (clipPos.r + 0.012),
    );
    clip.rotation.y = angle;
    rig.torso.add(clip);
  });

  // Crisp red vest lower hem cuff hugging bottom of egg above navy legs
  const hemPos = evalAndaEgg(0.14);
  const vestHem = new THREE.Mesh(
    new THREE.TorusGeometry(hemPos.r + 0.01, 0.036, 8, 22),
    redVestMat,
  );
  vestHem.rotation.x = Math.PI / 2;
  vestHem.position.y = hemPos.y;
  rig.torso.add(vestHem);

  // === 5. SKINNY STRIPED ARMS WITH RED CUFFS + NAVY LEGS WITH CHUNKY TEAL BOOTS ===
  addAndaLimbs(
    rig,
    stripeSleeveMat,
    redVestMat,
    peachNoseMat,
    navySuspenderMat,
    tealBootMat,
    whiteCollarMat,
    redVestMat,
  );
}

function createMausiSareeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Rich matte teal / turquoise-blue saree base (#1F8E91)
  ctx.fillStyle = '#1F8E91';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven cotton-silk matte cloth micro-texture
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < 512; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  // Crisp dark-teal draped vertical & slightly sweeping fold/pleat shadow lines
  for (let i = 0; i < 16; i++) {
    const x = i * 32 + 8;
    const pleatGrad = ctx.createLinearGradient(x - 8, 0, x + 12, 0);
    pleatGrad.addColorStop(0, 'rgba(13, 74, 79, 0.0)');
    pleatGrad.addColorStop(0.35, 'rgba(11, 66, 71, 0.52)');
    pleatGrad.addColorStop(0.6, 'rgba(46, 174, 178, 0.22)');
    pleatGrad.addColorStop(1, 'rgba(13, 74, 79, 0.0)');
    ctx.fillStyle = pleatGrad;
    ctx.fillRect(x - 8, 0, 20, 466);

    // Crisp hand-drawn comic fold crease line
    ctx.strokeStyle = '#115A60';
    ctx.lineWidth = i % 3 === 0 ? 4.2 : 2.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + (i % 2 === 0 ? 5 : -4), 240, x + 2, 468);
    ctx.stroke();
  }

  // Subtle diagonal cross-drape accent folds across mid-waist
  ctx.strokeStyle = 'rgba(14, 78, 84, 0.42)';
  ctx.lineWidth = 3.2;
  for (let k = 0; k < 5; k++) {
    const yStart = 42 + k * 28;
    ctx.beginPath();
    ctx.moveTo(0, yStart);
    ctx.quadraticCurveTo(256, yStart + 36, 512, yStart + 12);
    ctx.stroke();
  }

  // Tasteful deep-teal woven lower border band with fine subtle geometric stripe
  ctx.fillStyle = '#11585E';
  ctx.fillRect(0, 464, 512, 48);
  ctx.fillStyle = '#19757A';
  ctx.fillRect(0, 474, 512, 6);
  ctx.fillStyle = '#D4AF37';
  ctx.fillRect(0, 464, 512, 4);
  ctx.fillRect(0, 498, 512, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildLaddooMausi(rig: FighterRig): void {
  // Heavyweight grounded proportions: noticeably wider & sturdier than the other 4 fighters
  rig.pelvis.position.set(0, 0.88, 0);
  rig.torso.position.set(0, 0.1, 0);
  rig.head.position.set(0, 0.82, 0.02);
  rig.leftShoulder.position.set(-0.56, 0.65, 0);
  rig.rightShoulder.position.set(0.56, 0.65, 0);
  rig.leftElbow.position.set(0, -0.32, 0);
  rig.rightElbow.position.set(0, -0.32, 0);
  rig.leftHip.position.set(-0.23, -0.02, 0);
  rig.rightHip.position.set(0.23, -0.02, 0);
  rig.leftKnee.position.set(0, -0.4, 0);
  rig.rightKnee.position.set(0, -0.4, 0);
  rig.contactShadow.scale.set(1.24, 1.24, 1);

  // Calibrated matte PBR materials (zero specular washout under bright stage spotlights)
  const sareeTex = createMausiSareeTexture();
  const sareeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sareeTex,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(sareeMat);

  const sareeSolidMat = makeMat(0x1f8e91, 0.88, 0, rig.flashMaterials);
  sareeSolidMat.envMapIntensity = 0.16;
  const sareeDeepMat = makeMat(0x125e64, 0.9, 0, rig.flashMaterials);
  sareeDeepMat.envMapIntensity = 0.14;

  const blouseWeaveTex = createFabricWeaveTexture('#1E5E3A', 'rgba(10,40,24,0.18)', 'rgba(134,239,172,0.06)', 3);
  const blouseMat = makeMat(0xffffff, 0.86, 0, rig.flashMaterials);
  blouseMat.map = blouseWeaveTex;
  blouseMat.envMapIntensity = 0.18;

  const skinMat = makeMat(0xdfb48e, 0.62, 0, rig.flashMaterials);
  skinMat.envMapIntensity = 0.22;

  const hairMat = makeMat(0x3a1412, 0.66, 0.04);
  hairMat.envMapIntensity = 0.24;
  const hairBandMat = makeMat(0x210a09, 0.78, 0.02);

  // True metallic gold jewelry (#F0C420, metalness 0.86, roughness 0.22)
  const goldMat = makeMat(0xf0c420, 0.22, 0.86, rig.flashMaterials);
  goldMat.envMapIntensity = 1.35;

  const chappalMat = makeMat(0x4a2c1a, 0.78, 0.04, rig.flashMaterials);
  const chappalStrapMat = makeMat(0x361e10, 0.72, 0.05);

  const belanWoodMat = makeMat(0xc68b49, 0.56, 0.04);
  const belanHandleMat = makeMat(0x9b642c, 0.5, 0.05);

  // --- 1. PLUMP HEAVYWEIGHT DRAPED SAREE LOWER SKIRT (rig.pelvis) ---
  // Smooth Lathe profile: ankle hem at y = -0.74 (world y = 0.14 so chappals peek beneath),
  // curving generously outward over sturdy hips (r = 0.56) into plump waist!
  const skirtPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.49, -0.74),
    new THREE.Vector2(0.515, -0.58),
    new THREE.Vector2(0.545, -0.34),
    new THREE.Vector2(0.56, -0.08),
    new THREE.Vector2(0.535, 0.11),
    new THREE.Vector2(0.495, 0.2),
  ];
  const skirtGeo = new THREE.LatheGeometry(skirtPoints, 22);
  const skirtMesh = new THREE.Mesh(skirtGeo, sareeMat);
  skirtMesh.scale.set(1.06, 1.0, 0.96);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  rig.pelvis.add(skirtMesh);

  // Subtle sculpted front vertical saree pleats for tactile 3D silhouette depth
  [-0.085, 0, 0.085].forEach((px, idx) => {
    const pleat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.058, 0.86, 8),
      idx === 1 ? sareeSolidMat : sareeDeepMat,
    );
    pleat.position.set(px, -0.28, 0.495 - Math.abs(px) * 0.25);
    pleat.scale.set(0.85, 1.0, 0.42);
    pleat.castShadow = true;
    rig.pelvis.add(pleat);
  });

  // Soft draped waist-tuck wrap band where saree meets torso
  const waistFold = new THREE.Mesh(
    new THREE.TorusGeometry(0.515, 0.068, 8, 22),
    sareeSolidMat,
  );
  waistFold.rotation.x = Math.PI / 2;
  waistFold.position.y = 0.14;
  waistFold.scale.set(1.05, 0.95, 1.0);
  rig.pelvis.add(waistFold);

  // --- 2. PLUMP HEAVYWEIGHT TORSO + DARK FOREST-GREEN BLOUSE + DIAGONAL TEAL PALLU ---
  // Plump lower torso & belly wrapped in teal saree (#1F8E91)
  const lowerTorsoPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.51, -0.02),
    new THREE.Vector2(0.535, 0.14),
    new THREE.Vector2(0.525, 0.3),
    new THREE.Vector2(0.49, 0.43),
  ];
  const lowerTorso = new THREE.Mesh(new THREE.LatheGeometry(lowerTorsoPoints, 20), sareeMat);
  lowerTorso.scale.set(1.06, 1.0, 0.96);
  lowerTorso.castShadow = true;
  rig.torso.add(lowerTorso);

  // Fitted Dark Forest-Green Blouse (#1E5E3A) across upper chest, broad shoulders & upper back
  const blousePoints: THREE.Vector2[] = [
    new THREE.Vector2(0.495, 0.34),
    new THREE.Vector2(0.515, 0.48),
    new THREE.Vector2(0.485, 0.63),
    new THREE.Vector2(0.39, 0.74),
    new THREE.Vector2(0.24, 0.77),
  ];
  const blouseMesh = new THREE.Mesh(new THREE.LatheGeometry(blousePoints, 20), blouseMat);
  blouseMesh.scale.set(1.06, 1.0, 0.94);
  blouseMesh.castShadow = true;
  rig.torso.add(blouseMesh);

  // Broad rounded blouse shoulder caps connecting seamlessly to half-sleeves
  [-1, 1].forEach((side) => {
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), blouseMat);
    shCap.position.set(side * 0.48, 0.64, 0);
    shCap.scale.set(1.12, 0.95, 0.95);
    shCap.castShadow = true;
    rig.torso.add(shCap);
  });

  // Warm wheatish-tan upper neckline/decolletage inset + sturdy neck
  const necklineSkin = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), skinMat);
  necklineSkin.position.set(0, 0.69, 0.14);
  necklineSkin.scale.set(1.08, 0.74, 0.92);
  rig.torso.add(necklineSkin);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.21, 0.22, 14), skinMat);
  neck.position.set(0, 0.78, 0.02);
  rig.torso.add(neck);

  // Sculpted Diagonal Teal Saree Pallu draped snugly from right hip across chest over LEFT shoulder (-X) and down back
  const mausiPalluGroup = new THREE.Group();
  rig.torso.add(mausiPalluGroup);
  rig.mausiPalluGroup = mausiPalluGroup;

  const palluCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.41, 0.05, 0.34),
    new THREE.Vector3(0.14, 0.25, 0.48),
    new THREE.Vector3(-0.18, 0.5, 0.45),
    new THREE.Vector3(-0.36, 0.72, 0.15),
    new THREE.Vector3(-0.37, 0.7, -0.19),
    new THREE.Vector3(-0.33, 0.33, -0.47),
    new THREE.Vector3(-0.27, -0.08, -0.47),
  ]);
  const palluMain = new THREE.Mesh(new THREE.TubeGeometry(palluCurve, 26, 0.095, 10, false), sareeMat);
  palluMain.scale.set(1.12, 1.0, 0.94);
  palluMain.castShadow = true;
  mausiPalluGroup.add(palluMain);

  // Second adjacent folded pleat band for a wider, flatter cloth-drape feel (not a round tube)
  const palluFold2Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.35, 0.11, 0.41),
    new THREE.Vector3(0.08, 0.32, 0.515),
    new THREE.Vector3(-0.12, 0.56, 0.46),
    new THREE.Vector3(-0.28, 0.73, 0.16),
    new THREE.Vector3(-0.29, 0.71, -0.18),
    new THREE.Vector3(-0.25, 0.34, -0.48),
  ]);
  const palluFold2 = new THREE.Mesh(
    new THREE.TubeGeometry(palluFold2Curve, 24, 0.062, 8, false),
    sareeSolidMat,
  );
  palluFold2.scale.set(1.06, 1.0, 0.94);
  mausiPalluGroup.add(palluFold2);

  // Crisp metallic gold zari pallu border trim running parallel along the draped edge
  const palluEdge = new THREE.Mesh(
    new THREE.TubeGeometry(palluFold2Curve, 22, 0.022, 7, false),
    goldMat,
  );
  palluEdge.position.set(0.032, 0.02, 0.034);
  mausiPalluGroup.add(palluEdge);

  // --- 3. SIGNATURE THICK V-SHAPED METALLIC GOLD NECKLACE (#F0C420) ---
  const necklaceCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.19, 0.78, -0.12),
    new THREE.Vector3(-0.24, 0.76, 0.15),
    new THREE.Vector3(-0.16, 0.68, 0.4),
    new THREE.Vector3(0, 0.53, 0.535),
    new THREE.Vector3(0.16, 0.68, 0.4),
    new THREE.Vector3(0.24, 0.76, 0.15),
    new THREE.Vector3(0.19, 0.78, -0.12),
  ]);
  const necklaceMesh = new THREE.Mesh(
    new THREE.TubeGeometry(necklaceCurve, 28, 0.044, 10, false),
    goldMat,
  );
  necklaceMesh.castShadow = true;
  rig.torso.add(necklaceMesh);

  // Ornate central gold V-pendant drop & flanking beads
  const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 1), goldMat);
  pendant.position.set(0, 0.475, 0.55);
  pendant.scale.set(0.88, 1.24, 0.55);
  rig.torso.add(pendant);

  [-0.09, 0.09].forEach((bx) => {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), goldMat);
    bead.position.set(bx, 0.59, 0.485);
    rig.torso.add(bead);
  });

  // --- 4. ROUND CHUBBY HEAD, CENTER-PARTED DARK REDDISH-BROWN HAIR, BACK BUN & GOLD EARRINGS ---
  const headMesh = createHeadMesh(rig.face.texture, 0.385);
  const headMat = headMesh.material as THREE.MeshStandardMaterial;
  headMat.roughness = 0.62;
  headMat.metalness = 0;
  headMat.envMapIntensity = 0.22;
  rig.flashMaterials.push(headMat);
  headMesh.position.set(0, 0.22, 0);
  headMesh.scale.set(1.07, 0.97, 1.03);
  rig.head.add(headMesh);

  // Cute round sculpted nose bump for crisp 2.5D side-profile silhouette
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), skinMat);
  nose.position.set(0, 0.195, 0.39);
  nose.scale.set(1.05, 0.92, 0.95);
  rig.head.add(nose);

  // Sculpted ears + shiny small round metallic gold earrings (#F0C420)
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), skinMat);
    ear.position.set(side * 0.4, 0.2, 0.01);
    ear.scale.set(0.62, 1.12, 0.86);
    rig.head.add(ear);

    const earring = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), goldMat);
    earring.position.set(side * 0.418, 0.125, 0.035);
    rig.head.add(earring);

    const earringStud = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), goldMat);
    earringStud.position.set(side * 0.412, 0.175, 0.042);
    rig.head.add(earringStud);
  });

  // Dark reddish-brown hair (#3A1412): back crown cap tilted slightly back so forehead + red bindi stay wide open
  const hairBackCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.405, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairBackCap.position.set(0, 0.25, -0.045);
  hairBackCap.rotation.x = -0.38;
  hairBackCap.scale.set(1.06, 0.98, 1.04);
  hairBackCap.castShadow = true;
  rig.head.add(hairBackCap);

  // Center-parted front hair waves sweeping smoothly around both temples (lifted cleanly above red bindi!)
  [-1, 1].forEach((side) => {
    const hairWave = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), hairMat);
    hairWave.position.set(side * 0.23, 0.46, 0.085);
    hairWave.scale.set(1.06, 0.68, 1.12);
    hairWave.rotation.z = -side * 0.46;
    hairWave.rotation.y = side * 0.22;
    hairWave.castShadow = true;
    rig.head.add(hairWave);

    // Side temple sweep tucking cleanly behind each ear
    const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.2, 6, 10), hairMat);
    sideLock.position.set(side * 0.36, 0.27, -0.025);
    sideLock.rotation.z = side * 0.22;
    sideLock.rotation.x = -0.18;
    rig.head.add(sideLock);
  });

  // Neat round hair bun (juda) perched proudly at the upper-back of the head (clear in both side & 3/4 view!)
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 14), hairMat);
  bun.position.set(0, 0.34, -0.425);
  bun.scale.set(1.05, 0.96, 0.9);
  bun.castShadow = true;
  rig.head.add(bun);

  const hairBand = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 16), hairBandMat);
  hairBand.position.set(0, 0.34, -0.335);
  rig.head.add(hairBand);

  // Crisp ivory jasmine gajra accent tucked neatly around her hair bun
  const gajraMat = makeMat(0xfef9ec, 0.72, 0);
  const gajraBeadGeo = new THREE.SphereGeometry(0.034, 7, 7);
  for (let gi = 0; gi < 8; gi++) {
    const ga = (gi / 8) * Math.PI * 2;
    const bead = new THREE.Mesh(gajraBeadGeo, gajraMat);
    bead.position.set(
      Math.cos(ga) * 0.175,
      0.34 + Math.sin(ga) * 0.165,
      -0.345,
    );
    rig.head.add(bead);
  }

  // --- 5. STURDY ARMS: DARK FOREST-GREEN HALF-SLEEVES + BARE ARMS + CHUNKY GOLD KADAS ---
  const halfSleeveGeo = new THREE.CylinderGeometry(0.158, 0.142, 0.25, 14);
  const sleeveTrimGeo = new THREE.TorusGeometry(0.142, 0.018, 6, 14);
  const upperBareGeo = new THREE.CapsuleGeometry(0.122, 0.12, 6, 12);
  const forearmGeo = new THREE.CapsuleGeometry(0.115, 0.19, 6, 12);
  const handGeo = new THREE.SphereGeometry(0.135, 12, 10);
  const kadaGeo = new THREE.TorusGeometry(0.118, 0.026, 8, 16);

  [
    [rig.leftShoulder, rig.leftElbow],
    [rig.rightShoulder, rig.rightElbow],
  ].forEach(([shoulder, elbow]) => {
    // Dark forest-green half-sleeve
    const sleeve = new THREE.Mesh(halfSleeveGeo, blouseMat);
    sleeve.position.y = -0.11;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const cuff = new THREE.Mesh(sleeveTrimGeo, blouseMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.23;
    shoulder.add(cuff);

    // Sturdy bare upper-elbow skin
    const upperBare = new THREE.Mesh(upperBareGeo, skinMat);
    upperBare.position.y = -0.25;
    upperBare.castShadow = true;
    shoulder.add(upperBare);

    // Sturdy bare forearm + chubby fist
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.y = -0.15;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.31;
    hand.scale.set(1.04, 0.96, 1.08);
    hand.castShadow = true;
    elbow.add(hand);

    // Chunky stacked metallic gold bangles (kadas) around both wrists!
    [-0.195, -0.248].forEach((by) => {
      const kada = new THREE.Mesh(kadaGeo, goldMat);
      kada.rotation.x = Math.PI / 2;
      kada.position.y = by;
      elbow.add(kada);
    });
  });

  // --- 6. GROUNDED LEGS & DARK-BROWN DESI CHAPPALS PEEKING BENEATH SAREE HEM ---
  // Knee sits at world y = 0.88 - 0.02 - 0.40 = 0.46; chappal bottom rests at local y = -0.46 -> exact floor y = 0.0!
  const thighGeo = new THREE.CapsuleGeometry(0.145, 0.22, 6, 10);
  const ankleGeo = new THREE.CapsuleGeometry(0.098, 0.18, 6, 10);
  const footGeo = new THREE.BoxGeometry(0.185, 0.088, 0.31);
  const chappalSoleGeo = new THREE.BoxGeometry(0.235, 0.048, 0.385);
  const chappalStrapGeo = new THREE.TorusGeometry(0.095, 0.022, 6, 12, Math.PI);

  [
    [rig.leftHip, rig.leftKnee],
    [rig.rightHip, rig.rightKnee],
  ].forEach(([hip, knee]) => {
    // Inner saree petticoat thigh (prevents skin gap during kicks)
    const thigh = new THREE.Mesh(thighGeo, sareeDeepMat);
    thigh.position.y = -0.2;
    hip.add(thigh);

    // Bare wheatish-tan lower ankle & foot peeking cleanly below saree hem
    const ankle = new THREE.Mesh(ankleGeo, skinMat);
    ankle.position.y = -0.26;
    ankle.castShadow = true;
    knee.add(ankle);

    const foot = new THREE.Mesh(footGeo, skinMat);
    foot.position.set(0, -0.375, 0.065);
    foot.castShadow = true;
    knee.add(foot);

    // Simple dark-brown desi chappal resting flush on y = 0
    const sole = new THREE.Mesh(chappalSoleGeo, chappalMat);
    sole.position.set(0, -0.436, 0.072);
    sole.castShadow = true;
    knee.add(sole);

    const strap = new THREE.Mesh(chappalStrapGeo, chappalStrapMat);
    strap.position.set(0, -0.365, 0.11);
    strap.rotation.x = 0.22;
    knee.add(strap);
  });

  // --- 7. CLASSIC WOODEN ROLLING PIN (BELAN, #C68B49) IN RIGHT HAND ---
  const belan = new THREE.Group();
  const belanPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.002, -0.47),
    new THREE.Vector2(0.036, -0.45),
    new THREE.Vector2(0.032, -0.32),
    new THREE.Vector2(0.062, -0.28),
    new THREE.Vector2(0.072, -0.14),
    new THREE.Vector2(0.075, 0.0),
    new THREE.Vector2(0.072, 0.14),
    new THREE.Vector2(0.062, 0.28),
    new THREE.Vector2(0.032, 0.32),
    new THREE.Vector2(0.036, 0.45),
    new THREE.Vector2(0.002, 0.47),
  ];
  const barrel = new THREE.Mesh(new THREE.LatheGeometry(belanPoints, 14), belanWoodMat);
  barrel.castShadow = true;
  belan.add(barrel);

  // Darker turned wood handle sleeves on both ends for unmistakable rolling-pin readability
  [-0.385, 0.385].forEach((hy) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.035, 0.15, 10), belanHandleMat);
    grip.position.y = hy;
    belan.add(grip);
  });

  belan.position.set(0.02, -0.32, 0.28);
  belan.rotation.x = Math.PI * 0.48;
  rig.rightElbow.add(belan);
  rig.handProp = belan;
}

let sharedFatherCassockTex: THREE.CanvasTexture | null = null;
let sharedFatherVestTex: THREE.CanvasTexture | null = null;

function createFatherCassockTexture(): THREE.CanvasTexture {
  if (sharedFatherCassockTex) return sharedFatherCassockTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Clean pleated off-white clerical cotton cassock (#F0F2F5) with vertical shadow folds
  ctx.fillStyle = '#F0F2F5';
  ctx.fillRect(0, 0, 256, 256);

  // Tailored vertical pleated fabric shadow folds so the closed cassock reads with crisp 3D depth
  for (let x = 0; x < 256; x += 25.6) {
    const grad = ctx.createLinearGradient(x, 0, x + 25.6, 0);
    grad.addColorStop(0, 'rgba(78, 96, 122, 0.36)');
    grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(0.74, 'rgba(186, 198, 214, 0.18)');
    grad.addColorStop(1, 'rgba(78, 96, 122, 0.36)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 25.6, 256);
  }

  // Fine subtle cotton weave grain
  ctx.fillStyle = 'rgba(51, 65, 85, 0.06)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 1.5);
  }

  // Crisp bottom hem seam line
  ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
  ctx.fillRect(0, 240, 256, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  sharedFatherCassockTex = tex;
  return tex;
}

function createFatherNehruVestTexture(): THREE.CanvasTexture {
  if (sharedFatherVestTex) return sharedFatherVestTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Richer crisp powder/sky-blue matte cotton Nehru vest (#7EC4E6) that contrasts cleanly with white cassock
  ctx.fillStyle = '#7EC4E6';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle cross-woven Nehru cotton grain
  ctx.fillStyle = 'rgba(18, 64, 98, 0.14)';
  for (let x = 0; x < 256; x += 6) {
    ctx.fillRect(x, 0, 1.5, 256);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 1.5);
  }

  // Clearly readable darker tailored princess-seam lines
  ctx.strokeStyle = 'rgba(15, 58, 92, 0.56)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 256);
  ctx.moveTo(192, 0);
  ctx.lineTo(192, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  sharedFatherVestTex = tex;
  return tex;
}

/**
 * Builds Father Roy Dolphus (School Principal) using realistic ~7.4-head adult human proportions
 * scaled cleanly to commanding ~2.22m arena stature beside the existing roster:
 * - Natural broad adult shoulder width, sculpted oval-jawed South Asian adult male head, neat short
 *   dark-black hair with side part & temple taper (NO cartoon/chibi big-head proportions)
 * - Full-length crisp matte-white clerical cassock (roughness 0.88) with standing white clerical collar
 *   and articulated front/back/side lower pleated panels that track leg kicks cleanly
 * - Pale sky-blue sleeveless Nehru vest (roughness 0.85) with mandarin collar, button placket,
 *   and left chest pocket holding a clipped dark metallic pen
 * - Classic round silver-dial wristwatch with dark leather strap on left wrist
 * - Polished dark-black formal dress shoes (roughness 0.35) peeking beneath the cassock hem
 */
function buildFatherRoyDolphus(rig: FighterRig): void {
  // === 1. ARCADE CARICATURE READABLE ~1:5.5 PROPORTIONS (~1.42x HEAD SCALE FOR MOBILE CLARITY) ===
  rig.pelvis.position.set(0, 1.06, 0);
  rig.torso.position.set(0, 0.09, 0);
  rig.head.position.set(0, 0.905, 0);
  rig.head.scale.setScalar(1.42);

  const shoulderX = 0.305;
  const shoulderY = 0.61;
  rig.leftShoulder.position.set(-shoulderX, shoulderY, 0);
  rig.rightShoulder.position.set(shoulderX, shoulderY, 0);
  rig.leftElbow.position.set(0, -0.34, 0);
  rig.rightElbow.position.set(0, -0.34, 0);

  rig.leftHip.position.set(-0.135, -0.02, 0);
  rig.rightHip.position.set(0.135, -0.02, 0);
  rig.leftKnee.position.set(0, -0.49, 0);
  rig.rightKnee.position.set(0, -0.49, 0);

  // === 2. GROUNDED PBR MATERIALS (calibrated envMapIntensity so white & sky-blue never blow out) ===
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xb0754e,
    roughness: 0.62,
    metalness: 0.01,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(skinMat);

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x161418,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(hairMat);

  const cassockTex = createFatherCassockTexture();
  const cassockMat = new THREE.MeshStandardMaterial({
    map: cassockTex,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.01,
    envMapIntensity: 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(cassockMat);

  const cassockDoubleMat = new THREE.MeshStandardMaterial({
    map: cassockTex,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.01,
    envMapIntensity: 0.16,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(cassockDoubleMat);

  const collarWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.84,
    metalness: 0.01,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(collarWhiteMat);

  const vestTex = createFatherNehruVestTexture();
  const vestMat = new THREE.MeshStandardMaterial({
    map: vestTex,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(vestMat);

  const vestTrimMat = new THREE.MeshStandardMaterial({
    color: 0x3b8ec0,
    roughness: 0.78,
    metalness: 0.03,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(vestTrimMat);

  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0x172554,
    roughness: 0.36,
    metalness: 0.2,
    envMapIntensity: 0.34,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(buttonMat);

  const trouserMat = new THREE.MeshStandardMaterial({
    color: 0x1c212b,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(trouserMat);

  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x121418,
    roughness: 0.35,
    metalness: 0.18,
    envMapIntensity: 0.42,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(shoeMat);

  const shoeSoleMat = makeMat(0x0c0e11, 0.75, 0.05);
  const watchSilverMat = makeMat(0xe2e8f0, 0.2, 0.88);
  const watchDialMat = makeMat(0xf8fafc, 0.28, 0.15);
  const leatherStrapMat = makeMat(0x1c1917, 0.68, 0.05);
  const penDarkMat = makeMat(0x0f172a, 0.3, 0.55);
  const penClipMat = makeMat(0xe2e8f0, 0.18, 0.92);

  // === 3. REAL 3D GLB HEAD (/models/father_head.glb) WITH HEMISPHERE FALLBACK ===
  void hairMat;
  const fallbackHeadGroup = buildPhotoHemisphereHead(rig, 'father', skinMat);
  attachFatherGlbHead(
    rig.head,
    fallbackHeadGroup,
    rig.flashMaterials,
    () => rig.isDisposed,
  );

  // === 4. NECK, WHITE CLERICAL COLLAR, CASSOCK CHEST & PALE SKY-BLUE NEHRU VEST ===
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.074, 0.15, 14), skinMat);
  neck.position.set(0, 0.71, 0);
  rig.torso.add(neck);

  // Crisp standing matte-white clerical collar encircling neck
  const whiteCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.084, 0.092, 0.094, 18),
    collarWhiteMat,
  );
  whiteCollar.position.set(0, 0.676, 0.002);
  rig.torso.add(whiteCollar);

  // Inner white cassock upper torso base
  const innerChest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.214, 0.182, 0.59, 18),
    cassockMat,
  );
  innerChest.scale.set(1.16, 1, 0.76);
  innerChest.position.set(0, 0.34, 0);
  innerChest.castShadow = true;
  rig.torso.add(innerChest);

  // Fitted Richer Sky-Blue (#7EC4E6) Sleeveless Nehru Vest / Bandhgala Jacket worn over the cassock
  const vestTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.214, 0.63, 20),
    vestMat,
  );
  vestTorso.scale.set(1.18, 1, 0.8);
  vestTorso.position.set(0, 0.335, 0.003);
  vestTorso.castShadow = true;
  rig.torso.add(vestTorso);
  attachSubtleOutline(rig.torso, vestTorso, 1.03);

  // Structured sleeveless shoulder yoke panels so white cassock sleeves emerge cleanly
  [-1, 1].forEach((side) => {
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.074, 0.265), vestMat);
    yoke.position.set(side * 0.205, 0.614, 0.002);
    yoke.rotation.z = -side * 0.12;
    rig.torso.add(yoke);
  });

  // Standing sky-blue mandarin collar slightly lower than the crisp white clerical collar peeking above
  const vestCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.102, 0.116, 0.074, 18, 1, true, 0.32, Math.PI * 1.82),
    vestTrimMat,
  );
  vestCollar.rotation.y = Math.PI * 0.91;
  vestCollar.position.set(0, 0.648, 0.003);
  rig.torso.add(vestCollar);

  // Crisp darker-blue front button placket & 5 visible dark-navy buttons down the Nehru vest
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.59, 0.022), vestTrimMat);
  placket.position.set(0, 0.33, 0.178);
  rig.torso.add(placket);

  for (let b = 0; b < 5; b++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.014, 10), buttonMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.545 - b * 0.108, 0.193);
    rig.torso.add(btn);
  }

  // Left chest welt pocket (character left = -X) + crisp dark pen clipped inside!
  const chestPocket = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.084, 0.02), vestTrimMat);
  chestPocket.position.set(-0.116, 0.47, 0.173);
  const pocketWelt = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.018, 0.026), buttonMat);
  pocketWelt.position.set(-0.116, 0.512, 0.179);
  rig.torso.add(chestPocket, pocketWelt);

  // Clipped dark metallic pen peeking clearly above left chest pocket
  const penBody = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.0095, 0.125, 8), penDarkMat);
  penBody.position.set(-0.096, 0.538, 0.186);
  penBody.rotation.z = -0.09;
  const penClip = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.064, 0.011), penClipMat);
  penClip.position.set(-0.094, 0.544, 0.198);
  penClip.rotation.z = -0.09;
  const penCapTip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), penClipMat);
  penCapTip.position.set(-0.101, 0.598, 0.186);
  rig.torso.add(penBody, penClip, penCapTip);

  // Lower Nehru vest hem extending cleanly over waist/upper hips with sky-blue trim edge
  const vestSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.214, 0.236, 0.24, 20),
    vestMat,
  );
  vestSkirt.scale.set(1.18, 1, 0.8);
  vestSkirt.position.set(0, -0.032, 0.003);
  vestSkirt.castShadow = true;
  rig.torso.add(vestSkirt);
  attachSubtleOutline(rig.torso, vestSkirt, 1.03);

  const vestHemBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.237, 0.239, 0.028, 20),
    vestTrimMat,
  );
  vestHemBand.scale.set(1.18, 1, 0.8);
  vestHemBand.position.set(0, -0.145, 0.003);
  rig.torso.add(vestHemBand);

  // Subtle lower side pocket welts on the Nehru vest
  [-1, 1].forEach((side) => {
    const lowWelt = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.018, 0.02), vestTrimMat);
    lowWelt.position.set(side * 0.128, 0.088, 0.174);
    rig.torso.add(lowWelt);
  });

  // === 5. FULL-LENGTH WHITE CASSOCK SLEEVES, NATURAL HANDS & LEFT WRISTWATCH ===
  const upperSleeveGeo = new THREE.CapsuleGeometry(0.075, 0.23, 8, 12);
  const lowerSleeveGeo = new THREE.CapsuleGeometry(0.062, 0.21, 8, 12);
  const cuffGeo = new THREE.CylinderGeometry(0.063, 0.058, 0.056, 12);
  const palmGeo = new THREE.BoxGeometry(0.074, 0.094, 0.048);

  const armSpecs: Array<{ shoulder: THREE.Group; elbow: THREE.Group; isLeft: boolean }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, isLeft: true },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, isLeft: false },
  ];

  for (const { shoulder, elbow, isLeft } of armSpecs) {
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.079, 12, 10), cassockMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upper = new THREE.Mesh(upperSleeveGeo, cassockMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    shoulder.add(upper);

    const lower = new THREE.Mesh(lowerSleeveGeo, cassockMat);
    lower.position.y = -0.15;
    lower.castShadow = true;
    elbow.add(lower);

    const cuff = new THREE.Mesh(cuffGeo, collarWhiteMat);
    cuff.position.y = -0.27;
    elbow.add(cuff);

    // Classic round silver-dial wristwatch with dark leather strap on LEFT wrist
    if (isLeft) {
      const watchGroup = new THREE.Group();
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.048, 0.012, 8, 16),
        leatherStrapMat,
      );
      strap.rotation.x = Math.PI / 2;
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.014, 14),
        watchSilverMat,
      );
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(-0.048, 0, 0.007);
      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.021, 0.021, 0.016, 14),
        watchDialMat,
      );
      dial.rotation.z = Math.PI / 2;
      dial.position.set(-0.049, 0, 0.007);
      watchGroup.add(strap, bezel, dial);
      watchGroup.position.set(0, -0.305, 0);
      elbow.add(watchGroup);
    }

    // Natural sculpted adult male hand (warm medium-brown skin)
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.042, 0.048, 10), skinMat);
    wrist.position.y = -0.312;
    elbow.add(wrist);

    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.position.set(0, -0.372, 0.008);
    palm.castShadow = true;
    elbow.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.038, 4, 8), skinMat);
    thumb.position.set(isLeft ? 0.038 : -0.038, -0.366, 0.026);
    thumb.rotation.z = isLeft ? -0.45 : 0.45;
    elbow.add(thumb);
  }

  // === 6. REALISTIC LEGS (DRAPED IN CASSOCK CLOTH) + POLISHED BLACK FORMAL DRESS SHOES ===
  const thighGeo = new THREE.CapsuleGeometry(0.072, 0.33, 8, 12);
  const shinGeo = new THREE.CapsuleGeometry(0.058, 0.31, 8, 12);
  const ankleSockGeo = new THREE.CylinderGeometry(0.052, 0.05, 0.1, 10);

  [
    [rig.leftHip, rig.leftKnee],
    [rig.rightHip, rig.rightKnee],
  ].forEach(([hip, knee]) => {
    const thigh = new THREE.Mesh(thighGeo, cassockMat);
    thigh.position.y = -0.245;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(shinGeo, cassockMat);
    shin.position.y = -0.22;
    shin.castShadow = true;
    knee.add(shin);

    const ankleSock = new THREE.Mesh(ankleSockGeo, trouserMat);
    ankleSock.position.y = -0.455;
    knee.add(ankleSock);

    // Polished dark-black formal Oxford dress shoe (roughness 0.35) peeking beneath cassock hem
    const shoeGroup = new THREE.Group();
    const shoeHeel = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.092, 0.175), shoeMat);
    shoeHeel.position.set(0, 0.058, -0.022);
    shoeHeel.castShadow = true;
    const shoeVamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.135, 6, 10), shoeMat);
    shoeVamp.rotation.x = Math.PI / 2;
    shoeVamp.scale.set(1.04, 1, 0.72);
    shoeVamp.position.set(0, 0.048, 0.104);
    shoeVamp.castShadow = true;
    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.024, 0.335), shoeSoleMat);
    shoeSole.position.set(0, 0.012, 0.06);
    shoeGroup.add(shoeHeel, shoeVamp, shoeSole);
    shoeGroup.position.set(0, -0.555, 0);
    knee.add(shoeGroup);
  });

  // === 7. CLEAN CLOSED PLEATED OFF-WHITE CASSOCK (#F0F2F5) WITH SUBTLE KICK ARTICULATION ===
  const waistBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.224, 0.252, 0.15, 24),
    cassockMat,
  );
  waistBand.scale.set(1.18, 1, 0.92);
  waistBand.position.set(0, -0.02, 0);
  rig.pelvis.add(waistBand);

  // Continuous closed 360-degree pleated conical cassock skirt (zero awkward split-cloak gap or dark leg clipping!)
  const closedCassockSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.312, 0.87, 28, 1, true),
    cassockDoubleMat,
  );
  closedCassockSkirt.scale.set(1.18, 1, 0.96);
  closedCassockSkirt.position.set(0, -0.455, 0);
  closedCassockSkirt.castShadow = true;
  rig.pelvis.add(closedCassockSkirt);
  attachSubtleOutline(rig.pelvis, closedCassockSkirt, 1.028);

  // Subtle sculpted lower-hem trim ring so the bottom hem reads cleanly above black dress shoes
  const hemRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.312, 0.011, 8, 28),
    cassockMat,
  );
  hemRing.rotation.x = Math.PI / 2;
  hemRing.scale.set(1.18, 0.96, 1);
  hemRing.position.set(0, -0.89, 0);
  rig.pelvis.add(hemRing);

  // Articulated lower pleated overlap panels moving smoothly with kicks/levitation without breaking closed silhouette
  const panelHeight = 0.86;

  const frontLeft = new THREE.Group();
  frontLeft.position.set(-0.075, -0.03, 0.175);
  const frontLeftMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.23, panelHeight, 12, 1, true, -0.55, 1.05),
    cassockDoubleMat,
  );
  frontLeftMesh.position.set(0, -panelHeight * 0.5, -0.09);
  frontLeft.add(frontLeftMesh);
  rig.pelvis.add(frontLeft);

  const frontRight = new THREE.Group();
  frontRight.position.set(0.075, -0.03, 0.175);
  const frontRightMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.23, panelHeight, 12, 1, true, -0.5, 1.05),
    cassockDoubleMat,
  );
  frontRightMesh.position.set(0, -panelHeight * 0.5, -0.09);
  frontRight.add(frontRightMesh);
  rig.pelvis.add(frontRight);

  const back = new THREE.Group();
  back.position.set(0, -0.03, -0.175);
  const backMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.28, panelHeight, 14, 1, true, Math.PI - 0.65, 1.3),
    cassockDoubleMat,
  );
  backMesh.position.set(0, -panelHeight * 0.5, 0.1);
  back.add(backMesh);
  rig.pelvis.add(back);

  const leftSide = new THREE.Group();
  leftSide.position.set(-0.22, -0.03, 0);
  const rightSide = new THREE.Group();
  rightSide.position.set(0.22, -0.03, 0);
  rig.pelvis.add(leftSide, rightSide);

  rig.cassockPanels = {
    frontLeft,
    frontRight,
    back,
    leftSide,
    rightSide,
  };
}

/**
 * Generates an anatomical shirtless bodybuilder upper-torso CanvasTexture (512x512)
 * with realistic warm-tan South Asian skin tone, pectoral cleft, 6-pack abdominal
 * definition, serratus/oblique shading, and sculpted back/latissimus contours so
 * muscle definition catches studio rim light naturally.
 */
function createSamyakTorsoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // CylinderGeometry U=0.5 aligns along +Z (front of torso); U=0/1 wraps back
  ctx.fillStyle = '#B87F5A';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical warm highlight on upper chest/shoulders and natural shadow at lower waist
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, 'rgba(235, 194, 160, 0.24)');
  baseGrad.addColorStop(0.45, 'rgba(188, 136, 102, 0)');
  baseGrad.addColorStop(1, 'rgba(86, 48, 28, 0.26)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  const fx = 256; // front center (+Z)

  // Center linea alba & pectoral sternum cleft shadow
  const cleftGrad = ctx.createLinearGradient(fx - 10, 0, fx + 10, 0);
  cleftGrad.addColorStop(0, 'rgba(92, 52, 30, 0)');
  cleftGrad.addColorStop(0.5, 'rgba(78, 42, 22, 0.42)');
  cleftGrad.addColorStop(1, 'rgba(92, 52, 30, 0)');
  ctx.fillStyle = cleftGrad;
  ctx.fillRect(fx - 10, 88, 20, 340);

  // Sculpted upper pectoral highlights & lower pec underside shadows
  [-1, 1].forEach((side) => {
    const px = fx + side * 48;
    const pecHi = ctx.createRadialGradient(px, 134, 6, px, 146, 52);
    pecHi.addColorStop(0, 'rgba(245, 206, 174, 0.34)');
    pecHi.addColorStop(1, 'rgba(188, 136, 102, 0)');
    ctx.fillStyle = pecHi;
    ctx.beginPath();
    ctx.ellipse(px, 142, 46, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp under-pec muscle groove
    ctx.strokeStyle = 'rgba(82, 44, 24, 0.48)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx + side * 12, 186);
    ctx.quadraticCurveTo(px, 198, fx + side * 86, 178);
    ctx.stroke();

    // Collarbone highlight
    ctx.strokeStyle = 'rgba(242, 204, 172, 0.36)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx + side * 14, 72);
    ctx.quadraticCurveTo(fx + side * 52, 64, fx + side * 92, 76);
    ctx.stroke();
  });

  // 6-Pack abdominal muscle highlight & tendon shadow grooves
  const abYs = [242, 302, 362];
  for (const ay of abYs) {
    [-1, 1].forEach((side) => {
      const ax = fx + side * 26;
      const abHi = ctx.createRadialGradient(ax, ay - 6, 4, ax, ay, 28);
      abHi.addColorStop(0, 'rgba(242, 200, 166, 0.34)');
      abHi.addColorStop(1, 'rgba(188, 136, 102, 0)');
      ctx.fillStyle = abHi;
      ctx.beginPath();
      ctx.ellipse(ax, ay, 22, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal ab groove
      ctx.strokeStyle = 'rgba(82, 44, 24, 0.42)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(fx + side * 8, ay + 24);
      ctx.quadraticCurveTo(ax, ay + 28, fx + side * 46, ay + 22);
      ctx.stroke();
    });
  }

  // Outer oblique & serratus framing shadows
  [-1, 1].forEach((side) => {
    ctx.strokeStyle = 'rgba(82, 44, 24, 0.36)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(fx + side * 66, 214);
    ctx.quadraticCurveTo(fx + side * 58, 315, fx + side * 48, 422);
    ctx.stroke();
  });

  // Back spine & shoulder-blade contour shading near U=0 and U=1
  [12, 500].forEach((bx) => {
    ctx.fillStyle = 'rgba(78, 42, 22, 0.34)';
    ctx.fillRect(bx - 6, 70, 12, 360);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates matte-black athletic joggers texture with subtle woven grain & dark slate side-seam stripe.
 */
function createSamyakJoggersTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#16181E';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle athletic jersey fleece weave
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }
  // Subtle matte charcoal outer side-seam piping
  ctx.fillStyle = '#2B313E';
  ctx.fillRect(60, 0, 8, 256);
  ctx.fillRect(188, 0, 8, 256);
  ctx.fillStyle = '#475569';
  ctx.fillRect(63, 0, 2, 256);
  ctx.fillRect(191, 0, 2, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * SAMYAK — Realistic Procedural 3D Human Bodybuilder & UPSC/IAS Aspirant:
 * - Authentic ~7.5-head adult bodybuilder proportions (~2.24m commanding height)
 * - Warm-tan South Asian skin (roughness 0.58), short dark slightly tousled hair,
 *   neatly trimmed full black beard & moustache, sleek reflective dark square black sunglasses
 * - Completely SHIRTLESS heavily sculpted bodybuilder upper body: broad V-taper shoulders,
 *   defined 3D pectorals, thick biceps/forearms, visible 6-pack abs, and thin red kalawa
 *   sacred thread wrapped around his right wrist
 * - Fitted matte-black athletic joggers (roughness 0.88) & sporty black-and-white gym sneakers
 */
function buildSamyak(rig: FighterRig): void {
  // === 1. ARCADE CARICATURE READABLE ~1:5.5 BODYBUILDER PROPORTIONS (~1.42x HEAD SCALE) ===
  rig.pelvis.position.set(0, 1.07, 0);
  rig.torso.position.set(0, 0.09, 0);
  rig.head.position.set(0, 0.905, 0);
  rig.head.scale.setScalar(1.42);

  // Broad athletic V-taper shoulder width
  const shoulderX = 0.355;
  const shoulderY = 0.62;
  rig.leftShoulder.position.set(-shoulderX, shoulderY, 0);
  rig.rightShoulder.position.set(shoulderX, shoulderY, 0);
  rig.leftElbow.position.set(0, -0.35, 0);
  rig.rightElbow.position.set(0, -0.35, 0);

  rig.leftHip.position.set(-0.135, -0.02, 0);
  rig.rightHip.position.set(0.135, -0.02, 0);
  rig.leftKnee.position.set(0, -0.495, 0);
  rig.rightKnee.position.set(0, -0.495, 0);

  // === 2. GROUNDED PBR MATERIALS ===
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xb87f5a,
    roughness: 0.58,
    metalness: 0.02,
    envMapIntensity: 0.28,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(skinMat);

  const torsoTex = createSamyakTorsoTexture();
  const torsoSkinMat = new THREE.MeshStandardMaterial({
    map: torsoTex,
    color: 0xffffff,
    roughness: 0.55,
    metalness: 0.02,
    envMapIntensity: 0.28,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(torsoSkinMat);

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x141214,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(hairMat);

  const kalawaRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.2,
    emissive: new THREE.Color(0x991b1b),
    emissiveIntensity: 0.12,
  });
  const kalawaGoldMat = makeMat(0xfacc15, 0.65, 0.08);

  const joggersTex = createSamyakJoggersTexture();
  const joggersMat = new THREE.MeshStandardMaterial({
    map: joggersTex,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(joggersMat);

  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(cuffMat);

  const sneakerUpperMat = new THREE.MeshStandardMaterial({
    color: 0x14161b,
    roughness: 0.6,
    metalness: 0.06,
    envMapIntensity: 0.26,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(sneakerUpperMat);

  const sneakerWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6f9,
    roughness: 0.48,
    metalness: 0.04,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(sneakerWhiteMat);

  const sneakerTreadMat = makeMat(0x0b0c10, 0.82, 0.04);

  // === 3. REAL 3D GLB HEAD (/models/samyak_head.glb) WITH HEMISPHERE FALLBACK (NO DUPLICATE 3D SUNGLASSES) ===
  void hairMat;
  const fallbackHeadGroup = buildPhotoHemisphereHead(rig, 'samyak', skinMat);
  attachSamyakGlbHead(
    rig.head,
    fallbackHeadGroup,
    rig.flashMaterials,
    () => rig.isDisposed,
  );

  // === 4. SHIRTLESS HEAVILY SCULPTED BODYBUILDER UPPER BODY (NO SHIRT / NO BANIYAN!) ===
  // Muscular neck & broad trapezius slopes
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.092, 0.155, 14), skinMat);
  neck.position.set(0, 0.71, 0);
  rig.torso.add(neck);

  [-1, 1].forEach((side) => {
    const trap = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.175, 6, 10), skinMat);
    trap.position.set(side * 0.14, 0.66, -0.012);
    trap.rotation.z = side * 1.08;
    trap.castShadow = true;
    rig.torso.add(trap);
  });

  // Dramatic V-taper athletic ribcage & torso core (textured with subtle pec/ab/lat shading)
  const torsoCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.258, 0.172, 0.62, 22),
    torsoSkinMat,
  );
  torsoCore.scale.set(1.18, 1, 0.78);
  torsoCore.position.set(0, 0.34, 0);
  torsoCore.castShadow = true;
  rig.torso.add(torsoCore);
  attachSubtleOutline(rig.torso, torsoCore, 1.03);

  // Sculpted 3D Pectorals catching studio rim light cleanly
  [-1, 1].forEach((side) => {
    const pec = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 12), skinMat);
    pec.scale.set(1.06, 0.76, 0.62);
    pec.position.set(side * 0.122, 0.478, 0.132);
    pec.rotation.y = side * 0.16;
    pec.castShadow = true;
    rig.torso.add(pec);

    // Sculpted latissimus dorsi wings for unmistakable V-taper silhouette
    const lat = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 10), skinMat);
    lat.scale.set(0.68, 1.38, 0.74);
    lat.position.set(side * 0.242, 0.415, -0.035);
    lat.rotation.z = -side * 0.18;
    rig.torso.add(lat);
  });

  // Sculpted 3D 6-Pack Abs (3 pairs of clearly defined rounded abdominal muscles!)
  const abRows = [
    { y: 0.312, z: 0.146, sx: 0.056, sy: 0.044 },
    { y: 0.218, z: 0.144, sx: 0.054, sy: 0.044 },
    { y: 0.124, z: 0.138, sx: 0.05, sy: 0.046 },
  ];
  for (const row of abRows) {
    [-1, 1].forEach((side) => {
      const abBlock = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), skinMat);
      abBlock.scale.set(row.sx, row.sy, 0.036);
      abBlock.position.set(side * 0.058, row.y, row.z);
      rig.torso.add(abBlock);
    });
  }

  // Sculpted athletic obliques flanking the 6-pack abs
  [-1, 1].forEach((side) => {
    const oblique = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.22, 6, 10), skinMat);
    oblique.scale.set(0.85, 1, 0.92);
    oblique.position.set(side * 0.165, 0.205, 0.058);
    oblique.rotation.z = -side * 0.12;
    rig.torso.add(oblique);
  });

  // === 5. THICK SCULPTED BODYBUILDER ARMS (DELTS, BICEPS, FOREARMS) + RED KALAWA ON RIGHT WRIST ===
  const upperArmGeo = new THREE.CapsuleGeometry(0.078, 0.21, 8, 12);
  const forearmGeo = new THREE.CapsuleGeometry(0.064, 0.21, 8, 12);
  const fistGeo = new THREE.BoxGeometry(0.088, 0.095, 0.074);

  const armSpecs: Array<{ shoulder: THREE.Group; elbow: THREE.Group; isLeft: boolean }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, isLeft: true },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, isLeft: false },
  ];

  for (const { shoulder, elbow, isLeft } of armSpecs) {
    // Broad sculpted 3D deltoid cap
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.114, 16, 12), skinMat);
    delt.scale.set(1.06, 1.04, 0.98);
    delt.castShadow = true;
    shoulder.add(delt);

    // Thick muscular upper arm core + prominent sculpted bicep peak & tricep curve
    const upper = new THREE.Mesh(upperArmGeo, skinMat);
    upper.position.y = -0.175;
    upper.castShadow = true;
    shoulder.add(upper);

    const bicep = new THREE.Mesh(new THREE.SphereGeometry(0.084, 12, 10), skinMat);
    bicep.scale.set(0.92, 1.32, 1.06);
    bicep.position.set(0, -0.175, 0.036);
    bicep.castShadow = true;
    shoulder.add(bicep);

    const tricep = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), skinMat);
    tricep.scale.set(0.9, 1.35, 0.92);
    tricep.position.set(0, -0.17, -0.032);
    shoulder.add(tricep);

    // Muscular forearm with brachioradialis taper
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.y = -0.155;
    forearm.castShadow = true;
    elbow.add(forearm);

    const forearmBulge = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
    forearmBulge.scale.set(0.96, 1.35, 0.98);
    forearmBulge.position.set(0, -0.095, 0.016);
    elbow.add(forearmBulge);

    // Thin red sacred thread (kalawa) wrapped cleanly around RIGHT wrist!
    if (!isLeft) {
      const kalawa1 = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0085, 8, 18), kalawaRedMat);
      kalawa1.rotation.x = Math.PI / 2;
      kalawa1.position.y = -0.296;
      const kalawa2 = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0075, 8, 18), kalawaRedMat);
      kalawa2.rotation.x = Math.PI / 2;
      kalawa2.position.y = -0.312;
      const kalawaKnot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), kalawaGoldMat);
      kalawaKnot.position.set(0.054, -0.304, 0.014);
      elbow.add(kalawa1, kalawa2, kalawaKnot);
    }

    // Sculpted wrist & muscular clenched fighter fist
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.05, 0.048, 10), skinMat);
    wrist.position.y = -0.318;
    elbow.add(wrist);

    const fist = new THREE.Mesh(fistGeo, skinMat);
    fist.position.set(0, -0.378, 0.01);
    fist.castShadow = true;
    elbow.add(fist);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.04, 5, 8), skinMat);
    thumb.position.set(isLeft ? 0.042 : -0.042, -0.37, 0.036);
    thumb.rotation.z = isLeft ? -0.45 : 0.45;
    elbow.add(thumb);
  }

  // === 6. MATTE-BLACK ATHLETIC JOGGERS & SPORTY BLACK-AND-WHITE GYM SNEAKERS ===
  // Athletic jogger waistband & pelvis block
  const joggerWaist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.214, 0.21, 20),
    joggersMat,
  );
  joggerWaist.scale.set(1.16, 1, 0.8);
  joggerWaist.position.set(0, 0.01, 0);
  joggerWaist.castShadow = true;
  rig.pelvis.add(joggerWaist);

  const elasticBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.208, 0.208, 0.052, 20),
    cuffMat,
  );
  elasticBand.scale.set(1.16, 1, 0.8);
  elasticBand.position.set(0, 0.095, 0);
  rig.pelvis.add(elasticBand);

  // Subtle white drawstring laces at front waistband
  [-1, 1].forEach((side) => {
    const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.095, 6), sneakerWhiteMat);
    lace.position.set(side * 0.022, 0.052, 0.168);
    lace.rotation.z = side * 0.18;
    rig.pelvis.add(lace);
  });

  const thighGeo = new THREE.CapsuleGeometry(0.105, 0.34, 8, 12);
  const calfGeo = new THREE.CapsuleGeometry(0.072, 0.34, 8, 12);

  [
    [rig.leftHip, rig.leftKnee],
    [rig.rightHip, rig.rightKnee],
  ].forEach(([hip, knee]) => {
    const thigh = new THREE.Mesh(thighGeo, joggersMat);
    thigh.position.y = -0.245;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(calfGeo, joggersMat);
    shin.position.y = -0.235;
    shin.castShadow = true;
    knee.add(shin);

    // Ribbed fitted ankle jogger cuff
    const ankleCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.06, 0.068, 12),
      cuffMat,
    );
    ankleCuff.position.y = -0.445;
    knee.add(ankleCuff);

    // Sporty Black-and-White Gym Sneaker (chunky crisp white midsole + matte black athletic upper)
    const shoeGroup = new THREE.Group();
    const midsole = new THREE.Mesh(new THREE.BoxGeometry(0.146, 0.046, 0.355), sneakerWhiteMat);
    midsole.position.set(0, 0.032, 0.06);
    midsole.castShadow = true;

    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.014, 0.358), sneakerTreadMat);
    tread.position.set(0, 0.007, 0.06);

    const heelUpper = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.088, 0.18), sneakerUpperMat);
    heelUpper.position.set(0, 0.088, -0.022);
    heelUpper.castShadow = true;

    const toeBox = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.14, 6, 10), sneakerUpperMat);
    toeBox.rotation.x = Math.PI / 2;
    toeBox.scale.set(1.06, 1, 0.72);
    toeBox.position.set(0, 0.076, 0.112);
    toeBox.castShadow = true;

    // White athletic side accents & crisp tongue laces
    [-1, 1].forEach((side) => {
      const slash = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.022, 0.115), sneakerWhiteMat);
      slash.position.set(side * 0.068, 0.082, 0.048);
      slash.rotation.x = 0.22;
      shoeGroup.add(slash);
    });
    const tongueAccent = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.026, 0.082), sneakerWhiteMat);
    tongueAccent.position.set(0, 0.112, 0.085);
    tongueAccent.rotation.x = 0.32;

    shoeGroup.add(midsole, tread, heelUpper, toeBox, tongueAccent);
    shoeGroup.position.set(0, -0.562, 0);
    knee.add(shoeGroup);
  });
}

function createSculptedLatheGeometry(
  profile: Array<[number, number]>,
  segments = 24,
  phiStart = 0,
  phiLength = Math.PI * 2,
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
  geo.computeVertexNormals();
  return geo;
}

function buildArticulatedFist(
  skinMat: THREE.MeshStandardMaterial,
  isLeft: boolean,
  scale = 1.0,
): THREE.Group {
  const fistGroup = new THREE.Group();
  fistGroup.name = isLeft ? 'left_articulated_fist' : 'right_articulated_fist';

  const palm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.036 * scale, 0.036 * scale, 6, 10),
    skinMat,
  );
  palm.scale.set(1.12, 1.0, 0.86);
  palm.castShadow = true;
  fistGroup.add(palm);

  const knuckles = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.025 * scale, 0.044 * scale, 6, 10),
    skinMat,
  );
  knuckles.rotation.z = Math.PI / 2;
  knuckles.position.set(0, -0.022 * scale, 0.018 * scale);
  knuckles.castShadow = true;
  fistGroup.add(knuckles);

  const thumb = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.016 * scale, 0.036 * scale, 5, 8),
    skinMat,
  );
  thumb.position.set((isLeft ? 0.038 : -0.038) * scale, 0.004 * scale, 0.028 * scale);
  thumb.rotation.z = isLeft ? -0.46 : 0.46;
  thumb.rotation.x = 0.25;
  thumb.castShadow = true;
  fistGroup.add(thumb);

  return fistGroup;
}

function buildDetailedSneaker(
  upperMat: THREE.MeshStandardMaterial,
  midsoleMat: THREE.MeshStandardMaterial,
  outsoleMat: THREE.MeshStandardMaterial,
  laceMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  scale = 1.0,
  name = 'detailed_sneaker',
): THREE.Group {
  const shoe = new THREE.Group();
  shoe.name = name;

  // Ground-contact rubber outsole tread (bottom sits flush at local y = 0)
  const outsole = new THREE.Mesh(
    new THREE.BoxGeometry(0.138 * scale, 0.014 * scale, 0.336 * scale),
    outsoleMat,
  );
  outsole.position.set(0, 0.007 * scale, 0.056 * scale);
  outsole.castShadow = true;
  shoe.add(outsole);

  const outsoleToe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068 * scale, 0.069 * scale, 0.014 * scale, 14),
    outsoleMat,
  );
  outsoleToe.position.set(0, 0.007 * scale, 0.218 * scale);
  shoe.add(outsoleToe);

  // Sculpted cushioned midsole wrap
  const midsole = new THREE.Mesh(
    new THREE.BoxGeometry(0.142 * scale, 0.034 * scale, 0.332 * scale),
    midsoleMat,
  );
  midsole.position.set(0, 0.031 * scale, 0.055 * scale);
  midsole.castShadow = true;
  shoe.add(midsole);

  const midsoleToe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.069 * scale, 0.071 * scale, 0.034 * scale, 14),
    midsoleMat,
  );
  midsoleToe.position.set(0, 0.031 * scale, 0.214 * scale);
  shoe.add(midsoleToe);

  // Sculpted heel counter & mid-foot sneaker upper
  const heelUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064 * scale, 0.072 * scale, 0.088 * scale, 16),
    upperMat,
  );
  heelUpper.scale.set(1.04, 1.0, 1.48);
  heelUpper.position.set(0, 0.082 * scale, -0.012 * scale);
  heelUpper.castShadow = true;
  shoe.add(heelUpper);

  // Padded ankle collar rim
  const ankleCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.061 * scale, 0.015 * scale, 8, 16),
    accentMat,
  );
  ankleCollar.rotation.x = Math.PI / 2;
  ankleCollar.scale.set(1.02, 1.24, 1.0);
  ankleCollar.position.set(0, 0.122 * scale, -0.02 * scale);
  shoe.add(ankleCollar);

  // Rounded sculpted toe box + vamp
  const toeBox = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.058 * scale, 0.138 * scale, 8, 14),
    upperMat,
  );
  toeBox.rotation.x = Math.PI / 2;
  toeBox.scale.set(1.08, 1.0, 0.7);
  toeBox.position.set(0, 0.074 * scale, 0.118 * scale);
  toeBox.castShadow = true;
  shoe.add(toeBox);

  // Subtle reinforced toe bumper cap
  const toeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.059 * scale, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    accentMat,
  );
  toeCap.scale.set(1.04, 0.55, 0.85);
  toeCap.position.set(0, 0.05 * scale, 0.205 * scale);
  shoe.add(toeCap);

  // Raised padded sneaker tongue
  const tongue = new THREE.Mesh(
    new THREE.BoxGeometry(0.066 * scale, 0.026 * scale, 0.095 * scale),
    accentMat,
  );
  tongue.position.set(0, 0.112 * scale, 0.078 * scale);
  tongue.rotation.x = 0.42;
  shoe.add(tongue);

  // 4 Crisp 3D lace ridges across the instep
  const laceGeo = new THREE.CapsuleGeometry(0.0055 * scale, 0.056 * scale, 4, 6);
  for (let i = 0; i < 4; i++) {
    const lace = new THREE.Mesh(laceGeo, laceMat);
    lace.rotation.z = Math.PI / 2;
    lace.rotation.y = i % 2 === 0 ? 0.12 : -0.12;
    lace.position.set(0, (0.112 - i * 0.009) * scale, (0.064 + i * 0.025) * scale);
    shoe.add(lace);
  }

  return shoe;
}

function buildAdiFallbackHead(rig: FighterRig, skinMat: THREE.MeshStandardMaterial): THREE.Group {
  const fallbackHeadGroup = new THREE.Group();
  fallbackHeadGroup.name = 'adi_fallback_head';

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x161418,
    roughness: 0.76,
    metalness: 0.04,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(hairMat);

  // Textured expressive head sphere facing +Z
  const faceMat = new THREE.MeshStandardMaterial({
    map: rig.face.texture,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: rig.face.texture,
    emissiveIntensity: 0.06,
  });
  faceMat.userData.baseEmissiveIntensity = 0.06;
  rig.flashMaterials.push(faceMat);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.165, 22, 18), faceMat);
  cranium.scale.set(0.94, 1.06, 0.96);
  cranium.rotation.y = -Math.PI / 2;
  cranium.position.set(0, 0.032, 0);
  cranium.castShadow = true;
  fallbackHeadGroup.add(cranium);

  // Stylish dark layered hair cap & swept top crest (positioned cleanly above forehead/brows)
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.38),
    hairMat,
  );
  hairBack.scale.set(0.97, 1.02, 1.02);
  hairBack.position.set(0, 0.052, -0.026);
  hairBack.rotation.x = -0.38;
  hairBack.castShadow = true;
  fallbackHeadGroup.add(hairBack);

  const hairCrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 6, 10), hairMat);
  hairCrest.rotation.z = Math.PI * 0.44;
  hairCrest.position.set(0.01, 0.2, 0.025);
  hairCrest.castShadow = true;
  fallbackHeadGroup.add(hairCrest);

  // Subtle sculpted ears & nose
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(side * 0.152, 0.025, -0.008);
    fallbackHeadGroup.add(ear);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.044, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.012, 0.16);
  fallbackHeadGroup.add(nose);

  rig.head.add(fallbackHeadGroup);
  return fallbackHeadGroup;
}

function buildAdi(rig: FighterRig): void {
  // === 1. LEAN ATHLETIC TEENAGE PROPORTIONS (MATCHING REFERENCE IMAGE 1 & /models/adi_head.glb) ===
  rig.pelvis.position.set(0, 1.04, 0);
  rig.torso.position.set(0, 0.09, 0);
  // Seats `/models/adi_head.glb` cleanly onto Adi's ribbed olive crew-neck collar (ADI_NECK_PIVOT_Y = -0.195)
  rig.head.position.set(0, 0.905, 0);
  rig.head.scale.setScalar(1.42);

  const shoulderX = 0.315;
  const shoulderY = 0.6;
  rig.leftShoulder.position.set(-shoulderX, shoulderY, 0);
  rig.rightShoulder.position.set(shoulderX, shoulderY, 0);
  rig.leftElbow.position.set(0, -0.34, 0);
  rig.rightElbow.position.set(0, -0.34, 0);

  rig.leftHip.position.set(-0.128, -0.02, 0);
  rig.rightHip.position.set(0.128, -0.02, 0);
  rig.leftKnee.position.set(0, -0.48, 0);
  rig.rightKnee.position.set(0, -0.48, 0);

  // === 2. HIGH-CRAFT ANTI-PLASTIC PBR CLOTH MATERIALS (512x512 DIFFUSE + BUMP MAPS) ===
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xb9825c,
    roughness: 0.64,
    metalness: 0.0,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(skinMat);

  const oliveTeeMat = createClothPbrMaterial(
    getAdiOliveTeeTextures(),
    { fallbackColor: 0x4a5237, roughness: 0.88, bumpScale: 0.022, envMapIntensity: 0.16 },
    rig.flashMaterials,
  );
  const oliveCollarMat = createClothPbrMaterial(
    getKrishRibbedTrimTextures(),
    { fallbackColor: 0x3a412a, roughness: 0.9, bumpScale: 0.024, envMapIntensity: 0.15 },
    rig.flashMaterials,
  );
  const plaidMat = createClothPbrMaterial(
    getAdiPlaidShirtTextures(),
    {
      fallbackColor: 0x3b444f,
      roughness: 0.88,
      bumpScale: 0.026,
      side: THREE.DoubleSide,
      envMapIntensity: 0.16,
    },
    rig.flashMaterials,
  );
  const plaidPanelMat = createClothPbrMaterial(
    getAdiPlaidPanelTextures(),
    {
      fallbackColor: 0x3b444f,
      roughness: 0.88,
      bumpScale: 0.026,
      side: THREE.DoubleSide,
      envMapIntensity: 0.16,
    },
    rig.flashMaterials,
  );
  const denimMat = createClothPbrMaterial(
    getAdiDenimJeansTextures(),
    { fallbackColor: 0x2d3238, roughness: 0.9, bumpScale: 0.028, envMapIntensity: 0.15 },
    rig.flashMaterials,
  );
  const darkPlaidTrimMat = new THREE.MeshStandardMaterial({
    color: 0x20262e,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  const buttonMat = makeMat(0x282524, 0.52, 0.08);
  const frayThreadMat = makeMat(0xdcd9d0, 0.92, 0.0);
  const beltLeatherMat = makeMat(0x1b1918, 0.72, 0.05);
  const jeanMetalBtnMat = makeMat(0x9ca3af, 0.35, 0.72);

  const sneakerUpperMat = new THREE.MeshStandardMaterial({
    color: 0x23262c,
    roughness: 0.82,
    metalness: 0.0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(sneakerUpperMat);

  const sneakerAccentMat = makeMat(0x17191e, 0.78, 0.02);
  const sneakerMidsoleMat = new THREE.MeshStandardMaterial({
    color: 0xe6e4de,
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(sneakerMidsoleMat);
  const sneakerOutsoleMat = makeMat(0x15171b, 0.86, 0.0);

  // === 3. CUSTOM 3D GLB HEAD (/models/adi_head.glb) WITH EXACT BOX3 MATH & FALLBACK HEAD ===
  const fallbackHeadGroup = buildAdiFallbackHead(rig, skinMat);
  attachAdiGlbHead(
    rig.head,
    fallbackHeadGroup,
    rig.flashMaterials,
    () => rig.isDisposed,
  );

  // === 4. LAYER 1: SCULPTED INNER OLIVE GRAPHIC CREW-NECK T-SHIRT (LEAN ATHLETIC TAPER) ===
  const neck = new THREE.Mesh(
    createSculptedLatheGeometry(
      [
        [0.086, 0.0],
        [0.075, 0.075],
        [0.071, 0.165],
      ],
      16,
    ),
    skinMat,
  );
  neck.position.set(0, 0.61, 0);
  rig.torso.add(neck);

  // Raised 3D ribbed olive crew-neck collar ring hugging the throat cleanly
  const teeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.101, 0.017, 10, 24), oliveCollarMat);
  teeCollar.name = 'adi_tee_collar';
  teeCollar.rotation.x = Math.PI / 2;
  teeCollar.scale.set(1.06, 0.92, 1.0);
  teeCollar.position.set(0, 0.622, 0.008);
  rig.torso.add(teeCollar);

  // Sculpted tapered inner olive graphic tee (LatheGeometry, lean shoulder-to-waist taper)
  const adiTeeGeo = createSculptedLatheGeometry(
    [
      [0.001, -0.02],
      [0.194, -0.01],
      [0.182, 0.11],
      [0.194, 0.27],
      [0.218, 0.45],
      [0.226, 0.555],
      [0.178, 0.612],
      [0.098, 0.628],
      [0.001, 0.628],
    ],
    26,
  );
  const teeTorso = new THREE.Mesh(adiTeeGeo, oliveTeeMat);
  teeTorso.name = 'adi_olive_tee_torso';
  teeTorso.scale.set(1.12, 1.0, 0.74);
  teeTorso.rotation.y = Math.PI; // Maps vintage chest graphic (u = 0.5) dead-center onto +Z!
  teeTorso.castShadow = true;
  rig.torso.add(teeTorso);

  // === 5. LAYER 2: SEPARATE 3D OPEN UNBUTTONED PLAID CHECKED FLANNEL SHIRT ===
  // Sculpted open-front flannel back & side drape wrapping outside the olive tee (+0.022 clearance)
  const plaidShellProfile: Array<[number, number]> = [
    [0.232, -0.095], // Flared lower shirt tail draping slightly below denim waistband
    [0.222, 0.02],
    [0.214, 0.15],
    [0.224, 0.31],
    [0.246, 0.47],
    [0.252, 0.575],
    [0.205, 0.628],
    [0.114, 0.642],
  ];
  const plaidBackShell = new THREE.Mesh(
    createSculptedLatheGeometry(plaidShellProfile, 24, Math.PI * 0.24, Math.PI * 1.52),
    plaidMat,
  );
  plaidBackShell.name = 'adi_plaid_back_shell';
  plaidBackShell.scale.set(1.15, 1.0, 0.79);
  plaidBackShell.castShadow = true;
  rig.torso.add(plaidBackShell);

  // Left & Right contoured open front plaid panels framing the center olive graphic tee cleanly
  const frontPanelProfile: Array<[number, number]> = [
    [0.236, -0.088],
    [0.226, 0.04],
    [0.218, 0.18],
    [0.229, 0.34],
    [0.25, 0.49],
    [0.246, 0.585],
    [0.195, 0.625],
  ];
  // Right open front panel (+X, phi ∈ [0.125π, 0.27π])
  const rightFrontPanel = new THREE.Mesh(
    createSculptedLatheGeometry(frontPanelProfile, 10, Math.PI * 0.125, Math.PI * 0.145),
    plaidPanelMat,
  );
  rightFrontPanel.name = 'adi_plaid_front_right';
  rightFrontPanel.scale.set(1.16, 1.0, 0.81);
  rightFrontPanel.castShadow = true;
  rig.torso.add(rightFrontPanel);

  // Left open front panel (-X, phi ∈ [-0.27π, -0.125π])
  const leftFrontPanel = new THREE.Mesh(
    createSculptedLatheGeometry(frontPanelProfile, 10, -Math.PI * 0.27, Math.PI * 0.145),
    plaidPanelMat,
  );
  leftFrontPanel.name = 'adi_plaid_front_left';
  leftFrontPanel.scale.set(1.16, 1.0, 0.81);
  leftFrontPanel.castShadow = true;
  rig.torso.add(leftFrontPanel);

  // Tailored vertical placket strips along both inner open edges + 5 tiny 3D button studs on right edge
  const placketPoints = (side: -1 | 1): THREE.Vector3[] => {
    const phi = side * Math.PI * 0.128;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    return frontPanelProfile.map(
      ([r, y]) => new THREE.Vector3(r * 1.165 * sinP, y, r * 0.82 * cosP),
    );
  };
  ([-1, 1] as const).forEach((side) => {
    const curve = new THREE.CatmullRomCurve3(placketPoints(side));
    const placketTube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, 0.011, 6, false),
      plaidMat,
    );
    placketTube.scale.set(1.35, 1.0, 0.55);
    placketTube.name = side === -1 ? 'adi_placket_left' : 'adi_placket_right';
    rig.torso.add(placketTube);

    // Tiny matte dark-horn 3D button studs along inner anatomical-right placket edge (-X, viewer's left)
    if (side === -1) {
      const btnGeo = new THREE.CylinderGeometry(0.0105, 0.0105, 0.008, 10);
      for (let b = 0; b < 5; b++) {
        const pt = curve.getPoint(0.14 + b * 0.175);
        const btn = new THREE.Mesh(btnGeo, buttonMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(pt.x - 0.006, pt.y, pt.z + 0.008);
        rig.torso.add(btn);
      }
    }
  });

  // Stitched anatomical-left chest patch pocket (+X, viewer's right — matching Reference Image 1)
  const pocketGroup = new THREE.Group();
  pocketGroup.name = 'adi_chest_pocket';
  pocketGroup.position.set(0.182, 0.435, 0.166);
  pocketGroup.rotation.y = 0.58;
  pocketGroup.rotation.x = -0.05;
  const pocketBody = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.098, 0.012), plaidMat);
  pocketBody.castShadow = true;
  const pocketHem = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.016, 0.015), darkPlaidTrimMat);
  pocketHem.position.set(0, 0.044, 0.002);
  pocketGroup.add(pocketBody, pocketHem);
  rig.torso.add(pocketGroup);

  // Proper 3D Folded Spread Shirt Collar wrapping back & sides of neck
  const collarGroup = new THREE.Group();
  collarGroup.name = 'adi_plaid_collar';
  const collarStand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.112, 0.128, 0.068, 18, 1, true, Math.PI * 0.34, Math.PI * 1.32),
    plaidMat,
  );
  collarStand.position.set(0, 0.654, -0.008);
  collarGroup.add(collarStand);

  const collarFoldBack = new THREE.Mesh(
    new THREE.TorusGeometry(0.122, 0.018, 8, 18, Math.PI * 1.24),
    plaidMat,
  );
  collarFoldBack.rotation.x = Math.PI / 2 + 0.18;
  collarFoldBack.rotation.z = Math.PI * 0.88;
  collarFoldBack.position.set(0, 0.668, -0.012);
  collarGroup.add(collarFoldBack);

  ([-1, 1] as const).forEach((side) => {
    const spreadWing = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.112, 0.022), plaidMat);
    spreadWing.position.set(side * 0.118, 0.618, 0.112);
    spreadWing.rotation.set(0.28, side * -0.44, side * -0.34);
    spreadWing.castShadow = true;
    collarGroup.add(spreadWing);
  });
  rig.torso.add(collarGroup);

  // === 6. 2-BONE ARMS: TAPERED PLAID SLEEVES + 3D ROLLED CUFFS + ATHLETIC FOREARMS & FISTS ===
  const upperSleeveGeo = createSculptedLatheGeometry(
    [
      [0.084, -0.34],
      [0.088, -0.22],
      [0.094, -0.09],
      [0.092, 0.0],
    ],
    16,
  );
  const midForearmSleeveGeo = createSculptedLatheGeometry(
    [
      [0.072, -0.145],
      [0.078, -0.09],
      [0.084, -0.02],
      [0.082, 0.015],
    ],
    16,
  );
  const rolledCuffRingGeo = new THREE.CylinderGeometry(0.081, 0.076, 0.056, 16);
  const rolledCuffLipGeo = new THREE.TorusGeometry(0.074, 0.016, 10, 18);
  const forearmSkinGeo = createSculptedLatheGeometry(
    [
      [0.044, -0.33],
      [0.049, -0.25],
      [0.058, -0.155],
      [0.06, -0.12],
    ],
    14,
  );

  const armSpecs: Array<{ shoulder: THREE.Group; elbow: THREE.Group; isLeft: boolean }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, isLeft: true },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, isLeft: false },
  ];

  for (const { shoulder, elbow, isLeft } of armSpecs) {
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), plaidMat);
    shoulderCap.scale.set(1.06, 0.98, 1.02);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(upperSleeveGeo, plaidMat);
    upperSleeve.name = isLeft ? 'adi_left_upper_sleeve' : 'adi_right_upper_sleeve';
    upperSleeve.castShadow = true;
    shoulder.add(upperSleeve);

    // Upper half of forearm clothed in flannel plaid sleeve ending in a 3D rolled cuff at mid-forearm!
    const upperForearmSleeve = new THREE.Mesh(midForearmSleeveGeo, plaidMat);
    upperForearmSleeve.castShadow = true;
    elbow.add(upperForearmSleeve);

    const rolledCuff = new THREE.Group();
    rolledCuff.name = isLeft ? 'adi_rolled_cuff_left' : 'adi_rolled_cuff_right';
    const cuffBand = new THREE.Mesh(rolledCuffRingGeo, plaidMat);
    cuffBand.position.y = -0.138;
    cuffBand.castShadow = true;
    const cuffRoll = new THREE.Mesh(rolledCuffLipGeo, plaidMat);
    cuffRoll.rotation.x = Math.PI / 2;
    cuffRoll.position.y = -0.162;
    cuffRoll.castShadow = true;
    const cuffShadowRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.064, 0.008, 6, 16),
      darkPlaidTrimMat,
    );
    cuffShadowRim.rotation.x = Math.PI / 2;
    cuffShadowRim.position.y = -0.172;
    rolledCuff.add(cuffBand, cuffRoll, cuffShadowRim);
    elbow.add(rolledCuff);

    const lowerForearm = new THREE.Mesh(forearmSkinGeo, skinMat);
    lowerForearm.castShadow = true;
    elbow.add(lowerForearm);

    const fist = buildArticulatedFist(skinMat, isLeft, 1.0);
    fist.position.set(0, -0.355, 0.012);
    elbow.add(fist);
  }

  // === 7. LOWER BODY: DISTRESSED CHARCOAL DENIM JEANS & MULTI-PART STREETWEAR SNEAKERS ===
  const jeansPelvis = new THREE.Mesh(
    createSculptedLatheGeometry(
      [
        [0.001, -0.11],
        [0.206, -0.09],
        [0.214, 0.0],
        [0.205, 0.095],
        [0.198, 0.125],
      ],
      22,
    ),
    denimMat,
  );
  jeansPelvis.name = 'adi_denim_pelvis';
  jeansPelvis.scale.set(1.12, 1.0, 0.77);
  jeansPelvis.rotation.y = Math.PI;
  jeansPelvis.castShadow = true;
  rig.pelvis.add(jeansPelvis);

  // Raised denim waistband + dark belt + 5 crisp 3D belt loops + metal top button
  const waistBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.207, 0.042, 22),
    beltLeatherMat,
  );
  waistBelt.scale.set(1.13, 1.0, 0.78);
  waistBelt.position.set(0, 0.094, 0);
  rig.pelvis.add(waistBelt);

  const beltLoopGeo = new THREE.BoxGeometry(0.018, 0.056, 0.018);
  [-0.55, -0.22, 0.22, 0.55, Math.PI].forEach((ang) => {
    const loop = new THREE.Mesh(beltLoopGeo, denimMat);
    loop.position.set(Math.sin(ang) * 0.234, 0.094, Math.cos(ang) * 0.164);
    loop.rotation.y = ang;
    rig.pelvis.add(loop);
  });

  const jeanTopButton = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12),
    jeanMetalBtnMat,
  );
  jeanTopButton.rotation.x = Math.PI / 2;
  jeanTopButton.position.set(0, 0.094, 0.164);
  rig.pelvis.add(jeanTopButton);

  // Tapered sculpted denim thigh & calf geometries (zero blocky edges)
  const denimThighGeo = createSculptedLatheGeometry(
    [
      [0.082, -0.475],
      [0.091, -0.32],
      [0.104, -0.16],
      [0.112, -0.02],
      [0.085, 0.03],
    ],
    18,
  );
  const denimCalfGeo = createSculptedLatheGeometry(
    [
      [0.068, -0.445],
      [0.072, -0.35],
      [0.079, -0.19],
      [0.083, -0.03],
      [0.072, 0.02],
    ],
    18,
  );

  [
    { hip: rig.leftHip, knee: rig.leftKnee, ripOffset: 0.012, tag: 'left' },
    { hip: rig.rightHip, knee: rig.rightKnee, ripOffset: -0.014, tag: 'right' },
  ].forEach(({ hip, knee, ripOffset, tag }) => {
    const thigh = new THREE.Mesh(denimThighGeo, denimMat);
    thigh.name = `adi_denim_thigh_${tag}`;
    thigh.rotation.y = Math.PI; // Aligns front thigh fades & rip markings with +Z!
    thigh.castShadow = true;
    hip.add(thigh);

    // 3D Layered Distressed Ripped Knee Accent (recessed skin + staggered horizontal white cotton threads)
    const ripGroup = new THREE.Group();
    ripGroup.name = `adi_knee_rip_${tag}`;
    ripGroup.position.set(0, -0.435 + ripOffset, 0.082);
    const ripSkin = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.052, 0.016), skinMat);
    ripGroup.add(ripSkin);

    for (let t = -2; t <= 2; t++) {
      const thread = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.0055, 0.022), frayThreadMat);
      thread.position.set(0, t * 0.011, 0.004);
      thread.rotation.z = t % 2 === 0 ? 0.03 : -0.025;
      ripGroup.add(thread);
    }
    hip.add(ripGroup);

    const shin = new THREE.Mesh(denimCalfGeo, denimMat);
    shin.name = `adi_denim_shin_${tag}`;
    shin.rotation.y = Math.PI;
    shin.castShadow = true;
    knee.add(shin);

    // Slightly stacked ankle denim hem fold above sneaker collar
    const hemFold = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 16), denimMat);
    hemFold.rotation.x = Math.PI / 2;
    hemFold.position.y = -0.432;
    knee.add(hemFold);

    // Multi-part dark streetwear casual sneaker seated flush at ground level
    const sneaker = buildDetailedSneaker(
      sneakerUpperMat,
      sneakerMidsoleMat,
      sneakerOutsoleMat,
      sneakerMidsoleMat,
      sneakerAccentMat,
      0.98,
      `adi_sneaker_${tag}`,
    );
    sneaker.position.set(0, -0.54, 0);
    knee.add(sneaker);
  });
}

function buildKrishFallbackHead(
  rig: FighterRig,
  skinMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const fallbackHeadGroup = new THREE.Group();
  fallbackHeadGroup.name = 'krish_fallback_head';

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x151417,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(hairMat);

  const faceMat = new THREE.MeshStandardMaterial({
    map: rig.face.texture,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: rig.face.texture,
    emissiveIntensity: 0.06,
  });
  faceMat.userData.baseEmissiveIntensity = 0.06;
  rig.flashMaterials.push(faceMat);

  // Slightly fuller rounded head sphere facing +Z
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.168, 22, 18), faceMat);
  cranium.scale.set(1.01, 1.04, 0.99);
  cranium.rotation.y = -Math.PI / 2;
  cranium.position.set(0, 0.032, 0);
  cranium.castShadow = true;
  fallbackHeadGroup.add(cranium);

  // Short neat hair dome (high & back so eyes & brows remain 100% open & readable)
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.173, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.38),
    hairMat,
  );
  hairBack.scale.set(1.03, 1.0, 1.03);
  hairBack.position.set(0, 0.052, -0.025);
  hairBack.rotation.x = -0.38;
  hairBack.castShadow = true;
  fallbackHeadGroup.add(hairBack);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), skinMat);
    ear.scale.set(0.55, 1.12, 0.8);
    ear.position.set(side * 0.166, 0.024, -0.008);
    fallbackHeadGroup.add(ear);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.042, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.012, 0.166);
  fallbackHeadGroup.add(nose);

  rig.head.add(fallbackHeadGroup);
  return fallbackHeadGroup;
}

function createRoundedBackpackShape(w: number, h: number, topRadius: number): THREE.Shape {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const br = Math.min(0.06, hw * 0.4);
  const tr = Math.min(topRadius, hw);
  const s = new THREE.Shape();
  s.moveTo(-hw + br, -hh);
  s.lineTo(hw - br, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + br);
  s.lineTo(hw, hh - tr);
  s.quadraticCurveTo(hw, hh, hw - tr, hh);
  s.lineTo(-hw + tr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - tr);
  s.lineTo(-hw, -hh + br);
  s.quadraticCurveTo(-hw, -hh, -hw + br, -hh);
  return s;
}

// Re-export easy one-line tweak constants right above Krish's builder for rapid alignment tuning
export { KRISH_GLB_HEAD_CONFIG };

function buildKrish(rig: FighterRig): void {
  // === 1. AUTHENTIC BROADER, STOCKIER, FULLER NATURAL BUILD (MATCHING REFERENCE IMAGE 2) ===
  rig.pelvis.position.set(0, 1.02, 0);
  rig.torso.position.set(0, 0.085, 0);
  rig.head.position.set(0, 0.905, 0);
  rig.head.scale.setScalar(1.42);

  // Noticeably broader soft-rounded shoulders & sturdier stance than Adi's lean frame
  const shoulderX = 0.382;
  const shoulderY = 0.592;
  rig.leftShoulder.position.set(-shoulderX, shoulderY, 0);
  rig.rightShoulder.position.set(shoulderX, shoulderY, 0);
  rig.leftElbow.position.set(0, -0.33, 0);
  rig.rightElbow.position.set(0, -0.33, 0);

  rig.leftHip.position.set(-0.152, -0.02, 0);
  rig.rightHip.position.set(0.152, -0.02, 0);
  rig.leftKnee.position.set(0, -0.465, 0);
  rig.rightKnee.position.set(0, -0.465, 0);
  rig.contactShadow.scale.set(1.16, 1.16, 1);

  // === 2. HIGH-CRAFT ANTI-PLASTIC PBR FABRIC MATERIALS (512x512 DIFFUSE + BUMP MAPS) ===
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xba8460,
    roughness: 0.64,
    metalness: 0.0,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(skinMat);

  const sweatshirtMat = createClothPbrMaterial(
    getKrishSweatshirtTextures(),
    { fallbackColor: 0x4f5939, roughness: 0.9, bumpScale: 0.025, envMapIntensity: 0.15 },
    rig.flashMaterials,
  );
  const ribTrimMat = createClothPbrMaterial(
    getKrishRibbedTrimTextures(),
    { fallbackColor: 0x434d31, roughness: 0.92, bumpScale: 0.028, envMapIntensity: 0.14 },
    rig.flashMaterials,
  );
  const backpackMat = createClothPbrMaterial(
    getKrishBackpackTextures(),
    { fallbackColor: 0x1b1d22, roughness: 0.87, bumpScale: 0.022, envMapIntensity: 0.18 },
    rig.flashMaterials,
  );
  const wristbandMat = createClothPbrMaterial(
    getKrishWristbandTextures(),
    { fallbackColor: 0x30333a, roughness: 0.89, bumpScale: 0.026, envMapIntensity: 0.16 },
    rig.flashMaterials,
  );
  const joggersMat = createClothPbrMaterial(
    getKrishJoggersTextures(),
    { fallbackColor: 0x4a4d52, roughness: 0.9, bumpScale: 0.024, envMapIntensity: 0.15 },
    rig.flashMaterials,
  );
  const joggerCuffMat = new THREE.MeshStandardMaterial({
    color: 0x383b40,
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(joggerCuffMat);

  const zipperMat = makeMat(0x3f434a, 0.42, 0.45);
  const buckleMat = makeMat(0x272a30, 0.55, 0.22);
  const vStitchAccentMat = makeMat(0x323a23, 0.92, 0.0);

  const sneakerUpperMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.8,
    metalness: 0.0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(sneakerUpperMat);
  const sneakerMidsoleMat = new THREE.MeshStandardMaterial({
    color: 0x22252b,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(sneakerMidsoleMat);
  const sneakerOutsoleMat = makeMat(0x0f1014, 0.86, 0.0);
  const sneakerLaceMat = makeMat(0x2d3138, 0.82, 0.0);
  const sneakerAccentMat = makeMat(0x111317, 0.78, 0.0);

  // === 3. CUSTOM 3D GLB HEAD (/models/krish_head.glb) WITH EXACT BOX3 MATH & FALLBACK ===
  const fallbackHeadGroup = buildKrishFallbackHead(rig, skinMat);
  attachKrishGlbHead(
    rig.head,
    fallbackHeadGroup,
    rig.flashMaterials,
    () => rig.isDisposed,
  );

  // === 4. HEAVY OLIVE-GREEN FLEECE CREW-NECK SWEATSHIRT (SCULPTED FULLER LATHE SILHOUETTE) ===
  // NO procedural neck mesh: /models/krish_head.glb includes Krish's sculpted 3D neck,
  // which seats cleanly inside krish_ribbed_collar via KRISH_NECK_PIVOT_Y.

  // Thick textured 3D ribbed olive crew-neck collar ring hugging GLB neck base cleanly
  const crewCollar = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.029, 12, 26), ribTrimMat);
  crewCollar.name = 'krish_ribbed_collar';
  crewCollar.rotation.x = Math.PI / 2;
  crewCollar.scale.set(1.06, 0.94, 1.0);
  crewCollar.position.set(0, 0.628, 0.008);
  crewCollar.castShadow = true;
  rig.torso.add(crewCollar);

  // Custom sculpted fuller natural torso with subtle sweatshirt drape overhanging the ribbed waist hem
  const krishTorsoGeo = createSculptedLatheGeometry(
    [
      [0.001, 0.02],
      [0.258, 0.032],
      [0.282, 0.088], // Natural soft sweatshirt drape bulge above ribbed hem
      [0.294, 0.215], // Fuller natural midsection
      [0.29, 0.375], // Broad full chest
      [0.282, 0.515], // Broad soft-rounded upper chest
      [0.214, 0.596], // Soft trapezius shoulder slope
      [0.112, 0.624], // Crew-neck opening
      [0.001, 0.624],
    ],
    28,
  );
  const torsoSweatshirt = new THREE.Mesh(krishTorsoGeo, sweatshirtMat);
  torsoSweatshirt.name = 'krish_sweatshirt_torso';
  torsoSweatshirt.scale.set(1.18, 1.0, 0.94);
  torsoSweatshirt.rotation.y = Math.PI; // Maps stitched triangular V-gusset (u = 0.5) dead-center onto +Z!
  torsoSweatshirt.castShadow = true;
  rig.torso.add(torsoSweatshirt);

  // Subtle 3D stitched V-gusset trim lines catching arena light right under front collar
  ([-1, 1] as const).forEach((side) => {
    const vBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.068, 4, 6), vStitchAccentMat);
    vBar.position.set(side * 0.023, 0.562, 0.244);
    vBar.rotation.z = side * -0.44;
    vBar.rotation.x = -0.34;
    rig.torso.add(vBar);
  });

  // Chunky 3D ribbed elastic sweatshirt bottom waist hem gripping the hip line
  const ribbedHem = new THREE.Mesh(
    createSculptedLatheGeometry(
      [
        [0.248, -0.022],
        [0.256, 0.015],
        [0.264, 0.056],
      ],
      24,
    ),
    ribTrimMat,
  );
  ribbedHem.name = 'krish_ribbed_hem';
  ribbedHem.scale.set(1.18, 1.0, 0.94);
  ribbedHem.castShadow = true;
  rig.torso.add(ribbedHem);

  // === 5. SIGNATURE 3D ACCESSORIES: MATTE-BLACK BACKPACK + CURVED PADDED RIGHT-SHOULDER STRAP ===
  const backpackGroup = new THREE.Group();
  backpackGroup.name = 'krish_backpack';
  backpackGroup.position.set(0, 0.34, -0.265);

  const packMainShape = createRoundedBackpackShape(0.36, 0.46, 0.14);
  const packMainGeo = new THREE.ExtrudeGeometry(packMainShape, {
    depth: 0.125,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.028,
    bevelSegments: 4,
    curveSegments: 12,
  });
  packMainGeo.center();
  const packMain = new THREE.Mesh(packMainGeo, backpackMat);
  packMain.position.set(0, 0, -0.072);
  packMain.castShadow = true;
  backpackGroup.add(packMain);

  // Lower front zippered backpack pouch
  const pouchShape = createRoundedBackpackShape(0.3, 0.2, 0.055);
  const pouchGeo = new THREE.ExtrudeGeometry(pouchShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 10,
  });
  pouchGeo.center();
  const packPouch = new THREE.Mesh(pouchGeo, backpackMat);
  packPouch.position.set(0, -0.095, -0.165);
  packPouch.castShadow = true;
  backpackGroup.add(packPouch);

  // Matte zipper seam lines across main compartment & pouch + subtle top carry loop
  const mainZipper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.014), zipperMat);
  mainZipper.position.set(0, 0.165, -0.145);
  const pouchZipper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.01, 0.012), zipperMat);
  pouchZipper.position.set(0, -0.005, -0.198);
  const topHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.012, 8, 14, Math.PI),
    backpackMat,
  );
  topHandle.position.set(0, 0.245, -0.055);
  backpackGroup.add(mainZipper, pouchZipper, topHandle);
  rig.torso.add(backpackGroup);

  // 3D Contoured Padded Anatomical-Right Shoulder Backpack Strap (-X, viewer's left — Reference Image 2!)
  const strapGroup = new THREE.Group();
  strapGroup.name = 'krish_backpack_strap';
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.152, 0.535, -0.255), // Top anchor into matte-black backpack
    new THREE.Vector3(-0.226, 0.612, -0.012), // Padded crest flush over anatomical-right olive shoulder
    new THREE.Vector3(-0.238, 0.502, 0.194), // Snug front clavicle contour
    new THREE.Vector3(-0.256, 0.352, 0.214), // Snug mid chest contour
    new THREE.Vector3(-0.282, 0.212, 0.184), // Snug lower chest / adjuster buckle area
    new THREE.Vector3(-0.334, 0.135, 0.01), // Tight underarm ribcage wrap (zero gap)
    new THREE.Vector3(-0.172, 0.125, -0.255), // Bottom anchor back into backpack
  ]);

  // Dual overlapping contoured tubes create a wide, flat-padded matte-black ergonomic strap
  [-0.018, 0.018].forEach((offsetX) => {
    const strapBand = new THREE.Mesh(
      new THREE.TubeGeometry(strapCurve, 34, 0.02, 10, false),
      backpackMat,
    );
    strapBand.position.x = offsetX;
    strapBand.castShadow = true;
    strapGroup.add(strapBand);
  });

  // Subtle matte dark-gunmetal strap adjuster buckle on lower front anatomical-right chest
  const strapBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.028, 0.026), buckleMat);
  strapBuckle.position.set(-0.278, 0.226, 0.196);
  strapBuckle.rotation.y = -0.62;
  strapGroup.add(strapBuckle);
  rig.torso.add(strapGroup);

  // === 6. 2-BONE ARMS: PUSHED-UP OLIVE FLEECE SLEEVES + RIBBED CUFFS + RIGHT-WRIST WRISTBAND ===
  const upperSleeveGeo = createSculptedLatheGeometry(
    [
      [0.102, -0.33],
      [0.108, -0.21],
      [0.114, -0.09],
      [0.11, 0.0],
    ],
    18,
  );
  // Pushed-up forearm sleeve with subtle bunched fleece drape right above chunky ribbed wrist cuff
  const pushedForearmSleeveGeo = createSculptedLatheGeometry(
    [
      [0.076, -0.175],
      [0.094, -0.135], // Soft pushed-up sleeve gather fold above cuff
      [0.088, -0.075],
      [0.096, -0.01],
      [0.092, 0.02],
    ],
    16,
  );
  const ribCuffGeo = new THREE.CylinderGeometry(0.074, 0.066, 0.074, 16);
  const lowerForearmSkinGeo = createSculptedLatheGeometry(
    [
      [0.049, -0.328],
      [0.053, -0.27],
      [0.062, -0.21],
      [0.064, -0.18],
    ],
    14,
  );

  const armSpecs: Array<{ shoulder: THREE.Group; elbow: THREE.Group; isLeft: boolean }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, isLeft: true },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, isLeft: false },
  ];

  for (const { shoulder, elbow, isLeft } of armSpecs) {
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), sweatshirtMat);
    shoulderCap.scale.set(1.06, 0.96, 1.02);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(upperSleeveGeo, sweatshirtMat);
    upperSleeve.name = isLeft ? 'krish_left_upper_sleeve' : 'krish_right_upper_sleeve';
    upperSleeve.castShadow = true;
    shoulder.add(upperSleeve);

    const forearmSleeve = new THREE.Mesh(pushedForearmSleeveGeo, sweatshirtMat);
    forearmSleeve.castShadow = true;
    elbow.add(forearmSleeve);

    // Soft bunched fleece fold right above the pushed-up ribbed wrist cuff
    const sleeveGather = new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.017, 10, 18),
      sweatshirtMat,
    );
    sleeveGather.rotation.x = Math.PI / 2;
    sleeveGather.position.y = -0.165;
    elbow.add(sleeveGather);

    // Chunky textured 3D ribbed olive wrist cuff at mid-to-lower forearm
    const wristCuff = new THREE.Mesh(ribCuffGeo, ribTrimMat);
    wristCuff.name = isLeft ? 'krish_ribbed_cuff_left' : 'krish_ribbed_cuff_right';
    wristCuff.position.y = -0.205;
    wristCuff.castShadow = true;
    elbow.add(wristCuff);

    // Exposed natural warm-brown lower forearm & wrist
    const lowerForearm = new THREE.Mesh(lowerForearmSkinGeo, skinMat);
    lowerForearm.castShadow = true;
    elbow.add(lowerForearm);

    // Thick layered dark charcoal-grey fabric wristband on Krish's anatomical RIGHT lower forearm (-X, viewer's left — Reference Image 2!)
    if (isLeft) {
      const wristbandGroup = new THREE.Group();
      wristbandGroup.name = 'krish_wristband';
      wristbandGroup.position.y = -0.282;

      const bandCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.058, 0.062, 18),
        wristbandMat,
      );
      bandCore.castShadow = true;
      wristbandGroup.add(bandCore);

      // 3 Subtle overlapping wrapped fabric fold rings for tactile layered cloth look
      [-0.02, 0.0, 0.02].forEach((wy, idx) => {
        const wrapRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.059 + (idx === 1 ? 0.002 : 0), 0.0095, 8, 18),
          wristbandMat,
        );
        wrapRing.rotation.x = Math.PI / 2 + (idx - 1) * 0.08;
        wrapRing.position.y = wy;
        wristbandGroup.add(wrapRing);
      });
      elbow.add(wristbandGroup);
    }

    const fist = buildArticulatedFist(skinMat, isLeft, 1.08);
    fist.position.set(0, -0.355, 0.012);
    elbow.add(fist);
  }

  // === 7. LOWER BODY: HEATHER DARK-GREY COTTON JOGGERS + ANKLE CUFFS + BLACK ATHLETIC SNEAKERS ===
  const joggersPelvis = new THREE.Mesh(
    createSculptedLatheGeometry(
      [
        [0.001, -0.12],
        [0.248, -0.1],
        [0.262, 0.0],
        [0.254, 0.095],
        [0.244, 0.128],
      ],
      24,
    ),
    joggersMat,
  );
  joggersPelvis.name = 'krish_joggers_pelvis';
  joggersPelvis.scale.set(1.17, 1.0, 0.91);
  joggersPelvis.rotation.y = Math.PI;
  joggersPelvis.castShadow = true;
  rig.pelvis.add(joggersPelvis);

  // Relaxed-fit sculpted heather-grey jogger thigh & calf profiles with natural knee/ankle drape
  const joggerThighGeo = createSculptedLatheGeometry(
    [
      [0.102, -0.465],
      [0.118, -0.31],
      [0.132, -0.15],
      [0.138, -0.01],
      [0.105, 0.04],
    ],
    18,
  );
  const joggerCalfGeo = createSculptedLatheGeometry(
    [
      [0.074, -0.415],
      [0.094, -0.355], // Soft relaxed jogger stack/gather right above ankle cuff
      [0.092, -0.22],
      [0.102, -0.05],
      [0.088, 0.02],
    ],
    18,
  );
  const ankleCuffGeo = new THREE.CylinderGeometry(0.072, 0.064, 0.066, 16);

  [
    { hip: rig.leftHip, knee: rig.leftKnee, tag: 'left' },
    { hip: rig.rightHip, knee: rig.rightKnee, tag: 'right' },
  ].forEach(({ hip, knee, tag }) => {
    const thigh = new THREE.Mesh(joggerThighGeo, joggersMat);
    thigh.name = `krish_jogger_thigh_${tag}`;
    thigh.rotation.y = Math.PI;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(joggerCalfGeo, joggersMat);
    shin.name = `krish_jogger_shin_${tag}`;
    shin.rotation.y = Math.PI;
    shin.castShadow = true;
    knee.add(shin);

    // 3D gathered elastic jogger ankle cuff + soft bunched fold lip right above sneaker
    const ankleGather = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.015, 8, 16), joggersMat);
    ankleGather.rotation.x = Math.PI / 2;
    ankleGather.position.y = -0.388;
    knee.add(ankleGather);

    const ankleCuff = new THREE.Mesh(ankleCuffGeo, joggerCuffMat);
    ankleCuff.name = `krish_ankle_cuff_${tag}`;
    ankleCuff.position.y = -0.422;
    ankleCuff.castShadow = true;
    knee.add(ankleCuff);

    // Multi-part matte-black athletic sneaker seated flush at ground level
    const sneaker = buildDetailedSneaker(
      sneakerUpperMat,
      sneakerMidsoleMat,
      sneakerOutsoleMat,
      sneakerLaceMat,
      sneakerAccentMat,
      1.04,
      `krish_sneaker_${tag}`,
    );
    sneaker.position.set(0, -0.535, 0);
    knee.add(sneaker);
  });
}

function buildUtkarshFallbackHead(
  rig: FighterRig,
  skinMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const fallbackHeadGroup = new THREE.Group();
  fallbackHeadGroup.name = 'utkarsh_fallback_head';

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x171516,
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(hairMat);

  const faceMat = new THREE.MeshStandardMaterial({
    map: rig.face.texture,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: rig.face.texture,
    emissiveIntensity: 0.06,
  });
  faceMat.userData.baseEmissiveIntensity = 0.06;
  rig.flashMaterials.push(faceMat);

  // Youthful lean oval head sphere facing +Z (used ONLY while /models/utkarsh_head.glb loads or fails)
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.154, 22, 18), faceMat);
  cranium.scale.set(0.95, 1.06, 0.96);
  cranium.rotation.y = -Math.PI / 2;
  cranium.position.set(0, 0.04, 0);
  cranium.castShadow = true;
  fallbackHeadGroup.add(cranium);

  // Short neatly tapered dark hair cap
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.159, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.42),
    hairMat,
  );
  hairTop.scale.set(0.98, 1.0, 1.0);
  hairTop.position.set(0, 0.056, -0.018);
  hairTop.rotation.x = -0.32;
  hairTop.castShadow = true;
  fallbackHeadGroup.add(hairTop);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), skinMat);
    ear.scale.set(0.55, 1.12, 0.78);
    ear.position.set(side * 0.148, 0.032, -0.008);
    fallbackHeadGroup.add(ear);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.036, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.02, 0.148);
  fallbackHeadGroup.add(nose);

  rig.head.add(fallbackHeadGroup);
  return fallbackHeadGroup;
}

// Re-export easy one-line tweak constants right above Utkarsh's builder for rapid alignment tuning
export { UTKARSH_GLB_HEAD_CONFIG };

function buildUtkarsh(rig: FighterRig): void {
  // === 1. SLIM, LEAN, AGILE TEENAGE STRIKER PROPORTIONS (MATCHING UTKARSH REFERENCE PHOTO) ===
  rig.pelvis.position.set(0, 0.98, 0);
  rig.torso.position.set(0, 0.08, 0);
  rig.head.position.set(0, 0.865, 0);
  rig.head.scale.setScalar(1.38);

  // Noticeably narrower shoulders & leaner frame than Adi (0.325) and Krish (0.382)
  const shoulderX = 0.256;
  const shoulderY = 0.532;
  rig.leftShoulder.position.set(-shoulderX, shoulderY, 0);
  rig.rightShoulder.position.set(shoulderX, shoulderY, 0);
  rig.leftElbow.position.set(0, -0.31, 0);
  rig.rightElbow.position.set(0, -0.31, 0);

  rig.leftHip.position.set(-0.116, -0.02, 0);
  rig.rightHip.position.set(0.116, -0.02, 0);
  rig.leftKnee.position.set(0, -0.45, 0);
  rig.rightKnee.position.set(0, -0.45, 0);
  rig.contactShadow.scale.set(0.96, 0.96, 1);

  // === 2. HIGH-CRAFT ANTI-PLASTIC PBR MATERIALS (512x512 DIFFUSE + BUMP MAPS) ===
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc5906a,
    roughness: 0.64,
    metalness: 0.0,
    envMapIntensity: 0.22,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(skinMat);

  const plaidShirtMat = createClothPbrMaterial(
    getUtkarshPlaidShirtTextures(),
    { fallbackColor: 0x1b1d20, roughness: 0.88, bumpScale: 0.02, envMapIntensity: 0.16 },
    rig.flashMaterials,
  );
  const biasPocketMat = createClothPbrMaterial(
    getUtkarshPocketBiasPlaidTextures(),
    {
      fallbackColor: 0x202226,
      roughness: 0.88,
      bumpScale: 0.022,
      envMapIntensity: 0.16,
      polygonOffset: true,
    },
    rig.flashMaterials,
  );
  const trackpantsMat = createClothPbrMaterial(
    getUtkarshTrackpantsTextures(),
    { fallbackColor: 0x6c7077, roughness: 0.9, bumpScale: 0.022, envMapIntensity: 0.15 },
    rig.flashMaterials,
  );

  // Folded dark charcoal-black inner shirt cuff fabric
  const rolledCuffMat = new THREE.MeshStandardMaterial({
    color: 0x141619,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(rolledCuffMat);

  // Subtle heather-grey undershirt triangle peek inside open V-neck
  const undershirtMat = new THREE.MeshStandardMaterial({
    color: 0x878b91,
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(undershirtMat);

  const buttonMat = makeMat(0x282c32, 0.48, 0.12);
  const collarPipingMat = makeMat(0xb85832, 0.85, 0.0);
  const drawstringMat = makeMat(0xe5e7eb, 0.88, 0.0);
  const drawstringAgletMat = makeMat(0x374151, 0.45, 0.15);

  // Sacred red-and-yellow wrist thread (kalava) materials
  const kalavaRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.82,
    metalness: 0.0,
    envMapIntensity: 0.15,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  const kalavaYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.82,
    metalness: 0.0,
    envMapIntensity: 0.15,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(kalavaRedMat, kalavaYellowMat);

  // Dark navy-black casual sneakers with contrasting crisp light-grey/white rubber outsoles
  const sneakerUpperMat = new THREE.MeshStandardMaterial({
    color: 0x1a2233,
    roughness: 0.8,
    metalness: 0.0,
    envMapIntensity: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  const sneakerMidsoleMat = new THREE.MeshStandardMaterial({
    color: 0xdbe0e6,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.2,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0,
  });
  rig.flashMaterials.push(sneakerUpperMat, sneakerMidsoleMat);
  const sneakerOutsoleMat = makeMat(0xbfc6cf, 0.82, 0.0);
  const sneakerLaceMat = makeMat(0x263148, 0.82, 0.0);
  const sneakerAccentMat = makeMat(0x111827, 0.76, 0.0);

  // === 3. CUSTOM 3D GLB HEAD (/models/utkarsh_head.glb) WITH EXACT BOX3 MATH & ZERO PROCEDURAL NECK ===
  // CRITICAL: Do NOT add ANY procedural cylinder/cone/lathe neck mesh to rig.torso or rig.head!
  // /models/utkarsh_head.glb already includes Utkarsh's sculpted 3D neck.
  const fallbackHeadGroup = buildUtkarshFallbackHead(rig, skinMat);
  attachUtkarshGlbHead(
    rig.head,
    fallbackHeadGroup,
    rig.flashMaterials,
    () => rig.isDisposed,
  );

  // === 4. CHARCOAL-BLACK PLAID BUTTON-DOWN SHIRT (SLIM LATHE TORSO + OPEN V-NECK + 45° BIAS POCKET) ===
  const utkarshTorsoGeo = createSculptedLatheGeometry(
    [
      [0.001, 0.01],
      [0.198, 0.022], // Untucked hem softly hugging waist
      [0.208, 0.075], // Gentle shirt tuck/gather over grey waistband
      [0.204, 0.205], // Slim lean midsection
      [0.218, 0.365], // Lean athletic chest
      [0.222, 0.495], // Slim upper chest & clavicle
      [0.168, 0.568], // Lean trapezius slope
      [0.095, 0.595], // Clean open collar seat for GLB neck
      [0.001, 0.595],
    ],
    26,
  );
  const plaidTorso = new THREE.Mesh(utkarshTorsoGeo, plaidShirtMat);
  plaidTorso.name = 'utkarsh_plaid_torso';
  plaidTorso.scale.set(1.06, 1.0, 0.78);
  plaidTorso.rotation.y = Math.PI;
  plaidTorso.castShadow = true;
  rig.torso.add(plaidTorso);

  // Open V-neck chest skin cutout triangle (flat chest panel, NOT a neck cylinder) + subtle grey undershirt peek
  const vNeckSkinShape = new THREE.Shape();
  vNeckSkinShape.moveTo(-0.072, 0.088);
  vNeckSkinShape.lineTo(0.072, 0.088);
  vNeckSkinShape.lineTo(0.0, -0.078);
  vNeckSkinShape.closePath();
  const vNeckSkinMesh = new THREE.Mesh(new THREE.ShapeGeometry(vNeckSkinShape), skinMat);
  vNeckSkinMesh.name = 'utkarsh_vneck_chest_open';
  vNeckSkinMesh.position.set(0, 0.518, 0.167);
  vNeckSkinMesh.rotation.x = -0.26;
  rig.torso.add(vNeckSkinMesh);

  // Subtle heather-grey undershirt triangle peeking at the lower base of the open V-neck
  const undershirtShape = new THREE.Shape();
  undershirtShape.moveTo(-0.032, 0.028);
  undershirtShape.lineTo(0.032, 0.028);
  undershirtShape.lineTo(0.0, -0.032);
  undershirtShape.closePath();
  const undershirtPeek = new THREE.Mesh(new THREE.ShapeGeometry(undershirtShape), undershirtMat);
  undershirtPeek.name = 'utkarsh_undershirt_peek';
  undershirtPeek.position.set(0, 0.478, 0.174);
  undershirtPeek.rotation.x = -0.18;
  rig.torso.add(undershirtPeek);

  // Sculpted 3D open spread button-down collar framing the GLB neck cleanly
  const openCollarGroup = new THREE.Group();
  openCollarGroup.name = 'utkarsh_open_collar';

  // Back collar band curving smoothly behind the neck opening
  const backCollarBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.017, 10, 20, Math.PI * 1.15),
    plaidShirtMat,
  );
  backCollarBand.rotation.x = Math.PI / 2;
  backCollarBand.rotation.z = -Math.PI * 0.075;
  backCollarBand.position.set(0, 0.598, -0.008);
  backCollarBand.castShadow = true;
  openCollarGroup.add(backCollarBand);

  // Left & right folded spread collar leaves + subtle open V-neck lapel strips
  ([-1, 1] as const).forEach((side) => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.048, 0.016), plaidShirtMat);
    leaf.position.set(side * 0.088, 0.576, 0.114);
    leaf.rotation.y = side * -0.52;
    leaf.rotation.z = side * -0.28;
    leaf.rotation.x = -0.18;
    leaf.castShadow = true;
    openCollarGroup.add(leaf);

    // Subtle warm terracotta/orange inner collar stitch accent visible in reference photo
    const stitchTick = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.016, 0.008), collarPipingMat);
    stitchTick.position.set(side * 0.068, 0.562, 0.136);
    stitchTick.rotation.z = side * -0.35;
    openCollarGroup.add(stitchTick);

    // Open V-neck diagonal placket edge borders framing the unbuttoned top
    const vEdge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.145, 0.014), plaidShirtMat);
    vEdge.position.set(side * 0.04, 0.512, 0.168);
    vEdge.rotation.z = side * -0.34;
    vEdge.rotation.x = -0.22;
    vEdge.castShadow = true;
    openCollarGroup.add(vEdge);
  });
  rig.torso.add(openCollarGroup);

  // Vertical center-front button placket below open V-neck with 4 dark 3D horn buttons
  const placketGroup = new THREE.Group();
  placketGroup.name = 'utkarsh_button_placket';
  const placketStrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.42, 0.014), plaidShirtMat);
  placketStrip.position.set(0, 0.24, 0.172);
  placketStrip.castShadow = true;
  placketGroup.add(placketStrip);

  [0.425, 0.315, 0.205, 0.095].forEach((by, idx) => {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.007, 10), buttonMat);
    btn.name = `utkarsh_shirt_button_${idx}`;
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, by, 0.181);
    placketGroup.add(btn);
  });
  rig.torso.add(placketGroup);

  // 45° Bias-Cut Diagonal Plaid Left Chest Patch Pocket (+X = anatomical left = viewer's right in photo!)
  const pocketShape = new THREE.Shape();
  pocketShape.moveTo(-0.056, 0.062);
  pocketShape.lineTo(0.056, 0.062);
  pocketShape.lineTo(0.056, -0.038);
  pocketShape.lineTo(0.0, -0.064);
  pocketShape.lineTo(-0.056, -0.038);
  pocketShape.closePath();

  const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  // Normalize UVs onto [0, 1] so the 45° bias plaid texture maps sharply edge-to-edge across the patch pocket
  const posAttr = pocketGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvArr[i * 2] = (posAttr.getX(i) + 0.058) / 0.116;
    uvArr[i * 2 + 1] = (posAttr.getY(i) + 0.066) / 0.13;
  }
  pocketGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const chestPocket = new THREE.Mesh(pocketGeo, biasPocketMat);
  chestPocket.name = 'utkarsh_chest_pocket';
  chestPocket.position.set(0.104, 0.376, 0.157);
  chestPocket.rotation.y = 0.28;
  chestPocket.rotation.x = -0.04;
  chestPocket.castShadow = true;
  rig.torso.add(chestPocket);

  // === 5. 2-BONE ARMS: ROLLED-UP MID-FOREARM PLAID SLEEVES + DARK CUFFS + RIGHT-WRIST KALAVA ===
  const upperSleeveGeo = createSculptedLatheGeometry(
    [
      [0.064, -0.31],
      [0.068, -0.19],
      [0.071, -0.08],
      [0.068, 0.0],
    ],
    16,
  );
  const forearmSleeveGeo = createSculptedLatheGeometry(
    [
      [0.056, -0.145],
      [0.061, -0.085],
      [0.064, -0.015],
      [0.062, 0.02],
    ],
    16,
  );
  // Dark charcoal-black folded-up 3D rolled cuff at mid-forearm (slightly wider folded fabric silhouette)
  const rolledCuffGeo = createSculptedLatheGeometry(
    [
      [0.068, -0.188],
      [0.074, -0.158],
      [0.067, -0.128],
    ],
    16,
  );
  const lowerForearmSkinGeo = createSculptedLatheGeometry(
    [
      [0.038, -0.315],
      [0.042, -0.255],
      [0.049, -0.195],
      [0.051, -0.165],
    ],
    14,
  );

  const armSpecs: Array<{ shoulder: THREE.Group; elbow: THREE.Group; isLeft: boolean }> = [
    { shoulder: rig.leftShoulder, elbow: rig.leftElbow, isLeft: true },
    { shoulder: rig.rightShoulder, elbow: rig.rightElbow, isLeft: false },
  ];

  for (const { shoulder, elbow, isLeft } of armSpecs) {
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.071, 14, 10), plaidShirtMat);
    shoulderCap.scale.set(1.02, 0.94, 0.98);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(upperSleeveGeo, plaidShirtMat);
    upperSleeve.name = isLeft ? 'utkarsh_left_upper_sleeve' : 'utkarsh_right_upper_sleeve';
    upperSleeve.castShadow = true;
    shoulder.add(upperSleeve);

    const forearmSleeve = new THREE.Mesh(forearmSleeveGeo, plaidShirtMat);
    forearmSleeve.castShadow = true;
    elbow.add(forearmSleeve);

    // Rolled-up dark charcoal folded cuff at mid-forearm (matching reference photo!)
    const cuffGroup = new THREE.Group();
    cuffGroup.name = isLeft ? 'utkarsh_rolled_cuff_left' : 'utkarsh_rolled_cuff_right';
    const cuffOuter = new THREE.Mesh(rolledCuffGeo, rolledCuffMat);
    cuffOuter.castShadow = true;
    cuffGroup.add(cuffOuter);

    const cuffFoldLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.0095, 8, 16),
      rolledCuffMat,
    );
    cuffFoldLip.rotation.x = Math.PI / 2;
    cuffFoldLip.position.y = -0.184;
    cuffGroup.add(cuffFoldLip);
    elbow.add(cuffGroup);

    // Slim exposed warm-tan lower forearm & wrist
    const lowerForearm = new THREE.Mesh(lowerForearmSkinGeo, skinMat);
    lowerForearm.castShadow = true;
    elbow.add(lowerForearm);

    // Thin red-and-yellow sacred wrist thread (kalava) on Utkarsh's anatomical RIGHT wrist (-X = rig.leftElbow)
    if (isLeft) {
      const kalavaGroup = new THREE.Group();
      kalavaGroup.name = 'utkarsh_kalava_wrist_thread';
      kalavaGroup.position.y = -0.268;

      const redStrand = new THREE.Mesh(
        new THREE.TorusGeometry(0.0445, 0.0046, 8, 18),
        kalavaRedMat,
      );
      redStrand.rotation.x = Math.PI / 2 + 0.08;
      redStrand.position.y = 0.003;

      const yellowStrand = new THREE.Mesh(
        new THREE.TorusGeometry(0.0445, 0.0042, 8, 18),
        kalavaYellowMat,
      );
      yellowStrand.rotation.x = Math.PI / 2 - 0.08;
      yellowStrand.position.y = -0.003;

      const kalavaKnot = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 8, 6), kalavaRedMat);
      kalavaKnot.position.set(-0.044, 0, 0.014);

      kalavaGroup.add(redStrand, yellowStrand, kalavaKnot);
      elbow.add(kalavaGroup);
    }

    const fist = buildArticulatedFist(skinMat, isLeft, 0.92);
    fist.position.set(0, -0.335, 0.012);
    elbow.add(fist);
  }

  // === 6. LOWER BODY: HEATHER-GREY DRAWSTRING COTTON TRACKPANTS + DARK NAVY-BLACK CASUAL SNEAKERS ===
  const trackpantsPelvis = new THREE.Mesh(
    createSculptedLatheGeometry(
      [
        [0.001, -0.11],
        [0.192, -0.092],
        [0.204, 0.0],
        [0.198, 0.085],
        [0.19, 0.118],
      ],
      22,
    ),
    trackpantsMat,
  );
  trackpantsPelvis.name = 'utkarsh_trackpants_pelvis';
  trackpantsPelvis.scale.set(1.06, 1.0, 0.8);
  trackpantsPelvis.rotation.y = Math.PI;
  trackpantsPelvis.castShadow = true;
  rig.pelvis.add(trackpantsPelvis);

  // Two crisp white/light-grey hanging drawstring cords tied at front center elastic waist (+Z)
  const drawstringGroup = new THREE.Group();
  drawstringGroup.name = 'utkarsh_drawstrings';

  const centerKnot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), drawstringMat);
  centerKnot.position.set(0, 0.086, 0.162);
  drawstringGroup.add(centerKnot);

  ([-1, 1] as const).forEach((side) => {
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.005, 0.084, 0.164),
      new THREE.Vector3(side * 0.018, 0.044, 0.172),
      new THREE.Vector3(side * 0.024, -0.012, 0.169),
      new THREE.Vector3(side * 0.022, -0.056, 0.166),
    ]);
    const cordMesh = new THREE.Mesh(
      new THREE.TubeGeometry(cordCurve, 12, 0.0052, 6, false),
      drawstringMat,
    );
    cordMesh.castShadow = true;
    drawstringGroup.add(cordMesh);

    const aglet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0056, 0.0052, 0.018, 6),
      drawstringAgletMat,
    );
    aglet.position.set(side * 0.022, -0.064, 0.166);
    drawstringGroup.add(aglet);
  });
  rig.pelvis.add(drawstringGroup);

  // Slim-tapered relaxed cotton trackpant legs with soft ankle drape stack
  const trackpantThighGeo = createSculptedLatheGeometry(
    [
      [0.08, -0.45],
      [0.092, -0.29],
      [0.104, -0.14],
      [0.108, -0.01],
      [0.086, 0.04],
    ],
    16,
  );
  const trackpantCalfGeo = createSculptedLatheGeometry(
    [
      [0.064, -0.425],
      [0.076, -0.375], // Soft trackpant hem drape right above sneakers
      [0.074, -0.22],
      [0.08, -0.05],
      [0.072, 0.02],
    ],
    16,
  );

  [
    { hip: rig.leftHip, knee: rig.leftKnee, tag: 'left' },
    { hip: rig.rightHip, knee: rig.rightKnee, tag: 'right' },
  ].forEach(({ hip, knee, tag }) => {
    const thigh = new THREE.Mesh(trackpantThighGeo, trackpantsMat);
    thigh.name = `utkarsh_trackpant_thigh_${tag}`;
    thigh.rotation.y = Math.PI;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(trackpantCalfGeo, trackpantsMat);
    shin.name = `utkarsh_trackpant_shin_${tag}`;
    shin.rotation.y = Math.PI;
    shin.castShadow = true;
    knee.add(shin);

    // Subtle soft trackpant cuff fold lip resting over casual sneakers
    const hemFold = new THREE.Mesh(new THREE.TorusGeometry(0.067, 0.011, 8, 14), trackpantsMat);
    hemFold.rotation.x = Math.PI / 2;
    hemFold.position.y = -0.412;
    knee.add(hemFold);

    // Dark navy-black casual sneakers with contrasting light-grey/white rubber outsoles
    const sneaker = buildDetailedSneaker(
      sneakerUpperMat,
      sneakerMidsoleMat,
      sneakerOutsoleMat,
      sneakerLaceMat,
      sneakerAccentMat,
      0.95,
      `utkarsh_sneaker_${tag}`,
    );
    sneaker.position.set(0, -0.51, 0);
    knee.add(sneaker);
  });
}

export function buildFighterRig(id: FighterId): FighterRig {
  const face = createDynamicFace(id);
  const isEggBody = id === 'anda';
  const rig = createBaseRigSkeleton(id, face, isEggBody);

  switch (id) {
    case 'sheru':
      buildSheruBhai(rig);
      rig.leftFistAnchor.position.set(0, -0.355, 0.02);
      rig.rightFistAnchor.position.set(0, -0.355, 0.02);
      rig.leftFootAnchor.position.set(0, -0.39, 0.08);
      rig.rightFootAnchor.position.set(0, -0.39, 0.08);
      break;
    case 'billa':
      buildBillaBoss(rig);
      rig.leftFistAnchor.position.set(0, -0.38, 0.03);
      rig.rightFistAnchor.position.set(0, -0.38, 0.03);
      rig.leftFootAnchor.position.set(0, -0.31, 0.12);
      rig.rightFootAnchor.position.set(0, -0.31, 0.12);
      break;
    case 'utkarsh':
      buildUtkarsh(rig);
      rig.leftFistAnchor.position.set(0, -0.335, 0.02);
      rig.rightFistAnchor.position.set(0, -0.335, 0.02);
      rig.leftFootAnchor.position.set(0, -0.445, 0.10);
      rig.rightFootAnchor.position.set(0, -0.445, 0.10);
      break;
    case 'neta':
      buildGaribSenaNeta(rig);
      rig.leftFistAnchor.position.set(0, -0.30, 0.02);
      rig.rightFistAnchor.position.set(0, -0.30, 0.02);
      rig.leftFootAnchor.position.set(0, -0.415, 0.08);
      rig.rightFootAnchor.position.set(0, -0.415, 0.08);
      break;
    case 'anda':
      buildAndaBhai(rig);
      rig.leftFistAnchor.position.set(0, -0.31, 0.02);
      rig.rightFistAnchor.position.set(0, -0.31, 0.02);
      rig.leftFootAnchor.position.set(0, -0.32, 0.12);
      rig.rightFootAnchor.position.set(0, -0.32, 0.12);
      break;
    case 'mausi':
      buildLaddooMausi(rig);
      rig.leftFistAnchor.position.set(0, -0.31, 0.02);
      rig.rightFistAnchor.position.set(0, -0.31, 0.02);
      rig.leftFootAnchor.position.set(0, -0.41, 0.10);
      rig.rightFootAnchor.position.set(0, -0.41, 0.10);
      break;
    case 'father':
      buildFatherRoyDolphus(rig);
      rig.leftFistAnchor.position.set(0, -0.35, 0.02);
      rig.rightFistAnchor.position.set(0, -0.35, 0.02);
      rig.leftFootAnchor.position.set(0, -0.47, 0.10);
      rig.rightFootAnchor.position.set(0, -0.47, 0.10);
      break;
    case 'samyak':
      buildSamyak(rig);
      rig.leftFistAnchor.position.set(0, -0.37, 0.02);
      rig.rightFistAnchor.position.set(0, -0.37, 0.02);
      rig.leftFootAnchor.position.set(0, -0.48, 0.10);
      rig.rightFootAnchor.position.set(0, -0.48, 0.10);
      break;
    case 'adi':
      buildAdi(rig);
      rig.leftFistAnchor.position.set(0, -0.355, 0.02);
      rig.rightFistAnchor.position.set(0, -0.355, 0.02);
      rig.leftFootAnchor.position.set(0, -0.465, 0.10);
      rig.rightFootAnchor.position.set(0, -0.465, 0.10);
      break;
    case 'krish':
      buildKrish(rig);
      rig.leftFistAnchor.position.set(0, -0.355, 0.02);
      rig.rightFistAnchor.position.set(0, -0.355, 0.02);
      rig.leftFootAnchor.position.set(0, -0.455, 0.10);
      rig.rightFootAnchor.position.set(0, -0.455, 0.10);
      break;
  }

  return rig;
}
