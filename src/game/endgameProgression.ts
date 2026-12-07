import { safeGetItem, safeSetItem } from '../utils/safeStorage';
import {
  ALL_FIGHTER_IDS,
  formatCoins,
  persistPlayerProfile,
  sanitizeCoinInt,
  type AccountStorage,
  type PlayerProfile,
} from './playerAccount';
import type { Difficulty, FighterId, StageId } from './types';

export const ENDGAME_STORAGE_KEY = 'desi_dangal_endgame_v1';

// 1. KO Revive System
export const KO_REVIVE_COIN_COST = 1000;
export const KO_REVIVE_COUNTDOWN_SECONDS = 5;
export const KO_REVIVE_HP_RATIO = 0.5;
export const KO_REVIVE_SHAKTI = 100;
export const KO_REVIVE_INVULN_SECONDS = 2.0;

// 2. Pre-Fight 1-Match Power Boosters
export const INSTANT_SUPER_BOOSTER_COST = 500;
export const POWER_FISTS_BOOSTER_COST = 750;
export const POWER_FISTS_DAMAGE_MULTIPLIER = 1.2;

// 3. Temporary 3-Match Visual Auras
export const AURA_COIN_COST = 1500;
export const AURA_MATCH_DURATION = 3;

// 4. Endless / Survival Mode
export const ENDLESS_ENTRY_COIN_COST = 100;
export const ENDLESS_HP_RECOVERY_RATIO = 0.3;
export const ENDLESS_BASE_KO_COINS = 60;
export const ENDLESS_STREAK_BONUS_COINS = 20;

export type GameMode = 'normal' | 'endless';
export type AuraId = 'golden_lightning' | 'fire_punch';

export interface AuraDefinition {
  id: AuraId;
  name: string;
  shortName: string;
  description: string;
  cost: number;
  matches: number;
  accentHex: string;
}

export const AURA_CATALOG: readonly AuraDefinition[] = [
  {
    id: 'golden_lightning',
    name: 'Golden Lightning Aura',
    shortName: 'GOLDEN LIGHTNING',
    description: 'Crackling golden energy ring & lightning arcs around your fighter.',
    cost: AURA_COIN_COST,
    matches: AURA_MATCH_DURATION,
    accentHex: '#FACC15',
  },
  {
    id: 'fire_punch',
    name: 'Fire Punch Trail',
    shortName: 'FIRE PUNCH TRAIL',
    description: 'Blazing fiery orange-red flame trails & ember sparks on every attack.',
    cost: AURA_COIN_COST,
    matches: AURA_MATCH_DURATION,
    accentHex: '#F97316',
  },
] as const;

export interface MatchBoosters {
  instantSuper: boolean;
  powerFists: boolean;
  instantSuperFree?: boolean;
  powerFistsFree?: boolean;
}

export interface ActiveAuraFlags {
  goldenLightning: boolean;
  firePunch: boolean;
}

export interface EndgameState {
  auras: Record<AuraId, number>;
  endlessBestStreak: number;
}

export interface EndlessBoutPlan {
  opponentId: FighterId;
  stageId: StageId;
  difficulty: Difficulty;
  opponentHpScale: number;
}

const ENDLESS_STAGES_BY_TIER: readonly StageId[] = [
  'mohalla',
  'school',
  'studio',
  'shaadi',
  'railway',
  'assembly',
];

export function createEmptyBoosters(): MatchBoosters {
  return {
    instantSuper: false,
    powerFists: false,
    instantSuperFree: false,
    powerFistsFree: false,
  };
}

export function createDefaultEndgameState(): EndgameState {
  return {
    auras: {
      golden_lightning: 0,
      fire_punch: 0,
    },
    endlessBestStreak: 0,
  };
}

function sanitizeNonNegInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

export function parseEndgameState(raw: string | null): EndgameState {
  if (!raw) return createDefaultEndgameState();
  try {
    const parsed = JSON.parse(raw) as Partial<EndgameState> | null;
    if (!parsed || typeof parsed !== 'object') return createDefaultEndgameState();
    const rawAuras = parsed.auras as Partial<Record<AuraId, unknown>> | undefined;
    return {
      auras: {
        golden_lightning: sanitizeNonNegInt(rawAuras?.golden_lightning),
        fire_punch: sanitizeNonNegInt(rawAuras?.fire_punch),
      },
      endlessBestStreak: sanitizeNonNegInt(parsed.endlessBestStreak),
    };
  } catch {
    return createDefaultEndgameState();
  }
}

export function loadEndgameState(storage?: AccountStorage | null): EndgameState {
  if (storage === null) return createDefaultEndgameState();
  return parseEndgameState(safeGetItem(ENDGAME_STORAGE_KEY, storage));
}

export function saveEndgameState(
  state: EndgameState,
  storage?: AccountStorage | null,
): EndgameState {
  if (storage !== null) {
    safeSetItem(ENDGAME_STORAGE_KEY, JSON.stringify(state), storage);
  }
  return state;
}

export function getActiveAuraFlags(state: EndgameState): ActiveAuraFlags {
  return {
    goldenLightning: state.auras.golden_lightning > 0,
    firePunch: state.auras.fire_punch > 0,
  };
}

export function getBoosterCoinCost(boosters: MatchBoosters): number {
  let total = 0;
  if (boosters.instantSuper && !boosters.instantSuperFree) {
    total += INSTANT_SUPER_BOOSTER_COST;
  }
  if (boosters.powerFists && !boosters.powerFistsFree) {
    total += POWER_FISTS_BOOSTER_COST;
  }
  return total;
}

export function canAffordEndlessEntry(coins: unknown): boolean {
  return sanitizeCoinInt(coins, 0) >= ENDLESS_ENTRY_COIN_COST;
}

export function spendCoinsFromProfile(
  profile: PlayerProfile,
  amount: number,
  storage?: AccountStorage | null,
): { ok: boolean; profile: PlayerProfile; error?: string } {
  const safeCost = sanitizeCoinInt(amount, 0);
  if (safeCost === 0) {
    return { ok: true, profile };
  }
  const currentCoins = sanitizeCoinInt(profile.coins, 0);
  if (currentCoins < safeCost) {
    return {
      ok: false,
      profile,
      error: `Need ${formatCoins(safeCost - currentCoins)} more coins.`,
    };
  }
  const nextProfile = persistPlayerProfile(
    {
      ...profile,
      coins: currentCoins - safeCost,
    },
    storage,
    null,
  );
  return { ok: true, profile: nextProfile };
}

export function chargeEndlessEntryFee(
  profile: PlayerProfile,
  storage?: AccountStorage | null,
): { ok: boolean; profile: PlayerProfile; shortfall: number; error?: string } {
  const currentCoins = sanitizeCoinInt(profile.coins, 0);
  if (currentCoins < ENDLESS_ENTRY_COIN_COST) {
    const shortfall = ENDLESS_ENTRY_COIN_COST - currentCoins;
    return {
      ok: false,
      profile,
      shortfall,
      error: 'Need 100 Coins to enter Endless Mode! Play Normal Mode for FREE to earn 75 Coins per match.',
    };
  }
  const spend = spendCoinsFromProfile(profile, ENDLESS_ENTRY_COIN_COST, storage);
  return {
    ok: spend.ok,
    profile: spend.profile,
    shortfall: 0,
    error: spend.error,
  };
}

export function purchaseAuraWithCoins(
  profile: PlayerProfile,
  endgameState: EndgameState,
  auraId: AuraId,
  storage?: AccountStorage | null,
): { ok: boolean; profile: PlayerProfile; endgameState: EndgameState; error?: string } {
  const spend = spendCoinsFromProfile(profile, AURA_COIN_COST, storage);
  if (!spend.ok) {
    return {
      ok: false,
      profile,
      endgameState,
      error: spend.error,
    };
  }

  const nextState: EndgameState = {
    ...endgameState,
    auras: {
      ...endgameState.auras,
      [auraId]: (endgameState.auras[auraId] ?? 0) + AURA_MATCH_DURATION,
    },
  };
  saveEndgameState(nextState, storage);
  return {
    ok: true,
    profile: spend.profile,
    endgameState: nextState,
  };
}

export function decrementActiveAurasAfterMatch(
  endgameState: EndgameState,
  storage?: AccountStorage | null,
): EndgameState {
  const nextGolden = Math.max(0, (endgameState.auras.golden_lightning ?? 0) - 1);
  const nextFire = Math.max(0, (endgameState.auras.fire_punch ?? 0) - 1);
  if (
    nextGolden === endgameState.auras.golden_lightning &&
    nextFire === endgameState.auras.fire_punch
  ) {
    return endgameState;
  }
  const nextState: EndgameState = {
    ...endgameState,
    auras: {
      golden_lightning: nextGolden,
      fire_punch: nextFire,
    },
  };
  return saveEndgameState(nextState, storage);
}

export function recordEndlessBestStreak(
  endgameState: EndgameState,
  streak: number,
  storage?: AccountStorage | null,
): { endgameState: EndgameState; isNewBest: boolean } {
  const cleanStreak = sanitizeNonNegInt(streak);
  if (cleanStreak <= endgameState.endlessBestStreak) {
    return { endgameState, isNewBest: false };
  }
  const nextState: EndgameState = {
    ...endgameState,
    endlessBestStreak: cleanStreak,
  };
  return {
    endgameState: saveEndgameState(nextState, storage),
    isNewBest: true,
  };
}

export function computeEndlessRecoveryHp(currentHp: number, maxHp: number): number {
  const base = Math.max(1, Math.min(maxHp, currentHp));
  const healed = Math.ceil(base + maxHp * ENDLESS_HP_RECOVERY_RATIO);
  return Math.min(maxHp, healed);
}

export function computeEndlessKoCoins(winStreakAfterWin: number): number {
  const wins = Math.max(1, Math.floor(winStreakAfterWin));
  return ENDLESS_BASE_KO_COINS + (wins - 1) * ENDLESS_STREAK_BONUS_COINS;
}

export function computeEndlessDifficulty(winStreak: number): Difficulty {
  if (winStreak <= 0) return 'easy';
  if (winStreak <= 2) return 'normal';
  return 'hard';
}

export function pickNextEndlessBout(
  p1Id: FighterId,
  prevOpponentId: FighterId | null,
  winStreak: number,
  rng: () => number = Math.random,
): EndlessBoutPlan {
  const poolPrimary = ALL_FIGHTER_IDS.filter((id) => id !== p1Id && id !== prevOpponentId);
  const pool = poolPrimary.length > 0 ? poolPrimary : ALL_FIGHTER_IDS.filter((id) => id !== p1Id);
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * pool.length);
  const opponentId = pool[idx] ?? 'billa';

  // Escalate arena stage tier gently with win streak so AI tier scales smoothly alongside difficulty
  const minTierIdx = Math.min(ENDLESS_STAGES_BY_TIER.length - 1, Math.floor(winStreak / 2));
  const maxTierIdx = Math.min(ENDLESS_STAGES_BY_TIER.length - 1, minTierIdx + 2);
  const tierSpan = maxTierIdx - minTierIdx + 1;
  const stageIdx = minTierIdx + Math.floor(Math.max(0, Math.min(0.999999, rng())) * tierSpan);
  const stageId = ENDLESS_STAGES_BY_TIER[stageIdx] ?? 'mohalla';

  // Slight HP scaling past streak 3 (+5% per win, capped at +40%)
  const opponentHpScale = winStreak >= 3 ? Math.min(1.4, 1 + (winStreak - 2) * 0.05) : 1;

  return {
    opponentId,
    stageId,
    difficulty: computeEndlessDifficulty(winStreak),
    opponentHpScale,
  };
}
