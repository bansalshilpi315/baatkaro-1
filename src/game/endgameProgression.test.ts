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
  canAffordEndlessEntry,
  chargeEndlessEntryFee,
  computeEndlessDifficulty,
  computeEndlessKoCoins,
  computeEndlessRecoveryHp,
  createDefaultEndgameState,
  createEmptyBoosters,
  decrementActiveAurasAfterMatch,
  ENDLESS_ENTRY_COIN_COST,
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
import {
  applyMatchOutcomeToProfile,
  formatCoins,
  loadActivePlayerProfile,
  MATCH_LOSS_COIN_REWARD,
  MATCH_WIN_COIN_REWARD,
  sanitizeCoinInt,
  type AccountStorage,
} from './playerAccount';
import {
  cgGameLoadingStart,
  cgGameLoadingStop,
  cgGameplayStart,
  cgGameplayStop,
  cgHappyTime,
  cgInit,
  cgIsPlatformMuted,
  cgRequestMidgameAd,
  cgRequestRewardedAd,
  isCrazyGamesSdkReady,
  resetCrazyGamesBridgeStateForTests,
} from '../utils/crazyGamesBridge';

function createMemoryStorage(): AccountStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('CrazyGames bridge enforces strict SDK v3 lifecycle: no fake rewards when absent, muteAudio override, and adStarted/adFinished/adError callbacks', async () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  try {
    resetCrazyGamesBridgeStateForTests();
    // When window.CrazyGames.SDK is absent, bridge never fakes ads or grants free rewards.
    (globalThis as { window?: unknown }).window = {};
    assert.equal(await cgInit(), 'disabled');
    assert.equal(isCrazyGamesSdkReady(), false);
    assert.doesNotThrow(() => {
      cgGameLoadingStart();
      cgGameLoadingStop();
      cgGameplayStart();
      cgGameplayStop();
      cgHappyTime();
    });

    let fakeRewardGranted = false;
    let unavailableError: string | undefined;
    const absentResult = await cgRequestRewardedAd(
      () => {
        fakeRewardGranted = true;
      },
      (reason) => {
        unavailableError = reason;
      },
    );
    assert.equal(absentResult, false);
    assert.equal(fakeRewardGranted, false);
    assert.equal(unavailableError, 'sdk-unavailable');

    let midgameCompleted = false;
    const midgameResult = await cgRequestMidgameAd(() => {
      midgameCompleted = true;
    });
    assert.equal(midgameResult, false);
    assert.equal(midgameCompleted, true);

    // Uninitialized SDK v3 (environment already set to 'local', getters throwing before init completes)
    resetCrazyGamesBridgeStateForTests();
    const flushedEvents: string[] = [];
    let initDone = false;
    let resolvePendingInit!: () => void;
    (globalThis as { window?: unknown }).window = {
      CrazyGames: {
        SDK: {
          environment: 'local',
          init: () =>
            new Promise<void>((res) => {
              resolvePendingInit = () => {
                initDone = true;
                res();
              };
            }),
          get game() {
            if (!initDone) throw new Error('CrazySDK is not initialized yet.');
            return {
              loadingStart: () => flushedEvents.push('loadingStart'),
              loadingStop: () => flushedEvents.push('loadingStop'),
              gameplayStart: () => flushedEvents.push('gameplayStart'),
              gameplayStop: () => flushedEvents.push('gameplayStop'),
            };
          },
          get data() {
            throw new Error('CrazySDK is not initialized yet.');
          },
          get user() {
            throw new Error('CrazySDK is not initialized yet.');
          },
        },
      },
    };
    const pendingInit = cgInit();
    assert.equal(isCrazyGamesSdkReady(), false, 'SDK must NOT be ready before init() resolves');
    assert.doesNotThrow(() => {
      assert.equal(cgIsPlatformMuted(), false);
      cgGameLoadingStart();
      cgGameLoadingStop();
      cgGameplayStart();
      cgHappyTime();
    });
    resolvePendingInit();
    await pendingInit;
    assert.deepEqual(flushedEvents, ['loadingStart', 'loadingStop', 'gameplayStart']);

    // When window.CrazyGames.SDK v3 is present, init, muteAudio, lifecycle & ad callbacks work strictly.
    resetCrazyGamesBridgeStateForTests();
    let called = false;
    const events: string[] = [];
    const callOrder: string[] = [];
    const listenerHolder: { fn: ((settings: { muteAudio?: boolean }) => void) | null } = {
      fn: null,
    };
    (globalThis as { window?: unknown }).window = {
      CrazyGames: {
        SDK: {
          environment: 'crazygames',
          init: async () => {
            events.push('init');
          },
          game: {
            settings: { muteAudio: true },
            addSettingsChangeListener: (fn: (settings: { muteAudio?: boolean }) => void) => {
              listenerHolder.fn = fn;
            },
            removeSettingsChangeListener: () => {
              listenerHolder.fn = null;
            },
            loadingStart: () => events.push('loadingStart'),
            loadingStop: () => events.push('loadingStop'),
            gameplayStart: () => events.push('gameplayStart'),
            gameplayStop: () => events.push('gameplayStop'),
            happytime: () => events.push('happytime'),
          },
          ad: {
            requestAd: (
              type: 'midgame' | 'rewarded',
              callbacks?: {
                adStarted?: () => void;
                adFinished?: () => void;
                adError?: (err?: unknown) => void;
              },
            ) => {
              events.push(`ad:${type}`);
              callOrder.push('requestAd');
              callbacks?.adStarted?.();
              callbacks?.adFinished?.();
            },
          },
        },
      },
    };
    assert.equal(await cgInit(), 'crazygames');
    assert.equal(isCrazyGamesSdkReady(), true);
    assert.equal(cgIsPlatformMuted(), true);
    listenerHolder.fn?.({ muteAudio: false });
    cgGameLoadingStart();
    cgGameLoadingStop();
    cgGameplayStart();
    cgGameplayStart(); // idempotent duplicate
    cgHappyTime();
    cgGameplayStop();
    assert.deepEqual(events, [
      'init',
      'loadingStart',
      'loadingStop',
      'gameplayStart',
      'happytime',
      'gameplayStop',
    ]);

    const resultGranted = await cgRequestRewardedAd(
      () => {
        called = true;
        callOrder.push('reward');
      },
      undefined,
      {
        onBeforeStart: () => callOrder.push('pause'),
        onAdStarted: () => callOrder.push('mute'),
        onComplete: () => callOrder.push('complete'),
      },
    );
    assert.equal(resultGranted, true);
    assert.equal(called, true);
    assert.deepEqual(callOrder, ['pause', 'requestAd', 'mute', 'complete', 'reward']);

    // When adError fires, onSuccess does NOT fire and onAdStarted does NOT fire
    resetCrazyGamesBridgeStateForTests();
    let deniedCalled = false;
    let errorMuted = false;
    (globalThis as { window?: unknown }).window = {
      CrazyGames: {
        SDK: {
          environment: 'crazygames',
          ad: {
            requestAd: (
              _type: 'midgame' | 'rewarded',
              callbacks?: { adError?: (err?: unknown) => void },
            ) => {
              callbacks?.adError?.({ code: 'adblock' });
            },
          },
        },
      },
    };
    const resultDenied = await cgRequestRewardedAd(
      () => {
        deniedCalled = true;
      },
      undefined,
      {
        onAdStarted: () => {
          errorMuted = true;
        },
      },
    );
    assert.equal(resultDenied, false);
    assert.equal(deniedCalled, false);
    assert.equal(errorMuted, false);
  } finally {
    resetCrazyGamesBridgeStateForTests();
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

test('Coin sanitization eliminates glitched strings like "33t"/NaN, keeps Sheru unlocked at 0 coins, and defaults boosters OFF', () => {
  assert.equal(sanitizeCoinInt('33t', 0), 0);
  assert.equal(sanitizeCoinInt('33t', 100), 100);
  assert.equal(sanitizeCoinInt(NaN, 0), 0);
  assert.equal(sanitizeCoinInt(-42, 0), 0);
  assert.equal(sanitizeCoinInt(Infinity, 0), 0);
  assert.equal(sanitizeCoinInt('125', 0), 125);
  assert.equal(sanitizeCoinInt(75.8, 0), 75);
  assert.equal(formatCoins('33t'), '0');
  assert.equal(formatCoins(NaN), '0');
  assert.equal(formatCoins(1500), '1,500');

  // Corrupt localStorage profile with "33t" coins & empty unlockedFighters recovers to clean integer with Sheru unlocked
  const storage = createMemoryStorage();
  storage.setItem(
    'desi_dangal_guest_progress_v1',
    JSON.stringify({
      coins: '33t',
      highestStage: 1,
      unlockedFighters: [],
      wins: 0,
      losses: 0,
      adWatchProgress: {},
    }),
  );
  const recovered = loadActivePlayerProfile(storage);
  assert.equal(recovered.coins, 100);
  assert.equal(Number.isInteger(recovered.coins), true);
  assert.ok(
    recovered.unlockedFighters.includes('sheru'),
    'Starter fighter Sheru Bhai must ALWAYS be unlocked even on corrupt storage',
  );

  // Explicit 0-coin profile with empty unlockedFighters keeps 0 coins and STILL unlocks Sheru
  storage.setItem(
    'desi_dangal_guest_progress_v1',
    JSON.stringify({
      coins: 0,
      highestStage: 1,
      unlockedFighters: [],
      wins: 0,
      losses: 0,
      adWatchProgress: {},
    }),
  );
  const zeroCoinsProfile = loadActivePlayerProfile(storage);
  assert.equal(zeroCoinsProfile.coins, 0);
  assert.ok(
    zeroCoinsProfile.unlockedFighters.includes('sheru'),
    'Starter fighter Sheru Bhai must ALWAYS be unlocked even at 0 coins',
  );

  // Boosters default OFF (false) so they never block starting a match
  const defaultBoosters = createEmptyBoosters();
  assert.equal(defaultBoosters.instantSuper, false);
  assert.equal(defaultBoosters.powerFists, false);
  assert.equal(getBoosterCoinCost(defaultBoosters), 0);
});

test('Normal Mode awards +75 Coins on win (+25 on loss) and Endless Mode enforces 100-Coin entry fee gate', () => {
  const storage = createMemoryStorage();
  assert.equal(MATCH_WIN_COIN_REWARD, 75);
  assert.equal(MATCH_LOSS_COIN_REWARD, 25);
  assert.equal(ENDLESS_ENTRY_COIN_COST, 100);

  // Start a fresh profile at 0 coins (e.g. after spending all coins)
  const brokeProfile = { ...loadActivePlayerProfile(storage), coins: 25, highestStage: 2 };

  // Endless gate blocks entry below 100 coins without deducting coins
  assert.equal(canAffordEndlessEntry(brokeProfile.coins), false);
  const blocked = chargeEndlessEntryFee(brokeProfile, storage);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.shortfall, 75);
  assert.equal(blocked.profile.coins, 25);

  // Winning a Normal Mode match awards +75 Coins (stage 1 replay, no stage-clear bonus) -> 25 + 75 = 100 Coins!
  const winRes = applyMatchOutcomeToProfile(brokeProfile, 'win', 1, storage);
  assert.equal(winRes.coinsEarned, 75);
  assert.equal(winRes.profile.coins, 100);

  // Losing a Normal Mode match still awards +25 Coins cleanly
  const lossRes = applyMatchOutcomeToProfile(brokeProfile, 'loss', 1, storage);
  assert.equal(lossRes.coinsEarned, 25);
  assert.equal(lossRes.profile.coins, 50);

  // Now with 100 Coins, Endless Mode entry succeeds and deducts exactly 100 Coins
  assert.equal(canAffordEndlessEntry(winRes.profile.coins), true);
  const entered = chargeEndlessEntryFee(winRes.profile, storage);
  assert.equal(entered.ok, true);
  assert.equal(entered.shortfall, 0);
  assert.equal(entered.profile.coins, 0);

  // Verify persistence in storage
  const persisted = loadActivePlayerProfile(storage);
  assert.equal(persisted.coins, 0);
});

