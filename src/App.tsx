import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AuraShopModal } from './components/AuraShopModal';
import { CharacterLoadingOverlay } from './components/CharacterLoadingOverlay';
import { CrazyGamesAdPlaceholderModal } from './components/CrazyGamesAdPlaceholderModal';
import { DeviceSelectScreen } from './components/DeviceSelectScreen';
import { EndlessGateModal } from './components/EndlessGateModal';
import { FightHud, type EndlessTransitionBanner } from './components/FightHud';
import { FightTutorialOverlay } from './components/FightTutorialOverlay';
import { AboutModal, HowToPlayModal } from './components/InfoModals';
import { PauseModal } from './components/PauseModal';
import { PortraitGuard } from './components/PortraitGuard';
import { ReviveModal } from './components/ReviveModal';
import { SatireNoticeModal } from './components/SatireNoticeModal';
import { SelectScreen } from './components/SelectScreen';
import { SettingsModal } from './components/SettingsModal';
import { SuperPreviewBar } from './components/SuperPreviewBar';
import { TitleScreen } from './components/TitleScreen';
import type { RewardedAdFighterResult } from './components/UnlockFighterModal';
import { VictoryScreen } from './components/VictoryScreen';
import { audioEngine } from './game/audio';
import {
  loadCareerStats,
  recordMatchCareerStats,
  type CareerStats,
} from './game/careerStats';
import {
  formatCharacterLoadingLabel,
  formatEndlessChallengerLoadingLabel,
  loadCharacterAssets,
  needsCharacterLoadingOverlay,
} from './game/characterAssetCache';
import { FIGHTER_CONFIGS, STAGE_LIST } from './game/characters';
import {
  clearDeviceMode,
  detectDeviceMode,
  getDeviceLabel,
  loadTutorialDone,
  resolveActiveDeviceMode,
  saveDeviceMode,
  saveTutorialDone,
  type DeviceMode,
  type DeviceModeSource,
} from './game/deviceMode';
import {
  canAffordEndlessEntry,
  chargeEndlessEntryFee,
  computeEndlessKoCoins,
  computeEndlessRecoveryHp,
  createEmptyBoosters,
  decrementActiveAurasAfterMatch,
  ENDLESS_ENTRY_COIN_COST,
  getActiveAuraFlags,
  getBoosterCoinCost,
  KO_REVIVE_COIN_COST,
  loadEndgameState,
  pickNextEndlessBout,
  POWER_FISTS_DAMAGE_MULTIPLIER,
  purchaseAuraWithCoins,
  recordEndlessBestStreak,
  spendCoinsFromProfile,
  type AuraId,
  type EndgameState,
  type GameMode,
  type MatchBoosters,
} from './game/endgameProgression';
import { DesiShowdownEngine } from './game/engine';
import {
  advanceTutorialState,
  createInitialTutorialState,
  getTutorialStepCopy,
  type TutorialState,
  type TutorialTelemetrySignal,
} from './game/tutorialState';
import {
  applyMatchOutcomeToProfile,
  FREE_COINS_AD_REWARD,
  getFighterAdProgress,
  grantRewardedCoins,
  loadActivePlayerProfile,
  recordRewardedAdWatch,
  sanitizeCoinInt,
  unlockFighterWithCoins,
  unlockStageWithCoins,
  type PlayerProfile,
} from './game/playerAccount';
import {
  cgGameLoadingStart,
  cgGameLoadingStop,
  cgGameplayStart,
  cgGameplayStop,
  cgHappyTime,
  cgRequestRewardedAd,
  getPlaceholderAdState,
  subscribePlaceholderAdState,
  type PlaceholderAdState,
} from './utils/crazyGamesBridge';
import {
  FriendRoomManager,
  type FriendRoomStateSnapshot,
} from './game/friendRoomPeer';
import type { FriendRoomPacket, OnlineRole } from './game/friendRoomProtocol';
import type {
  Difficulty,
  FighterId,
  FloatingCallout,
  GameScreen,
  GraphicsQuality,
  HudSnapshot,
  MatchResultSnapshot,
  StageId,
} from './game/types';
import { isFormFieldTarget } from './utils/formTarget';
import { tryAutoMobileFullscreen, useFullscreen } from './utils/fullscreen';
import {
  loadAudioPrefs,
  loadSelectionPrefs,
  saveAudioPrefs,
  saveSelectionPrefs,
} from './utils/safeStorage';
import { useTvSpatialNav } from './utils/tvRemoteNav';

const INITIAL_HUD: HudSnapshot = {
  p1Hp: 155,
  p1MaxHp: 155,
  p1Shakti: 0,
  p1SpecialCd: 0,
  p1SpecialMaxCd: 3.5,
  p1Combo: 0,
  p2Hp: 150,
  p2MaxHp: 150,
  p2Shakti: 0,
  p2SpecialCd: 0,
  p2SpecialMaxCd: 3.5,
  p2Combo: 0,
  roundNumber: 1,
  p1RoundsWon: 0,
  p2RoundsWon: 0,
  roundTime: 60,
  phase: 'intro',
  isSuperCinematic: false,
  bannerText: null,
  bannerTone: 'round',
  superBanner: null,
  moveCallout: null,
  speechBubbles: [],
  canSkipIntro: false,
};

const INITIAL_FRIEND_ROOM: FriendRoomStateSnapshot = {
  role: 'offline',
  status: 'idle',
  roomCode: '',
  statusMessage: '',
  errorMessage: null,
};

function isAutostartRequested(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function isAutostartIntroRequested(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('intro') === '1';
}

function getNumericQueryParam(key: string): number | undefined {
  if (typeof window === 'undefined') return undefined;
  const raw = new URLSearchParams(window.location.search).get(key);
  if (raw === null || raw === '') return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
}

function getInitialShaktiParam(): number {
  const raw = getNumericQueryParam('shakti');
  return raw !== undefined ? Math.max(0, Math.min(100, raw)) : 0;
}

function getFighterQueryParam(key: string, fallback: FighterId): FighterId {
  if (typeof window === 'undefined') return fallback;
  const raw = new URLSearchParams(window.location.search).get(key);
  if (
    raw === 'sheru' ||
    raw === 'billa' ||
    raw === 'utkarsh' ||
    raw === 'neta' ||
    raw === 'anda' ||
    raw === 'mausi' ||
    raw === 'father' ||
    raw === 'samyak' ||
    raw === 'adi' ||
    raw === 'krish'
  ) {
    return raw;
  }
  return fallback;
}

function getStageQueryParam(fallback: StageId): StageId {
  if (typeof window === 'undefined') return fallback;
  const raw = new URLSearchParams(window.location.search).get('stage');
  if (
    raw === 'mohalla' ||
    raw === 'school' ||
    raw === 'studio' ||
    raw === 'shaadi' ||
    raw === 'railway' ||
    raw === 'assembly'
  ) {
    return raw;
  }
  return fallback;
}

export default function App() {
  const autostart = isAutostartRequested();
  const [initialBootData] = useState(() => {
    const savedSelection = loadSelectionPrefs();
    const initialProfile = loadActivePlayerProfile();
    const initialAudioPrefs = loadAudioPrefs();
    const safeSavedP1: FighterId =
      savedSelection.p1Id === 'sheru' ||
      initialProfile.unlockedFighters.includes(savedSelection.p1Id)
        ? savedSelection.p1Id
        : 'sheru';
    const savedStageIdx = STAGE_LIST.findIndex((s) => s.id === savedSelection.stageId);
    const safeSavedStage: StageId =
      savedStageIdx >= 0 && savedStageIdx + 1 <= initialProfile.highestStage
        ? savedSelection.stageId
        : 'mohalla';
    return {
      initialProfile,
      initialAudioPrefs,
      initialP1: autostart ? getFighterQueryParam('p1', 'sheru') : safeSavedP1,
      initialP2: autostart ? getFighterQueryParam('p2', 'billa') : savedSelection.p2Id,
      initialStage: autostart ? getStageQueryParam('mohalla') : safeSavedStage,
      initialDifficulty: (autostart ? 'normal' : savedSelection.difficulty) as Difficulty,
    };
  });

  const [screen, setScreen] = useState<GameScreen>(autostart ? 'playing' : 'title');
  const [p1Id, setP1Id] = useState<FighterId>(initialBootData.initialP1);
  const [p2Id, setP2Id] = useState<FighterId>(initialBootData.initialP2);
  const [stageId, setStageId] = useState<StageId>(initialBootData.initialStage);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialBootData.initialDifficulty);
  const [globalMuted, setGlobalMuted] = useState(initialBootData.initialAudioPrefs.globalMuted);
  const [muted, setMuted] = useState(initialBootData.initialAudioPrefs.sfxMuted);
  const [musicMuted, setMusicMuted] = useState(initialBootData.initialAudioPrefs.musicMuted);
  const [autoPaused, setAutoPaused] = useState(false);
  const [graphics, setGraphics] = useState<GraphicsQuality>('high');
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [satireNoticeOpen, setSatireNoticeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [friendRoomState, setFriendRoomState] =
    useState<FriendRoomStateSnapshot>(INITIAL_FRIEND_ROOM);
  const [disconnectNotice, setDisconnectNotice] = useState<string | null>(null);
  const [previewFighterId, setPreviewFighterId] = useState<FighterId>(initialBootData.initialP1);
  const [previewSuperPlaying, setPreviewSuperPlaying] = useState(false);
  const [freeCoinsAdBusy, setFreeCoinsAdBusy] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>('normal');
  const [endgameState, setEndgameState] = useState<EndgameState>(() => loadEndgameState());
  const [boosters, setBoosters] = useState<MatchBoosters>(() => createEmptyBoosters());
  const [activeMatchPowerFists, setActiveMatchPowerFists] = useState(false);
  const [boosterAdBusy, setBoosterAdBusy] = useState(false);
  const [auraShopOpen, setAuraShopOpen] = useState(false);
  const [endlessGateOpen, setEndlessGateOpen] = useState(false);
  const [revivePromptOpen, setRevivePromptOpen] = useState(false);
  const [reviveAdBusy, setReviveAdBusy] = useState(false);
  const [endlessTransitionBanner, setEndlessTransitionBanner] =
    useState<EndlessTransitionBanner | null>(null);
  const [isNewEndlessBest, setIsNewEndlessBest] = useState(false);
  const [characterLoading, setCharacterLoading] = useState<{
    label: string;
    percent: number;
  } | null>(null);
  const [placeholderAd, setPlaceholderAd] = useState<PlaceholderAdState>(() =>
    getPlaceholderAdState(),
  );
  const charLoadSeqRef = useRef(0);
  const [adToast, setAdToast] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const adToastTimerRef = useRef<number | null>(null);
  const endlessTransitionTimerRef = useRef<number | null>(null);
  const {
    isFullscreen,
    isSupported: fullscreenSupported,
    toggleFullscreen,
  } = useFullscreen();

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [callouts, setCallouts] = useState<FloatingCallout[]>([]);
  const [matchResult, setMatchResult] = useState<MatchResultSnapshot | null>(null);
  const [careerStats, setCareerStats] = useState<CareerStats>(() => loadCareerStats());
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(
    () => initialBootData.initialProfile,
  );
  const [initialDeviceResolution] = useState(() => resolveActiveDeviceMode());
  const [deviceMode, setDeviceMode] = useState<DeviceMode>(initialDeviceResolution.mode);
  const [deviceSource, setDeviceSource] = useState<DeviceModeSource>(
    initialDeviceResolution.source,
  );
  const [deviceSelectReturnScreen, setDeviceSelectReturnScreen] = useState<GameScreen | null>(null);
  const [tutorialDone, setTutorialDone] = useState<boolean>(() => loadTutorialDone());
  const [tutorialState, setTutorialState] = useState<TutorialState>(() =>
    createInitialTutorialState(false),
  );
  const [tutorialCompleteToast, setTutorialCompleteToast] = useState(false);
  const tutorialToastTimerRef = useRef<number | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DesiShowdownEngine | null>(null);
  const friendRoomRef = useRef<FriendRoomManager | null>(null);
  const screenRef = useRef<GameScreen>(screen);
  const globalMutedRef = useRef(globalMuted);
  const mutedRef = useRef(muted);
  const musicMutedRef = useRef(musicMuted);
  const p1IdRef = useRef(p1Id);
  const p2IdRef = useRef(p2Id);
  const stageIdRef = useRef(stageId);
  const difficultyRef = useRef(difficulty);
  const onlineRoleRef = useRef<OnlineRole>('offline');
  const playerProfileRef = useRef<PlayerProfile>(playerProfile);
  const deviceModeRef = useRef<DeviceMode>(deviceMode);
  const tutorialDoneRef = useRef<boolean>(tutorialDone);
  const tutorialStateRef = useRef<TutorialState>(tutorialState);
  const gameModeRef = useRef<GameMode>(gameMode);
  const endgameStateRef = useRef<EndgameState>(endgameState);
  const boostersRef = useRef<MatchBoosters>(boosters);
  const revivePromptOpenRef = useRef<boolean>(revivePromptOpen);
  const placeholderAdActiveRef = useRef<boolean>(placeholderAd.active);
  const endlessRunRef = useRef({
    streak: 0,
    coinsEarned: 0,
    isNewBest: false,
    reviveUsed: false,
    powerFistsMultiplier: 1,
  });

  const activeOnlineRole: OnlineRole =
    friendRoomState.status === 'connected' ? friendRoomState.role : 'offline';

  screenRef.current = screen;
  globalMutedRef.current = globalMuted;
  mutedRef.current = muted;
  musicMutedRef.current = musicMuted;
  p1IdRef.current = p1Id;
  p2IdRef.current = p2Id;
  stageIdRef.current = stageId;
  difficultyRef.current = difficulty;
  onlineRoleRef.current = activeOnlineRole;
  playerProfileRef.current = playerProfile;
  deviceModeRef.current = deviceMode;
  tutorialDoneRef.current = tutorialDone;
  tutorialStateRef.current = tutorialState;
  gameModeRef.current = gameMode;
  endgameStateRef.current = endgameState;
  boostersRef.current = boosters;
  revivePromptOpenRef.current = revivePromptOpen;
  placeholderAdActiveRef.current = placeholderAd.active;

  const portraitBlockedRef = useRef(false);

  // Apply persisted audio mute preferences immediately on boot & fade out instant HTML splash once Main Menu mounts
  useEffect(() => {
    const prefs = initialBootData.initialAudioPrefs;
    cgGameLoadingStart();
    audioEngine.setBootReady(true);
    audioEngine.setMuted(prefs.sfxMuted);
    audioEngine.setMusicMuted(prefs.musicMuted);
    audioEngine.setGlobalMuted(prefs.globalMuted, false);
    if (!isAutostartRequested() && !portraitBlockedRef.current) {
      audioEngine.tryAutoStartMusic();
    }

    let removeTimer = 0;
    const rafId = window.requestAnimationFrame(() => {
      cgGameLoadingStop();
      const splash = document.getElementById('initial-splash');
      if (splash) {
        splash.style.opacity = '0';
        splash.style.pointerEvents = 'none';
        removeTimer = window.setTimeout(() => {
          splash.remove();
        }, 260);
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (removeTimer) {
        window.clearTimeout(removeTimer);
      }
    };
  }, [initialBootData]);

  // Persist selected fighter, opponent, stage, and difficulty via localStorage SaveStore
  useEffect(() => {
    saveSelectionPrefs({ p1Id, p2Id, stageId, difficulty });
  }, [p1Id, p2Id, stageId, difficulty]);

  // Sync active 3-match visual auras directly to the 3D engine
  useEffect(() => {
    engineRef.current?.setP1VisualAuras(getActiveAuraFlags(endgameState));
  }, [endgameState]);

  // Subscribe to 5-second CrazyGames Ad Placeholder state when SDK is not yet injected
  useEffect(() => {
    return subscribePlaceholderAdState(setPlaceholderAd);
  }, []);

  // Cleanup toast & endless transition timers on unmount
  useEffect(() => {
    return () => {
      if (adToastTimerRef.current !== null) {
        window.clearTimeout(adToastTimerRef.current);
      }
      if (tutorialToastTimerRef.current !== null) {
        window.clearTimeout(tutorialToastTimerRef.current);
      }
      if (endlessTransitionTimerRef.current !== null) {
        window.clearTimeout(endlessTransitionTimerRef.current);
      }
    };
  }, []);

  // Mirror game state & active device mode to document.body.dataset + sync CrazyGames gameplayStart/Stop
  useEffect(() => {
    const mapped =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused'
          ? 'paused'
          : screen === 'victory'
            ? 'gameover'
            : 'title';
    document.body.dataset.state = mapped;
    document.body.dataset.screen = screen;
    document.body.dataset.device = deviceMode;
    document.body.dataset.deviceSource = deviceSource;

    if (screen === 'playing') {
      cgGameplayStart();
    } else {
      cgGameplayStop();
    }
  }, [screen, deviceMode, deviceSource]);

  /**
   * Ensures requested character(s) have their `.glb` head, face texture, and super audio
   * downloaded & cached before applying selection or starting a match.
   * - Already cached or procedural fighters run synchronously (0ms, zero overlay).
   * - Uncached GLB fighters show the sleek darkened blurred CharacterLoadingOverlay once.
   */
  const ensureFightersLoaded = useCallback(
    (ids: FighterId[], onReady: () => void) => {
      const seq = ++charLoadSeqRef.current;
      if (!needsCharacterLoadingOverlay(ids)) {
        setCharacterLoading(null);
        void loadCharacterAssets(ids);
        onReady();
        return;
      }

      setCharacterLoading({
        label: formatCharacterLoadingLabel(ids),
        percent: 10,
      });
      void loadCharacterAssets(ids, (info) => {
        if (charLoadSeqRef.current !== seq) return;
        setCharacterLoading({
          label: info.label,
          percent: info.percent,
        });
      }).then(() => {
        if (charLoadSeqRef.current !== seq) return;
        setCharacterLoading(null);
        onReady();
      });
    },
    [],
  );

  // Mount Three.js engine ONCE inside isolated sibling container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new DesiShowdownEngine(container, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onCallout: (callout) => {
        setCallouts((prev) => [...prev.slice(-5), callout]);
        window.setTimeout(() => {
          setCallouts((prev) => prev.filter((c) => c.id !== callout.id));
        }, callout.isSignature ? 1250 : 720);
      },
      onClearCallouts: () => setCallouts([]),
      onHeadline: () => {},
      onMatchFinish: (result) => {
        if (endlessTransitionTimerRef.current !== null) {
          window.clearTimeout(endlessTransitionTimerRef.current);
          endlessTransitionTimerRef.current = null;
        }
        setEndlessTransitionBanner(null);
        setRevivePromptOpen(false);
        setReviveAdBusy(false);

        const localPerspectiveOutcome: 0 | 1 | 'draw' =
          result.winnerSlot === 'draw'
            ? 'draw'
            : onlineRoleRef.current === 'guest'
              ? result.winnerSlot === 1
                ? 0
                : 1
              : result.winnerSlot;
        const updatedStats = recordMatchCareerStats(localPerspectiveOutcome);
        setCareerStats(updatedStats);

        const accountOutcome: 'win' | 'loss' | 'draw' =
          localPerspectiveOutcome === 'draw'
            ? 'draw'
            : localPerspectiveOutcome === 0
              ? 'win'
              : 'loss';

        let normalCoinsEarned = 0;
        let stageClearBonusCoins = 0;
        if (!result.isEndlessMode) {
          const stageNumber = Math.max(
            1,
            STAGE_LIST.findIndex((s) => s.id === stageIdRef.current) + 1,
          );
          const progression = applyMatchOutcomeToProfile(
            playerProfileRef.current,
            accountOutcome,
            stageNumber,
          );
          playerProfileRef.current = progression.profile;
          setPlayerProfile(progression.profile);
          normalCoinsEarned = sanitizeCoinInt(progression.coinsEarned, 0);
          stageClearBonusCoins = progression.unlockedNextStage ? 50 : 0;
          if (normalCoinsEarned > 0 || stageClearBonusCoins > 0) {
            audioEngine.playCoinChime();
          }
        }

        if (accountOutcome === 'win') {
          cgHappyTime();
        }

        // Decrement active 3-match visual auras by 1 after each completed fight & reset 1-match boosters
        const nextEndgame = decrementActiveAurasAfterMatch(endgameStateRef.current);
        endgameStateRef.current = nextEndgame;
        setEndgameState(nextEndgame);
        setBoosters(createEmptyBoosters());
        setActiveMatchPowerFists(false);

        const finalResult: MatchResultSnapshot = result.isEndlessMode
          ? {
              ...result,
              endlessStreak: endlessRunRef.current.streak,
              endlessBestStreak: nextEndgame.endlessBestStreak,
              endlessCoinsEarned: endlessRunRef.current.coinsEarned,
            }
          : {
              ...result,
              normalCoinsEarned,
              stageClearBonusCoins,
            };

        setIsNewEndlessBest(Boolean(result.isEndlessMode && endlessRunRef.current.isNewBest));
        setMatchResult(finalResult);
        setScreen('victory');
      },
      onComboMilestone: (combo) => {
        if (combo >= 5) {
          cgHappyTime();
        }
      },
      onRevivePrompt: () => {
        setRevivePromptOpen(true);
      },
      onEndlessBoutWin: ({ remainingHp, maxHp, remainingShakti, defeatedId }) => {
        const nextStreak = endlessRunRef.current.streak + 1;
        endlessRunRef.current.streak = nextStreak;

        const koCoins = computeEndlessKoCoins(nextStreak);
        endlessRunRef.current.coinsEarned += koCoins;
        const coinRes = grantRewardedCoins(playerProfileRef.current, koCoins);
        playerProfileRef.current = coinRes.profile;
        setPlayerProfile(coinRes.profile);
        audioEngine.playCoinChime();

        const streakRes = recordEndlessBestStreak(endgameStateRef.current, nextStreak);
        endgameStateRef.current = streakRes.endgameState;
        setEndgameState(streakRes.endgameState);
        if (streakRes.isNewBest) {
          endlessRunRef.current.isNewBest = true;
          cgHappyTime();
        }

        const nextBout = pickNextEndlessBout(p1IdRef.current, defeatedId, nextStreak);
        const recoveredHp = computeEndlessRecoveryHp(remainingHp, maxHp);
        const nextOppName = FIGHTER_CONFIGS[nextBout.opponentId].name;
        const seq = ++charLoadSeqRef.current;

        const finishTransitionToNextBout = () => {
          if (charLoadSeqRef.current !== seq) return;
          setEndlessTransitionBanner(null);
          setCharacterLoading(null);
          if (screenRef.current !== 'playing') return;
          setP2Id(nextBout.opponentId);
          setStageId(nextBout.stageId);
          engineRef.current?.continueEndlessNextBout({
            opponentId: nextBout.opponentId,
            stageId: nextBout.stageId,
            difficulty: nextBout.difficulty,
            recoveredHp,
            carryShakti: remainingShakti,
            opponentHpScale: nextBout.opponentHpScale,
            endlessStreak: nextStreak,
            endlessBestStreak: endgameStateRef.current.endlessBestStreak,
            reviveEligible: !endlessRunRef.current.reviveUsed,
            p1PunchKickMultiplier: endlessRunRef.current.powerFistsMultiplier,
          });
        };

        if (endlessTransitionTimerRef.current !== null) {
          window.clearTimeout(endlessTransitionTimerRef.current);
          endlessTransitionTimerRef.current = null;
        }

        // If the next challenger's .glb model isn't cached yet, show the dedicated
        // CharacterLoadingOverlay right away so the player never feels a frozen screen.
        if (needsCharacterLoadingOverlay([nextBout.opponentId])) {
          const loadingLabel = formatEndlessChallengerLoadingLabel(nextBout.opponentId);
          setEndlessTransitionBanner(null);
          setCharacterLoading({
            label: loadingLabel,
            percent: 8,
          });
          void loadCharacterAssets(
            [nextBout.opponentId],
            (info) => {
              if (charLoadSeqRef.current !== seq) return;
              setCharacterLoading({
                label: info.label,
                percent: info.percent,
              });
            },
            { labelOverride: loadingLabel },
          ).then(() => {
            finishTransitionToNextBout();
          });
          return;
        }

        // Cached / procedural opponent: display quick KO transition banner cleanly
        const nextOppLoad = loadCharacterAssets([nextBout.opponentId]);
        setEndlessTransitionBanner({
          streak: nextStreak,
          coinsEarned: koCoins,
          nextOpponentName: nextOppName,
        });

        endlessTransitionTimerRef.current = window.setTimeout(() => {
          endlessTransitionTimerRef.current = null;
          void nextOppLoad.then(() => {
            finishTransitionToNextBout();
          });
        }, 1750);
      },
      onSuperPreviewStateChange: (isPlaying) => {
        setPreviewSuperPlaying(isPlaying);
      },
      onTutorialSignal: (signal: TutorialTelemetrySignal) => {
        const cur = tutorialStateRef.current;
        if (!cur.active || cur.step === 'complete') return;
        const next = advanceTutorialState(cur, signal);
        if (next === cur) return;
        tutorialStateRef.current = next;
        setTutorialState(next);
        engineRef.current?.setTutorialMode(next.active, next.step);
        if (!next.active && next.step === 'complete') {
          saveTutorialDone(true);
          tutorialDoneRef.current = true;
          setTutorialDone(true);
          audioEngine.playUnlockFanfare();
          setTutorialCompleteToast(true);
          if (tutorialToastTimerRef.current !== null) {
            window.clearTimeout(tutorialToastTimerRef.current);
          }
          tutorialToastTimerRef.current = window.setTimeout(() => {
            setTutorialCompleteToast(false);
            tutorialToastTimerRef.current = null;
          }, 2400);
        } else if (next.step !== cur.step) {
          audioEngine.playUiClick();
        }
      },
      deferAssetPreload: !isAutostartRequested(),
    });
    engineRef.current = engine;
    engine.setP1VisualAuras(getActiveAuraFlags(endgameStateRef.current));

    if (isAutostartRequested()) {
      const p1RoundsWon = getNumericQueryParam('p1rounds');
      const p2RoundsWon = getNumericQueryParam('p2rounds');
      const p1Hp = getNumericQueryParam('p1hp');
      const p2Hp = getNumericQueryParam('p2hp');
      const skipIntro = !isAutostartIntroRequested();
      const startP1 = getFighterQueryParam('p1', 'sheru');
      const startP2 = getFighterQueryParam('p2', 'billa');
      const startStage = getStageQueryParam('mohalla');
      const enableReviveParam =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('revive') === '1';
      void loadCharacterAssets([startP1, startP2]);
      engine.startMatch(
        startP1,
        startP2,
        startStage,
        'normal',
        skipIntro,
        getInitialShaktiParam(),
        {
          p1RoundsWon,
          p2RoundsWon,
          p1Hp,
          p2Hp,
        },
        undefined,
        enableReviveParam ? { enableRevive: true } : undefined,
      );
    }

    return () => {
      audioEngine.stopSuperAudio();
      audioEngine.stopDahiKoAudio();
      audioEngine.stopMusic();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Initialize PeerJS Friend Room Manager once
  useEffect(() => {
    const startSyncedHostMatch = () => {
      const curP1 = p1IdRef.current;
      const curP2 = p2IdRef.current;
      const curStage = stageIdRef.current;
      const seed = Math.floor(Math.random() * 1000000);
      setHowToPlayOpen(false);
      setAboutOpen(false);
      setSettingsOpen(false);
      setMatchResult(null);
      setCallouts([]);
      friendRoomRef.current?.send({
        type: 'START_MATCH',
        p1Id: curP1,
        p2Id: curP2,
        stageId: curStage,
        seed,
      });
      engineRef.current?.startMatch(
        curP1,
        curP2,
        curStage,
        'normal',
        false,
        0,
        undefined,
        seed,
      );
      setScreen('playing');
    };

    const manager = new FriendRoomManager({
      onStateChange: (snapshot) => {
        setFriendRoomState(snapshot);
      },
      onPeerConnected: (role) => {
        setDisconnectNotice(null);
        engineRef.current?.setOnlineMode(role, (pkt) => {
          manager.send(pkt);
        });
        if (role === 'host') {
          manager.send({
            type: 'LOBBY_STATE',
            p1Id: p1IdRef.current,
            p2Id: p2IdRef.current,
            stageId: stageIdRef.current,
          });
        }
      },
      onPacket: (pkt: FriendRoomPacket) => {
        if (pkt.type === 'LOBBY_STATE') {
          setP1Id(pkt.p1Id);
          setP2Id(pkt.p2Id);
          setStageId(pkt.stageId);
          engineRef.current?.setPreviewSelection(
            pkt.p1Id,
            pkt.p2Id,
            pkt.stageId,
            difficultyRef.current,
          );
          return;
        }
        if (pkt.type === 'GUEST_SELECT') {
          setP2Id(pkt.p2Id);
          engineRef.current?.setPreviewSelection(
            p1IdRef.current,
            pkt.p2Id,
            stageIdRef.current,
            difficultyRef.current,
          );
          return;
        }
        if (pkt.type === 'START_MATCH') {
          audioEngine.unlock();
          setP1Id(pkt.p1Id);
          setP2Id(pkt.p2Id);
          setStageId(pkt.stageId);
          setHowToPlayOpen(false);
          setAboutOpen(false);
          setSettingsOpen(false);
          setMatchResult(null);
          setCallouts([]);
          engineRef.current?.startMatch(
            pkt.p1Id,
            pkt.p2Id,
            pkt.stageId,
            'normal',
            false,
            0,
            undefined,
            pkt.seed,
          );
          setScreen('playing');
          return;
        }
        if (pkt.type === 'REMATCH_REQUEST') {
          if (onlineRoleRef.current === 'host') {
            startSyncedHostMatch();
          }
          return;
        }
        if (pkt.type === 'BACK_TO_SELECT') {
          audioEngine.stopSuperAudio();
          audioEngine.stopDahiKoAudio();
          if (!musicMutedRef.current) audioEngine.startMusic();
          setMatchResult(null);
          setCallouts([]);
          engineRef.current?.setScreen('select');
          engineRef.current?.setPreviewSelection(
            p1IdRef.current,
            p2IdRef.current,
            stageIdRef.current,
            difficultyRef.current,
          );
          setScreen('select');
          return;
        }
        engineRef.current?.receiveFriendPacket(pkt);
      },
      onPeerDisconnected: (reason) => {
        engineRef.current?.setOnlineMode('offline');
        audioEngine.stopSuperAudio();
        audioEngine.stopDahiKoAudio();
        setDisconnectNotice(reason || 'Your friend disconnected from the room.');
      },
    });

    friendRoomRef.current = manager;
    return () => {
      manager.dispose();
      friendRoomRef.current = null;
    };
  }, []);

  // Automatic Tab-Switch & Window-Blur Pause
  // Immediately pauses active combat + ALL playing audio on tab hide/minimize/blur,
  // and keeps the match safely paused behind the PAUSED overlay until the player clicks RESUME.
  useEffect(() => {
    const handleInactiveWindow = () => {
      audioEngine.pauseAllAudio();
      if (screenRef.current === 'playing') {
        setAutoPaused(true);
        engineRef.current?.setScreen('paused');
        setScreen('paused');
      }
    };

    const handleActiveWindow = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      // Never auto-unpause combat — wait for the player to click RESUME.
      if (screenRef.current === 'paused') return;
      const shouldResumeMusic =
        !globalMutedRef.current &&
        !musicMutedRef.current &&
        screenRef.current !== 'loading';
      audioEngine.resumeAllAudio(shouldResumeMusic);
    };

    const onVisibilityChange = () => {
      if (document.hidden || document.visibilityState === 'hidden') {
        handleInactiveWindow();
      } else {
        handleActiveWindow();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', handleInactiveWindow);
    window.addEventListener('focus', handleActiveWindow);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', handleInactiveWindow);
      window.removeEventListener('focus', handleActiveWindow);
    };
  }, []);

  // Global Esc / P pause, M global mute shortcuts, and Arrow/Space scroll prevention
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isFormFieldTarget(e.target)) {
        return;
      }
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      if (placeholderAdActiveRef.current) {
        return;
      }
      if (
        e.code === 'KeyP' ||
        (screenRef.current === 'playing' &&
          !revivePromptOpenRef.current &&
          (e.code === 'Escape' || e.code === 'Backspace' || e.key === 'GoBack' || e.keyCode === 461))
      ) {
        if (screenRef.current === 'playing' && !revivePromptOpenRef.current) {
          e.preventDefault();
          audioEngine.playUiClick();
          audioEngine.pauseAllAudio();
          setAutoPaused(false);
          engineRef.current?.setScreen('paused');
          setScreen('paused');
        } else if (screenRef.current === 'paused') {
          e.preventDefault();
          setAutoPaused(false);
          audioEngine.resumeAllAudio(!globalMutedRef.current && !musicMutedRef.current);
          audioEngine.playUiClick();
          engineRef.current?.setScreen('playing');
          setScreen('playing');
        }
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        const nextGlobalMuted = !globalMutedRef.current;
        globalMutedRef.current = nextGlobalMuted;
        setGlobalMuted(nextGlobalMuted);
        saveAudioPrefs({
          globalMuted: nextGlobalMuted,
          sfxMuted: mutedRef.current,
          musicMuted: musicMutedRef.current,
        });
        const allowMusic = screenRef.current !== 'paused' && screenRef.current !== 'notice' && screenRef.current !== 'loading';
        audioEngine.setGlobalMuted(nextGlobalMuted, allowMusic);
        if (!nextGlobalMuted) {
          audioEngine.playUiClick();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Unlock Web Audio, trigger mobile fullscreen (outside auth inputs), & start ./audio/bgm.mp3 on first post-boot landscape gesture
  useEffect(() => {
    const handleFirstGesture = (e: Event) => {
      if (isFormFieldTarget(e.target)) return;
      if (screenRef.current === 'loading' || portraitBlockedRef.current) return;
      audioEngine.unlock();
      if (screenRef.current !== 'device_select') {
        if (deviceModeRef.current === 'mobile') {
          void tryAutoMobileFullscreen();
        }
        window.removeEventListener('pointerdown', handleFirstGesture);
        window.removeEventListener('keydown', handleFirstGesture);
        window.removeEventListener('touchstart', handleFirstGesture);
      }
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
    };
  }, []);

  const handlePortraitBlockedChange = useCallback((blocked: boolean) => {
    portraitBlockedRef.current = blocked;
    audioEngine.setPortraitBlocked(blocked);
    if (
      !blocked &&
      deviceModeRef.current === 'mobile' &&
      screenRef.current !== 'loading' &&
      screenRef.current !== 'device_select'
    ) {
      void tryAutoMobileFullscreen();
    }
  }, []);

  const handleSelectDevice = useCallback(
    (mode: DeviceMode) => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      saveDeviceMode(mode);
      deviceModeRef.current = mode;
      setDeviceMode(mode);
      setDeviceSource('manual');

      if (mode === 'mobile' && !portraitBlockedRef.current) {
        void tryAutoMobileFullscreen();
      }

      const returnTo = deviceSelectReturnScreen ?? 'title';
      setDeviceSelectReturnScreen(null);
      engineRef.current?.setScreen(returnTo);
      setScreen(returnTo);
      setAdToast({ text: `Switched to ${getDeviceLabel(mode)}`, tone: 'success' });
      if (adToastTimerRef.current !== null) {
        window.clearTimeout(adToastTimerRef.current);
      }
      adToastTimerRef.current = window.setTimeout(() => {
        setAdToast(null);
        adToastTimerRef.current = null;
      }, 2400);
    },
    [deviceSelectReturnScreen],
  );

  const handleResetAutoDevice = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    clearDeviceMode();
    const detected = detectDeviceMode();
    deviceModeRef.current = detected;
    setDeviceMode(detected);
    setDeviceSource('auto');

    if (detected === 'mobile' && !portraitBlockedRef.current) {
      void tryAutoMobileFullscreen();
    }

    const returnTo = deviceSelectReturnScreen ?? 'title';
    setDeviceSelectReturnScreen(null);
    engineRef.current?.setScreen(returnTo);
    setScreen(returnTo);
    setAdToast({ text: `Auto-Detected: ${getDeviceLabel(detected)}`, tone: 'success' });
    if (adToastTimerRef.current !== null) {
      window.clearTimeout(adToastTimerRef.current);
    }
    adToastTimerRef.current = window.setTimeout(() => {
      setAdToast(null);
      adToastTimerRef.current = null;
    }, 2400);
  }, [deviceSelectReturnScreen]);

  const getSafeUnlockedFighter = useCallback((id: FighterId): FighterId => {
    if (id === 'sheru' || playerProfileRef.current.unlockedFighters.includes(id)) {
      return id;
    }
    return 'sheru';
  }, []);

  const getSafeUnlockedStage = useCallback((id: StageId): StageId => {
    const idx = STAGE_LIST.findIndex((s) => s.id === id);
    if (idx >= 0 && idx + 1 <= playerProfileRef.current.highestStage) {
      return id;
    }
    return 'mohalla';
  }, []);

  const handleOpenSelect = useCallback(
    (mode: GameMode = 'normal') => {
      if (deviceModeRef.current === 'mobile' && !portraitBlockedRef.current) {
        void tryAutoMobileFullscreen();
      }
      audioEngine.unlock();
      audioEngine.playUiClick();
      const safeP1 = getSafeUnlockedFighter(p1IdRef.current);
      const safeStage = getSafeUnlockedStage(stageIdRef.current);
      setP1Id(safeP1);
      p1IdRef.current = safeP1;
      setStageId(safeStage);
      stageIdRef.current = safeStage;
      setBoosters(createEmptyBoosters());
      gameModeRef.current = mode;
      setGameMode(mode);
      setEndlessGateOpen(false);
      setHowToPlayOpen(false);
      setAboutOpen(false);
      setSatireNoticeOpen(false);
      setSettingsOpen(false);
      setAuraShopOpen(false);
      ensureFightersLoaded([safeP1, p2IdRef.current], () => {
        engineRef.current?.setScreen('select');
        engineRef.current?.setPreviewSelection(safeP1, p2IdRef.current, safeStage, difficultyRef.current);
        setScreen('select');
      });
    },
    [ensureFightersLoaded, getSafeUnlockedFighter, getSafeUnlockedStage],
  );

  const handleOpenSelectNormal = useCallback(() => {
    handleOpenSelect('normal');
  }, [handleOpenSelect]);

  const handleChangeGameMode = useCallback(
    (mode: GameMode) => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      setBoosters(createEmptyBoosters());
      gameModeRef.current = mode;
      setGameMode(mode);
      if (mode === 'normal') {
        const safeP1 = getSafeUnlockedFighter(p1IdRef.current);
        const safeStage = getSafeUnlockedStage(stageIdRef.current);
        setP1Id(safeP1);
        p1IdRef.current = safeP1;
        setStageId(safeStage);
        stageIdRef.current = safeStage;
        engineRef.current?.setPreviewSelection(safeP1, p2IdRef.current, safeStage, difficultyRef.current);
      }
    },
    [getSafeUnlockedFighter, getSafeUnlockedStage],
  );

  const showAdToast = useCallback((text: string, tone: 'success' | 'error') => {
    setAdToast({ text, tone });
    if (adToastTimerRef.current !== null) {
      window.clearTimeout(adToastTimerRef.current);
    }
    adToastTimerRef.current = window.setTimeout(() => {
      setAdToast(null);
      adToastTimerRef.current = null;
    }, 3200);
  }, []);

  const pauseForAd = useCallback(() => {
    engineRef.current?.setAdPaused(true);
    audioEngine.pauseAllAudio();
  }, []);

  const restoreAfterAd = useCallback(() => {
    engineRef.current?.setAdPaused(false);
    const shouldResumeMusic =
      !globalMutedRef.current &&
      !musicMutedRef.current &&
      screenRef.current !== 'paused' &&
      screenRef.current !== 'loading';
    audioEngine.resumeAllAudio(shouldResumeMusic);
  }, []);

  const handleToggleBooster = useCallback((key: 'instantSuper' | 'powerFists') => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setBoosters((prev) => {
      if (prev[key]) {
        return {
          ...prev,
          [key]: false,
          ...(key === 'instantSuper' ? { instantSuperFree: false } : { powerFistsFree: false }),
        };
      }
      const next: MatchBoosters = { ...prev, [key]: true };
      const needed = getBoosterCoinCost(next);
      const availableCoins = sanitizeCoinInt(playerProfileRef.current.coins, 0);
      if (needed > availableCoins) {
        return prev;
      }
      return next;
    });
  }, []);

  const handleWatchBoosterAd = useCallback(
    async (key: 'instantSuper' | 'powerFists'): Promise<boolean> => {
      if (boosterAdBusy) return false;
      audioEngine.unlock();
      setBoosterAdBusy(true);
      const granted = await cgRequestRewardedAd(
        () => {
          setBoosters((prev) => ({
            ...prev,
            [key]: true,
            ...(key === 'instantSuper' ? { instantSuperFree: true } : { powerFistsFree: true }),
          }));
          audioEngine.playUnlockFanfare();
          showAdToast(
            key === 'instantSuper'
              ? 'Instant Super Booster Equipped (Free)!'
              : 'Power Fists (+20% DMG) Equipped (Free)!',
            'success',
          );
        },
        undefined,
        {
          onBeforeStart: pauseForAd,
          onComplete: restoreAfterAd,
        },
      );
      setBoosterAdBusy(false);
      return granted;
    },
    [boosterAdBusy, pauseForAd, restoreAfterAd, showAdToast],
  );

  const handleBuyAura = useCallback(
    (auraId: AuraId) => {
      audioEngine.unlock();
      const res = purchaseAuraWithCoins(playerProfileRef.current, endgameStateRef.current, auraId);
      if (!res.ok) {
        showAdToast(res.error ?? 'Not enough coins for this Aura.', 'error');
        return;
      }
      playerProfileRef.current = res.profile;
      setPlayerProfile(res.profile);
      endgameStateRef.current = res.endgameState;
      setEndgameState(res.endgameState);
      if (getBoosterCoinCost(boostersRef.current) > sanitizeCoinInt(res.profile.coins, 0)) {
        setBoosters(createEmptyBoosters());
      }
      audioEngine.playUnlockFanfare();
      showAdToast(
        auraId === 'golden_lightning'
          ? 'Golden Lightning Aura Equipped (+3 Matches)!'
          : 'Fire Punch Trail Equipped (+3 Matches)!',
        'success',
      );
    },
    [showAdToast],
  );

  const handleReviveWithCoins = useCallback(() => {
    audioEngine.unlock();
    const spend = spendCoinsFromProfile(playerProfileRef.current, KO_REVIVE_COIN_COST);
    if (!spend.ok) {
      showAdToast(spend.error ?? 'Not enough coins to revive.', 'error');
      return;
    }
    playerProfileRef.current = spend.profile;
    setPlayerProfile(spend.profile);
    endlessRunRef.current.reviveUsed = true;
    setRevivePromptOpen(false);
    engineRef.current?.triggerPlayerRevive();
  }, [showAdToast]);

  const handleReviveWithAd = useCallback(async () => {
    if (reviveAdBusy) return;
    audioEngine.unlock();
    setReviveAdBusy(true);
    const granted = await cgRequestRewardedAd(
      () => {
        endlessRunRef.current.reviveUsed = true;
        setRevivePromptOpen(false);
        engineRef.current?.triggerPlayerRevive();
      },
      undefined,
      {
        onBeforeStart: pauseForAd,
        onComplete: restoreAfterAd,
      },
    );
    setReviveAdBusy(false);
    if (!granted) {
      showAdToast('Ad could not be completed. Choose Coins or Give Up.', 'error');
    }
  }, [reviveAdBusy, pauseForAd, restoreAfterAd, showAdToast]);

  const handleReviveGiveUp = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    endlessRunRef.current.reviveUsed = true;
    setRevivePromptOpen(false);
    setReviveAdBusy(false);
    engineRef.current?.declinePlayerRevive();
  }, []);

  const handleUnlockFighter = useCallback((id: FighterId): boolean => {
    audioEngine.unlock();
    const res = unlockFighterWithCoins(playerProfileRef.current, id);
    if (res.ok) {
      audioEngine.playUnlockFanfare();
      playerProfileRef.current = res.profile;
      setPlayerProfile(res.profile);
      if (getBoosterCoinCost(boostersRef.current) > sanitizeCoinInt(res.profile.coins, 0)) {
        setBoosters(createEmptyBoosters());
      }
      return true;
    }
    return false;
  }, []);

  const handleRequestFighterRewardedAd = useCallback(
    async (id: FighterId): Promise<RewardedAdFighterResult> => {
      audioEngine.unlock();
      const before = getFighterAdProgress(playerProfileRef.current, id);
      const grantHolder: {
        value: { watched: number; required: number; unlockedNow: boolean } | null;
      } = { value: null };

      const ok = await cgRequestRewardedAd(
        () => {
          const res = recordRewardedAdWatch(playerProfileRef.current, id);
          playerProfileRef.current = res.profile;
          setPlayerProfile(res.profile);
          grantHolder.value = {
            watched: res.watched,
            required: res.required,
            unlockedNow: res.unlockedNow,
          };
          if (res.unlockedNow) {
            audioEngine.playUnlockFanfare();
          } else {
            audioEngine.playUiClick();
          }
        },
        undefined,
        {
          onBeforeStart: pauseForAd,
          onComplete: restoreAfterAd,
        },
      );

      const granted = grantHolder.value;
      if (!ok || !granted) {
        return {
          ok: false,
          watched: before.watched,
          required: before.required,
          unlockedNow: false,
          errorMessage: 'Ad not available right now, try again!',
        };
      }

      return {
        ok: true,
        watched: granted.watched,
        required: granted.required,
        unlockedNow: granted.unlockedNow,
      };
    },
    [pauseForAd, restoreAfterAd],
  );

  const handleWatchFreeCoinsAd = useCallback(async (): Promise<boolean> => {
    if (freeCoinsAdBusy) return false;
    audioEngine.unlock();
    setFreeCoinsAdBusy(true);

    const ok = await cgRequestRewardedAd(
      () => {
        const res = grantRewardedCoins(playerProfileRef.current, FREE_COINS_AD_REWARD);
        playerProfileRef.current = res.profile;
        setPlayerProfile(res.profile);
        audioEngine.playCoinChime();
        showAdToast(`+${res.coinsGranted} Free Coins Added!`, 'success');
      },
      undefined,
      {
        onBeforeStart: pauseForAd,
        onComplete: restoreAfterAd,
      },
    );

    setFreeCoinsAdBusy(false);
    return ok;
  }, [freeCoinsAdBusy, pauseForAd, restoreAfterAd, showAdToast]);

  const handleUnlockStage = useCallback((stageNumber: number) => {
    audioEngine.unlock();
    const res = unlockStageWithCoins(playerProfileRef.current, stageNumber);
    if (res.ok) {
      audioEngine.playUiClick();
      playerProfileRef.current = res.profile;
      setPlayerProfile(res.profile);
      if (getBoosterCoinCost(boostersRef.current) > sanitizeCoinInt(res.profile.coins, 0)) {
        setBoosters(createEmptyBoosters());
      }
    }
  }, []);

  const handleSelectP1 = useCallback(
    (id: FighterId) => {
      if (onlineRoleRef.current === 'guest') return;
      audioEngine.unlock();
      audioEngine.playUiClick();
      p1IdRef.current = id;
      setP1Id(id);
      ensureFightersLoaded([id], () => {
        if (screenRef.current !== 'select' || p1IdRef.current !== id) return;
        engineRef.current?.setPreviewSelection(id, p2IdRef.current, stageIdRef.current, difficultyRef.current);
      });
      if (onlineRoleRef.current === 'host') {
        friendRoomRef.current?.send({
          type: 'LOBBY_STATE',
          p1Id: id,
          p2Id,
          stageId,
        });
      }
    },
    [ensureFightersLoaded, p2Id, stageId],
  );

  const handleSelectP2 = useCallback(
    (id: FighterId) => {
      if (onlineRoleRef.current === 'host') return;
      audioEngine.unlock();
      audioEngine.playUiClick();
      p2IdRef.current = id;
      setP2Id(id);
      ensureFightersLoaded([id], () => {
        if (screenRef.current !== 'select' || p2IdRef.current !== id) return;
        engineRef.current?.setPreviewSelection(p1IdRef.current, id, stageIdRef.current, difficultyRef.current);
      });
      if (onlineRoleRef.current === 'guest') {
        friendRoomRef.current?.send({
          type: 'GUEST_SELECT',
          p2Id: id,
        });
      }
    },
    [ensureFightersLoaded, p1Id, stageId],
  );

  const handleSelectStage = useCallback(
    (id: StageId) => {
      if (onlineRoleRef.current === 'guest') return;
      audioEngine.unlock();
      audioEngine.playUiClick();
      setStageId(id);
      engineRef.current?.setPreviewSelection(p1Id, p2Id, id, difficulty);
      if (onlineRoleRef.current === 'host') {
        friendRoomRef.current?.send({
          type: 'LOBBY_STATE',
          p1Id,
          p2Id,
          stageId: id,
        });
      }
    },
    [p1Id, p2Id, difficulty],
  );

  const handleSelectDifficulty = useCallback(
    (d: Difficulty) => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      setDifficulty(d);
      engineRef.current?.setPreviewSelection(p1Id, p2Id, stageId, d);
    },
    [p1Id, p2Id, stageId],
  );

  const launchEndlessMatch = useCallback(
    (requestedFighterId: FighterId, requestedBoosters: MatchBoosters): boolean => {
      const safeFighterId = getSafeUnlockedFighter(requestedFighterId);
      const safeCoins = sanitizeCoinInt(playerProfileRef.current.coins, 0);

      // Strict 100-Coin Entry Fee Gate for Endless Mode
      if (!canAffordEndlessEntry(safeCoins)) {
        setEndlessGateOpen(true);
        return false;
      }

      const boosterCost = getBoosterCoinCost(requestedBoosters);
      let effectiveBoosters = requestedBoosters;
      if (boosterCost > 0 && ENDLESS_ENTRY_COIN_COST + boosterCost > safeCoins) {
        effectiveBoosters = createEmptyBoosters();
      }

      const entryCharge = chargeEndlessEntryFee(playerProfileRef.current);
      if (!entryCharge.ok) {
        setEndlessGateOpen(true);
        return false;
      }
      let nextProfile = entryCharge.profile;

      const effectiveBoosterCost = getBoosterCoinCost(effectiveBoosters);
      if (effectiveBoosterCost > 0) {
        const boosterSpend = spendCoinsFromProfile(nextProfile, effectiveBoosterCost);
        if (boosterSpend.ok) {
          nextProfile = boosterSpend.profile;
        } else {
          effectiveBoosters = createEmptyBoosters();
        }
      }

      playerProfileRef.current = nextProfile;
      setPlayerProfile(nextProfile);

      if (endlessTransitionTimerRef.current !== null) {
        window.clearTimeout(endlessTransitionTimerRef.current);
        endlessTransitionTimerRef.current = null;
      }
      setEndlessTransitionBanner(null);
      setEndlessGateOpen(false);
      setRevivePromptOpen(false);
      setReviveAdBusy(false);
      setAuraShopOpen(false);
      setHowToPlayOpen(false);
      setAboutOpen(false);
      setSettingsOpen(false);
      (document.activeElement as HTMLElement | null)?.blur?.();
      setMatchResult(null);
      setIsNewEndlessBest(false);
      setCallouts([]);

      gameModeRef.current = 'endless';
      setGameMode('endless');
      setP1Id(safeFighterId);
      p1IdRef.current = safeFighterId;

      const initialShakti = effectiveBoosters.instantSuper ? 100 : 0;
      const fistsMultiplier = effectiveBoosters.powerFists ? POWER_FISTS_DAMAGE_MULTIPLIER : 1.0;
      setActiveMatchPowerFists(effectiveBoosters.powerFists);
      setBoosters(createEmptyBoosters());

      const inactiveTut = createInitialTutorialState(false);
      tutorialStateRef.current = inactiveTut;
      setTutorialState(inactiveTut);
      setTutorialCompleteToast(false);
      engineRef.current?.setTutorialMode(false);

      const openingBout = pickNextEndlessBout(safeFighterId, null, 0);
      setP2Id(openingBout.opponentId);
      setStageId(openingBout.stageId);
      endlessRunRef.current = {
        streak: 0,
        coinsEarned: 0,
        isNewBest: false,
        reviveUsed: false,
        powerFistsMultiplier: fistsMultiplier,
      };
      ensureFightersLoaded([safeFighterId, openingBout.opponentId], () => {
        engineRef.current?.startMatch(
          safeFighterId,
          openingBout.opponentId,
          openingBout.stageId,
          openingBout.difficulty,
          true,
          initialShakti,
          undefined,
          undefined,
          {
            p1PunchKickMultiplier: fistsMultiplier,
            enableRevive: true,
            isEndlessMode: true,
            endlessStreak: 0,
            endlessBestStreak: endgameStateRef.current.endlessBestStreak,
            opponentHpScale: openingBout.opponentHpScale,
          },
        );
        setScreen('playing');
      });
      return true;
    },
    [ensureFightersLoaded, getSafeUnlockedFighter],
  );

  const handleTitleStartEndless = useCallback(() => {
    if (deviceModeRef.current === 'mobile' && !portraitBlockedRef.current) {
      void tryAutoMobileFullscreen();
    }
    audioEngine.unlock();
    audioEngine.playUiClick();
    launchEndlessMatch(p1IdRef.current, createEmptyBoosters());
  }, [launchEndlessMatch]);

  const handlePlayNormalFromEndlessGate = useCallback(() => {
    if (deviceModeRef.current === 'mobile' && !portraitBlockedRef.current) {
      void tryAutoMobileFullscreen();
    }
    audioEngine.unlock();
    audioEngine.playUiClick();
    setEndlessGateOpen(false);
    setAuraShopOpen(false);
    setHowToPlayOpen(false);
    setAboutOpen(false);
    setSettingsOpen(false);
    setRevivePromptOpen(false);
    setReviveAdBusy(false);
    setEndlessTransitionBanner(null);
    setMatchResult(null);
    setIsNewEndlessBest(false);
    setCallouts([]);
    (document.activeElement as HTMLElement | null)?.blur?.();

    const safeP1 = getSafeUnlockedFighter(p1IdRef.current);
    const safeStage = getSafeUnlockedStage(stageIdRef.current);
    const safeP2 = p2IdRef.current;

    gameModeRef.current = 'normal';
    setGameMode('normal');
    setP1Id(safeP1);
    p1IdRef.current = safeP1;
    setStageId(safeStage);
    stageIdRef.current = safeStage;
    setBoosters(createEmptyBoosters());
    setActiveMatchPowerFists(false);

    const shouldRunTutorial = !tutorialDoneRef.current;
    const nextTut = createInitialTutorialState(shouldRunTutorial);
    tutorialStateRef.current = nextTut;
    setTutorialState(nextTut);
    setTutorialCompleteToast(false);
    engineRef.current?.setTutorialMode(shouldRunTutorial, nextTut.step);
    ensureFightersLoaded([safeP1, safeP2], () => {
      engineRef.current?.startMatch(
        safeP1,
        safeP2,
        safeStage,
        difficultyRef.current,
        shouldRunTutorial,
        0,
        undefined,
        undefined,
        {
          p1PunchKickMultiplier: 1.0,
          enableRevive: !shouldRunTutorial,
          isEndlessMode: false,
        },
      );
      setScreen('playing');
    });
  }, [ensureFightersLoaded, getSafeUnlockedFighter, getSafeUnlockedStage]);

  const handleStartFight = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();

    // Guest clicking Rematch requests Host to launch the next match
    if (onlineRoleRef.current === 'guest') {
      friendRoomRef.current?.send({ type: 'REMATCH_REQUEST' });
      return;
    }

    if (onlineRoleRef.current === 'host') {
      if (endlessTransitionTimerRef.current !== null) {
        window.clearTimeout(endlessTransitionTimerRef.current);
        endlessTransitionTimerRef.current = null;
      }
      setEndlessTransitionBanner(null);
      setEndlessGateOpen(false);
      setRevivePromptOpen(false);
      setReviveAdBusy(false);
      setAuraShopOpen(false);
      setHowToPlayOpen(false);
      setAboutOpen(false);
      setSettingsOpen(false);
      (document.activeElement as HTMLElement | null)?.blur?.();
      setMatchResult(null);
      setIsNewEndlessBest(false);
      setCallouts([]);

      const inactiveTut = createInitialTutorialState(false);
      tutorialStateRef.current = inactiveTut;
      setTutorialState(inactiveTut);
      engineRef.current?.setTutorialMode(false);
      setActiveMatchPowerFists(false);
      const seed = Math.floor(Math.random() * 1000000);
      friendRoomRef.current?.send({
        type: 'START_MATCH',
        p1Id,
        p2Id,
        stageId,
        seed,
      });
      engineRef.current?.startMatch(p1Id, p2Id, stageId, 'normal', false, 0, undefined, seed);
      setScreen('playing');
      return;
    }

    // Endless Mode: requires 100 Coins entry fee (or opens EndlessGateModal cleanly)
    if (gameModeRef.current === 'endless') {
      if (p1Id !== 'sheru' && !playerProfileRef.current.unlockedFighters.includes(p1Id)) {
        return;
      }
      launchEndlessMatch(p1Id, boostersRef.current);
      return;
    }

    // Normal Mode: ALWAYS 100% FREE (0 entry fee); Sheru is ALWAYS unlocked even at 0 coins
    const stageNum = STAGE_LIST.findIndex((s) => s.id === stageId) + 1;
    if (p1Id !== 'sheru' && !playerProfileRef.current.unlockedFighters.includes(p1Id)) {
      return;
    }
    const safeStageId: StageId =
      stageNum >= 1 && stageNum <= playerProfileRef.current.highestStage ? stageId : 'mohalla';
    if (safeStageId !== stageId) {
      setStageId(safeStageId);
      stageIdRef.current = safeStageId;
    }

    if (endlessTransitionTimerRef.current !== null) {
      window.clearTimeout(endlessTransitionTimerRef.current);
      endlessTransitionTimerRef.current = null;
    }
    setEndlessTransitionBanner(null);
    setEndlessGateOpen(false);
    setRevivePromptOpen(false);
    setReviveAdBusy(false);
    setAuraShopOpen(false);
    setHowToPlayOpen(false);
    setAboutOpen(false);
    setSettingsOpen(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
    setMatchResult(null);
    setIsNewEndlessBest(false);
    setCallouts([]);

    // Optional 1-match Power Boosters (OFF by default; never block starting a FREE Normal match)
    let activeBoosters = boostersRef.current;
    const boosterCost = getBoosterCoinCost(activeBoosters);
    if (boosterCost > 0) {
      const spend = spendCoinsFromProfile(playerProfileRef.current, boosterCost);
      if (spend.ok) {
        playerProfileRef.current = spend.profile;
        setPlayerProfile(spend.profile);
      } else {
        activeBoosters = createEmptyBoosters();
      }
    }

    const initialShakti = activeBoosters.instantSuper ? 100 : 0;
    const fistsMultiplier = activeBoosters.powerFists ? POWER_FISTS_DAMAGE_MULTIPLIER : 1.0;
    setActiveMatchPowerFists(activeBoosters.powerFists);
    setBoosters(createEmptyBoosters());

    const shouldRunTutorial = !tutorialDoneRef.current;
    const nextTut = createInitialTutorialState(shouldRunTutorial);
    tutorialStateRef.current = nextTut;
    setTutorialState(nextTut);
    setTutorialCompleteToast(false);
    engineRef.current?.setTutorialMode(shouldRunTutorial, nextTut.step);
    ensureFightersLoaded([p1Id, p2Id], () => {
      engineRef.current?.startMatch(
        p1Id,
        p2Id,
        safeStageId,
        difficulty,
        shouldRunTutorial,
        initialShakti,
        undefined,
        undefined,
        {
          p1PunchKickMultiplier: fistsMultiplier,
          enableRevive: !shouldRunTutorial,
          isEndlessMode: false,
        },
      );
      setScreen('playing');
    });
  }, [ensureFightersLoaded, p1Id, p2Id, stageId, difficulty, launchEndlessMatch]);

  const handleReturnToVsCpu = useCallback(() => {
    audioEngine.playUiClick();
    friendRoomRef.current?.leaveRoom();
    engineRef.current?.setOnlineMode('offline');
    setDisconnectNotice(null);
    setMatchResult(null);
    setCallouts([]);
    if (!musicMutedRef.current) audioEngine.startMusic();
    engineRef.current?.setScreen('select');
    engineRef.current?.setPreviewSelection(
      p1IdRef.current,
      p2IdRef.current,
      stageIdRef.current,
      difficultyRef.current,
    );
    setScreen('select');
  }, []);

  const handleStartSuperPreview = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setSettingsOpen(false);
    setHowToPlayOpen(false);
    setCallouts([]);
    const inactiveTut = createInitialTutorialState(false);
    tutorialStateRef.current = inactiveTut;
    setTutorialState(inactiveTut);
    engineRef.current?.setTutorialMode(false);
    setPreviewFighterId(p1Id);
    setPreviewSuperPlaying(false);
    ensureFightersLoaded([p1Id], () => {
      engineRef.current?.startSuperPreview(p1Id, stageId);
      setScreen('super_preview');
    });
  }, [ensureFightersLoaded, p1Id, stageId]);

  const handleSkipTutorial = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    saveTutorialDone(true);
    tutorialDoneRef.current = true;
    setTutorialDone(true);
    const doneState = createInitialTutorialState(false);
    tutorialStateRef.current = doneState;
    setTutorialState(doneState);
    setTutorialCompleteToast(false);
    engineRef.current?.setTutorialMode(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, []);

  const handleOpenSwitchDevice = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setSettingsOpen(false);
    setDeviceSelectReturnScreen(screenRef.current === 'select' ? 'select' : 'title');
    engineRef.current?.setScreen('device_select');
    setScreen('device_select');
  }, []);

  const handleReplayTutorial = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    saveTutorialDone(false);
    tutorialDoneRef.current = false;
    setTutorialDone(false);
    setSettingsOpen(false);
    setHowToPlayOpen(false);
    setAboutOpen(false);
    setMatchResult(null);
    setCallouts([]);

    const safeP1: FighterId = playerProfileRef.current.unlockedFighters.includes(p1IdRef.current)
      ? p1IdRef.current
      : 'sheru';
    const nextTut = createInitialTutorialState(true);
    tutorialStateRef.current = nextTut;
    setTutorialState(nextTut);
    setTutorialCompleteToast(false);
    engineRef.current?.setTutorialMode(true, nextTut.step);
    ensureFightersLoaded([safeP1, p2IdRef.current], () => {
      engineRef.current?.startMatch(
        safeP1,
        p2IdRef.current,
        stageIdRef.current,
        difficultyRef.current,
        true,
      );
      setScreen('playing');
    });
  }, [ensureFightersLoaded]);

  const handlePreviewSwitchFighter = useCallback(
    (id: FighterId) => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      setPreviewFighterId(id);
      setPreviewSuperPlaying(false);
      setCallouts([]);
      ensureFightersLoaded([id], () => {
        engineRef.current?.setSuperPreviewFighter(id);
      });
    },
    [ensureFightersLoaded],
  );

  const handlePreviewTriggerSuper = useCallback(() => {
    audioEngine.unlock();
    engineRef.current?.triggerPreviewSuper();
  }, []);

  const handlePreviewSelectAndBack = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    audioEngine.stopSuperAudio();
    audioEngine.stopDahiKoAudio();
    setP1Id(previewFighterId);
    setPreviewSuperPlaying(false);
    setCallouts([]);
    engineRef.current?.setScreen('select');
    engineRef.current?.setPreviewSelection(previewFighterId, p2Id, stageId, difficulty);
    setScreen('select');
  }, [previewFighterId, p2Id, stageId, difficulty]);

  const handlePause = useCallback(() => {
    audioEngine.playUiClick();
    audioEngine.pauseAllAudio();
    setAutoPaused(false);
    engineRef.current?.setScreen('paused');
    setScreen('paused');
  }, []);

  const handleResume = useCallback(() => {
    setAutoPaused(false);
    audioEngine.resumeAllAudio(!globalMutedRef.current && !musicMutedRef.current);
    audioEngine.playUiClick();
    (document.activeElement as HTMLElement | null)?.blur?.();
    engineRef.current?.setScreen('playing');
    setScreen('playing');
  }, []);

  const handleToggleGlobalMute = useCallback(() => {
    audioEngine.unlock();
    const next = !globalMutedRef.current;
    globalMutedRef.current = next;
    setGlobalMuted(next);
    saveAudioPrefs({
      globalMuted: next,
      sfxMuted: mutedRef.current,
      musicMuted: musicMutedRef.current,
    });
    const allowMusic =
      screenRef.current !== 'paused' &&
      screenRef.current !== 'notice' &&
      screenRef.current !== 'loading';
    audioEngine.setGlobalMuted(next, allowMusic);
    if (!next) {
      audioEngine.playUiClick();
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    audioEngine.unlock();
    if (globalMutedRef.current) {
      globalMutedRef.current = false;
      setGlobalMuted(false);
      mutedRef.current = false;
      setMuted(false);
      saveAudioPrefs({
        globalMuted: false,
        sfxMuted: false,
        musicMuted: musicMutedRef.current,
      });
      audioEngine.setMuted(false);
      audioEngine.setGlobalMuted(false, screenRef.current !== 'paused');
      audioEngine.playUiClick();
      return;
    }
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    saveAudioPrefs({
      globalMuted: globalMutedRef.current,
      sfxMuted: next,
      musicMuted: musicMutedRef.current,
    });
    audioEngine.setMuted(next);
    if (!next) audioEngine.playUiClick();
  }, []);

  const handleToggleMusic = useCallback(() => {
    audioEngine.unlock();
    if (globalMutedRef.current) {
      globalMutedRef.current = false;
      setGlobalMuted(false);
      musicMutedRef.current = false;
      setMusicMuted(false);
      saveAudioPrefs({
        globalMuted: false,
        sfxMuted: mutedRef.current,
        musicMuted: false,
      });
      audioEngine.setMusicMuted(false);
      audioEngine.setGlobalMuted(false, screenRef.current !== 'paused');
      audioEngine.playUiClick();
      return;
    }
    audioEngine.playUiClick();
    const next = !musicMutedRef.current;
    musicMutedRef.current = next;
    setMusicMuted(next);
    saveAudioPrefs({
      globalMuted: globalMutedRef.current,
      sfxMuted: mutedRef.current,
      musicMuted: next,
    });
    audioEngine.setMusicMuted(next);
    if (!next && screenRef.current !== 'paused') {
      audioEngine.startMusic();
    }
  }, []);

  const handleToggleGraphics = useCallback(() => {
    audioEngine.playUiClick();
    setGraphics((prev) => {
      const next: GraphicsQuality = prev === 'high' ? 'low' : 'high';
      engineRef.current?.setGraphicsQuality(next);
      return next;
    });
  }, []);

  const handleQuitToSelect = useCallback(() => {
    charLoadSeqRef.current += 1;
    setCharacterLoading(null);
    if (endlessTransitionTimerRef.current !== null) {
      window.clearTimeout(endlessTransitionTimerRef.current);
      endlessTransitionTimerRef.current = null;
    }
    setEndlessTransitionBanner(null);
    setEndlessGateOpen(false);
    setRevivePromptOpen(false);
    setReviveAdBusy(false);
    setBoosters(createEmptyBoosters());
    setActiveMatchPowerFists(false);
    setAutoPaused(false);
    const inactiveTut = createInitialTutorialState(false);
    tutorialStateRef.current = inactiveTut;
    setTutorialState(inactiveTut);
    setTutorialCompleteToast(false);
    engineRef.current?.setTutorialMode(false);
    audioEngine.stopSuperAudio();
    audioEngine.stopDahiKoAudio();
    audioEngine.resumeAllAudio(!globalMutedRef.current && !musicMutedRef.current);
    audioEngine.playUiClick();
    if (onlineRoleRef.current !== 'offline') {
      friendRoomRef.current?.send({ type: 'BACK_TO_SELECT' });
    }
    const safeP1 = getSafeUnlockedFighter(p1IdRef.current);
    const safeStage = getSafeUnlockedStage(stageIdRef.current);
    setP1Id(safeP1);
    p1IdRef.current = safeP1;
    setStageId(safeStage);
    stageIdRef.current = safeStage;
    engineRef.current?.setScreen('select');
    engineRef.current?.setPreviewSelection(safeP1, p2Id, safeStage, difficulty);
    setScreen('select');
  }, [p2Id, difficulty, getSafeUnlockedFighter, getSafeUnlockedStage]);

  const handleVictoryRematch = useCallback(() => {
    handleStartFight();
  }, [handleStartFight]);

  const handleVictoryBackToSelect = useCallback(() => {
    handleQuitToSelect();
  }, [handleQuitToSelect]);

  const handleSkipIntro = useCallback(() => {
    audioEngine.playUiClick();
    if (onlineRoleRef.current !== 'offline') {
      friendRoomRef.current?.send({ type: 'SKIP_INTRO' });
    }
    engineRef.current?.skipPreFightIntro();
  }, []);

  const handleTouchDirection = useCallback(
    (dir: { left: boolean; right: boolean; up: boolean; down: boolean }) => {
      engineRef.current?.setTouchDirection(dir);
    },
    [],
  );

  const handleTouchAction = useCallback(
    (action: 'punch' | 'kick' | 'grab' | 'special' | 'superMove') => {
      engineRef.current?.triggerTouchAction(action);
    },
    [],
  );

  const anyModalOpen =
    howToPlayOpen ||
    aboutOpen ||
    satireNoticeOpen ||
    settingsOpen ||
    auraShopOpen ||
    endlessGateOpen ||
    revivePromptOpen ||
    placeholderAd.active ||
    Boolean(disconnectNotice);

  const handleMenuBack = useCallback(() => {
    if (placeholderAd.active) {
      return;
    }
    if (revivePromptOpen) {
      handleReviveGiveUp();
      return;
    }
    if (endlessGateOpen) {
      audioEngine.playUiClick();
      setEndlessGateOpen(false);
      return;
    }
    if (auraShopOpen) {
      audioEngine.playUiClick();
      setAuraShopOpen(false);
      return;
    }
    if (disconnectNotice) {
      handleReturnToVsCpu();
      return;
    }
    if (settingsOpen) {
      audioEngine.playUiClick();
      setSettingsOpen(false);
      return;
    }
    if (howToPlayOpen) {
      audioEngine.playUiClick();
      setHowToPlayOpen(false);
      return;
    }
    if (aboutOpen) {
      audioEngine.playUiClick();
      setAboutOpen(false);
      return;
    }
    if (satireNoticeOpen) {
      audioEngine.playUiClick();
      setSatireNoticeOpen(false);
      return;
    }
    if (screenRef.current === 'device_select' && deviceSelectReturnScreen) {
      audioEngine.playUiClick();
      const target = deviceSelectReturnScreen;
      setDeviceSelectReturnScreen(null);
      engineRef.current?.setScreen(target);
      setScreen(target);
      return;
    }
    if (screenRef.current === 'select') {
      audioEngine.playUiClick();
      engineRef.current?.setScreen('title');
      setScreen('title');
      return;
    }
    if (screenRef.current === 'super_preview') {
      handlePreviewSelectAndBack();
      return;
    }
    if (screenRef.current === 'paused') {
      handleResume();
      return;
    }
    if (screenRef.current === 'victory') {
      handleVictoryBackToSelect();
    }
  }, [
    aboutOpen,
    auraShopOpen,
    deviceSelectReturnScreen,
    disconnectNotice,
    endlessGateOpen,
    handlePreviewSelectAndBack,
    handleResume,
    handleReturnToVsCpu,
    handleReviveGiveUp,
    handleVictoryBackToSelect,
    howToPlayOpen,
    placeholderAd.active,
    revivePromptOpen,
    satireNoticeOpen,
    settingsOpen,
  ]);

  useTvSpatialNav({
    enabled: ((screen !== 'playing' && screen !== 'loading') || anyModalOpen) && !placeholderAd.active,
    deviceMode,
    forceAutoFocus: screen === 'device_select' || revivePromptOpen || auraShopOpen || endlessGateOpen,
    autoFocusKey: `${screen}-${settingsOpen}-${howToPlayOpen}-${aboutOpen}-${satireNoticeOpen}-${auraShopOpen}-${endlessGateOpen}-${revivePromptOpen}-${placeholderAd.active}-${Boolean(disconnectNotice)}`,
    onBack: handleMenuBack,
  });

  const activeTutorialHighlight =
    screen === 'playing' &&
    tutorialState.active &&
    hud.phase === 'fighting' &&
    !hud.isSuperCinematic
      ? getTutorialStepCopy(tutorialState.step, deviceMode).mobileHighlight
      : null;

  return (
    <main
      onContextMenu={(e) => {
        if (isFormFieldTarget(e.target)) return;
        e.preventDefault();
      }}
      className="fixed inset-0 h-[100dvh] w-[100dvw] overflow-hidden bg-[#0B0E17]"
    >
      {/* Isolated WebGL Three.js Canvas Mount */}
      <div
        ref={canvasMountRef}
        onContextMenu={(e) => e.preventDefault()}
        data-testid="arena-canvas-mount"
        className="fixed inset-0 z-0 h-[100dvh] w-[100dvw] select-none touch-none"
      />

      {/* Screen Overlays */}

      {screen === 'device_select' && (
        <DeviceSelectScreen
          currentDevice={deviceMode}
          deviceSource={deviceSource}
          onSelectDevice={handleSelectDevice}
          onResetAutoDetect={handleResetAutoDevice}
          onCancel={
            deviceSelectReturnScreen
              ? () => {
                  audioEngine.playUiClick();
                  const target = deviceSelectReturnScreen;
                  setDeviceSelectReturnScreen(null);
                  engineRef.current?.setScreen(target);
                  setScreen(target);
                }
              : undefined
          }
        />
      )}

      {screen === 'title' && (
        <TitleScreen
          globalMuted={globalMuted}
          musicMuted={musicMuted}
          isFullscreen={isFullscreen}
          fullscreenSupported={fullscreenSupported}
          modalOpen={howToPlayOpen || aboutOpen || satireNoticeOpen || settingsOpen || endlessGateOpen}
          endlessBestStreak={endgameState.endlessBestStreak}
          onStart={handleOpenSelectNormal}
          onStartEndless={handleTitleStartEndless}
          onOpenSettings={() => {
            audioEngine.unlock();
            audioEngine.playUiClick();
            setSettingsOpen(true);
          }}
          onToggleGlobalMute={handleToggleGlobalMute}
          onToggleMusic={handleToggleMusic}
          onToggleFullscreen={toggleFullscreen}
          onOpenHowToPlay={() => {
            audioEngine.playUiClick();
            setHowToPlayOpen(true);
          }}
          onOpenSatireNotice={() => {
            audioEngine.playUiClick();
            setSatireNoticeOpen(true);
          }}
          onOpenAbout={() => {
            audioEngine.playUiClick();
            setAboutOpen(true);
          }}
        />
      )}

      {screen === 'select' && (
        <SelectScreen
          p1Id={p1Id}
          p2Id={p2Id}
          stageId={stageId}
          difficulty={difficulty}
          gameMode={gameMode}
          onlineRole={activeOnlineRole}
          roomCode={friendRoomState.roomCode}
          playerProfile={playerProfile}
          endgameState={endgameState}
          boosters={boosters}
          boosterAdBusy={boosterAdBusy}
          globalMuted={globalMuted}
          isFullscreen={isFullscreen}
          fullscreenSupported={fullscreenSupported}
          onSelectP1={handleSelectP1}
          onSelectP2={handleSelectP2}
          onSelectStage={handleSelectStage}
          onSelectDifficulty={handleSelectDifficulty}
          onChangeGameMode={handleChangeGameMode}
          onToggleBooster={handleToggleBooster}
          onWatchBoosterAd={handleWatchBoosterAd}
          onOpenAuraShop={() => {
            audioEngine.unlock();
            audioEngine.playUiClick();
            setAuraShopOpen(true);
          }}
          onUnlockFighter={handleUnlockFighter}
          onRequestRewardedAd={handleRequestFighterRewardedAd}
          onWatchFreeCoinsAd={handleWatchFreeCoinsAd}
          freeCoinsAdBusy={freeCoinsAdBusy}
          onUnlockStage={handleUnlockStage}
          onToggleGlobalMute={handleToggleGlobalMute}
          onToggleFullscreen={toggleFullscreen}
          onOpenHowToPlay={() => {
            audioEngine.playUiClick();
            setHowToPlayOpen(true);
          }}
          onOpenSettings={() => {
            audioEngine.unlock();
            audioEngine.playUiClick();
            setSettingsOpen(true);
          }}
          onStartFight={handleStartFight}
        />
      )}

      {screen === 'super_preview' && (
        <SuperPreviewBar
          activeFighterId={previewFighterId}
          isSuperPlaying={previewSuperPlaying}
          globalMuted={globalMuted}
          superBanner={hud.superBanner}
          callouts={callouts}
          onSwitchFighter={handlePreviewSwitchFighter}
          onTriggerSuper={handlePreviewTriggerSuper}
          onToggleGlobalMute={handleToggleGlobalMute}
          onSelectAndBack={handlePreviewSelectAndBack}
        />
      )}

      {(screen === 'playing' || screen === 'paused') && (
        <FightHud
          p1Id={p1Id}
          p2Id={p2Id}
          stageId={stageId}
          hud={hud}
          callouts={callouts}
          globalMuted={globalMuted}
          onlineRole={activeOnlineRole}
          roomCode={friendRoomState.roomCode}
          deviceMode={deviceMode}
          tutorialHighlight={activeTutorialHighlight}
          activeAuras={getActiveAuraFlags(endgameState)}
          powerFistsActive={activeMatchPowerFists}
          endlessTransitionBanner={endlessTransitionBanner}
          isFullscreen={isFullscreen}
          fullscreenSupported={fullscreenSupported}
          onPause={handlePause}
          onToggleGlobalMute={handleToggleGlobalMute}
          onToggleFullscreen={toggleFullscreen}
          onSkipIntro={handleSkipIntro}
          onTouchDirection={handleTouchDirection}
          onTouchAction={handleTouchAction}
        />
      )}

      {screen === 'playing' && revivePromptOpen && (
        <ReviveModal
          coins={playerProfile.coins}
          watchingAd={reviveAdBusy}
          onReviveWithCoins={handleReviveWithCoins}
          onReviveWithAd={() => void handleReviveWithAd()}
          onGiveUp={handleReviveGiveUp}
        />
      )}

      {screen === 'playing' && (
        <FightTutorialOverlay
          tutorial={tutorialState}
          deviceMode={deviceMode}
          completionToastVisible={tutorialCompleteToast}
          hiddenForCutscene={hud.phase !== 'fighting' || hud.isSuperCinematic}
          onSkip={handleSkipTutorial}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          globalMuted={globalMuted}
          muted={muted}
          musicMuted={musicMuted}
          graphics={graphics}
          autoPaused={autoPaused}
          onResume={handleResume}
          onToggleGlobalMute={handleToggleGlobalMute}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onToggleGraphics={handleToggleGraphics}
          onQuitToSelect={handleQuitToSelect}
        />
      )}

      {screen === 'victory' && matchResult && (
        <VictoryScreen
          result={matchResult}
          careerStats={careerStats}
          onlineRole={activeOnlineRole}
          isNewEndlessBest={isNewEndlessBest}
          onRematch={handleVictoryRematch}
          onCharacterSelect={handleVictoryBackToSelect}
        />
      )}

      {/* 3-Match Visual Aura Shop Modal */}
      {auraShopOpen && screen === 'select' && (
        <AuraShopModal
          coins={playerProfile.coins}
          endgameState={endgameState}
          onBuyAura={handleBuyAura}
          onClose={() => {
            audioEngine.playUiClick();
            setAuraShopOpen(false);
          }}
        />
      )}

      {/* Endless Mode 100-Coin Entry Gate Modal */}
      {endlessGateOpen && (
        <EndlessGateModal
          coins={playerProfile.coins}
          onPlayNormalFree={handlePlayNormalFromEndlessGate}
          onClose={() => {
            audioEngine.playUiClick();
            setEndlessGateOpen(false);
          }}
        />
      )}

      {/* Clean Friend Disconnected Banner */}
      {disconnectNotice && (
        <div
          role="alertdialog"
          aria-modal="true"
          data-testid="friend-disconnected-banner"
          className="safe-pad-modal fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm border-2 border-[#ef4444] bg-[#140e0b]/96 p-4 text-center text-white shadow-[0_18px_45px_rgba(0,0,0,0.85),6px_6px_0_#0a0705]">
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#ef4444] bg-[#450a0a]">
              <WifiOff className="h-5 w-5 text-[#fca5a5]" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-extrabold uppercase italic tracking-wider text-[#fca5a5]">
              FRIEND DISCONNECTED
            </h2>
            <p className="mt-1 text-xs font-medium text-[#d6d3d1]">{disconnectNotice}</p>
            <button
              type="button"
              data-testid="return-to-vs-cpu-btn"
              onClick={handleReturnToVsCpu}
              className="mt-4 w-full cursor-pointer border-2 border-[#0f0a06] bg-[#facc15] px-4 py-2 font-display text-lg font-extrabold uppercase tracking-wider text-[#110b08] shadow-[4px_4px_0_#dc2626] transition hover:bg-[#fde047]"
            >
              RETURN TO VS CPU
            </button>
          </div>
        </div>
      )}

      {/* Settings, How to Play & About Modals */}
      {settingsOpen && (screen === 'title' || screen === 'select') && (
        <SettingsModal
          profile={playerProfile}
          deviceMode={deviceMode}
          deviceSource={deviceSource}
          muted={globalMuted || muted}
          musicMuted={globalMuted || musicMuted}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onStartSuperPreview={handleStartSuperPreview}
          onSwitchDevice={handleOpenSwitchDevice}
          onReplayTutorial={handleReplayTutorial}
          onClose={() => {
            audioEngine.playUiClick();
            setSettingsOpen(false);
          }}
        />
      )}
      {satireNoticeOpen && (
        <SatireNoticeModal
          onContinue={() => {
            audioEngine.playUiClick();
            setSatireNoticeOpen(false);
          }}
        />
      )}
      {howToPlayOpen && <HowToPlayModal onClose={() => setHowToPlayOpen(false)} />}
      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}

      {/* Non-Intrusive Reward / Coin Status Toast */}
      {adToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="ad-status-toast"
          className={`pointer-events-none fixed top-[58px] left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap border-2 px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider shadow-[4px_4px_0_#0f0a06] sm:top-[66px] sm:px-4 sm:py-2 sm:text-sm ${
            adToast.tone === 'error'
              ? 'border-[#f87171] bg-[#450a0a]/95 text-[#fecaca]'
              : 'border-[#4ade80] bg-[#14532d]/95 text-[#bbf7d0]'
          }`}
        >
          {adToast.text}
        </div>
      )}

      {/* Sleek On-Demand Character Lazy-Loading Overlay (Darkened + Blurred Backdrop) */}
      {characterLoading && (
        <CharacterLoadingOverlay
          label={characterLoading.label}
          percent={characterLoading.percent}
        />
      )}

      {/* CrazyGames 5-Second Ad Placeholder Screen (Pre-SDK Preview) */}
      <CrazyGamesAdPlaceholderModal state={placeholderAd} />

      {/* Mobile Portrait Orientation Guard */}
      <PortraitGuard
        deviceMode={deviceMode}
        onPortraitBlockedChange={handlePortraitBlockedChange}
      />
    </main>
  );
}

