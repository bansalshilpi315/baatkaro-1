import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerRevive,
  createEmptyInput,
  createMatchState,
  declinePlayerRevive,
  stepMatch,
} from './combat';
import {
  AURA_COIN_COST,
  AURA_MATCH_DURATION,
  computeEndlessDifficulty,
  computeEndlessKoCoins,
  computeEndlessRecoveryHp,
  createDefaultEndgameState,
  createEmptyBoosters,
  decrementActiveAurasAfterMatch,
  getActiveAuraFlags,
  getBoosterCoinCost,
  INSTANT_SUPER_BOOSTER_COST,
  KO_REVIVE_COIN_COST,
  loadEndgameState,
  pickNextEndlessBout,
  POWER_FISTS_BOOSTER_COST,
  POWER_FISTS_DAMAGE_MULTIPLIER,
  purchaseAuraWithCoins,
  recordEndlessBestStreak,
  spendCoinsFromProfile,
} from './endgameProgression';
import { loadActivePlayerProfile, type AccountStorage } from './playerAccount';
import { isPokiSdkReady, triggerRewardedAd } from './pokiSdk';

function createMemoryStorage(): AccountStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('Poki SDK helper detects availability cleanly and gates rewarded ads safely', async () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  try {
    // When window.PokiSDK is absent, isPokiSdkReady is false and triggerRewardedAd safely returns false
    (globalThis as { window?: unknown }).window = {};
    assert.equal(isPokiSdkReady(), false);
    let called = false;
    const resultAbsent = await triggerRewardedAd(() => {
      called = true;
    });
    assert.equal(resultAbsent, false);
    assert.equal(called, false);

    // When window.PokiSDK is present and rewardedBreak resolves true, onSuccess fires
    let started = false;
    let completedWith: boolean | null = null;
    (globalThis as { window?: unknown }).window = {
      PokiSDK: {
        rewardedBreak: async (onStart?: () => void) => {
          onStart?.();
          return true;
        },
      },
    };
    assert.equal(isPokiSdkReady(), true);
    const resultGranted = await triggerRewardedAd(
      () => {
        called = true;
      },
      {
        onBeforeStart: () => {
          started = true;
        },
        onComplete: (granted) => {
          completedWith = granted;
        },
      },
    );
    assert.equal(resultGranted, true);
    assert.equal(called, true);
    assert.equal(started, true);
    assert.equal(completedWith, true);

    // When rewardedBreak resolves false, onSuccess does NOT fire
    let deniedCalled = false;
    (globalThis as { window?: unknown }).window = {
      PokiSDK: {
        rewardedBreak: async () => false,
      },
    };
    const resultDenied = await triggerRewardedAd(() => {
      deniedCalled = true;
    });
    assert.equal(resultDenied, false);
    assert.equal(deniedCalled, false);
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
});

test('KO Revive intercepts P1 KO once per match, restores 50% HP + 100% Super + 2s invuln, and enforces 1-revive limit', () => {
  const state = createMatchState('sheru', 'billa', true);
  state.p1ReviveEligible = true;
  state.fighters[0].x = -0.6;
  state.fighters[1].x = 0.6;
  state.fighters[0].hp = 1;
  state.fighters[0].shakti = 15;

  // Trigger a clean P2 punch that drops P1 to 0 HP
  const p2Punch = createEmptyInput();
  p2Punch.punch = true;
  stepMatch(state, [createEmptyInput(), p2Punch], 0.016);
  for (let i = 0; i < 20 && state.phase === 'fighting'; i++) {
    stepMatch(state, [createEmptyInput(), createEmptyInput()], 0.016);
  }

  assert.equal(state.phase, 'revive_pending', 'P1 KO should pause into revive_pending');
  assert.equal(state.p2RoundsWon, 0, 'P2 should not be awarded the round yet');

  // Stepping while revive_pending should stay paused
  stepMatch(state, [createEmptyInput(), createEmptyInput()], 0.1);
  assert.equal(state.phase, 'revive_pending');

  // Apply revive
  const revived = applyPlayerRevive(state);
  assert.equal(revived, true);
  assert.equal(state.phase, 'fighting');
  assert.equal(state.p1ReviveUsed, true);
  assert.equal(state.fighters[0].hp, Math.ceil(state.fighters[0].maxHp * 0.5));
  assert.equal(state.fighters[0].shakti, 100);
  assert.equal(state.fighters[0].invulnTimer, 2.0);

  // Expire invulnerability and drop P1 to 1 HP again -> second KO must NOT prompt revive again!
  state.fighters[0].invulnTimer = 0;
  state.fighters[0].hp = 1;
  state.fighters[0].x = -0.6;
  state.fighters[1].x = 0.6;
  state.fighters[1].action = 'idle';
  state.fighters[1].actionTimer = 0;
  state.fighters[1].actionDuration = 0;

  const p2PunchAgain = createEmptyInput();
  p2PunchAgain.punch = true;
  stepMatch(state, [createEmptyInput(), p2PunchAgain], 0.016);
  for (let i = 0; i < 20 && state.phase === 'fighting'; i++) {
    stepMatch(state, [createEmptyInput(), createEmptyInput()], 0.016);
  }

  assert.equal(state.phase, 'ko_freeze', 'Second KO in same match must proceed straight to ko_freeze');
  assert.equal(state.p2RoundsWon, 1);
});

test('declinePlayerRevive immediately resolves normal KO and awards P2 the round', () => {
  const state = createMatchState('sheru', 'billa', true);
  state.p1ReviveEligible = true;
  state.phase = 'revive_pending';
  state.fighters[0].hp = 0;

  declinePlayerRevive(state);
  assert.equal(state.phase, 'ko_freeze');
  assert.equal(state.p1ReviveUsed, true);
  assert.equal(state.p2RoundsWon, 1);
  assert.equal(state.roundWinnerSlot, 1);
});

test('1-Match Power Boosters compute exact costs and Power Fists deals +20% punch/kick damage', () => {
  const empty = createEmptyBoosters();
  assert.equal(getBoosterCoinCost(empty), 0);
  assert.equal(
    getBoosterCoinCost({ instantSuper: true, powerFists: false }),
    INSTANT_SUPER_BOOSTER_COST,
  );
  assert.equal(
    getBoosterCoinCost({ instantSuper: false, powerFists: true }),
    POWER_FISTS_BOOSTER_COST,
  );
  assert.equal(
    getBoosterCoinCost({ instantSuper: true, powerFists: true }),
    INSTANT_SUPER_BOOSTER_COST + POWER_FISTS_BOOSTER_COST,
  );
  assert.equal(
    getBoosterCoinCost({ instantSuper: true, powerFists: true, instantSuperFree: true }),
    POWER_FISTS_BOOSTER_COST,
  );

  // Compare P1 punch damage with 1.0x vs 1.2x Power Fists multiplier
  const baseMatch = createMatchState('sheru', 'billa', true);
  const boostedMatch = createMatchState('sheru', 'billa', true);
  boostedMatch.p1PunchKickMultiplier = POWER_FISTS_DAMAGE_MULTIPLIER;

  for (const m of [baseMatch, boostedMatch]) {
    m.fighters[0].x = -0.6;
    m.fighters[1].x = 0.6;
    const punchIn = createEmptyInput();
    punchIn.punch = true;
    stepMatch(m, [punchIn, createEmptyInput()], 0.016);
    for (let i = 0; i < 15; i++) {
      stepMatch(m, [createEmptyInput(), createEmptyInput()], 0.016);
    }
  }

  const baseDmg = baseMatch.fighters[1].maxHp - baseMatch.fighters[1].hp;
  const boostedDmg = boostedMatch.fighters[1].maxHp - boostedMatch.fighters[1].hp;
  assert.ok(baseDmg > 0, 'Base punch must deal damage');
  assert.equal(boostedDmg, Math.round(baseDmg * POWER_FISTS_DAMAGE_MULTIPLIER));
});

test('3-Match Visual Auras deduct 1,500 coins, persist in storage, and decrement after each completed match', () => {
  const storage = createMemoryStorage();
  const profile = { ...loadActivePlayerProfile(storage), coins: 3200 };
  let endgame = createDefaultEndgameState();

  // Buy Golden Lightning Aura
  const buy1 = purchaseAuraWithCoins(profile, endgame, 'golden_lightning', storage);
  assert.equal(buy1.ok, true);
  assert.equal(buy1.profile.coins, 3200 - AURA_COIN_COST);
  assert.equal(buy1.endgameState.auras.golden_lightning, AURA_MATCH_DURATION);
  assert.deepEqual(getActiveAuraFlags(buy1.endgameState), {
    goldenLightning: true,
    firePunch: false,
  });

  // Buy Fire Punch Trail too
  const buy2 = purchaseAuraWithCoins(buy1.profile, buy1.endgameState, 'fire_punch', storage);
  assert.equal(buy2.ok, true);
  assert.equal(buy2.profile.coins, 3200 - AURA_COIN_COST * 2);
  assert.deepEqual(getActiveAuraFlags(buy2.endgameState), {
    goldenLightning: true,
    firePunch: true,
  });

  // Insufficient coins for another purchase (200 < 1500)
  const buy3 = purchaseAuraWithCoins(buy2.profile, buy2.endgameState, 'fire_punch', storage);
  assert.equal(buy3.ok, false);
  assert.equal(buy3.profile.coins, 200);

  // Reload from storage and decrement across 3 matches
  endgame = loadEndgameState(storage);
  assert.equal(endgame.auras.golden_lightning, 3);
  assert.equal(endgame.auras.fire_punch, 3);

  endgame = decrementActiveAurasAfterMatch(endgame, storage);
  assert.equal(endgame.auras.golden_lightning, 2);
  endgame = decrementActiveAurasAfterMatch(endgame, storage);
  assert.equal(endgame.auras.golden_lightning, 1);
  endgame = decrementActiveAurasAfterMatch(endgame, storage);
  assert.equal(endgame.auras.golden_lightning, 0);
  assert.equal(endgame.auras.fire_punch, 0);
  assert.deepEqual(getActiveAuraFlags(endgame), {
    goldenLightning: false,
    firePunch: false,
  });

  // KO Revive coin spend validation
  const reviveSpendFail = spendCoinsFromProfile(buy2.profile, KO_REVIVE_COIN_COST, storage);
  assert.equal(reviveSpendFail.ok, false);
  const richProfile = { ...buy2.profile, coins: 1250 };
  const reviveSpendOk = spendCoinsFromProfile(richProfile, KO_REVIVE_COIN_COST, storage);
  assert.equal(reviveSpendOk.ok, true);
  assert.equal(reviveSpendOk.profile.coins, 250);
});

test('Endless Survival Mode recovers 30% HP, escalates bonus coins & difficulty, avoids repeats, and persists Best Streak', () => {
  const storage = createMemoryStorage();
  assert.equal(computeEndlessRecoveryHp(40, 155), 40 + Math.ceil(155 * 0.3));
  assert.equal(computeEndlessRecoveryHp(140, 155), 155, 'Recovery caps cleanly at maxHp');

  assert.equal(computeEndlessKoCoins(1), 60);
  assert.equal(computeEndlessKoCoins(2), 80);
  assert.equal(computeEndlessKoCoins(5), 140);

  assert.equal(computeEndlessDifficulty(0), 'easy');
  assert.equal(computeEndlessDifficulty(1), 'normal');
  assert.equal(computeEndlessDifficulty(3), 'hard');

  const bout1 = pickNextEndlessBout('sheru', 'billa', 0, () => 0.1);
  assert.notEqual(bout1.opponentId, 'sheru');
  assert.notEqual(bout1.opponentId, 'billa');
  assert.equal(bout1.opponentHpScale, 1);

  const bout5 = pickNextEndlessBout('sheru', bout1.opponentId, 5, () => 0.5);
  assert.notEqual(bout5.opponentId, 'sheru');
  assert.notEqual(bout5.opponentId, bout1.opponentId);
  assert.equal(bout5.difficulty, 'hard');
  assert.ok(bout5.opponentHpScale > 1);

  let state = createDefaultEndgameState();
  const r1 = recordEndlessBestStreak(state, 4, storage);
  assert.equal(r1.isNewBest, true);
  assert.equal(r1.endgameState.endlessBestStreak, 4);

  const r2 = recordEndlessBestStreak(r1.endgameState, 2, storage);
  assert.equal(r2.isNewBest, false);
  assert.equal(r2.endgameState.endlessBestStreak, 4);

  const reloaded = loadEndgameState(storage);
  assert.equal(reloaded.endlessBestStreak, 4);
});
