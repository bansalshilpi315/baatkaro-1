export interface SimulationRuntimeFlags {
  hitstopTimer: number;
  timeScale: number;
  isPaused: boolean;
  isFrozen: boolean;
  isGameOver: boolean;
  adPaused: boolean;
}

export function createSimulationFlags(): SimulationRuntimeFlags {
  return {
    hitstopTimer: 0,
    timeScale: 1,
    isPaused: false,
    isFrozen: false,
    isGameOver: false,
    adPaused: false,
  };
}

/**
 * Clears every simulation halt/slow-mo/pause/KO flag when starting, restarting,
 * reviving, continuing Endless Mode, or returning to menus so the 3D loop and
 * fighter rigs NEVER stay frozen after a loss.
 */
export function resetSimulationFlagsForPlay(
  flags: SimulationRuntimeFlags,
): SimulationRuntimeFlags {
  flags.hitstopTimer = 0;
  flags.timeScale = 1;
  flags.isPaused = false;
  flags.isFrozen = false;
  flags.isGameOver = false;
  flags.adPaused = false;
  return flags;
}

/**
 * Marks end-of-match UI overlay state while explicitly keeping timeScale = 1,
 * hitstopTimer = 0, and isFrozen = false so 3D celebration/KO/arena motion stays alive.
 */
export function markSimulationGameOver(
  flags: SimulationRuntimeFlags,
): SimulationRuntimeFlags {
  flags.hitstopTimer = 0;
  flags.timeScale = 1;
  flags.isPaused = false;
  flags.isFrozen = false;
  flags.isGameOver = true;
  flags.adPaused = false;
  return flags;
}

export interface SpawnGlideState {
  active: boolean;
  elapsed: number;
  duration: number;
  fromX: [number, number];
  visualX: [number, number];
  initialized: [boolean, boolean];
}

export const DEFAULT_SPAWN_GLIDE_SECONDS = 0.36;

export function createSpawnGlideState(): SpawnGlideState {
  return {
    active: false,
    elapsed: 0,
    duration: DEFAULT_SPAWN_GLIDE_SECONDS,
    fromX: [-2.4, 2.4],
    visualX: [-2.4, 2.4],
    initialized: [false, false],
  };
}

export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const inv = 1 - clamped;
  return 1 - inv * inv * inv;
}

/**
 * Captures current visual slot coordinates and arms a smooth ~360ms glide toward
 * the new logical spawn positions so fighters never snap/teleport on reset.
 */
export function beginSpawnGlide(
  glide: SpawnGlideState,
  targetX0: number,
  targetX1: number,
  duration = DEFAULT_SPAWN_GLIDE_SECONDS,
): void {
  const cur0 = glide.initialized[0] ? glide.visualX[0] : targetX0;
  const cur1 = glide.initialized[1] ? glide.visualX[1] : targetX1;
  glide.fromX[0] = cur0;
  glide.fromX[1] = cur1;
  glide.visualX[0] = cur0;
  glide.visualX[1] = cur1;
  glide.initialized[0] = true;
  glide.initialized[1] = true;
  glide.elapsed = 0;
  glide.duration = Math.max(0.08, duration);
  const delta = Math.abs(cur0 - targetX0) + Math.abs(cur1 - targetX1);
  glide.active = delta > 0.015;
}

export function stepSpawnGlide(
  glide: SpawnGlideState,
  targetX0: number,
  targetX1: number,
  dt: number,
): [number, number] {
  if (!glide.initialized[0] || !glide.initialized[1]) {
    glide.initialized[0] = true;
    glide.initialized[1] = true;
    glide.visualX[0] = targetX0;
    glide.visualX[1] = targetX1;
    glide.active = false;
    return [targetX0, targetX1];
  }

  if (!glide.active) {
    glide.visualX[0] = targetX0;
    glide.visualX[1] = targetX1;
    return [targetX0, targetX1];
  }

  glide.elapsed = Math.min(glide.duration, glide.elapsed + Math.max(0, dt));
  const progress = glide.duration > 0 ? glide.elapsed / glide.duration : 1;
  const eased = easeOutCubic(progress);

  glide.visualX[0] = glide.fromX[0] + (targetX0 - glide.fromX[0]) * eased;
  glide.visualX[1] = glide.fromX[1] + (targetX1 - glide.fromX[1]) * eased;

  if (progress >= 1) {
    glide.visualX[0] = targetX0;
    glide.visualX[1] = targetX1;
    glide.active = false;
  }

  return [glide.visualX[0], glide.visualX[1]];
}
