export const FIGHT_CAMERA_Z = 9.2;
// Slightly elevated 2.5D arcade fighting angle so floor depth, shadows, sweeps & knockdowns read clearly
export const FIGHT_CAMERA_Y = 2.82;
export const FIGHT_LOOK_Y = 1.32;
export const CAMERA_PAN_MIN_X = -6.5;
export const CAMERA_PAN_MAX_X = 6.5;

export interface FixedZoomCameraTarget {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export function clampCameraPanX(x: number): number {
  return Math.max(CAMERA_PAN_MIN_X, Math.min(CAMERA_PAN_MAX_X, x));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Pure 2.5D fixed-zoom horizontal panning camera solver for active combat.
 * Tracks ONLY the horizontal midpoint between P1 and CPU, clamped to
 * [CAMERA_PAN_MIN_X, CAMERA_PAN_MAX_X]. Camera depth (z) and height (y)
 * remain strictly constant so fighter screen scale never zooms in or out.
 */
export function computeFixedZoomCameraTarget(
  p1X: number,
  p2X: number,
): FixedZoomCameraTarget {
  const clampedX = clampCameraPanX((p1X + p2X) * 0.5);
  return {
    x: clampedX,
    y: FIGHT_CAMERA_Y,
    z: FIGHT_CAMERA_Z,
    lookX: clampedX,
    lookY: FIGHT_LOOK_Y,
    lookZ: 0,
  };
}

/**
 * Pre-Fight Round 1 Intro Sweep (8.85s: 4.0s P1 + 4.0s CPU + 0.85s ROUND 1):
 * - 0.00s..4.00s: 3/4 over-the-shoulder view near P1 looking across at CPU
 * - 4.00s..8.00s: Smooth swing to 3/4 over-the-shoulder view near CPU looking back at P1
 * - 8.00s..8.85s: Smooth glide back to standard elevated 2.5D fighting angle as "ROUND 1" slams in
 * For Round 2 / Final Round, smoothly holds the standard fighting angle with a crisp intro glide.
 */
export function computeIntroCameraTarget(
  roundNumber: number,
  introElapsed: number,
  introDuration: number,
  p1X: number,
  p2X: number,
): FixedZoomCameraTarget {
  const fightTarget = computeFixedZoomCameraTarget(p1X, p2X);

  if (roundNumber > 1) {
    const glide = smoothstep(introElapsed / Math.max(0.4, introDuration * 0.6));
    return {
      x: lerp(fightTarget.x, fightTarget.x, glide),
      y: lerp(FIGHT_CAMERA_Y + 0.55, FIGHT_CAMERA_Y, glide),
      z: lerp(FIGHT_CAMERA_Z + 0.85, FIGHT_CAMERA_Z, glide),
      lookX: fightTarget.lookX,
      lookY: FIGHT_LOOK_Y,
      lookZ: 0,
    };
  }

  const p1End = introDuration >= 4.0 ? 2.0 : 0.95;
  const p2End = introDuration >= 4.0 ? 4.0 : 1.85;
  const panDuration = introDuration >= 4.0 ? 0.42 : 0.42;

  // Phase 1 (0.0s - 2.0s): 3/4 over-the-shoulder behind/beside P1 looking across at CPU
  const p1Shoulder: FixedZoomCameraTarget = {
    x: p1X - 1.85,
    y: 2.02,
    z: 4.35,
    lookX: p2X - 0.65,
    lookY: 1.44,
    lookZ: -0.25,
  };

  // Phase 2 (2.0s - 4.0s): 3/4 over-the-shoulder behind/beside CPU looking across at P1
  const p2Shoulder: FixedZoomCameraTarget = {
    x: p2X + 1.85,
    y: 2.02,
    z: 4.35,
    lookX: p1X + 0.65,
    lookY: 1.44,
    lookZ: -0.25,
  };

  if (introElapsed < p1End) {
    // Subtle push-in drift during P1 2.0s taunt
    const drift = smoothstep(introElapsed / p1End);
    return {
      x: p1Shoulder.x + drift * 0.22,
      y: p1Shoulder.y,
      z: p1Shoulder.z - drift * 0.25,
      lookX: p1Shoulder.lookX,
      lookY: p1Shoulder.lookY,
      lookZ: p1Shoulder.lookZ,
    };
  }

  if (introElapsed < p2End) {
    const t = smoothstep((introElapsed - p1End) / panDuration);
    return {
      x: lerp(p1Shoulder.x + 0.22, p2Shoulder.x, t),
      y: lerp(p1Shoulder.y, p2Shoulder.y, t),
      z: lerp(p1Shoulder.z - 0.25, p2Shoulder.z, t) + Math.sin(t * Math.PI) * 1.15,
      lookX: lerp(p1Shoulder.lookX, p2Shoulder.lookX, t),
      lookY: lerp(p1Shoulder.lookY, p2Shoulder.lookY, t),
      lookZ: lerp(p1Shoulder.lookZ, p2Shoulder.lookZ, t),
    };
  }

  const returnT = smoothstep((introElapsed - p2End) / Math.max(0.35, introDuration - p2End));
  return {
    x: lerp(p2Shoulder.x, fightTarget.x, returnT),
    y: lerp(p2Shoulder.y, fightTarget.y, returnT),
    z: lerp(p2Shoulder.z, fightTarget.z, returnT),
    lookX: lerp(p2Shoulder.lookX, fightTarget.lookX, returnT),
    lookY: lerp(p2Shoulder.lookY, fightTarget.lookY, returnT),
    lookZ: lerp(p2Shoulder.lookZ, fightTarget.lookZ, returnT),
  };
}

export type SuperCameraKind =
  | 'sheru'
  | 'billa'
  | 'neta'
  | 'anda'
  | 'mausi'
  | 'father'
  | 'samyak'
  | 'adi'
  | 'krish'
  | 'utkarsh'
  | 'generic';

/**
 * Super Power Cutscene Camera:
 * - Startup phase: Dramatic low-angle close-up on the attacker
 * - Main attack & finisher phase: Smooth high-angle 3D perspective orbit around the action
 * - Ending glide: Smoothly returns to the standard 2.5D fixed-zoom fighting camera
 */
export function computeSuperCameraTarget(
  elapsed: number,
  duration: number,
  attackerX: number,
  attackerFacing: 1 | -1,
  defenderX: number,
  isSheruSuper: boolean,
  superKind?: SuperCameraKind,
  attackerY = 0,
): FixedZoomCameraTarget {
  const kind: SuperCameraKind = superKind ?? (isSheruSuper ? 'sheru' : 'generic');
  const fightTarget = computeFixedZoomCameraTarget(attackerX, defenderX);

  // BILLA BOSS ("CHIRKUT CHAOS", 4.5s):
  // 0.0-1.2s: Dramatic low-angle close-up on Billa Boss's glowing enlarging eyes
  // 1.2-2.1s: Smooth low-mid tracking pan following the 3 street critters across the arena
  // 2.1-4.1s: Dynamic 3D hero orbit framing the churning smoke-cloud beatdown around defender
  // 4.1-4.5s: Smooth restore to 2.5D fighting camera
  if (kind === 'billa') {
    const eyeCloseUp: FixedZoomCameraTarget = {
      x: clampCameraPanX(attackerX + attackerFacing * 0.68),
      y: 1.24,
      z: 3.3,
      lookX: attackerX + attackerFacing * 0.08,
      lookY: 1.78,
      lookZ: 0.1,
    };

    if (elapsed < 1.2) {
      const push = smoothstep(elapsed / 1.2);
      return {
        x: eyeCloseUp.x - attackerFacing * 0.18 * push,
        y: eyeCloseUp.y + 0.06 * push,
        z: eyeCloseUp.z - 0.34 * push,
        lookX: eyeCloseUp.lookX,
        lookY: eyeCloseUp.lookY,
        lookZ: eyeCloseUp.lookZ,
      };
    }

    const cloudCenterX = clampCameraPanX(defenderX);

    if (elapsed < 2.1) {
      const trackT = smoothstep((elapsed - 1.2) / 0.9);
      const midX = clampCameraPanX(lerp(attackerX, defenderX, trackT));
      return {
        x: lerp(
          eyeCloseUp.x - attackerFacing * 0.18,
          clampCameraPanX(cloudCenterX + Math.sin(-0.48 * attackerFacing) * 2.35),
          trackT,
        ),
        y: lerp(1.3, 2.68, trackT),
        z: lerp(2.96, 5.85, trackT),
        lookX: midX,
        lookY: lerp(1.78, 1.28, trackT),
        lookZ: 0,
      };
    }

    const orbitNorm = Math.max(0, Math.min(1, (elapsed - 2.1) / 2.0));
    const orbitAngle = lerp(-0.48, 0.54, orbitNorm) * attackerFacing;
    const cloudOrbit: FixedZoomCameraTarget = {
      x: clampCameraPanX(cloudCenterX + Math.sin(orbitAngle) * 2.35),
      y: 2.68 + Math.sin(orbitNorm * Math.PI) * 0.24,
      z: Math.cos(orbitAngle * 0.58) * 5.85,
      lookX: cloudCenterX,
      lookY: 1.28,
      lookZ: 0,
    };

    if (elapsed < 4.1) {
      return cloudOrbit;
    }

    const returnT = smoothstep((elapsed - 4.1) / Math.max(0.15, duration - 4.1));
    return {
      x: lerp(cloudOrbit.x, fightTarget.x, returnT),
      y: lerp(cloudOrbit.y, fightTarget.y, returnT),
      z: lerp(cloudOrbit.z, fightTarget.z, returnT),
      lookX: lerp(cloudOrbit.lookX, fightTarget.lookX, returnT),
      lookY: lerp(cloudOrbit.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  // GARIB SENA NETA ("VANS, ATTACK!", 4.8s):
  // 0.0-1.5s: Dramatic low-angle upward close-up tracking Neta levitating to y=2.2
  // 1.5-4.15s: Dynamic wide-arena 3D orbit showcasing the full mini-van convoy & opponent headroom
  // 4.15-4.8s: Smooth restore to 2.5D fighting camera as Neta touches down
  if (kind === 'neta') {
    const levCloseUp: FixedZoomCameraTarget = {
      x: clampCameraPanX(attackerX + attackerFacing * 1.05),
      y: 1.02 + attackerY * 0.22,
      z: 4.15,
      lookX: attackerX,
      lookY: 1.48 + attackerY * 0.88,
      lookZ: 0,
    };

    if (elapsed < 1.5) {
      const push = smoothstep(elapsed / 1.5);
      return {
        x: levCloseUp.x - attackerFacing * 0.24 * push,
        y: levCloseUp.y + 0.14 * push,
        z: levCloseUp.z + 0.35 * push,
        lookX: levCloseUp.lookX,
        lookY: levCloseUp.lookY,
        lookZ: 0,
      };
    }

    const midX = clampCameraPanX((attackerX + defenderX) * 0.5);
    const orbitNorm = Math.max(0, Math.min(1, (elapsed - 1.5) / 2.65));
    const orbitAngle = lerp(-0.38, 0.44, orbitNorm) * attackerFacing;
    const wideConvoy: FixedZoomCameraTarget = {
      x: clampCameraPanX(midX + Math.sin(orbitAngle) * 2.35 - attackerFacing * 0.25),
      y: 3.38,
      z: 8.48,
      lookX: clampCameraPanX(lerp(midX, defenderX, 0.26)),
      lookY: 1.48,
      lookZ: 0,
    };

    if (elapsed < 4.15) {
      const blendFromLev = smoothstep((elapsed - 1.5) / 0.45);
      return {
        x: lerp(levCloseUp.x - attackerFacing * 0.24, wideConvoy.x, blendFromLev),
        y: lerp(levCloseUp.y + 0.14, wideConvoy.y, blendFromLev),
        z: lerp(levCloseUp.z + 0.35, wideConvoy.z, blendFromLev),
        lookX: lerp(levCloseUp.lookX, wideConvoy.lookX, blendFromLev),
        lookY: lerp(levCloseUp.lookY, wideConvoy.lookY, blendFromLev),
        lookZ: 0,
      };
    }

    const returnT = smoothstep((elapsed - 4.15) / Math.max(0.15, duration - 4.15));
    return {
      x: lerp(wideConvoy.x, fightTarget.x, returnT),
      y: lerp(wideConvoy.y, fightTarget.y, returnT),
      z: lerp(wideConvoy.z, fightTarget.z, returnT),
      lookX: lerp(wideConvoy.lookX, fightTarget.lookX, returnT),
      lookY: lerp(wideConvoy.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  // ANDA BHAI ("THE GREAT WALL DROP!", 4.5s):
  // 0.0-1.4s: Heroic low-angle close-up on Anda Bhai taking off his blue top hat & bowing politely
  // 1.4-3.9s: Wide dramatic 3D orbit framing both fighters, sky lightning bolts, and giant red-brick wall crash
  // 3.9-4.5s: Smooth restore to 2.5D fighting camera as Anda puts his hat back on
  if (kind === 'anda') {
    const bowCloseUp: FixedZoomCameraTarget = {
      x: clampCameraPanX(attackerX + attackerFacing * 0.92),
      y: 1.26,
      z: 4.18,
      lookX: attackerX + attackerFacing * 0.12,
      lookY: 1.32,
      lookZ: 0.05,
    };

    if (elapsed < 1.4) {
      const push = smoothstep(elapsed / 1.4);
      return {
        x: bowCloseUp.x - attackerFacing * 0.2 * push,
        y: bowCloseUp.y + 0.06 * push,
        z: bowCloseUp.z - 0.28 * push,
        lookX: bowCloseUp.lookX,
        lookY: bowCloseUp.lookY - 0.04 * push,
        lookZ: bowCloseUp.lookZ,
      };
    }

    const midX = clampCameraPanX((attackerX + defenderX) * 0.5);
    const orbitNorm = Math.max(0, Math.min(1, (elapsed - 1.4) / 2.5));
    const orbitAngle = lerp(-0.36, 0.44, orbitNorm) * attackerFacing;
    const isWallDrop = elapsed >= 2.45;
    const wideWallTarget: FixedZoomCameraTarget = {
      x: clampCameraPanX(midX + Math.sin(orbitAngle) * 2.45),
      y: isWallDrop ? 2.95 : 2.72,
      z: isWallDrop ? 8.75 : 8.15,
      lookX: clampCameraPanX(lerp(midX, defenderX, 0.34)),
      lookY: isWallDrop ? 1.92 : 1.74,
      lookZ: 0,
    };

    if (elapsed < 3.9) {
      const blendFromBow = smoothstep((elapsed - 1.4) / 0.45);
      return {
        x: lerp(bowCloseUp.x - attackerFacing * 0.2, wideWallTarget.x, blendFromBow),
        y: lerp(bowCloseUp.y + 0.06, wideWallTarget.y, blendFromBow),
        z: lerp(bowCloseUp.z - 0.28, wideWallTarget.z, blendFromBow),
        lookX: lerp(bowCloseUp.lookX, wideWallTarget.lookX, blendFromBow),
        lookY: lerp(bowCloseUp.lookY - 0.04, wideWallTarget.lookY, blendFromBow),
        lookZ: 0,
      };
    }

    const returnT = smoothstep((elapsed - 3.9) / Math.max(0.15, duration - 3.9));
    return {
      x: lerp(wideWallTarget.x, fightTarget.x, returnT),
      y: lerp(wideWallTarget.y, fightTarget.y, returnT),
      z: lerp(wideWallTarget.z, fightTarget.z, returnT),
      lookX: lerp(wideWallTarget.lookX, fightTarget.lookX, returnT),
      lookY: lerp(wideWallTarget.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  // LADDOO MAUSI ("GOL-GOL LADDOO BARRAGE!", 5.0s):
  // 0.0-1.6s: Heroic low-angle festive close-up on Mausi holding up & gulping her glowing golden Power Laddoo
  // 1.6-2.45s: Dramatic upward tracking sweep as Mausi levitates to y=2.0 with golden aura rings
  // 2.45-4.45s: Wide dynamic 3D orbit framing levitating Mausi + 14-laddoo storm + Mega Laddoo finisher
  // 4.45-5.0s: Smooth restore to 2.5D fighting camera as Mausi touches down
  if (kind === 'mausi') {
    const gulpCloseUp: FixedZoomCameraTarget = {
      x: clampCameraPanX(attackerX + attackerFacing * 0.92),
      y: 1.24,
      z: 3.82,
      lookX: attackerX + attackerFacing * 0.08,
      lookY: 1.72,
      lookZ: 0.05,
    };

    if (elapsed < 1.6) {
      const push = smoothstep(elapsed / 1.6);
      return {
        x: gulpCloseUp.x - attackerFacing * 0.18 * push,
        y: gulpCloseUp.y + 0.08 * push,
        z: gulpCloseUp.z - 0.24 * push,
        lookX: gulpCloseUp.lookX,
        lookY: gulpCloseUp.lookY + 0.06 * push,
        lookZ: gulpCloseUp.lookZ,
      };
    }

    const midX = clampCameraPanX((attackerX + defenderX) * 0.5);
    const orbitNorm = Math.max(0, Math.min(1, (elapsed - 2.45) / 2.0));
    const orbitAngle = lerp(-0.34, 0.4, orbitNorm) * attackerFacing;
    const wideBarrageTarget: FixedZoomCameraTarget = {
      x: clampCameraPanX(midX + Math.sin(orbitAngle) * 2.25 - attackerFacing * 0.2),
      y: 3.22,
      z: 8.85,
      lookX: clampCameraPanX(lerp(midX, defenderX, 0.22)),
      lookY: 2.02,
      lookZ: 0,
    };

    if (elapsed < 2.45) {
      const liftT = smoothstep((elapsed - 1.6) / 0.85);
      const liftCamX = clampCameraPanX(lerp(attackerX + attackerFacing * 1.05, wideBarrageTarget.x, 0.65));
      return {
        x: lerp(gulpCloseUp.x - attackerFacing * 0.18, liftCamX, liftT),
        y: lerp(gulpCloseUp.y + 0.08, 2.38 + attackerY * 0.42, liftT),
        z: lerp(gulpCloseUp.z - 0.24, 8.15, liftT),
        lookX: lerp(gulpCloseUp.lookX, lerp(attackerX, wideBarrageTarget.lookX, 0.55), liftT),
        lookY: lerp(gulpCloseUp.lookY + 0.06, 1.62 + attackerY * 0.45, liftT),
        lookZ: 0,
      };
    }

    if (elapsed < 4.45) {
      const blendT = smoothstep((elapsed - 2.45) / 0.35);
      const prevX = clampCameraPanX(lerp(attackerX + attackerFacing * 1.05, wideBarrageTarget.x, 0.65));
      return {
        x: lerp(prevX, wideBarrageTarget.x, blendT),
        y: lerp(2.38 + attackerY * 0.42, wideBarrageTarget.y, blendT),
        z: lerp(8.15, wideBarrageTarget.z, blendT),
        lookX: lerp(lerp(attackerX, wideBarrageTarget.lookX, 0.55), wideBarrageTarget.lookX, blendT),
        lookY: lerp(1.62 + attackerY * 0.45, wideBarrageTarget.lookY, blendT),
        lookZ: 0,
      };
    }

    const returnT = smoothstep((elapsed - 4.45) / Math.max(0.15, duration - 4.45));
    return {
      x: lerp(wideBarrageTarget.x, fightTarget.x, returnT),
      y: lerp(wideBarrageTarget.y, fightTarget.y, returnT),
      z: lerp(wideBarrageTarget.z, fightTarget.z, returnT),
      lookX: lerp(wideBarrageTarget.lookX, fightTarget.lookX, returnT),
      lookY: lerp(wideBarrageTarget.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  // PRINCIPAL MAN ("RUSTICATION ORDER!", 5.2s):
  // 0.0-1.5s: Smooth cinematic low-angle orbit/sweep upward around levitating Principal Man (y -> 2.4)
  // 1.5-2.8s: Framed dramatic mid-orbit showcasing the 14 swirling glowing red "RUSTICATE" papers
  // 2.8-4.65s: Dynamic wide 3D perspective framing hovering Principal Man + opponent below during barrage & Master Notice slam
  // 4.65-5.2s: Smooth restore to standard 2.5D fighting camera as Principal Man descends to floor
  if (kind === 'father') {
    const midX = clampCameraPanX((attackerX + defenderX) * 0.5);

    if (elapsed < 1.5) {
      const liftT = smoothstep(elapsed / 1.5);
      const sweepAngle = lerp(-0.42, 0.36, liftT) * attackerFacing;
      return {
        x: clampCameraPanX(attackerX + Math.sin(sweepAngle) * 2.35 + attackerFacing * 0.62),
        y: lerp(1.02, 2.08, liftT),
        z: lerp(3.95, 4.98, liftT),
        lookX: attackerX,
        lookY: 1.4 + attackerY * 0.8,
        lookZ: 0,
      };
    }

    const orbitStartX = clampCameraPanX(attackerX + Math.sin(0.36 * attackerFacing) * 2.35 + attackerFacing * 0.62);

    if (elapsed < 2.8) {
      const vortexT = smoothstep((elapsed - 1.5) / 1.3);
      const orbitAngle = lerp(0.36, -0.28, vortexT) * attackerFacing;
      return {
        x: clampCameraPanX(lerp(orbitStartX, attackerX + Math.sin(orbitAngle) * 2.65, vortexT)),
        y: lerp(2.08, 2.88, vortexT),
        z: lerp(4.98, 6.52, vortexT),
        lookX: lerp(attackerX, clampCameraPanX(lerp(attackerX, midX, 0.25)), vortexT),
        lookY: lerp(1.4 + attackerY * 0.8, 3.15, vortexT),
        lookZ: 0,
      };
    }

    const barrageNorm = Math.max(0, Math.min(1, (elapsed - 2.8) / 1.85));
    const barrageAngle = lerp(-0.28, 0.34, barrageNorm) * attackerFacing;
    const isSlamBeat = elapsed >= 4.28;
    const wideBarrageTarget: FixedZoomCameraTarget = {
      x: clampCameraPanX(midX + Math.sin(barrageAngle) * 2.25 - attackerFacing * 0.18),
      y: isSlamBeat ? 2.95 : 3.35,
      z: isSlamBeat ? 8.35 : 8.85,
      lookX: clampCameraPanX(lerp(midX, defenderX, isSlamBeat ? 0.38 : 0.22)),
      lookY: isSlamBeat ? 1.72 : 2.18,
      lookZ: 0,
    };

    if (elapsed < 4.65) {
      const blendT = smoothstep((elapsed - 2.8) / 0.42);
      const prevX = clampCameraPanX(attackerX + Math.sin(-0.28 * attackerFacing) * 2.65);
      return {
        x: lerp(prevX, wideBarrageTarget.x, blendT),
        y: lerp(2.88, wideBarrageTarget.y, blendT),
        z: lerp(6.52, wideBarrageTarget.z, blendT),
        lookX: lerp(clampCameraPanX(lerp(attackerX, midX, 0.25)), wideBarrageTarget.lookX, blendT),
        lookY: lerp(3.15, wideBarrageTarget.lookY, blendT),
        lookZ: 0,
      };
    }

    const returnT = smoothstep((elapsed - 4.65) / Math.max(0.15, duration - 4.65));
    return {
      x: lerp(wideBarrageTarget.x, fightTarget.x, returnT),
      y: lerp(wideBarrageTarget.y, fightTarget.y, returnT),
      z: lerp(wideBarrageTarget.z, fightTarget.z, returnT),
      lookX: lerp(wideBarrageTarget.lookX, fightTarget.lookX, returnT),
      lookY: lerp(wideBarrageTarget.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  // SAMYAK ("MISSION IAS: BEAST MODE!", 4.8s):
  // 0.0-1.8s: Dramatic low-angle close-up sweeping across Samyak's double-bicep flex & sunglasses lens glint
  // 1.8-3.5s: Dynamic 3D angle framing both fighters during UPSC books + iron gym dumbbells barrage
  // 3.5-4.45s: Tracks superhero leap & ground-slam summoning golden "IAS · AIR 1" floor seal
  // 4.45-4.8s: Smooth restore to 2.5D fight camera as Samyak rises & adjusts black sunglasses
  if (kind === 'samyak') {
    const midX = clampCameraPanX((attackerX + defenderX) * 0.5);

    if (elapsed < 1.8) {
      const flexT = smoothstep(elapsed / 1.8);
      const sweepAngle = lerp(-0.38, 0.32, flexT) * attackerFacing;
      return {
        x: clampCameraPanX(attackerX + Math.sin(sweepAngle) * 2.05 + attackerFacing * 0.52),
        y: lerp(0.98, 1.38, flexT),
        z: lerp(3.45, 4.05, flexT),
        lookX: attackerX,
        lookY: lerp(1.52, 1.76, flexT),
        lookZ: 0,
      };
    }

    const phase1EndX = clampCameraPanX(
      attackerX + Math.sin(0.32 * attackerFacing) * 2.05 + attackerFacing * 0.52,
    );

    if (elapsed < 3.5) {
      const barrageT = smoothstep((elapsed - 1.8) / 0.42);
      const orbitNorm = (elapsed - 1.8) / 1.7;
      const orbitAngle = lerp(0.3, -0.26, orbitNorm) * attackerFacing;
      const targetX = clampCameraPanX(midX + Math.sin(orbitAngle) * 2.05);
      return {
        x: lerp(phase1EndX, targetX, barrageT),
        y: lerp(1.38, 2.88 + orbitNorm * 0.22, barrageT),
        z: lerp(4.05, 8.35 + orbitNorm * 0.35, barrageT),
        lookX: lerp(attackerX, clampCameraPanX(lerp(midX, defenderX, 0.2)), barrageT),
        lookY: lerp(1.76, 1.76, barrageT),
        lookZ: 0,
      };
    }

    const isPostSlam = elapsed >= 4.1;
    const slamTarget: FixedZoomCameraTarget = {
      x: clampCameraPanX(lerp(midX, defenderX, isPostSlam ? 0.35 : 0.22)),
      y: isPostSlam ? 2.45 : 3.05 + attackerY * 0.24,
      z: isPostSlam ? 7.35 : 8.65,
      lookX: clampCameraPanX(lerp(midX, defenderX, isPostSlam ? 0.4 : 0.28)),
      lookY: isPostSlam ? 1.3 : 1.8 + attackerY * 0.34,
      lookZ: 0,
    };

    if (elapsed < 4.45) {
      const blendT = smoothstep((elapsed - 3.5) / 0.3);
      const prevX = clampCameraPanX(midX + Math.sin(-0.26 * attackerFacing) * 2.05);
      return {
        x: lerp(prevX, slamTarget.x, blendT),
        y: lerp(3.1, slamTarget.y, blendT),
        z: lerp(8.7, slamTarget.z, blendT),
        lookX: lerp(clampCameraPanX(lerp(midX, defenderX, 0.2)), slamTarget.lookX, blendT),
        lookY: lerp(1.76, slamTarget.lookY, blendT),
        lookZ: 0,
      };
    }

    const returnT = smoothstep((elapsed - 4.45) / Math.max(0.12, duration - 4.45));
    return {
      x: lerp(slamTarget.x, fightTarget.x, returnT),
      y: lerp(slamTarget.y, fightTarget.y, returnT),
      z: lerp(slamTarget.z, fightTarget.z, returnT),
      lookX: lerp(slamTarget.lookX, fightTarget.lookX, returnT),
      lookY: lerp(slamTarget.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  // ADI ("ADI LAST-BENCH STRIKE!", 4.6s):
  // 0.0-1.1s: Dramatic low-angle collar-snap close-up with olive-gold spotlight sweep
  // 1.1-3.0s: Wide dynamic 3D perspective orbit framing notebook & chalk-duster barrage
  // 3.0-4.25s: Tracks Adi's acrobatic Last-Bench leaping strike & impact shockwave
  // 4.25-4.6s: Smooth restore to standard 2.5D fighting camera (Z = 9.2)
  if (kind === 'adi') {
    const midX = clampCameraPanX((attackerX + defenderX) * 0.5);

    if (elapsed < 1.1) {
      const flexT = smoothstep(elapsed / 1.1);
      const sweepAngle = lerp(-0.34, 0.28, flexT) * attackerFacing;
      return {
        x: clampCameraPanX(attackerX + Math.sin(sweepAngle) * 1.92 + attackerFacing * 0.48),
        y: lerp(1.02, 1.38, flexT),
        z: lerp(3.45, 4.02, flexT),
        lookX: attackerX,
        lookY: lerp(1.52, 1.74, flexT),
        lookZ: 0,
      };
    }

    const phase1EndX = clampCameraPanX(
      attackerX + Math.sin(0.28 * attackerFacing) * 1.92 + attackerFacing * 0.48,
    );

    if (elapsed < 3.0) {
      const barrageT = smoothstep((elapsed - 1.1) / 0.38);
      const orbitNorm = (elapsed - 1.1) / 1.9;
      const orbitAngle = lerp(0.28, -0.24, orbitNorm) * attackerFacing;
      const targetX = clampCameraPanX(midX + Math.sin(orbitAngle) * 2.1);
      return {
        x: lerp(phase1EndX, targetX, barrageT),
        y: lerp(1.38, 2.82 + orbitNorm * 0.22, barrageT),
        z: lerp(4.02, 8.15 + orbitNorm * 0.32, barrageT),
        lookX: lerp(attackerX, clampCameraPanX(lerp(midX, defenderX, 0.22)), barrageT),
        lookY: lerp(1.74, 1.66, barrageT),
        lookZ: 0,
      };
    }

    const isPostImpact = elapsed >= 3.62;
    const slamTarget: FixedZoomCameraTarget = {
      x: clampCameraPanX(lerp(midX, defenderX, isPostImpact ? 0.32 : 0.18)),
      y: isPostImpact ? 2.42 : 2.92 + attackerY * 0.24,
      z: isPostImpact ? 7.35 : 8.45,
      lookX: clampCameraPanX(lerp(midX, defenderX, isPostImpact ? 0.38 : 0.24)),
      lookY: isPostImpact ? 1.3 : 1.68 + attackerY * 0.3,
      lookZ: 0,
    };

    if (elapsed < 4.22) {
      const blendT = smoothstep((elapsed - 3.0) / 0.28);
      const prevX = clampCameraPanX(midX + Math.sin(-0.24 * attackerFacing) * 2.1);
      return {
        x: lerp(prevX, slamTarget.x, blendT),
        y: lerp(3.04, slamTarget.y, blendT),
        z: lerp(8.47, slamTarget.z, blendT),
        lookX: lerp(clampCameraPanX(lerp(midX, defenderX, 0.22)), slamTarget.lookX, blendT),
        lookY: lerp(1.66, slamTarget.lookY, blendT),
        lookZ: 0,
      };
    }

    const returnT = smoothstep((elapsed - 4.22) / Math.max(0.12, duration - 4.22));
    return {
      x: lerp(slamTarget.x, fightTarget.x, returnT),
      y: lerp(slamTarget.y, fightTarget.y, returnT),
      z: lerp(slamTarget.z, fightTarget.z, returnT),
      lookX: lerp(slamTarget.lookX, fightTarget.lookX, returnT),
      lookY: lerp(slamTarget.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  // KRISH ("10KG HEAVY BAG SMASH!", 3.0s):
  // 0.0-1.4s: Dramatic low-angle close-up on Krish unstrapping & swinging his 10kg black backpack
  // 1.4-2.1s: Dynamic upward zoom tracking Krish's high mid-air leap raising the backpack overhead
  // 2.1-2.72s: Impact pull-back framing the overhead bag smash, golden shockwave & flying notebooks
  // 2.72-3.0s: Smooth restore to standard 2.5D fighting camera
  if (kind === 'krish') {
    const midX = clampCameraPanX((attackerX + defenderX) * 0.5);

    if (elapsed < 1.4) {
      const windT = smoothstep(elapsed / 1.4);
      const sweep = lerp(-0.32, 0.25, windT) * attackerFacing;
      return {
        x: clampCameraPanX(attackerX + Math.sin(sweep) * 1.85 + attackerFacing * 0.62),
        y: lerp(1.04, 1.38, windT),
        z: lerp(3.5, 3.95, windT),
        lookX: attackerX,
        lookY: lerp(1.42, 1.66, windT),
        lookZ: 0,
      };
    }

    if (elapsed < 2.1) {
      const leapT = smoothstep((elapsed - 1.4) / 0.7);
      const startX = clampCameraPanX(attackerX + Math.sin(0.25 * attackerFacing) * 1.85 + attackerFacing * 0.62);
      return {
        x: clampCameraPanX(lerp(startX, midX, leapT)),
        y: lerp(1.38, 2.48 + attackerY * 0.42, leapT),
        z: lerp(3.95, 5.95, leapT),
        lookX: clampCameraPanX(lerp(attackerX, defenderX, leapT * 0.45)),
        lookY: lerp(1.66, 1.98 + attackerY * 0.45, leapT),
        lookZ: 0,
      };
    }

    const smashTarget: FixedZoomCameraTarget = {
      x: clampCameraPanX(lerp(midX, defenderX, 0.25)),
      y: 2.48,
      z: 7.15,
      lookX: clampCameraPanX(lerp(midX, defenderX, 0.36)),
      lookY: 1.32,
      lookZ: 0,
    };

    if (elapsed < 2.72) {
      const blendT = smoothstep((elapsed - 2.1) / 0.26);
      return {
        x: lerp(midX, smashTarget.x, blendT),
        y: lerp(2.48 + attackerY * 0.42, smashTarget.y, blendT),
        z: lerp(5.95, smashTarget.z, blendT),
        lookX: lerp(clampCameraPanX(lerp(attackerX, defenderX, 0.45)), smashTarget.lookX, blendT),
        lookY: lerp(1.98 + attackerY * 0.45, smashTarget.lookY, blendT),
        lookZ: 0,
      };
    }

    const returnT = smoothstep((elapsed - 2.72) / Math.max(0.12, duration - 2.72));
    return {
      x: lerp(smashTarget.x, fightTarget.x, returnT),
      y: lerp(smashTarget.y, fightTarget.y, returnT),
      z: lerp(smashTarget.z, fightTarget.z, returnT),
      lookX: lerp(smashTarget.lookX, fightTarget.lookX, returnT),
      lookY: lerp(smashTarget.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  // UTKARSH ("LIGHTNING ORBIT BLITZ!", 3.4s):
  // 0.0-1.7s: Tight expressive low-angle close-up on Utkarsh's laughing taunt & crackling cyan sneaker sparks
  // 1.7-3.08s: Elevated wide 3D perspective framing his full 360° circular orbit & cyan-white lightning trails
  // 3.08-3.4s: Smooth restore to standard 2.5D fighting camera
  if (kind === 'utkarsh') {
    const centerX = clampCameraPanX(defenderX);

    if (elapsed < 1.7) {
      const tauntT = smoothstep(elapsed / 1.7);
      const sweep = lerp(-0.28, 0.28, tauntT) * attackerFacing;
      return {
        x: clampCameraPanX(attackerX + Math.sin(sweep) * 1.6 + attackerFacing * 0.54),
        y: lerp(1.08, 1.3, tauntT),
        z: lerp(3.35, 3.75, tauntT),
        lookX: attackerX,
        lookY: lerp(1.46, 1.6, tauntT),
        lookZ: 0,
      };
    }

    const orbitNorm = Math.max(0, Math.min(1, (elapsed - 1.7) / 1.38));
    const camSwing = lerp(-0.34, 0.36, orbitNorm) * attackerFacing;
    const orbitFrame: FixedZoomCameraTarget = {
      x: clampCameraPanX(centerX + Math.sin(camSwing) * 2.15),
      y: 3.15,
      z: 6.95,
      lookX: centerX,
      lookY: 1.28,
      lookZ: 0,
    };

    if (elapsed < 3.08) {
      const blendT = smoothstep((elapsed - 1.7) / 0.28);
      const startX = clampCameraPanX(attackerX + Math.sin(0.28 * attackerFacing) * 1.6 + attackerFacing * 0.54);
      return {
        x: lerp(startX, orbitFrame.x, blendT),
        y: lerp(1.3, orbitFrame.y, blendT),
        z: lerp(3.75, orbitFrame.z, blendT),
        lookX: lerp(attackerX, orbitFrame.lookX, blendT),
        lookY: lerp(1.6, orbitFrame.lookY, blendT),
        lookZ: 0,
      };
    }

    const returnT = smoothstep((elapsed - 3.08) / Math.max(0.12, duration - 3.08));
    return {
      x: lerp(orbitFrame.x, fightTarget.x, returnT),
      y: lerp(orbitFrame.y, fightTarget.y, returnT),
      z: lerp(orbitFrame.z, fightTarget.z, returnT),
      lookX: lerp(orbitFrame.lookX, fightTarget.lookX, returnT),
      lookY: lerp(orbitFrame.lookY, fightTarget.lookY, returnT),
      lookZ: 0,
    };
  }

  const startupEnd = isSheruSuper ? 1.0 : Math.min(0.56, duration * 0.36);
  const returnStart = isSheruSuper ? Math.max(startupEnd + 0.5, duration - 0.75) : Math.max(startupEnd + 0.4, duration - 0.32);

  // Dramatic low-angle close-up on attacker during startup
  const lowAngleTarget: FixedZoomCameraTarget = {
    x: clampCameraPanX(attackerX + attackerFacing * 0.82),
    y: 1.12,
    z: 3.55,
    lookX: attackerX,
    lookY: 1.66,
    lookZ: 0,
  };

  if (elapsed < startupEnd) {
    const push = smoothstep(elapsed / Math.max(0.2, startupEnd));
    return {
      x: lowAngleTarget.x - attackerFacing * 0.24 * push,
      y: lowAngleTarget.y - 0.08 * push,
      z: lowAngleTarget.z - 0.35 * push,
      lookX: lowAngleTarget.lookX,
      lookY: lowAngleTarget.lookY,
      lookZ: 0,
    };
  }

  // Dynamic high-angle 3D orbit framing attacker + defender during main attack & finisher
  const midX = clampCameraPanX((attackerX + defenderX) * 0.5);
  const orbitSpan = Math.max(0.2, returnStart - startupEnd);
  const orbitNorm = Math.max(0, Math.min(1, (elapsed - startupEnd) / orbitSpan));
  const orbitAngle = lerp(-0.52, 0.58, orbitNorm) * attackerFacing;
  const orbitRadius = isSheruSuper && elapsed >= 5.45 ? 5.9 : 6.45;

  const highOrbitTarget: FixedZoomCameraTarget = {
    x: clampCameraPanX(midX + Math.sin(orbitAngle) * 2.65 - attackerFacing * 0.18),
    y: isSheruSuper && elapsed >= 5.45 ? 3.25 : 3.65,
    z: Math.cos(orbitAngle * 0.62) * orbitRadius,
    lookX: midX,
    lookY: 1.28,
    lookZ: 0,
  };

  if (elapsed < returnStart) {
    const blendFromLow = smoothstep((elapsed - startupEnd) / 0.42);
    return {
      x: lerp(lowAngleTarget.x - attackerFacing * 0.24, highOrbitTarget.x, blendFromLow),
      y: lerp(lowAngleTarget.y - 0.08, highOrbitTarget.y, blendFromLow),
      z: lerp(lowAngleTarget.z - 0.35, highOrbitTarget.z, blendFromLow),
      lookX: lerp(lowAngleTarget.lookX, highOrbitTarget.lookX, blendFromLow),
      lookY: lerp(lowAngleTarget.lookY, highOrbitTarget.lookY, blendFromLow),
      lookZ: 0,
    };
  }

  const returnT = smoothstep((elapsed - returnStart) / Math.max(0.15, duration - returnStart));
  return {
    x: lerp(highOrbitTarget.x, fightTarget.x, returnT),
    y: lerp(highOrbitTarget.y, fightTarget.y, returnT),
    z: lerp(highOrbitTarget.z, fightTarget.z, returnT),
    lookX: lerp(highOrbitTarget.lookX, fightTarget.lookX, returnT),
    lookY: lerp(highOrbitTarget.lookY, fightTarget.lookY, returnT),
    lookZ: 0,
  };
}

/**
 * KO Winner Celebration Camera:
 * Gentle zoom-in framing the winning fighter in their raised-arms celebration pose.
 */
export function computeKoWinnerCameraTarget(
  winnerX: number,
  winnerFacing: 1 | -1,
): FixedZoomCameraTarget {
  const clampedX = clampCameraPanX(winnerX);
  return {
    x: clampCameraPanX(clampedX + winnerFacing * 0.55),
    y: 2.02,
    z: 5.15,
    lookX: clampedX,
    lookY: 1.45,
    lookZ: 0,
  };
}
