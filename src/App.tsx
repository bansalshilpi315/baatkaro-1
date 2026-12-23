import { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AuraShopModal } from './components/AuraShopModal';
import { CharacterLoadingOverlay } from './components/CharacterLoadingOverlay';
import { EndlessGateModal } from './components/EndlessGateModal';
import { FightHud, type EndlessTransitionBanner } from './components/FightHud';
import { FightTutorialOverlay } from './components/FightTutorialOverlay';
import { AboutModal, HowToPlayModal } from './components/InfoModals';
import { LegalModal, type LegalTab } from './components/LegalModal';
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
import { preloadStartupAssets } from './game/assetPreloader';
import { audioEngine } from './game/audio';
import {
  loadCareerStats,
  recordMatchCareerStats,
  type CareerStats,
} from './game/careerStats';
import {
  formatEndlessChallengerLoadingLabel,
  loadCharacterAssets,
  LOADING_OVERLAY_DELAY_MS,
  needsCharacterAudioOrExtraLoad,
  pickRandomGameplayTip,
  pickRandomLoadingMessage,
} from './game/characterAssetCache';
import { FIGHTER_CONFIGS, STAGE_LIST } from './game/characters';
import {
  detectDeviceType,
  loadTutorialDone,
  saveTutorialDone,
  type DeviceMode,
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
  applyThemeToDocument,
  cycleNextTheme,
  loadThemePreference,
  saveThemePreference,
  type ThemeId,
} from './game/theme';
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
  cgInit,
  cgRequestMidgameAd,
  cgRequestRewardedAd,
  cgSubscribePlatformMute,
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
import {
  createFullscreenHistoryGuard,
  enterFullscreen,
  isEnterKeyEvent,
  shouldAutoFullscreenOnEnter,
} from './utils/fullscreen';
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

type ActiveLoadContext =
  | { kind: 'open_select' }
  | { kind: 'select_p1'; prevP1Id: FighterId }
  | { kind: 'select_p2'; prevP2Id: FighterId }
  | { kind: 'start_match' }
  | { kind: 'start_endless' }
  | { kind: 'endless_next_bout' }
  | { kind: 'super_preview' }
  | { kind: 'super_preview_switch'; prevPreviewId: FighterId };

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
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [satireNoticeOpen, setSatireNoticeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themeId, setThemeId] = useState<ThemeId>(() => loadThemePreference());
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
    tip: string;
    percent: number;
  } | null>(null);
  const [adActive, setAdActive] = useState(false);
  const charLoadSeqRef = useRef(0);
  const charLoadAbortRef = useRef<AbortController | null>(null);
  const charLoadShowTimerRef = useRef<number | null>(null);
  const activeLoadContextRef = useRef<ActiveLoadContext | null>(null);
  const characterLoadingRef = useRef<{ label: string; tip: string; percent: number } | null>(null);
  const [adToast, setAdToast] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const adToastTimerRef = useRef<number | null>(null);
  const endlessTransitionTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [callouts, setCallouts] = useState<FloatingCallout[]>([]);
  const [latestHeadline, setLatestHeadline] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<MatchResultSnapshot | null>(null);
  const [careerStats, setCareerStats] = useState<CareerStats>(() => loadCareerStats());
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(
    () => initialBootData.initialProfile,
  );
  const [deviceMode, setDeviceMode] = useState<DeviceMode>(() => detectDeviceType());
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
  const adActiveRef = useRef<boolean>(adActive);
  const anyModalOpenRef = useRef<boolean>(false);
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
  adActiveRef.current = adActive;
  characterLoadingRef.current = characterLoading;

  const portraitBlockedRef = useRef(false);

  // Re-evaluate automatic device detection if responsive pointer/hover media queries change
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const hoverMq = window.matchMedia('(hover: none)');
    const handleMediaChange = () => {
      const detected = detectDeviceType();
      deviceModeRef.current = detected;
      setDeviceMode(detected);
    };
    coarseMq.addEventListener?.('change', handleMediaChange);
    hoverMq.addEventListener?.('change', handleMediaChange);
    return () => {
      coarseMq.removeEventListener?.('change', handleMediaChange);
      hoverMq.removeEventListener?.('change', handleMediaChange);
    };
  }, []);

  // Preload compressed .glb models in parallel on startup splash with live % progress, then fade to Main Menu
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

    let cancelled = false;
    let rafId = 0;
    let removeTimer = 0;

    const dismissInitialSplash = () => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(() => {
        if (cancelled) return;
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
    };

    if (isAutostartRequested()) {
      dismissInitialSplash();
    } else {
      const statusEl = document.getElementById('initial-splash-status');
      const barEl = document.getElementById('initial-splash-bar');

      void preloadStartupAssets({
        onProgress: (info) => {
          if (cancelled) return;
          if (statusEl) {
            statusEl.textContent = info.statusText;
          }
          if (barEl) {
            barEl.style.width = `${info.percent}%`;
          }
        },
      }).then(() => {
        dismissInitialSplash();
      });
    }

    return () => {
      cancelled = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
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

  // Apply & persist active UI color theme across document root CSS variables
  useEffect(() => {
    applyThemeToDocument(themeId);
    saveThemePreference(themeId);
  }, [themeId]);

  const handleCycleTheme = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setThemeId((prev) => cycleNextTheme(prev));
  }, []);

  const handleSelectTheme = useCallback((nextId: ThemeId) => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setThemeId(nextId);
  }, []);

  // Initialize CrazyGames SDK v3 non-blockingly and honor platform muteAudio override
  useEffect(() => {
    const unsubscribeMute = cgSubscribePlatformMute((platformMuted) => {
      const shouldResumeMusic =
        !platformMuted &&
        !globalMutedRef.current &&
        !musicMutedRef.current &&
        screenRef.current !== 'paused' &&
        screenRef.current !== 'loading' &&
        !document.hidden;
      audioEngine.setPlatformMuted(platformMuted, shouldResumeMusic);
    });
    void cgInit().then((env) => {
      if (env !== 'disabled') {
        const detected = detectDeviceType();
        if (detected !== deviceModeRef.current) {
          deviceModeRef.current = detected;
          setDeviceMode(detected);
        }
      }
    });
    return () => {
      unsubscribeMute();
    };
  }, []);

  // Cleanup toast, loading & endless transition timers on unmount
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
      if (charLoadShowTimerRef.current !== null) {
        window.clearTimeout(charLoadShowTimerRef.current);
      }
      if (charLoadAbortRef.current) {
        charLoadAbortRef.current.abort();
      }
    };
  }, []);

  // Mirror game state & auto-detected device mode to document.body.dataset + sync CrazyGames gameplayStart/Stop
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
    document.body.dataset.deviceSource = 'auto';

    const inActivePlay =
      screen === 'playing' &&
      !revivePromptOpen &&
      !adActive &&
      !settingsOpen &&
      !howToPlayOpen &&
      !aboutOpen &&
      !legalTab &&
      !satireNoticeOpen;
    if (inActivePlay) {
      cgGameplayStart();
    } else {
      cgGameplayStop();
    }
  }, [
    screen,
    deviceMode,
    revivePromptOpen,
    adActive,
    settingsOpen,
    howToPlayOpen,
    aboutOpen,
    legalTab,
    satireNoticeOpen,
  ]);

  const clearCharLoadTimersAndAbort = useCallback(() => {
    if (charLoadShowTimerRef.current !== null) {
      window.clearTimeout(charLoadShowTimerRef.current);
      charLoadShowTimerRef.current = null;
    }
    if (charLoadAbortRef.current) {
      charLoadAbortRef.current.abort();
      charLoadAbortRef.current = null;
    }
  }, []);

  const cancelActiveLoading = useCallback(() => {
    charLoadSeqRef.current += 1;
    clearCharLoadTimersAndAbort();
    if (endlessTransitionTimerRef.current !== null) {
      window.clearTimeout(endlessTransitionTimerRef.current);
      endlessTransitionTimerRef.current = null;
    }
    const ctx = activeLoadContextRef.current;
    activeLoadContextRef.current = null;
    setEndlessTransitionBanner(null);
    setCharacterLoading(null);
    audioEngine.playUiClick();

    if (ctx?.kind === 'select_p1') {
      p1IdRef.current = ctx.prevP1Id;
      setP1Id(ctx.prevP1Id);
      engineRef.current?.setScreen('select');
      setScreen('select');
      return;
    }
    if (ctx?.kind === 'select_p2') {
      p2IdRef.current = ctx.prevP2Id;
      setP2Id(ctx.prevP2Id);
      engineRef.current?.setScreen('select');
      setScreen('select');
      return;
    }
    if (ctx?.kind === 'super_preview_switch') {
      setPreviewFighterId(ctx.prevPreviewId);
      return;
    }

    engineRef.current?.setScreen('title');
    setScreen('title');
  }, [clearCharLoadTimersAndAbort]);

  /**
   * Ensures requested character(s) have their character-specific audio & face textures
   * cached on demand (since compressed `.glb` head models are preloaded at startup).
   * - Cached fighters run synchronously (0ms, zero overlay).
   * - Uncached loads show CharacterLoadingOverlay ONLY if loading exceeds 200ms.
   */
  const ensureFightersLoaded = useCallback(
    (
      ids: FighterId[],
      onReady: () => void,
      opts?: { label?: string; tip?: string; includeAudio?: boolean; context?: ActiveLoadContext },
    ) => {
      const seq = ++charLoadSeqRef.current;
      clearCharLoadTimersAndAbort();
      activeLoadContextRef.current = opts?.context ?? null;
      const includeAudio = opts?.includeAudio ?? true;

      if (!needsCharacterAudioOrExtraLoad(ids, includeAudio)) {
        activeLoadContextRef.current = null;
        setCharacterLoading(null);
        onReady();
        return;
      }

      const controller = new AbortController();
      charLoadAbortRef.current = controller;
      const label = opts?.label ?? pickRandomLoadingMessage();
      const tip = opts?.tip ?? pickRandomGameplayTip();
      let latestPct = 10;

      charLoadShowTimerRef.current = window.setTimeout(() => {
        charLoadShowTimerRef.current = null;
        if (charLoadSeqRef.current !== seq || controller.signal.aborted) return;
        setCharacterLoading({ label, tip, percent: latestPct });
      }, LOADING_OVERLAY_DELAY_MS);

      void loadCharacterAssets(
        ids,
        (info) => {
          if (charLoadSeqRef.current !== seq || controller.signal.aborted) return;
          latestPct = info.percent;
          setCharacterLoading((prev) => (prev ? { label, tip, percent: info.percent } : null));
        },
        { signal: controller.signal, labelOverride: label, includeAudio },
      ).then(() => {
        if (charLoadSeqRef.current !== seq || controller.signal.aborted) return;
        clearCharLoadTimersAndAbort();
        activeLoadContextRef.current = null;
        setCharacterLoading(null);
        onReady();
      });
    },
    [clearCharLoadTimersAndAbort],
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
      onHeadline: (headline) => setLatestHeadline(headline),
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
        clearCharLoadTimersAndAbort();

        const finishTransitionToNextBout = () => {
          if (charLoadSeqRef.current !== seq) return;
          clearCharLoadTimersAndAbort();
          activeLoadContextRef.current = null;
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

        if (!needsCharacterAudioOrExtraLoad([nextBout.opponentId])) {
          setEndlessTransitionBanner({
            streak: nextStreak,
            coinsEarned: koCoins,
            nextOpponentName: nextOppName,
          });
          endlessTransitionTimerRef.current = window.setTimeout(() => {
            endlessTransitionTimerRef.current = null;
            finishTransitionToNextBout();
          }, 1750);
          return;
        }

        const controller = new AbortController();
        charLoadAbortRef.current = controller;
        activeLoadContextRef.current = { kind: 'endless_next_bout' };
        const loadingLabel = formatEndlessChallengerLoadingLabel(nextBout.opponentId);
        const loadingTip = pickRandomGameplayTip();
        let latestPct = 10;
        let overlayShown = false;

        setEndlessTransitionBanner({
          streak: nextStreak,
          coinsEarned: koCoins,
          nextOpponentName: nextOppName,
        });

        charLoadShowTimerRef.current = window.setTimeout(() => {
          charLoadShowTimerRef.current = null;
          if (charLoadSeqRef.current !== seq || controller.signal.aborted) return;
          overlayShown = true;
          setEndlessTransitionBanner(null);
          setCharacterLoading({ label: loadingLabel, tip: loadingTip, percent: latestPct });
        }, LOADING_OVERLAY_DELAY_MS);

        const startedAt = performance.now();
        void loadCharacterAssets(
          [nextBout.opponentId],
          (info) => {
            if (charLoadSeqRef.current !== seq || controller.signal.aborted) return;
            latestPct = info.percent;
            setCharacterLoading((prev) =>
              prev ? { label: loadingLabel, tip: loadingTip, percent: info.percent } : null,
            );
          },
          { labelOverride: loadingLabel, signal: controller.signal },
        ).then(() => {
          if (charLoadSeqRef.current !== seq || controller.signal.aborted) return;
          clearCharLoadTimersAndAbort();
          activeLoadContextRef.current = null;
          if (overlayShown) {
            finishTransitionToNextBout();
            return;
          }
          const remainingMs = Math.max(0, 1750 - (performance.now() - startedAt));
          endlessTransitionTimerRef.current = window.setTimeout(() => {
            endlessTransitionTimerRef.current = null;
            finishTransitionToNextBout();
          }, remainingMs);
        });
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
      if (adActiveRef.current) {
        return;
      }
      if (
        (characterLoadingRef.current || activeLoadContextRef.current) &&
        (e.code === 'Escape' || e.code === 'Backspace' || e.key === 'GoBack' || e.keyCode === 461)
      ) {
        e.preventDefault();
        cancelActiveLoading();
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
  }, [cancelActiveLoading]);

  // Unlock Web Audio (including iOS touchend/click interruption recovery) on first post-boot gesture
  useEffect(() => {
    const handleFirstGesture = (e: Event) => {
      if (isFormFieldTarget(e.target)) return;
      if (screenRef.current === 'loading' || portraitBlockedRef.current) return;
      audioEngine.unlock();
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('touchend', handleFirstGesture);
      window.removeEventListener('click', handleFirstGesture);
    };
    const handleIosAudioResume = (e: Event) => {
      if (isFormFieldTarget(e.target)) return;
      if (
        screenRef.current === 'loading' ||
        portraitBlockedRef.current ||
        adActiveRef.current ||
        audioEngine.isGlobalMuted()
      ) {
        return;
      }
      audioEngine.unlock();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { passive: true });
    window.addEventListener('touchend', handleFirstGesture, { passive: true });
    window.addEventListener('click', handleFirstGesture, { passive: true });
    window.addEventListener('touchend', handleIosAudioResume, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('touchend', handleFirstGesture);
      window.removeEventListener('click', handleFirstGesture);
      window.removeEventListener('touchend', handleIosAudioResume);
    };
  }, []);

  // Standalone web (non-iOS, non-iframe, non-CrazyGames):
  // - Enter/NumpadEnter on menus/entry overlays triggers best-effort fullscreen without blocking navigation.
  // - Android back gesture / nav bar back arrow exits fullscreen cleanly via history guard.
  useEffect(() => {
    const guard = createFullscreenHistoryGuard();
    const detachGuard = guard.attach();

    const onEnterFullscreen = (e: KeyboardEvent) => {
      if (!isEnterKeyEvent(e) || e.repeat) return;
      if (isFormFieldTarget(e.target)) return;
      if (adActiveRef.current || portraitBlockedRef.current) return;
      if (screenRef.current === 'loading') return;
      const inMenuOrOverlay = screenRef.current !== 'playing' || anyModalOpenRef.current;
      if (!inMenuOrOverlay) return;
      if (shouldAutoFullscreenOnEnter()) {
        void enterFullscreen();
      }
    };

    window.addEventListener('keydown', onEnterFullscreen, { capture: true });
    return () => {
      window.removeEventListener('keydown', onEnterFullscreen, { capture: true });
      detachGuard();
    };
  }, []);

  const handlePortraitBlockedChange = useCallback((blocked: boolean) => {
    portraitBlockedRef.current = blocked;
    audioEngine.setPortraitBlocked(blocked);
  }, []);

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
      ensureFightersLoaded(
        [safeP1, p2IdRef.current],
        () => {
          engineRef.current?.setScreen('select');
          engineRef.current?.setPreviewSelection(safeP1, p2IdRef.current, safeStage, difficultyRef.current);
          setScreen('select');
        },
        { includeAudio: false, context: { kind: 'open_select' } },
      );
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
    setAdActive(true);
    adActiveRef.current = true;
    cgGameplayStop();
    engineRef.current?.setAdPaused(true);
  }, []);

  const muteForAd = useCallback(() => {
    // CrazyGames SDK v3 requirement: mute audio ONLY inside adStarted callback.
    audioEngine.pauseAllAudio();
  }, []);

  const restoreAfterAd = useCallback(() => {
    setAdActive(false);
    adActiveRef.current = false;
    engineRef.current?.setAdPaused(false);
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }
    const shouldResumeMusic =
      !audioEngine.isPlatformMuted() &&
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
        () => {
          showAdToast('Ad unavailable right now. Try again shortly or use coins!', 'error');
        },
        {
          onBeforeStart: pauseForAd,
          onAdStarted: muteForAd,
          onComplete: restoreAfterAd,
        },
      );
      setBoosterAdBusy(false);
      return granted;
    },
    [boosterAdBusy, muteForAd, pauseForAd, restoreAfterAd, showAdToast],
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
    setAutoPaused(false);
    engineRef.current?.setAdPaused(false);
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
        setAutoPaused(false);
        engineRef.current?.setAdPaused(false);
        engineRef.current?.triggerPlayerRevive();
      },
      () => {
        showAdToast('Ad could not be completed. Choose Coins or Give Up.', 'error');
      },
      {
        onBeforeStart: pauseForAd,
        onAdStarted: muteForAd,
        onComplete: restoreAfterAd,
      },
    );
    setReviveAdBusy(false);
    if (!granted) {
      showAdToast('Ad could not be completed. Choose Coins or Give Up.', 'error');
    }
  }, [reviveAdBusy, muteForAd, pauseForAd, restoreAfterAd, showAdToast]);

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
          onAdStarted: muteForAd,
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
    [muteForAd, pauseForAd, restoreAfterAd],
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
      () => {
        showAdToast('Ad unavailable right now. Play matches to earn coins!', 'error');
      },
      {
        onBeforeStart: pauseForAd,
        onAdStarted: muteForAd,
        onComplete: restoreAfterAd,
      },
    );

    setFreeCoinsAdBusy(false);
    return ok;
  }, [freeCoinsAdBusy, muteForAd, pauseForAd, restoreAfterAd, showAdToast]);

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
      const prevP1Id = p1IdRef.current;
      ensureFightersLoaded(
        [id],
        () => {
          p1IdRef.current = id;
          setP1Id(id);
          if (screenRef.current === 'select') {
            engineRef.current?.setPreviewSelection(id, p2IdRef.current, stageIdRef.current, difficultyRef.current);
          }
          if (onlineRoleRef.current === 'host') {
            friendRoomRef.current?.send({
              type: 'LOBBY_STATE',
              p1Id: id,
              p2Id: p2IdRef.current,
              stageId: stageIdRef.current,
            });
          }
        },
        { context: { kind: 'select_p1', prevP1Id } },
      );
    },
    [ensureFightersLoaded],
  );

  const handleSelectP2 = useCallback(
    (id: FighterId) => {
      if (onlineRoleRef.current === 'host') return;
      audioEngine.unlock();
      audioEngine.playUiClick();
      const prevP2Id = p2IdRef.current;
      ensureFightersLoaded(
        [id],
        () => {
          p2IdRef.current = id;
          setP2Id(id);
          if (screenRef.current === 'select') {
            engineRef.current?.setPreviewSelection(p1IdRef.current, id, stageIdRef.current, difficultyRef.current);
          }
          if (onlineRoleRef.current === 'guest') {
            friendRoomRef.current?.send({
              type: 'GUEST_SELECT',
              p2Id: id,
            });
          }
        },
        { context: { kind: 'select_p2', prevP2Id } },
      );
    },
    [ensureFightersLoaded],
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

      // Strict 100-Coin Entry Fee Gate for Endless Mode (never deduct coins if loading is cancelled)
      if (!canAffordEndlessEntry(safeCoins)) {
        setEndlessGateOpen(true);
        return false;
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

      const openingBout = pickNextEndlessBout(safeFighterId, null, 0);

      ensureFightersLoaded(
        [safeFighterId, openingBout.opponentId],
        () => {
          const latestCoins = sanitizeCoinInt(playerProfileRef.current.coins, 0);
          const entryCharge = chargeEndlessEntryFee(playerProfileRef.current);
          if (!entryCharge.ok) {
            setEndlessGateOpen(true);
            return;
          }
          let nextProfile = entryCharge.profile;
          let effectiveBoosters = requestedBoosters;
          const boosterCost = getBoosterCoinCost(requestedBoosters);
          if (boosterCost > 0 && ENDLESS_ENTRY_COIN_COST + boosterCost > latestCoins) {
            effectiveBoosters = createEmptyBoosters();
          }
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

          setMatchResult(null);
          setIsNewEndlessBest(false);
          setCallouts([]);

          gameModeRef.current = 'endless';
          setGameMode('endless');
          setP1Id(safeFighterId);
          p1IdRef.current = safeFighterId;

          const initialShakti = effectiveBoosters.instantSuper ? 100 : 0;
          const fistsMultiplier = effectiveBoosters.powerFists
            ? POWER_FISTS_DAMAGE_MULTIPLIER
            : 1.0;
          setActiveMatchPowerFists(effectiveBoosters.powerFists);
          setBoosters(createEmptyBoosters());

          const inactiveTut = createInitialTutorialState(false);
          tutorialStateRef.current = inactiveTut;
          setTutorialState(inactiveTut);
          setTutorialCompleteToast(false);
          engineRef.current?.setTutorialMode(false);

          setP2Id(openingBout.opponentId);
          setStageId(openingBout.stageId);
          endlessRunRef.current = {
            streak: 0,
            coinsEarned: 0,
            isNewBest: false,
            reviveUsed: false,
            powerFistsMultiplier: fistsMultiplier,
          };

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
        },
        { context: { kind: 'start_endless' } },
      );
      return true;
    },
    [ensureFightersLoaded, getSafeUnlockedFighter],
  );

  const handleTitleStartEndless = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    launchEndlessMatch(p1IdRef.current, createEmptyBoosters());
  }, [launchEndlessMatch]);

  const handlePlayNormalFromEndlessGate = useCallback(() => {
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
    ensureFightersLoaded(
      [safeP1, safeP2],
      () => {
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
      },
      { context: { kind: 'start_match' } },
    );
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

    // Defer booster coin deduction & match start until onReady so cancelling never spends coins
    const requestedBoosters = boostersRef.current;
    ensureFightersLoaded(
      [p1Id, p2Id],
      () => {
        let activeBoosters = requestedBoosters;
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
      },
      { context: { kind: 'start_match' } },
    );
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
    ensureFightersLoaded(
      [p1Id],
      () => {
        engineRef.current?.startSuperPreview(p1Id, stageId);
        setScreen('super_preview');
      },
      { context: { kind: 'super_preview' } },
    );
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
    ensureFightersLoaded(
      [safeP1, p2IdRef.current],
      () => {
        engineRef.current?.startMatch(
          safeP1,
          p2IdRef.current,
          stageIdRef.current,
          difficultyRef.current,
          true,
        );
        setScreen('playing');
      },
      { context: { kind: 'start_match' } },
    );
  }, [ensureFightersLoaded]);

  const handlePreviewSwitchFighter = useCallback(
    (id: FighterId) => {
      audioEngine.unlock();
      audioEngine.playUiClick();
      const prevPreviewId = previewFighterId;
      setPreviewSuperPlaying(false);
      setCallouts([]);
      ensureFightersLoaded(
        [id],
        () => {
          setPreviewFighterId(id);
          engineRef.current?.setSuperPreviewFighter(id);
        },
        { context: { kind: 'super_preview_switch', prevPreviewId } },
      );
    },
    [ensureFightersLoaded, previewFighterId],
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
    clearCharLoadTimersAndAbort();
    activeLoadContextRef.current = null;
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
    engineRef.current?.setAdPaused(false);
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
  }, [clearCharLoadTimersAndAbort, p2Id, difficulty, getSafeUnlockedFighter, getSafeUnlockedStage]);

  const handleVictoryRematch = useCallback(() => {
    void cgRequestMidgameAd(
      () => {
        handleStartFight();
      },
      {
        onBeforeStart: pauseForAd,
        onAdStarted: muteForAd,
        onComplete: restoreAfterAd,
      },
    );
  }, [handleStartFight, muteForAd, pauseForAd, restoreAfterAd]);

  const handleVictoryBackToSelect = useCallback(() => {
    void cgRequestMidgameAd(
      () => {
        handleQuitToSelect();
      },
      {
        onBeforeStart: pauseForAd,
        onAdStarted: muteForAd,
        onComplete: restoreAfterAd,
      },
    );
  }, [handleQuitToSelect, muteForAd, pauseForAd, restoreAfterAd]);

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
    Boolean(legalTab) ||
    satireNoticeOpen ||
    settingsOpen ||
    auraShopOpen ||
    endlessGateOpen ||
    revivePromptOpen ||
    adActive ||
    Boolean(disconnectNotice);
  anyModalOpenRef.current = anyModalOpen;

  const handleMenuBack = useCallback(() => {
    if (adActive) {
      return;
    }
    if (characterLoadingRef.current || activeLoadContextRef.current) {
      cancelActiveLoading();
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
    if (legalTab) {
      audioEngine.playUiClick();
      setLegalTab(null);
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
    cancelActiveLoading,
    disconnectNotice,
    endlessGateOpen,
    handlePreviewSelectAndBack,
    handleResume,
    handleReturnToVsCpu,
    handleReviveGiveUp,
    handleVictoryBackToSelect,
    howToPlayOpen,
    legalTab,
    adActive,
    revivePromptOpen,
    satireNoticeOpen,
    settingsOpen,
  ]);

  useTvSpatialNav({
    enabled: ((screen !== 'playing' && screen !== 'loading') || anyModalOpen) && !adActive,
    deviceMode,
    forceAutoFocus: revivePromptOpen || auraShopOpen || endlessGateOpen,
    autoFocusKey: `${screen}-${settingsOpen}-${howToPlayOpen}-${aboutOpen}-${legalTab ?? ''}-${satireNoticeOpen}-${auraShopOpen}-${endlessGateOpen}-${revivePromptOpen}-${adActive}-${Boolean(disconnectNotice)}`,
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

      {screen === 'title' && (
        <TitleScreen
          themeId={themeId}
          globalMuted={globalMuted}
          musicMuted={musicMuted}
          modalOpen={howToPlayOpen || aboutOpen || Boolean(legalTab) || satireNoticeOpen || settingsOpen || endlessGateOpen}
          endlessBestStreak={endgameState.endlessBestStreak}
          onQuickFight={handlePlayNormalFromEndlessGate}
          onStart={handleOpenSelectNormal}
          onStartEndless={handleTitleStartEndless}
          onOpenSettings={() => {
            audioEngine.unlock();
            audioEngine.playUiClick();
            setSettingsOpen(true);
          }}
          onCycleTheme={handleCycleTheme}
          onToggleGlobalMute={handleToggleGlobalMute}
          onToggleMusic={handleToggleMusic}
          onOpenHowToPlay={() => {
            audioEngine.playUiClick();
            setHowToPlayOpen(true);
          }}
          onOpenSatireNotice={() => {
            audioEngine.playUiClick();
            setSatireNoticeOpen(true);
          }}
          onOpenLegal={() => {
            audioEngine.playUiClick();
            setLegalTab('privacy');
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
          themeId={themeId}
          globalMuted={globalMuted}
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
          onCycleTheme={handleCycleTheme}
          onToggleGlobalMute={handleToggleGlobalMute}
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
          themeId={themeId}
          globalMuted={globalMuted}
          superBanner={hud.superBanner}
          callouts={callouts}
          onSwitchFighter={handlePreviewSwitchFighter}
          onTriggerSuper={handlePreviewTriggerSuper}
          onCycleTheme={handleCycleTheme}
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
          latestHeadline={latestHeadline}
          themeId={themeId}
          globalMuted={globalMuted}
          onlineRole={activeOnlineRole}
          roomCode={friendRoomState.roomCode}
          deviceMode={deviceMode}
          tutorialHighlight={activeTutorialHighlight}
          activeAuras={getActiveAuraFlags(endgameState)}
          powerFistsActive={activeMatchPowerFists}
          endlessTransitionBanner={endlessTransitionBanner}
          onPause={handlePause}
          onCycleTheme={handleCycleTheme}
          onToggleGlobalMute={handleToggleGlobalMute}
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
          <div className="arcade-glass w-full max-w-sm rounded-2xl border border-[#ef4444]/70 p-5 text-center text-white shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-[#ef4444]/75 bg-[#450a0a]/80">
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
              className="theme-cta-primary mt-4 w-full cursor-pointer rounded-xl px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider transition active:scale-[0.96]"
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
          themeId={themeId}
          muted={globalMuted || muted}
          musicMuted={globalMuted || musicMuted}
          onCycleTheme={handleCycleTheme}
          onSelectTheme={handleSelectTheme}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onStartSuperPreview={handleStartSuperPreview}
          onReplayTutorial={handleReplayTutorial}
          onOpenLegal={(tab) => {
            audioEngine.playUiClick();
            setLegalTab(tab);
          }}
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
      {legalTab && (
        <LegalModal
          initialTab={legalTab}
          onClose={() => {
            audioEngine.playUiClick();
            setLegalTab(null);
          }}
        />
      )}

      {/* Non-Intrusive Reward / Coin Status Toast */}
      {adToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="ad-status-toast"
          className={`pointer-events-none fixed top-[58px] left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-xl border px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.65)] sm:top-[66px] sm:px-4 sm:py-2 sm:text-sm ${
            adToast.tone === 'error'
              ? 'border-[#f87171]/80 bg-[#450a0a]/90 text-[#fecaca]'
              : 'border-[#4ade80]/80 bg-[#14532d]/90 text-[#bbf7d0]'
          }`}
        >
          {adToast.text}
        </div>
      )}

      {/* Sleek On-Demand Audio Loading Overlay (Only shown after 200ms with safe cancel) */}
      {characterLoading && (
        <CharacterLoadingOverlay
          label={characterLoading.label}
          tip={characterLoading.tip}
          percent={characterLoading.percent}
          onCancel={cancelActiveLoading}
        />
      )}

      {/* Mobile Portrait Orientation Guard (auto-disabled inside CrazyGames) */}
      <PortraitGuard
        deviceMode={deviceMode}
        onPortraitBlockedChange={handlePortraitBlockedChange}
      />
    </main>
  );
}

