import { useState } from 'react';
import {
  Coins,
  Flame,
  HelpCircle,
  Lock,
  MapPin,
  Settings,
  Sparkles,
  Swords,
  Trophy,
  Tv,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  FIGHTER_CONFIGS,
  ROSTER_SLOTS,
  STAGE_CONFIGS,
  STAGE_LIST,
} from '../game/characters';
import { STAGE_AI_TIER } from '../game/combat';
import {
  ENDLESS_ENTRY_COIN_COST,
  getBoosterCoinCost,
  INSTANT_SUPER_BOOSTER_COST,
  POWER_FISTS_BOOSTER_COST,
  type EndgameState,
  type GameMode,
  type MatchBoosters,
} from '../game/endgameProgression';
import type { OnlineRole } from '../game/friendRoomProtocol';
import {
  FIGHTER_UNLOCK_ADS,
  FIGHTER_UNLOCK_COSTS,
  formatCoins,
  getFighterAdProgress,
  sanitizeCoinInt,
  STAGE_UNLOCK_COSTS,
  type PlayerProfile,
} from '../game/playerAccount';
import type { ThemeId } from '../game/theme';
import type { Difficulty, FighterId, StageId } from '../game/types';
import { FighterPortrait } from './FighterPortrait';
import { ThemeSwitcherButton } from './ThemeSwitcherButton';
import { UnlockFighterModal, type RewardedAdFighterResult } from './UnlockFighterModal';

interface SelectScreenProps {
  p1Id: FighterId;
  p2Id: FighterId;
  stageId: StageId;
  difficulty: Difficulty;
  gameMode: GameMode;
  onlineRole: OnlineRole;
  roomCode: string;
  playerProfile: PlayerProfile;
  endgameState: EndgameState;
  boosters: MatchBoosters;
  boosterAdBusy?: boolean;
  themeId: ThemeId;
  globalMuted: boolean;
  onSelectP1: (id: FighterId) => void;
  onSelectP2: (id: FighterId) => void;
  onSelectStage: (id: StageId) => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onChangeGameMode: (mode: GameMode) => void;
  onToggleBooster: (key: 'instantSuper' | 'powerFists') => void;
  onWatchBoosterAd: (key: 'instantSuper' | 'powerFists') => Promise<boolean>;
  onOpenAuraShop: () => void;
  onUnlockFighter: (id: FighterId) => boolean;
  onRequestRewardedAd: (
    id: FighterId,
    onSimulatedTick?: (secondsLeft: number) => void,
  ) => Promise<RewardedAdFighterResult>;
  onWatchFreeCoinsAd: () => Promise<boolean>;
  freeCoinsAdBusy?: boolean;
  onUnlockStage: (stageNumber: number) => void;
  onCycleTheme: () => void;
  onToggleGlobalMute: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onStartFight: () => void;
}

type PickerSlot = 'p1' | 'p2';

const DIFFICULTIES: Array<{ id: Difficulty; label: string }> = [
  { id: 'easy', label: 'EASY' },
  { id: 'normal', label: 'NORMAL' },
  { id: 'hard', label: 'HARD' },
];

const SHORT_NAMES: Record<FighterId, string> = {
  sheru: 'SHERU',
  billa: 'BILLA',
  utkarsh: 'UTKARSH',
  anda: 'ANDA',
  krish: 'KRISH',
  adi: 'ADI',
  mausi: 'MAUSI',
  neta: 'NETA',
  samyak: 'SAMYAK',
  father: 'PRINCIPAL MAN',
};

const TILE_NAMES: Record<FighterId, string> = {
  sheru: 'SHERU',
  billa: 'BILLA',
  utkarsh: 'UTKARSH',
  anda: 'ANDA',
  krish: 'KRISH',
  adi: 'ADI',
  mausi: 'MAUSI',
  neta: 'NETA',
  samyak: 'SAMYAK',
  father: 'PRINCIPAL',
};

const STAGE_SHORT_NAMES: Record<StageId, string> = {
  mohalla: 'MOHALLA',
  school: 'COACHING',
  studio: 'STUDIO',
  shaadi: 'SHAADI',
  railway: 'RAILWAY',
  assembly: 'ASSEMBLY',
};

export function SelectScreen({
  p1Id,
  p2Id,
  stageId,
  difficulty,
  gameMode,
  onlineRole,
  roomCode,
  playerProfile,
  endgameState,
  boosters,
  boosterAdBusy = false,
  themeId,
  globalMuted,
  onSelectP1,
  onSelectP2,
  onSelectStage,
  onSelectDifficulty,
  onChangeGameMode,
  onToggleBooster,
  onWatchBoosterAd,
  onOpenAuraShop,
  onUnlockFighter,
  onRequestRewardedAd,
  onWatchFreeCoinsAd,
  freeCoinsAdBusy = false,
  onUnlockStage,
  onCycleTheme,
  onToggleGlobalMute,
  onOpenHowToPlay,
  onOpenSettings,
  onStartFight,
}: SelectScreenProps) {
  const p1Cfg = FIGHTER_CONFIGS[p1Id];
  const p2Cfg = FIGHTER_CONFIGS[p2Id];
  const activeStage = STAGE_CONFIGS[stageId];
  const stageAiTier = STAGE_AI_TIER[stageId] ?? 1;
  const activeStageNum = STAGE_LIST.findIndex((s) => s.id === stageId) + 1;

  const isOnline = onlineRole !== 'offline';
  const isHost = onlineRole === 'host';
  const isGuest = onlineRole === 'guest';
  const isEndless = !isOnline && gameMode === 'endless';

  const canPickP1 = !isGuest;
  const canPickP2 = !isHost && !isEndless;
  const canPickStage = !isGuest && !isEndless;
  const canStartFight = !isGuest;

  const safeCoins = sanitizeCoinInt(playerProfile.coins, 0);
  const localSelectedId = isGuest ? p2Id : p1Id;
  const localSelectedCfg = FIGHTER_CONFIGS[localSelectedId];
  const isLocalFighterLocked =
    !isOnline &&
    localSelectedId !== 'sheru' &&
    !playerProfile.unlockedFighters.includes(localSelectedId);
  const localFighterCost = sanitizeCoinInt(FIGHTER_UNLOCK_COSTS[localSelectedId] ?? 150, 150);
  const localFighterAds = getFighterAdProgress(playerProfile, localSelectedId);
  const isStageLocked = !isOnline && !isEndless && activeStageNum > playerProfile.highestStage;
  const activeStageCost = sanitizeCoinInt(STAGE_UNLOCK_COSTS[activeStageNum] ?? 75, 75);

  const totalBoosterCost = getBoosterCoinCost(boosters);
  const remainingAfterOtherInstant =
    safeCoins - (boosters.powerFists && !boosters.powerFistsFree ? POWER_FISTS_BOOSTER_COST : 0);
  const remainingAfterOtherFists =
    safeCoins - (boosters.instantSuper && !boosters.instantSuperFree ? INSTANT_SUPER_BOOSTER_COST : 0);
  const canToggleInstantSuper =
    boosters.instantSuper || remainingAfterOtherInstant >= INSTANT_SUPER_BOOSTER_COST;
  const canTogglePowerFists =
    boosters.powerFists || remainingAfterOtherFists >= POWER_FISTS_BOOSTER_COST;

  const goldenMatchesLeft = endgameState.auras.golden_lightning ?? 0;
  const fireMatchesLeft = endgameState.auras.fire_punch ?? 0;
  const hasAnyAura = goldenMatchesLeft > 0 || fireMatchesLeft > 0;

  const [activeSlot, setActiveSlot] = useState<PickerSlot>('p1');
  const [unlockModalFighterId, setUnlockModalFighterId] = useState<FighterId | null>(null);

  const effectiveSlot: PickerSlot = isGuest
    ? 'p2'
    : isHost || isEndless
      ? 'p1'
      : activeSlot;

  const leftPlateLabel = isHost ? '1P · YOU (HOST)' : isGuest ? '1P · HOST' : '1P · PLAYER';
  const rightPlateLabel = isGuest
    ? '2P · YOU'
    : isHost
      ? '2P · FRIEND'
      : isEndless
        ? 'ENDLESS · SURVIVAL'
        : 'CPU · OPPONENT';

  const p2BadgeText = isOnline ? '2P' : 'CPU';

  const handleTileClick = (id: FighterId, isLockedForP1: boolean) => {
    if (effectiveSlot === 'p1') {
      if (!canPickP1) return;
      onSelectP1(id);
      if (isLockedForP1) {
        setUnlockModalFighterId(id);
      }
      return;
    }
    if (!canPickP2) return;
    onSelectP2(id);
  };

  return (
    <div className="safe-pad-select pointer-events-none fixed inset-0 z-30 flex h-[100dvh] w-full flex-col justify-between overflow-hidden select-none touch-none [@media(min-width:700px)_and_(min-height:521px)]:px-4 [@media(min-width:700px)_and_(min-height:521px)]:py-2.5 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1.5">
      {/* Subtle top-edge gradient so floating pills stay crisp over bright 3D skies */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-20"
        style={{
          background: 'linear-gradient(180deg, rgba(12,6,2,0.58) 0%, rgba(12,6,2,0) 100%)',
        }}
      />

      {/* 1. TOP HEADER ROW — Lightweight floating pills + bold warm-gold display title */}
      <header className="pointer-events-auto mx-auto flex w-full max-w-[1280px] shrink-0 flex-col gap-1 min-[700px]:flex-row min-[700px]:items-center min-[700px]:justify-between min-[700px]:gap-2">
        <div className="flex w-full items-center justify-between gap-1 min-[700px]:contents">
          {/* Left Cluster: Mode Toggle + Help Pill */}
          <div className="flex min-w-0 shrink-0 items-center gap-1 [@media(min-width:900px)_and_(min-height:521px)]:gap-1.5">
            {isOnline ? (
              <span
                data-testid="select-mode-indicator"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#4ade80]/70 bg-[#052e16]/85 px-2.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-widest text-[#bbf7d0] shadow-[0_4px_14px_rgba(0,0,0,0.55)] backdrop-blur-sm [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[10px]"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#4ade80]" aria-hidden="true" />
                {`ONLINE · #${roomCode}`}
              </span>
            ) : (
              <div
                data-testid="select-mode-indicator"
                role="group"
                aria-label="Game Mode"
                className="flex shrink-0 items-center rounded-full border border-[#ffe3a0]/35 bg-[#120804]/80 p-0.5 shadow-[0_4px_16px_rgba(0,0,0,0.55)] backdrop-blur-sm"
              >
                <button
                  type="button"
                  data-testid="mode-normal-btn"
                  aria-pressed={!isEndless}
                  onClick={() => onChangeGameMode('normal')}
                  className={`cursor-pointer rounded-full px-1.5 py-0.5 font-display text-[9px] font-extrabold uppercase tracking-wider transition active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] min-[420px]:px-2 min-[420px]:text-[10px] [@media(min-width:900px)_and_(min-height:521px)]:px-2.5 [@media(min-width:900px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:text-[9.5px] ${
                    !isEndless
                      ? 'bg-gradient-to-b from-[#ff7a1a] to-[#dc2626] text-white shadow-[0_2px_10px_rgba(220,38,38,0.45)]'
                      : 'text-[#e7d6b3]/85 hover:text-white'
                  }`}
                >
                  VS CPU
                </button>
                <button
                  type="button"
                  data-testid="mode-endless-btn"
                  aria-pressed={isEndless}
                  onClick={() => onChangeGameMode('endless')}
                  title={`Endless Survival Mode (Entry: ${formatCoins(ENDLESS_ENTRY_COIN_COST)} Coins)`}
                  className={`inline-flex cursor-pointer items-center gap-0.5 rounded-full px-1.5 py-0.5 font-display text-[9px] font-extrabold uppercase tracking-wider transition active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] min-[420px]:gap-1 min-[420px]:px-2 min-[420px]:text-[10px] [@media(min-width:900px)_and_(min-height:521px)]:px-2.5 [@media(min-width:900px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:text-[9.5px] ${
                    isEndless
                      ? 'bg-gradient-to-b from-[#f97316] to-[#dc2626] text-white shadow-[0_2px_10px_rgba(234,88,12,0.5)]'
                      : 'text-[#ffe3a0] hover:text-white'
                  }`}
                >
                  <Flame className="h-2.5 w-2.5 shrink-0 [@media(min-width:900px)_and_(min-height:521px)]:h-3 [@media(min-width:900px)_and_(min-height:521px)]:w-3" aria-hidden="true" />
                  <span>ENDLESS</span>
                  <span className="hidden rounded-full bg-black/50 px-1 py-px font-mono-num text-[8.5px] font-extrabold text-[#fde047] [@media(min-width:1024px)_and_(min-height:521px)]:inline">
                    {formatCoins(ENDLESS_ENTRY_COIN_COST)}
                  </span>
                </button>
              </div>
            )}

            <button
              type="button"
              aria-label="How to Play"
              title="How to Play"
              onClick={onOpenHowToPlay}
              className="arcade-glass-btn inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-1 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#ffe3a0] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] min-[420px]:px-2.5 [@media(min-width:900px)_and_(min-height:521px)]:px-3 [@media(min-width:900px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[9.5px]"
            >
              <HelpCircle className="h-3 w-3 shrink-0 [@media(min-width:900px)_and_(min-height:521px)]:h-3.5 [@media(min-width:900px)_and_(min-height:521px)]:w-3.5" aria-hidden="true" />
              <span className="hidden [@media(min-width:1024px)_and_(min-height:521px)]:inline">HOW TO PLAY</span>
              <span className="hidden min-[420px]:inline [@media(min-width:1024px)_and_(min-height:521px)]:hidden">HELP</span>
            </button>
          </div>

          {/* Center Display Title (Desktop + Landscape inline) */}
          <h1
            className="hidden min-w-0 truncate px-2 py-0.5 text-center font-display text-base font-black uppercase italic leading-[1.08] tracking-[0.06em] text-[#ffe3a0] min-[700px]:block [@media(min-width:960px)_and_(min-height:521px)]:text-2xl [@media(min-width:1180px)_and_(min-height:521px)]:text-[28px] [@media(max-height:520px)]:text-[15px]"
            style={{
              textShadow: '0 3px 0 #1c0802, 0 6px 18px rgba(0,0,0,0.88)',
            }}
          >
            {isEndless ? 'ENDLESS SURVIVAL' : 'SELECT YOUR FIGHTER'}
          </h1>

          {/* Right Cluster: Coins | Auras | +50 Coins Ad | Theme | Settings | Mute */}
          <div className="flex shrink-0 items-center gap-1 [@media(min-width:900px)_and_(min-height:521px)]:gap-1.5">
            <span
              data-testid="select-coins-badge"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#ffe3a0]/35 bg-[#120804]/82 px-1.5 py-1 font-mono-num text-[9.5px] font-extrabold text-[#fde047] shadow-[0_4px_14px_rgba(0,0,0,0.5)] backdrop-blur-sm min-[420px]:px-2 min-[420px]:text-[10px] [@media(min-width:900px)_and_(min-height:521px)]:px-2.5 [@media(min-width:900px)_and_(min-height:521px)]:text-xs [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[9.5px]"
            >
              <Coins className="h-3 w-3 shrink-0 [@media(min-width:900px)_and_(min-height:521px)]:h-3.5 [@media(min-width:900px)_and_(min-height:521px)]:w-3.5" aria-hidden="true" />
              <span>{formatCoins(safeCoins)}</span>
            </span>

            {!isOnline && (
              <button
                type="button"
                data-testid="open-aura-shop-btn"
                aria-label="Open Auras Shop"
                onClick={onOpenAuraShop}
                title="Equip 3-Match Visual Auras (Golden Lightning & Fire Punch Trail)"
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-1 font-display text-[10px] font-extrabold uppercase tracking-wider shadow-[0_4px_14px_rgba(0,0,0,0.5)] backdrop-blur-sm transition active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] min-[440px]:px-2 [@media(min-width:900px)_and_(min-height:521px)]:px-2.5 [@media(min-width:900px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[9.5px] ${
                  hasAnyAura
                    ? 'border-[var(--theme-primary)] bg-[var(--theme-bg-tint)] text-white shadow-[0_0_12px_var(--theme-glow)]'
                    : 'border-[#ffe3a0]/32 bg-[#120804]/82 text-[#ffe3a0] hover:border-[var(--theme-primary)]'
                }`}
              >
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="hidden min-[440px]:inline">AURAS</span>
                {goldenMatchesLeft > 0 && (
                  <span className="font-mono-num text-[9px] text-[#fef08a]">⚡{goldenMatchesLeft}</span>
                )}
                {fireMatchesLeft > 0 && (
                  <span className="font-mono-num text-[9px] text-[#fdba74]">🔥{fireMatchesLeft}</span>
                )}
              </button>
            )}

            {/* Free Coins Rewarded Ad — Always visible offline */}
            {!isOnline && (
              <button
                type="button"
                data-testid="free-coins-ad-btn"
                disabled={freeCoinsAdBusy}
                onClick={() => void onWatchFreeCoinsAd()}
                title="Watch a short ad for +50 Free Coins"
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[#38bdf8]/80 bg-[#0c4a6e]/88 px-1.5 py-1 font-display text-[9.5px] font-extrabold uppercase tracking-wider text-[#e0f2fe] shadow-[0_4px_14px_rgba(0,0,0,0.5)] backdrop-blur-sm transition hover:bg-[#0284c7] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#ffe3a0] min-[520px]:px-2 [@media(min-width:900px)_and_(min-height:521px)]:px-2.5 [@media(min-width:900px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[9.5px]"
              >
                <Tv className="h-3 w-3 shrink-0 text-[#fde047]" aria-hidden="true" />
                <span className="hidden min-[520px]:inline">
                  {freeCoinsAdBusy ? 'AD...' : '+50 COINS'}
                </span>
                <span className="min-[520px]:hidden">{freeCoinsAdBusy ? '...' : '+50'}</span>
              </button>
            )}

            <ThemeSwitcherButton themeId={themeId} onCycleTheme={onCycleTheme} compact />

            <button
              type="button"
              data-testid="select-settings-btn"
              aria-label="Settings"
              title="Settings & Test Supers"
              onClick={onOpenSettings}
              className="arcade-glass-btn flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#ffe3a0] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(min-width:640px)_and_(min-height:521px)]:h-8 [@media(min-width:640px)_and_(min-height:521px)]:w-8 [@media(max-height:520px)]:h-6.5 [@media(max-height:520px)]:w-6.5"
            >
              <Settings className="h-3.5 w-3.5 [@media(min-width:640px)_and_(min-height:521px)]:h-4 [@media(min-width:640px)_and_(min-height:521px)]:w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="global-mute-btn"
              aria-label={globalMuted ? 'Unmute All Audio' : 'Mute All Audio'}
              aria-pressed={globalMuted}
              title={globalMuted ? 'Audio Muted (Click to Unmute)' : 'Mute All Audio (M)'}
              onClick={onToggleGlobalMute}
              className={`arcade-glass-btn flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(min-width:640px)_and_(min-height:521px)]:h-8 [@media(min-width:640px)_and_(min-height:521px)]:w-8 [@media(max-height:520px)]:h-6.5 [@media(max-height:520px)]:w-6.5 ${
                globalMuted ? 'border-[#ef4444]/85 text-[#f87171]' : 'text-[#ffe3a0]'
              }`}
            >
              {globalMuted ? (
                <VolumeX className="h-3.5 w-3.5 [@media(min-width:640px)_and_(min-height:521px)]:h-4 [@media(min-width:640px)_and_(min-height:521px)]:w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 [@media(min-width:640px)_and_(min-height:521px)]:h-4 [@media(min-width:640px)_and_(min-height:521px)]:w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Portrait Title Line */}
        <h1
          className="block py-0.5 text-center font-display text-lg font-black uppercase italic leading-[1.05] tracking-[0.07em] text-[#ffe3a0] min-[700px]:hidden"
          style={{
            textShadow: '0 2px 0 #1c0802, 0 4px 12px rgba(0,0,0,0.88)',
          }}
        >
          {isEndless ? 'ENDLESS SURVIVAL' : 'SELECT YOUR FIGHTER'}
        </h1>
      </header>

      {/* 2. UPPER-CENTER LIVE 3D SHOWCASE — Unobstructed Arena + Centered Tilted VS Badge */}
      <div className="pointer-events-none flex min-h-0 flex-1 flex-col items-center justify-start pt-2 [@media(min-width:700px)_and_(min-height:521px)]:pt-4 [@media(max-height:520px)]:pt-1">
        <div
          className="inline-block -rotate-6 px-3 font-display text-3xl font-black italic tracking-widest text-[#ff5a1a] [@media(min-width:700px)_and_(min-height:521px)]:text-5xl [@media(max-height:520px)]:text-2xl"
          style={{
            textShadow:
              '4px 4px 0 #0a0400, -1px -1px 0 #ffe3a0, 0 0 24px rgba(255,90,26,0.62)',
          }}
        >
          VS
        </div>
        {isOnline && (
          <div className="mt-1 rounded-full border border-[#4ade80]/65 bg-black/65 px-3 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#86efac] backdrop-blur-sm min-[700px]:text-xs">
            1P (HOST) VS 2P (FRIEND)
          </div>
        )}
      </div>

      {/* 3. BOTTOM SHOWCASE DOCK: Optional Boosters + Angled P1/P2 Plates + Center Frosted Roster/Stage Drawer */}
      <div className="mx-auto flex w-full max-w-[1280px] shrink-0 flex-col items-center gap-1.5 [@media(max-height:520px)]:gap-1">
        {/* Compact Optional 1-Match Power Boosters Strip (Tucked cleanly above drawer) */}
        {!isOnline && (
          <div
            data-testid="match-boosters-bar"
            className="pointer-events-auto flex w-auto max-w-full flex-wrap items-center justify-center gap-1 rounded-full border border-[#ffe3a0]/32 bg-[#140a04]/82 px-2.5 py-1 shadow-[0_6px_18px_rgba(0,0,0,0.6)] backdrop-blur-sm [@media(max-height:520px)]:flex-nowrap [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-0.5"
          >
            <span className="hidden whitespace-nowrap font-display text-[9.5px] font-extrabold uppercase tracking-wider text-[#ffe3a0]/85 min-[700px]:inline [@media(max-height:520px)]:text-[8.5px]">
              BOOST:
            </span>

            {/* Instant Super (500 Coins) */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                data-testid="booster-instant-super"
                aria-pressed={boosters.instantSuper}
                disabled={!canToggleInstantSuper || boosterAdBusy}
                onClick={() => onToggleBooster('instantSuper')}
                title="Start this match with 100% full Super Bar (500 Coins)"
                className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-display text-[9.5px] font-extrabold uppercase tracking-wide transition active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:text-[8.5px] ${
                  boosters.instantSuper
                    ? 'theme-cta-primary'
                    : 'border-white/22 bg-white/8 text-[#fff3d1] hover:border-[#ffb000]'
                }`}
              >
                <Zap className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                <span>INSTANT SUPER</span>
                <span className="font-mono-num text-[9px] opacity-90 [@media(max-height:520px)]:text-[8px]">
                  {boosters.instantSuperFree ? 'FREE' : INSTANT_SUPER_BOOSTER_COST}
                </span>
              </button>
              {!boosters.instantSuper && (
                <button
                  type="button"
                  data-testid="booster-instant-super-ad"
                  disabled={boosterAdBusy}
                  onClick={() => void onWatchBoosterAd('instantSuper')}
                  title="Watch Ad for Free Instant Super"
                  className="inline-flex cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-full border border-[#38bdf8]/75 bg-[#0c4a6e]/90 px-1.5 py-0.5 font-display text-[9px] font-extrabold uppercase text-[#e0f2fe] transition hover:bg-[#0284c7] active:scale-[0.96] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(max-height:520px)]:px-1 [@media(max-height:520px)]:text-[8px]"
                >
                  <Tv className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>AD</span>
                </button>
              )}
            </div>

            {/* Power Fists (+20% Punch & Kick DMG — 750 Coins) */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                data-testid="booster-power-fists"
                aria-pressed={boosters.powerFists}
                disabled={!canTogglePowerFists || boosterAdBusy}
                onClick={() => onToggleBooster('powerFists')}
                title="+20% Punch & Kick damage for 1 match (750 Coins)"
                className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-display text-[9.5px] font-extrabold uppercase tracking-wide transition active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:text-[8.5px] ${
                  boosters.powerFists
                    ? 'border-[#fb923c] bg-[#ea580c] text-white'
                    : 'border-white/22 bg-white/8 text-[#fff3d1] hover:border-[#fb923c]'
                }`}
              >
                <Flame className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                <span>POWER FISTS +20%</span>
                <span className="font-mono-num text-[9px] opacity-90 [@media(max-height:520px)]:text-[8px]">
                  {boosters.powerFistsFree ? 'FREE' : POWER_FISTS_BOOSTER_COST}
                </span>
              </button>
              {!boosters.powerFists && (
                <button
                  type="button"
                  data-testid="booster-power-fists-ad"
                  disabled={boosterAdBusy}
                  onClick={() => void onWatchBoosterAd('powerFists')}
                  title="Watch Ad for Free Power Fists"
                  className="inline-flex cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-full border border-[#38bdf8]/75 bg-[#0c4a6e]/90 px-1.5 py-0.5 font-display text-[9px] font-extrabold uppercase text-[#e0f2fe] transition hover:bg-[#0284c7] active:scale-[0.96] disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(max-height:520px)]:px-1 [@media(max-height:520px)]:text-[8px]"
                >
                  <Tv className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>AD</span>
                </button>
              )}
            </div>

            {totalBoosterCost > 0 && (
              <span
                data-testid="boosters-total-cost"
                className="shrink-0 whitespace-nowrap font-mono-num text-[9.5px] font-extrabold text-[#fde047] [@media(max-height:520px)]:text-[8.5px]"
              >
                -{formatCoins(totalBoosterCost)}
              </span>
            )}
          </div>
        )}

        {/* 3-Zone Arcade Selection Layout:
            - >=700px: [P1 Plate Left] [Frosted Drawer Center] [P2/Endless Plate Right]
            - <700px portrait: [Twin Compact Plates Row] above [Full-Width Drawer] */}
        <div className="flex w-full flex-col gap-1.5 min-[700px]:flex-row min-[700px]:items-end min-[700px]:justify-between [@media(min-width:700px)_and_(min-height:521px)]:gap-2.5 [@media(max-height:520px)]:gap-1.5">
          {/* Twin Plates wrapper uses display:contents on >=700px so plates flank center drawer directly */}
          <div className="grid w-full grid-cols-2 gap-1.5 min-[700px]:contents">
            {/* P1 ANGLED NAMEPLATE */}
            <div
              data-testid="p1-roster-panel"
              className="pointer-events-auto min-w-0 min-[700px]:order-1 min-[700px]:max-w-[290px] min-[700px]:flex-1"
            >
              <button
                type="button"
                disabled={!canPickP1}
                onClick={() => {
                  if (canPickP1) setActiveSlot('p1');
                }}
                aria-label={`Edit Player 1 fighter (${p1Cfg.name})`}
                aria-pressed={effectiveSlot === 'p1'}
                className={`group flex w-full flex-col items-start px-3 py-2 pr-5 text-left transition-all focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(min-width:700px)_and_(min-height:521px)]:px-4 [@media(min-width:700px)_and_(min-height:521px)]:py-2.5 [@media(min-width:700px)_and_(min-height:521px)]:pr-7 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:pr-5 ${
                  canPickP1 ? 'cursor-pointer hover:brightness-110 active:scale-[0.985]' : 'cursor-default'
                }`}
                style={{
                  clipPath: 'polygon(0 0, 100% 0, 92% 100%, 0 100%)',
                  borderLeft: `7px solid ${p1Cfg.accentHex}`,
                  background:
                    effectiveSlot === 'p1'
                      ? 'linear-gradient(90deg, rgba(20,10,4,0.94) 0%, rgba(8,4,2,0.88) 100%)'
                      : 'rgba(10,5,2,0.84)',
                  boxShadow:
                    effectiveSlot === 'p1'
                      ? `0 10px 26px rgba(0,0,0,0.75), inset 0 1px 0 ${p1Cfg.accentHex}80`
                      : '0 8px 22px rgba(0,0,0,0.68)',
                  backdropFilter: 'blur(4px)',
                  WebkitBackdropFilter: 'blur(4px)',
                }}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className="inline-flex items-center gap-1 truncate font-display text-[9.5px] font-extrabold uppercase tracking-[0.12em] [@media(min-width:700px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:text-[8.5px]"
                    style={{ color: effectiveSlot === 'p1' ? '#ffae52' : '#d6c5a3' }}
                  >
                    {!canPickP1 && <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{leftPlateLabel}</span>
                  </span>
                  <span className="shrink-0 font-mono-num text-[9px] font-bold text-[#ffe3a0]/85 [@media(min-width:700px)_and_(min-height:521px)]:text-[10px] [@media(max-height:520px)]:hidden">
                    HP {p1Cfg.maxHp}
                  </span>
                </div>

                <div
                  className="mt-0.5 w-full truncate py-0.5 pr-1.5 font-display text-base font-black uppercase italic leading-[1.08] text-[#fff2c0] [@media(min-width:700px)_and_(min-height:521px)]:text-xl [@media(min-width:900px)_and_(min-height:521px)]:text-2xl [@media(max-height:520px)]:text-sm"
                  style={{ textShadow: '2px 2px 0 rgba(0,0,0,0.9)' }}
                >
                  {p1Cfg.name}
                </div>

                <div
                  title={p1Cfg.superName}
                  className="w-full truncate text-[9px] font-bold uppercase tracking-wider text-[#ffd48a]/90 [@media(min-width:700px)_and_(min-height:521px)]:text-[10.5px] [@media(max-height:520px)]:text-[8px]"
                >
                  {`SUPER · ${p1Cfg.superName}`}
                </div>
              </button>
            </div>

            {/* P2 / ENDLESS ANGLED NAMEPLATE */}
            {isEndless ? (
              <div
                data-testid="endless-briefing-panel"
                className="pointer-events-auto min-w-0 min-[700px]:order-3 min-[700px]:max-w-[290px] min-[700px]:flex-1"
              >
                <div
                  className="flex w-full flex-col items-end px-3 py-2 pl-5 text-right [@media(min-width:700px)_and_(min-height:521px)]:px-4 [@media(min-width:700px)_and_(min-height:521px)]:py-2.5 [@media(min-width:700px)_and_(min-height:521px)]:pl-7 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:pl-5"
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 8% 100%)',
                    borderRight: '7px solid #f97316',
                    background:
                      'linear-gradient(270deg, rgba(234,88,12,0.34) 0%, rgba(0,0,0,0.82) 55%, rgba(0,0,0,0.78) 100%)',
                    boxShadow: '0 10px 26px rgba(0,0,0,0.75)',
                    backdropFilter: 'blur(4px)',
                    WebkitBackdropFilter: 'blur(4px)',
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      data-testid="endless-best-streak-card"
                      className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[9px] font-black text-[#fde047] [@media(min-width:700px)_and_(min-height:521px)]:text-[10.5px] [@media(max-height:520px)]:text-[8px]"
                    >
                      <Trophy className="h-2.5 w-2.5 shrink-0 [@media(min-width:700px)_and_(min-height:521px)]:h-3 [@media(min-width:700px)_and_(min-height:521px)]:w-3" aria-hidden="true" />
                      <span>
                        {endgameState.endlessBestStreak}{' '}
                        {endgameState.endlessBestStreak === 1 ? 'WIN' : 'WINS'}
                      </span>
                    </span>
                    <span className="truncate font-display text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-[#fb923c] [@media(min-width:700px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:text-[8.5px]">
                      {rightPlateLabel}
                    </span>
                  </div>

                  <div
                    className="mt-0.5 w-full truncate py-0.5 pl-1.5 font-display text-base font-black uppercase italic leading-[1.08] text-[#fff2c0] [@media(min-width:700px)_and_(min-height:521px)]:text-lg [@media(min-width:900px)_and_(min-height:521px)]:text-xl [@media(max-height:520px)]:text-sm"
                    style={{ textShadow: '2px 2px 0 rgba(0,0,0,0.9)' }}
                  >
                    RANDOM FOES
                  </div>

                  <div className="w-full truncate text-[9px] font-bold uppercase tracking-wider text-[#fed7aa]/90 [@media(min-width:700px)_and_(min-height:521px)]:text-[10px] [@media(max-height:520px)]:text-[8px]">
                    +30% HP/KO · ESCALATING AI
                  </div>
                </div>
              </div>
            ) : (
              <div
                data-testid="p2-roster-panel"
                className="pointer-events-auto min-w-0 min-[700px]:order-3 min-[700px]:max-w-[290px] min-[700px]:flex-1"
              >
                <button
                  type="button"
                  disabled={!canPickP2}
                  onClick={() => {
                    if (canPickP2) setActiveSlot('p2');
                  }}
                  aria-label={`Edit ${isOnline ? 'Player 2' : 'CPU opponent'} fighter (${p2Cfg.name})`}
                  aria-pressed={effectiveSlot === 'p2'}
                  className={`group flex w-full flex-col items-end px-3 py-2 pl-5 text-right transition-all focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(min-width:700px)_and_(min-height:521px)]:px-4 [@media(min-width:700px)_and_(min-height:521px)]:py-2.5 [@media(min-width:700px)_and_(min-height:521px)]:pl-7 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:pl-5 ${
                    canPickP2 ? 'cursor-pointer hover:brightness-110 active:scale-[0.985]' : 'cursor-default'
                  }`}
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 8% 100%)',
                    borderRight: `7px solid ${p2Cfg.accentHex}`,
                    background:
                      effectiveSlot === 'p2'
                        ? 'linear-gradient(270deg, rgba(20,10,4,0.94) 0%, rgba(8,4,2,0.88) 100%)'
                        : 'rgba(10,5,2,0.84)',
                    boxShadow:
                      effectiveSlot === 'p2'
                        ? `0 10px 26px rgba(0,0,0,0.75), inset 0 1px 0 ${p2Cfg.accentHex}80`
                        : '0 8px 22px rgba(0,0,0,0.68)',
                    backdropFilter: 'blur(4px)',
                    WebkitBackdropFilter: 'blur(4px)',
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="shrink-0 font-mono-num text-[9px] font-bold text-[#93d0ff]/85 [@media(min-width:700px)_and_(min-height:521px)]:text-[10px] [@media(max-height:520px)]:hidden">
                      HP {p2Cfg.maxHp}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 truncate font-display text-[9.5px] font-extrabold uppercase tracking-[0.12em] [@media(min-width:700px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:text-[8.5px]"
                      style={{ color: effectiveSlot === 'p2' ? '#60b4ff' : '#b6c7d9' }}
                    >
                      <span className="truncate">{rightPlateLabel}</span>
                      {!canPickP2 && <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
                    </span>
                  </div>

                  <div
                    className="mt-0.5 w-full truncate py-0.5 pl-1.5 pr-1 font-display text-base font-black uppercase italic leading-[1.08] text-[#fff2c0] [@media(min-width:700px)_and_(min-height:521px)]:text-xl [@media(min-width:900px)_and_(min-height:521px)]:text-2xl [@media(max-height:520px)]:text-sm"
                    style={{ textShadow: '2px 2px 0 rgba(0,0,0,0.9)' }}
                  >
                    {p2Cfg.name}
                  </div>

                  <div
                    title={p2Cfg.superName}
                    className="w-full truncate text-[9px] font-bold uppercase tracking-wider text-[#93d0ff]/90 [@media(min-width:700px)_and_(min-height:521px)]:text-[10.5px] [@media(max-height:520px)]:text-[8px]"
                  >
                    {`SUPER · ${p2Cfg.superName}`}
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* CENTER-BOTTOM FROSTED-GLASS UNIFIED ROSTER & STAGE DRAWER */}
          <section
            aria-label="Fighter and Stage Selection"
            className="pointer-events-auto flex w-full shrink-0 flex-col gap-2 p-2.5 min-[700px]:order-2 [@media(min-width:700px)_and_(min-height:521px)]:w-[480px] [@media(min-width:920px)_and_(min-height:521px)]:w-[530px] [@media(max-height:520px)]:w-[min(432px,54vw)] [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5"
            style={{
              background: 'linear-gradient(rgba(24,12,4,0.82), rgba(8,4,2,0.92))',
              border: '1.5px solid rgba(255,211,77,0.34)',
              borderRadius: '16px',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
              boxShadow:
                '0 18px 42px rgba(0,0,0,0.74), inset 0 1px 0 rgba(255,240,195,0.14)',
            }}
          >
            {/* Role Tabs (tablist) */}
            <div
              role="tablist"
              aria-label="Choose fighter slot to edit"
              className="grid grid-cols-2 gap-1.5 [@media(max-height:520px)]:gap-1"
            >
              <button
                type="button"
                role="tab"
                id="tab-pick-p1"
                aria-selected={effectiveSlot === 'p1'}
                aria-controls="select-roster-grid"
                disabled={!canPickP1}
                onClick={() => {
                  if (canPickP1) setActiveSlot('p1');
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(min-width:700px)_and_(min-height:521px)]:text-xs [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[9.5px] ${
                  effectiveSlot === 'p1'
                    ? 'border-[#ffd299] bg-[#ff9933] text-[#1a0802] shadow-[0_0_16px_rgba(255,153,51,0.45)]'
                    : canPickP1
                      ? 'cursor-pointer border-white/18 bg-black/45 text-[#ffcf99] hover:border-[#ff9933]/75 hover:bg-[#2a1406]/80'
                      : 'cursor-not-allowed border-white/10 bg-black/30 text-white/40'
                }`}
              >
                {!canPickP1 && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                <span>{isHost ? '1P · YOU (HOST)' : '1P PLAY AS'}</span>
              </button>

              {isEndless ? (
                <div
                  role="status"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#f97316]/55 bg-[#431407]/75 px-2 py-1 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#fed7aa] [@media(min-width:700px)_and_(min-height:521px)]:text-[11px] [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[9px]"
                >
                  <Flame className="h-3 w-3 shrink-0 text-[#fb923c]" aria-hidden="true" />
                  <span className="truncate">WAVE GAUNTLET · RANDOM</span>
                </div>
              ) : (
                <button
                  type="button"
                  role="tab"
                  id="tab-pick-p2"
                  aria-selected={effectiveSlot === 'p2'}
                  aria-controls="select-roster-grid"
                  disabled={!canPickP2}
                  onClick={() => {
                    if (canPickP2) setActiveSlot('p2');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(min-width:700px)_and_(min-height:521px)]:text-xs [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[9.5px] ${
                    effectiveSlot === 'p2'
                      ? 'border-[#b3dcff] bg-[#2e9bff] text-[#041326] shadow-[0_0_16px_rgba(46,155,255,0.45)]'
                      : canPickP2
                        ? 'cursor-pointer border-white/18 bg-black/45 text-[#a9d6ff] hover:border-[#2e9bff]/75 hover:bg-[#0d223d]/80'
                        : 'cursor-not-allowed border-white/10 bg-black/30 text-white/40'
                  }`}
                >
                  {!canPickP2 && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                  <span>
                    {isGuest ? '2P · YOU' : isHost ? '2P · FRIEND' : 'CPU FIGHT AGAINST'}
                  </span>
                </button>
              )}
            </div>

            {/* Unified 5×2 Fighter Portrait Grid — All 10 fighters visible together */}
            <div
              id="select-roster-grid"
              role="tabpanel"
              aria-labelledby={effectiveSlot === 'p2' ? 'tab-pick-p2' : 'tab-pick-p1'}
              data-testid="p1-roster-scroll"
              className="grid grid-cols-5 gap-1.5 [@media(max-height:520px)]:gap-1"
            >
              {ROSTER_SLOTS.map((slot) => {
                const f = slot.fighter;
                const isP1Pick = f.id === p1Id;
                const isP2Pick = !isEndless && f.id === p2Id;
                const isActiveSlotPick = effectiveSlot === 'p1' ? isP1Pick : isP2Pick;
                const profileLocked =
                  !isOnline &&
                  f.id !== 'sheru' &&
                  !playerProfile.unlockedFighters.includes(f.id);
                const showLockedOverlay = effectiveSlot === 'p1' && profileLocked;
                const unlockCost = sanitizeCoinInt(FIGHTER_UNLOCK_COSTS[f.id] ?? 150, 150);
                const requiredAds = FIGHTER_UNLOCK_ADS[f.id] ?? 0;
                const adProg = getFighterAdProgress(playerProfile, f.id);
                const canClickTile = effectiveSlot === 'p1' ? canPickP1 : canPickP2;

                const borderStyle =
                  isP1Pick && isP2Pick
                    ? 'border-[#ffb000] shadow-[0_0_0_1px_#2e9bff,0_0_14px_rgba(255,153,51,0.5)]'
                    : isP1Pick
                      ? 'border-[#ff9933] shadow-[0_0_12px_rgba(255,153,51,0.52)]'
                      : isP2Pick
                        ? 'border-[#2e9bff] shadow-[0_0_12px_rgba(46,155,255,0.5)]'
                        : canClickTile
                          ? 'border-[#ffe3a0]/22 hover:border-[#ffe3a0]/70'
                          : 'border-white/10 opacity-75';

                return (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={effectiveSlot === 'p2' ? `p2-fighter-${f.id}` : `p1-fighter-${f.id}`}
                    data-locked={profileLocked ? 'true' : 'false'}
                    disabled={!canClickTile}
                    aria-pressed={isActiveSlotPick}
                    aria-label={`${
                      effectiveSlot === 'p1' ? 'Select Player 1' : isOnline ? 'Select Player 2' : 'Select CPU Opponent'
                    } ${f.name} (${f.maxHp} HP)${
                      showLockedOverlay
                        ? ` (Locked, ${unlockCost} coins or ${adProg.watched}/${requiredAds} ads)`
                        : ''
                    }`}
                    title={
                      showLockedOverlay
                        ? `${f.name} — Locked (${formatCoins(unlockCost)} coins or ${adProg.watched}/${requiredAds} ads)`
                        : `${f.name} · HP ${f.maxHp} · ${f.special.name}`
                    }
                    onClick={() => handleTileClick(f.id, profileLocked)}
                    className={`group relative aspect-square w-full overflow-hidden rounded-lg border-2 transition-all active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#ffe3a0] [@media(min-width:700px)_and_(min-height:521px)]:aspect-auto [@media(min-width:700px)_and_(min-height:521px)]:h-[62px] [@media(min-width:920px)_and_(min-height:521px)]:h-[68px] [@media(max-height:520px)]:aspect-auto [@media(max-height:520px)]:h-[44px] ${borderStyle} ${
                      canClickTile ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                    style={{
                      background: `radial-gradient(circle at 50% 34%, ${f.accentHex}55 0%, rgba(16,8,4,0.9) 78%)`,
                    }}
                  >
                    <FighterPortrait
                      id={f.id}
                      alt={f.name}
                      className={`h-full w-full object-cover object-top transition-transform duration-150 ${
                        canClickTile ? 'group-hover:scale-105' : ''
                      } ${showLockedOverlay && !isP1Pick ? 'grayscale opacity-65' : ''}`}
                    />

                    {/* Subtle dark bottom scrim + crisp name strip */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-6 [@media(max-height:520px)]:h-4"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.88) 72%, rgba(0,0,0,0.96) 100%)',
                      }}
                    />

                    {/* Lock Icon + Cost Cue */}
                    {showLockedOverlay && (
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/38 pb-2.5 [@media(max-height:520px)]:pb-1.5">
                        <Lock
                          className="h-3.5 w-3.5 text-[#facc15] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] [@media(min-width:920px)_and_(min-height:521px)]:h-4 [@media(min-width:920px)_and_(min-height:521px)]:w-4 [@media(max-height:520px)]:h-3 [@media(max-height:520px)]:w-3"
                          aria-hidden="true"
                        />
                        <span className="mt-0.5 inline-flex items-center gap-0.5 rounded bg-black/80 px-1 py-px font-mono-num text-[7.5px] font-extrabold leading-none text-[#fef08a] [@media(max-height:520px)]:hidden">
                          {formatCoins(unlockCost)}
                        </span>
                      </div>
                    )}

                    {/* Floating Selection Badges: 1P / CPU / Split when mirrored */}
                    {isP1Pick && isP2Pick ? (
                      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-0.5 p-0.5">
                        <span className="rounded bg-[#ff9933] px-1 py-px font-display text-[7.5px] font-black leading-none text-[#1a0802] shadow-sm [@media(min-width:700px)_and_(min-height:521px)]:text-[8px]">
                          1P
                        </span>
                        <span className="rounded bg-[#2e9bff] px-1 py-px font-display text-[7.5px] font-black leading-none text-[#041326] shadow-sm [@media(min-width:700px)_and_(min-height:521px)]:text-[8px]">
                          {p2BadgeText}
                        </span>
                      </div>
                    ) : isP1Pick ? (
                      <span className="pointer-events-none absolute left-0.5 top-0.5 rounded bg-[#ff9933] px-1 py-px font-display text-[7.5px] font-black leading-none text-[#1a0802] shadow-sm [@media(min-width:700px)_and_(min-height:521px)]:text-[8.5px]">
                        1P
                      </span>
                    ) : isP2Pick ? (
                      <span className="pointer-events-none absolute right-0.5 top-0.5 rounded bg-[#2e9bff] px-1 py-px font-display text-[7.5px] font-black leading-none text-[#041326] shadow-sm [@media(min-width:700px)_and_(min-height:521px)]:text-[8.5px]">
                        {p2BadgeText}
                      </span>
                    ) : null}

                    {/* Fighter Name */}
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate px-0.5 pb-0.5 text-center font-display text-[8px] font-extrabold uppercase leading-none tracking-wide text-[#fff2c0] drop-shadow-[0_1px_2px_rgba(0,0,0,1)] [@media(min-width:700px)_and_(min-height:521px)]:text-[9px] [@media(max-height:520px)]:text-[7.5px]">
                      {TILE_NAMES[f.id]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Inline Stage Selector Row (or Endless Summary Line) */}
            {isEndless ? (
              <div className="flex items-center justify-center gap-1.5 rounded-lg border border-[#f97316]/35 bg-black/45 px-2 py-1 text-center font-display text-[9.5px] font-extrabold uppercase tracking-wider text-[#fde68a] [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[8px]">
                <Flame className="h-3 w-3 shrink-0 text-[#f97316]" aria-hidden="true" />
                <span className="truncate">RANDOM ARENAS · 1-ROUND KOs · +30% HP PER KO</span>
              </div>
            ) : (
              <div
                role="group"
                aria-label="Select 3D Stage"
                className="flex flex-wrap items-center justify-center gap-1 [@media(min-width:700px)_and_(min-height:521px)]:flex-nowrap [@media(min-width:700px)_and_(min-height:521px)]:justify-between [@media(max-height:520px)]:gap-0.5"
              >
                <div className="flex shrink-0 items-center gap-1 pr-0.5 font-display text-[9px] font-extrabold uppercase tracking-wider text-[#ffe3a0]/90 [@media(max-height:520px)]:hidden">
                  <MapPin className="h-2.5 w-2.5 text-[#ffb000]" aria-hidden="true" />
                  <span>STAGE</span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-1 [@media(min-width:700px)_and_(min-height:521px)]:flex-1 [@media(min-width:700px)_and_(min-height:521px)]:flex-nowrap [@media(min-width:700px)_and_(min-height:521px)]:justify-end [@media(max-height:520px)]:w-full [@media(max-height:520px)]:flex-wrap [@media(max-height:520px)]:justify-center [@media(min-width:800px)_and_(max-height:520px)]:flex-nowrap [@media(min-width:800px)_and_(max-height:520px)]:justify-between">
                  {STAGE_LIST.map((st, idx) => {
                    const selected = st.id === stageId;
                    const stageLocked = !isOnline && idx + 1 > playerProfile.highestStage;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={!canPickStage}
                        onClick={() => {
                          if (canPickStage) onSelectStage(st.id);
                        }}
                        aria-pressed={selected}
                        aria-label={`Stage ${idx + 1}: ${st.name}${stageLocked ? ' (Locked)' : ''}`}
                        title={`${st.name} — ${st.subtitle}${
                          !isOnline ? ` (AI LV.${STAGE_AI_TIER[st.id] ?? 1})` : ''
                        }`}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 font-display text-[8.5px] font-extrabold uppercase tracking-wide transition-all active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(min-width:920px)_and_(min-height:521px)]:px-2 [@media(min-width:920px)_and_(min-height:521px)]:text-[9.5px] [@media(max-height:520px)]:gap-0.5 [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[7.5px] ${
                          selected
                            ? 'border-[#fff2c0] bg-[#ffb000] text-[#220a00] shadow-[0_0_12px_rgba(255,176,0,0.45)]'
                            : canPickStage
                              ? stageLocked
                                ? 'cursor-pointer border-white/14 bg-black/45 text-white/55 hover:border-[#ffb000]/70'
                                : 'cursor-pointer border-white/18 bg-black/52 text-[#f5e6c4] hover:border-[#ffb000]/75 hover:bg-[#2a1608]/80'
                              : 'cursor-not-allowed border-white/10 bg-black/35 text-white/40'
                        }`}
                      >
                        {stageLocked ? (
                          <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: selected ? '#220a00' : st.accentHex,
                            }}
                          />
                        )}
                        <span>{STAGE_SHORT_NAMES[st.id]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Inline CPU Difficulty + Primary Action CTA Row */}
            <div className="flex flex-col items-stretch gap-1.5 min-[700px]:flex-row min-[700px]:items-center min-[700px]:justify-between [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-center [@media(max-height:520px)]:gap-1.5">
              {/* Left side: CPU Difficulty (offline VS CPU) or compact contextual tag */}
              {!isOnline && !isEndless ? (
                <div
                  data-testid="cpu-difficulty-selector"
                  role="group"
                  aria-label="CPU Difficulty"
                  className="flex items-center justify-center gap-1 min-[700px]:justify-start"
                >
                  <span className="mr-0.5 font-display text-[9px] font-extrabold uppercase tracking-wider text-[#d6c5a3] [@media(max-height:520px)]:text-[8px]">
                    CPU
                  </span>
                  {DIFFICULTIES.map((d) => {
                    const active = difficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectDifficulty(d.id)}
                        className={`cursor-pointer rounded-md border px-2 py-0.5 font-display text-[9.5px] font-extrabold uppercase tracking-wider transition-all active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-[#ffe3a0] [@media(min-width:920px)_and_(min-height:521px)]:px-2.5 [@media(min-width:920px)_and_(min-height:521px)]:text-[10px] [@media(max-height:520px)]:px-1.5 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[8.5px] ${
                          active
                            ? 'border-[#fff2c0] bg-[#ffb000] text-[#220a00] shadow-[0_0_10px_rgba(255,176,0,0.4)]'
                            : 'border-white/18 bg-black/48 text-[#e7d6b3] hover:border-[#ffb000]/70'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                  <span
                    title={`${activeStage.name} AI Tier`}
                    className="ml-0.5 hidden font-mono-num text-[9px] font-bold text-[#ffe3a0]/75 [@media(min-width:920px)_and_(min-height:521px)]:inline"
                  >
                    LV.{stageAiTier}
                  </span>
                </div>
              ) : isEndless ? (
                <div className="flex items-center justify-center gap-1.5 font-mono-num text-[10px] font-extrabold text-[#fde68a] min-[700px]:justify-start [@media(max-height:520px)]:text-[8.5px]">
                  <Coins className="h-3 w-3 shrink-0 text-[#facc15]" aria-hidden="true" />
                  <span>{`ENTRY ${formatCoins(ENDLESS_ENTRY_COIN_COST)}`}</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-1 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#86efac] min-[700px]:justify-start">
                  <span className="truncate">{activeStage.name}</span>
                </div>
              )}

              {/* Right side: Primary Action CTA */}
              {isLocalFighterLocked ? (
                <button
                  type="button"
                  data-testid="unlock-fighter-btn"
                  onClick={() => setUnlockModalFighterId(localSelectedId)}
                  aria-label={`Unlock ${localSelectedCfg.name} (${localFighterCost} coins or ${localFighterAds.watched}/${localFighterAds.required} ads)`}
                  title={`Unlock ${localSelectedCfg.name}`}
                  className="theme-cta-primary flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-1.5 font-display text-base font-black uppercase italic tracking-wider transition hover:brightness-110 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-white [@media(min-width:700px)_and_(min-height:521px)]:min-w-[190px] [@media(max-height:520px)]:min-w-[136px] [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-xs"
                >
                  <Lock className="h-3.5 w-3.5 shrink-0 [@media(max-height:520px)]:h-3 [@media(max-height:520px)]:w-3" aria-hidden="true" />
                  <span>{`UNLOCK ${SHORT_NAMES[localSelectedId]}`}</span>
                </button>
              ) : isStageLocked && canStartFight ? (
                <button
                  type="button"
                  data-testid="unlock-stage-btn"
                  disabled={safeCoins < activeStageCost}
                  onClick={() => onUnlockStage(activeStageNum)}
                  aria-label={`Unlock Stage ${activeStageNum} for ${formatCoins(activeStageCost)} coins`}
                  title={`Unlock Stage ${activeStageNum} for ${formatCoins(activeStageCost)} coins`}
                  className="theme-cta-primary flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-1.5 font-display text-base font-black uppercase italic tracking-wider transition hover:brightness-110 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-white [@media(min-width:700px)_and_(min-height:521px)]:min-w-[190px] [@media(max-height:520px)]:min-w-[136px] [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-xs"
                >
                  <Lock className="h-3.5 w-3.5 shrink-0 [@media(max-height:520px)]:h-3 [@media(max-height:520px)]:w-3" aria-hidden="true" />
                  <span>{`UNLOCK S${activeStageNum} (${formatCoins(activeStageCost)})`}</span>
                </button>
              ) : canStartFight ? (
                <button
                  type="button"
                  data-start="true"
                  data-testid={isEndless ? 'start-endless-btn' : 'start-normal-btn'}
                  onClick={onStartFight}
                  className="cta-pulse flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[#fff2c0] bg-gradient-to-b from-[#ffdf5e] via-[#ffb000] to-[#e06a00] px-6 py-1.5 font-display text-lg font-black uppercase italic tracking-[0.09em] text-[#260b00] shadow-[0_8px_22px_rgba(224,106,0,0.52)] transition-transform hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-white [@media(min-width:700px)_and_(min-height:521px)]:min-w-[200px] [@media(min-width:920px)_and_(min-height:521px)]:text-xl [@media(max-height:520px)]:min-w-[136px] [@media(max-height:520px)]:px-4 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-sm"
                >
                  <Swords className="h-4 w-4 shrink-0 text-[#260b00] [@media(max-height:520px)]:h-3.5 [@media(max-height:520px)]:w-3.5" aria-hidden="true" />
                  <span>{isEndless ? 'START ENDLESS!' : 'FIGHT!'}</span>
                  {isEndless && (
                    <span
                      data-testid="select-endless-entry-badge"
                      className="ml-0.5 rounded bg-black/65 px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold not-italic tracking-normal text-[#fde047] [@media(max-height:520px)]:text-[7.5px]"
                    >
                      Entry: {formatCoins(ENDLESS_ENTRY_COIN_COST)} Coins
                    </span>
                  )}
                </button>
              ) : (
                <div
                  data-testid="waiting-for-host-badge"
                  className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#ffb000]/75 bg-black/72 px-4 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#ffe3a0] [@media(min-width:700px)_and_(min-height:521px)]:text-sm [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[10px]"
                >
                  <span>WAITING FOR HOST TO START...</span>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Dual Unlock Modal (Coins OR Rewarded Ads) */}
      {unlockModalFighterId && (
        <div className="pointer-events-auto">
          <UnlockFighterModal
            fighterId={unlockModalFighterId}
            playerProfile={playerProfile}
            onUnlockWithCoins={onUnlockFighter}
            onRequestRewardedAd={onRequestRewardedAd}
            onClose={() => setUnlockModalFighterId(null)}
          />
        </div>
      )}
    </div>
  );
}
