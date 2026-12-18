import { useEffect, useRef, useState } from 'react';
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
import { FullscreenButton } from './FullscreenButton';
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
  isFullscreen: boolean;
  fullscreenSupported: boolean;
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
  onToggleFullscreen: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onStartFight: () => void;
}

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
  isFullscreen,
  fullscreenSupported,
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
  onToggleFullscreen,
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

  const [unlockModalFighterId, setUnlockModalFighterId] = useState<FighterId | null>(null);

  const p1CardRefs = useRef<Partial<Record<FighterId, HTMLButtonElement | null>>>({});
  const p2CardRefs = useRef<Partial<Record<FighterId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    p1CardRefs.current[p1Id]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [p1Id]);

  useEffect(() => {
    p2CardRefs.current[p2Id]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [p2Id]);

  const leftTag = isHost ? '1P · YOU (HOST)' : isGuest ? '1P · HOST' : '1P · YOU';
  const rightTag = isGuest ? '2P · YOU' : isHost ? '2P · FRIEND' : isEndless ? 'SURVIVAL' : 'CPU';

  return (
    <div className="safe-pad-select pointer-events-none fixed inset-0 z-30 flex h-[100dvh] w-full flex-col justify-between overflow-hidden select-none touch-none sm:px-5 sm:py-3.5">
      {/* TOP BROADCAST HEADER */}
      <header className="select-header pointer-events-auto mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-1.5 sm:gap-2">
        <div className="select-header-badge arcade-glass-accent flex min-w-0 items-center gap-1.5 rounded-2xl px-2 py-1.5 sm:gap-2 sm:px-3">
          {isOnline ? (
            <span
              data-testid="select-mode-indicator"
              className="select-mode-pill flex shrink-0 items-center gap-1 rounded-lg bg-[#16a34a] px-1.5 py-0.5 font-display text-xs font-extrabold tracking-widest text-white sm:gap-1.5 sm:px-2"
            >
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-white sm:h-2 sm:w-2" aria-hidden="true" />
              {`ONLINE 2P · #${roomCode}`}
            </span>
          ) : (
            <div
              data-testid="select-mode-indicator"
              role="group"
              aria-label="Game Mode"
              className="flex shrink-0 items-center rounded-xl border border-white/15 bg-black/45 p-0.5"
            >
              <button
                type="button"
                data-testid="mode-normal-btn"
                aria-pressed={!isEndless}
                onClick={() => onChangeGameMode('normal')}
                className={`cursor-pointer rounded-lg px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider transition active:scale-[0.96] sm:px-2 sm:text-xs ${
                  !isEndless
                    ? 'bg-[#dc2626] text-white shadow-[0_2px_10px_rgba(220,38,38,0.45)]'
                    : 'text-[#d6d3d1] hover:text-white'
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
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider transition active:scale-[0.96] sm:px-2 sm:text-xs ${
                  isEndless
                    ? 'bg-gradient-to-r from-[#ea580c] to-[#dc2626] text-white shadow-[0_2px_10px_rgba(234,88,12,0.5)]'
                    : 'text-[var(--theme-primary)] hover:text-white'
                }`}
              >
                <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>ENDLESS</span>
                <span className="hidden rounded bg-black/50 px-1 py-0.2 font-mono-num text-[9px] font-extrabold text-[var(--theme-primary)] md:inline">
                  {formatCoins(ENDLESS_ENTRY_COIN_COST)}
                </span>
              </button>
            </div>
          )}

          <h1 className="select-header-title hidden truncate py-0.5 font-display text-lg font-bold uppercase leading-[1.18] tracking-wider text-[var(--theme-primary)] sm:block sm:text-2xl">
            {isEndless ? 'ENDLESS SURVIVAL' : 'SELECT FIGHTERS'}
          </h1>

          <span
            data-testid="select-coins-badge"
            className="select-header-coins inline-flex shrink-0 items-center gap-1 border-l border-white/15 pl-2 font-mono-num text-xs font-extrabold text-[var(--theme-primary)] sm:pl-2.5"
          >
            <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{formatCoins(safeCoins)}</span>
          </span>

          {/* Repeatable 3-Match Aura Shop Trigger */}
          {!isOnline && (
            <button
              type="button"
              data-testid="open-aura-shop-btn"
              onClick={onOpenAuraShop}
              title="Equip 3-Match Visual Auras (Golden Lightning & Fire Punch Trail)"
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider transition active:scale-[0.96] sm:text-xs ${
                hasAnyAura
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-bg-tint)] text-white shadow-[0_0_12px_var(--theme-glow)]'
                  : 'border-white/20 bg-white/5 text-[var(--theme-primary)] hover:border-[var(--theme-primary)]'
              }`}
            >
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>AURAS</span>
              {goldenMatchesLeft > 0 && (
                <span className="font-mono-num text-[10px] text-[#fef08a]">⚡{goldenMatchesLeft}</span>
              )}
              {fireMatchesLeft > 0 && (
                <span className="font-mono-num text-[10px] text-[#fdba74]">🔥{fireMatchesLeft}</span>
              )}
            </button>
          )}

          {/* Free Coins Rewarded Ad (Uses CrazyGames SDK or 5s Placeholder) */}
          {!isOnline && (
            <button
              type="button"
              data-testid="free-coins-ad-btn"
              disabled={freeCoinsAdBusy}
              onClick={() => void onWatchFreeCoinsAd()}
              title="Watch a short ad for +50 Free Coins"
              className="select-header-ad-btn inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#38bdf8]/75 bg-[#0c4a6e]/85 px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#e0f2fe] transition hover:bg-[#0284c7] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 sm:px-2"
            >
              <Tv className="h-3 w-3 shrink-0 text-[#fde047]" aria-hidden="true" />
              <span>{freeCoinsAdBusy ? 'AD...' : '+50 COINS'}</span>
            </button>
          )}
        </div>

        <div className="select-header-actions flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onOpenHowToPlay}
            className="select-help-btn arcade-glass-btn flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 rounded-xl px-2.5 py-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] active:scale-[0.95] sm:gap-1.5 sm:px-3 sm:text-base"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="select-help-label-full hidden md:inline">HOW TO PLAY</span>
            <span className="select-help-label-short md:hidden">HELP</span>
          </button>

          <ThemeSwitcherButton themeId={themeId} onCycleTheme={onCycleTheme} compact />

          <button
            type="button"
            data-testid="select-settings-btn"
            aria-label="Settings"
            title="Settings & Test Supers"
            onClick={onOpenSettings}
            className="select-util-btn arcade-glass-btn flex cursor-pointer items-center justify-center shrink-0 rounded-xl p-1.5 text-[var(--theme-primary)] active:scale-[0.95] sm:h-9 sm:w-9 sm:p-2"
          >
            <Settings className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="global-mute-btn"
            aria-label={globalMuted ? 'Unmute All Audio' : 'Mute All Audio'}
            aria-pressed={globalMuted}
            title={globalMuted ? 'Audio Muted (Click to Unmute)' : 'Mute All Audio (M)'}
            onClick={onToggleGlobalMute}
            className={`select-util-btn arcade-glass-btn flex cursor-pointer items-center justify-center shrink-0 rounded-xl p-1.5 active:scale-[0.95] sm:h-9 sm:w-9 sm:p-2 ${
              globalMuted
                ? 'border-[#ef4444]/85 text-[#f87171]'
                : 'text-[var(--theme-primary)]'
            }`}
          >
            {globalMuted ? (
              <VolumeX className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
            )}
          </button>

          <FullscreenButton
            isFullscreen={isFullscreen}
            isSupported={fullscreenSupported}
            onToggle={onToggleFullscreen}
            variant="select"
          />
        </div>
      </header>

      {/* MIDDLE OPEN-CENTER ARENA SHOWCASE — Scrollable Left 1P Strip | Live 3D Face-Off | Scrollable Right CPU/2P Strip */}
      <div className="select-middle mx-auto flex min-h-0 w-full max-w-6xl flex-1 items-stretch justify-between gap-2 py-2">
        {/* LEFT: 1P Portrait Strip (Exact 10-Slot Sequence, Vertically Scrollable) */}
        <aside
          data-testid="p1-roster-panel"
          className="select-strip arcade-glass-accent pointer-events-auto flex h-full max-h-full min-h-0 w-[172px] shrink-0 flex-col rounded-2xl p-2 sm:w-[228px]"
        >
          <div className="select-strip-header mb-1.5 flex shrink-0 items-center justify-between gap-1 border-b border-white/15 pb-1">
            <span
              className="flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider"
              style={{
                backgroundColor: 'var(--theme-primary)',
                color: 'var(--theme-text-on-primary)',
              }}
            >
              {!canPickP1 && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
              <span className="truncate">{leftTag}</span>
            </span>
            <span className="shrink-0 font-mono-num text-[11px] font-bold text-[var(--theme-primary)]">
              HP {p1Cfg.maxHp}
            </span>
          </div>

          <div
            data-testid="p1-roster-scroll"
            className="select-strip-list select-roster-scroll flex min-h-0 flex-1 flex-col gap-1 pr-1"
          >
            {ROSTER_SLOTS.map((slot) => {
              const f = slot.fighter;
              const selected = f.id === p1Id;
              const locked =
                !isOnline &&
                f.id !== 'sheru' &&
                !playerProfile.unlockedFighters.includes(f.id);
              const unlockCost = sanitizeCoinInt(FIGHTER_UNLOCK_COSTS[f.id] ?? 150, 150);
              const requiredAds = FIGHTER_UNLOCK_ADS[f.id] ?? 0;
              const adProg = getFighterAdProgress(playerProfile, f.id);

              return (
                <button
                  key={f.id}
                  ref={(el) => {
                    p1CardRefs.current[f.id] = el;
                  }}
                  type="button"
                  data-testid={`p1-fighter-${f.id}`}
                  data-locked={locked ? 'true' : 'false'}
                  disabled={!canPickP1}
                  onClick={() => {
                    if (!canPickP1) return;
                    onSelectP1(f.id);
                    if (locked) {
                      setUnlockModalFighterId(f.id);
                    }
                  }}
                  aria-label={`Select Player 1 ${f.name} (${f.maxHp} HP)${
                    locked ? ` (Locked, ${unlockCost} coins or ${adProg.watched}/${requiredAds} ads)` : ''
                  }`}
                  aria-pressed={selected}
                  className={`select-fighter-btn flex min-h-[54px] shrink-0 items-center gap-2 rounded-xl border px-2 py-1 text-left transition-all active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-white ${
                    selected
                      ? 'border-[var(--theme-primary)] bg-gradient-to-r from-[#dc2626]/90 to-[#991b1b]/85 shadow-[0_0_16px_var(--theme-glow)]'
                      : canPickP1
                        ? 'cursor-pointer border-white/12 bg-white/5 hover:border-[var(--theme-primary)] hover:bg-white/10'
                        : 'cursor-not-allowed border-white/10 bg-black/30 opacity-65'
                  }`}
                >
                  <div className="relative shrink-0">
                    <FighterPortrait
                      id={f.id}
                      alt={f.name}
                      className={`select-fighter-avatar h-10 w-10 shrink-0 rounded-lg border border-black/60 object-cover sm:h-11 sm:w-11 ${
                        locked ? 'grayscale opacity-70' : ''
                      }`}
                    />
                    {locked && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[#facc15]">
                        <Lock className="h-4 w-4 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="select-fighter-name truncate py-0.5 pr-1.5 font-display text-sm font-bold uppercase leading-[1.2] text-white sm:text-base">
                        {SHORT_NAMES[f.id]}
                      </span>
                      <span className="shrink-0 font-mono-num text-[9px] font-bold text-[#fde047]/90">
                        {f.maxHp}
                      </span>
                    </div>
                    {locked ? (
                      <div className="select-fighter-special mt-0.5 flex items-center gap-1.5 truncate font-mono-num text-[9px] font-extrabold text-[#fef08a] sm:text-[10px]">
                        <span className="inline-flex items-center gap-0.5 text-[#facc15]">
                          <Coins className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          {formatCoins(unlockCost)}
                        </span>
                        <span className="text-white/40">|</span>
                        <span className="inline-flex items-center gap-0.5 text-[#7dd3fc]">
                          <Tv className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          {adProg.watched}/{requiredAds}
                        </span>
                      </div>
                    ) : (
                      <div className="select-fighter-special mt-0.5 truncate text-[10px] font-semibold text-[#fef08a] sm:text-[11px]">
                        {f.special.shortLabel}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="select-strip-footer mt-1.5 shrink-0 border-t border-white/15 pt-1.5 text-[10px] leading-tight text-[#e7e5e4]">
            <div className="flex items-center justify-between gap-1">
              <span className="truncate font-bold uppercase text-[#facc15]">{p1Cfg.name}</span>
              {!canPickP1 && (
                <span className="shrink-0 text-[9px] font-bold uppercase text-[#a8a29e]">
                  HOST PICKS
                </span>
              )}
            </div>
            <div className="mt-0.5 truncate text-[#d6d3d1]">
              <strong className="text-white">[E]</strong> {p1Cfg.special.name}
            </div>
          </div>
        </aside>

        {/* CENTER: Unobstructed Live 3D Stage & Fighters Face-Off */}
        <div className="select-center-col flex min-w-0 flex-1 flex-col items-center justify-between self-stretch py-2">
          <div className="flex flex-col items-center gap-1">
            <div
              className="select-vs-badge inline-block -skew-x-12 rounded-lg border border-white/30 bg-gradient-to-br from-[#dc2626] to-[#991b1b] px-4 py-0.5 font-display text-2xl font-extrabold italic tracking-widest text-white sm:text-3xl"
              style={{ boxShadow: '0 8px 22px rgba(0,0,0,0.55), 0 0 18px var(--theme-glow)' }}
            >
              <span className="inline-block skew-x-12">VS</span>
            </div>
            {isOnline && (
              <div className="arcade-glass rounded-full border border-[#4ade80]/60 px-3 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#86efac] sm:text-xs">
                1P (HOST) VS 2P (FRIEND)
              </div>
            )}
          </div>

          {/* Bottom Center: Optional 1-Match Power Boosters + Live Nameplates */}
          <div className="flex w-full max-w-xl flex-col items-center gap-1.5 px-1 sm:px-2">
            {!isOnline && (
              <div
                data-testid="match-boosters-bar"
                className="arcade-glass-accent pointer-events-auto flex w-auto max-w-full flex-wrap items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 sm:flex-nowrap sm:gap-1.5"
              >
                <span className="hidden whitespace-nowrap font-display text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-primary)] md:inline">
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
                    className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wide transition active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 sm:px-2 sm:text-[11px] ${
                      boosters.instantSuper
                        ? 'theme-cta-primary'
                        : 'border-white/20 bg-white/5 text-white hover:border-[var(--theme-primary)]'
                    }`}
                  >
                    <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>INSTANT SUPER</span>
                    <span className="font-mono-num text-[10px] opacity-90">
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
                      className="inline-flex cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-lg border border-[#38bdf8]/75 bg-[#0c4a6e]/90 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase text-[#e0f2fe] transition hover:bg-[#0284c7] active:scale-[0.96] disabled:opacity-45"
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
                    className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wide transition active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 sm:px-2 sm:text-[11px] ${
                      boosters.powerFists
                        ? 'border-[#fb923c] bg-[#ea580c] text-white'
                        : 'border-white/20 bg-white/5 text-white hover:border-[#fb923c]'
                    }`}
                  >
                    <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>POWER FISTS +20%</span>
                    <span className="font-mono-num text-[10px] opacity-90">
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
                      className="inline-flex cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-lg border border-[#38bdf8]/75 bg-[#0c4a6e]/90 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase text-[#e0f2fe] transition hover:bg-[#0284c7] active:scale-[0.96] disabled:opacity-45"
                    >
                      <Tv className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>AD</span>
                    </button>
                  )}
                </div>

                {totalBoosterCost > 0 && (
                  <span
                    data-testid="boosters-total-cost"
                    className="shrink-0 whitespace-nowrap font-mono-num text-[10px] font-extrabold text-[var(--theme-primary)]"
                  >
                    -{formatCoins(totalBoosterCost)}
                  </span>
                )}
              </div>
            )}

            <div className="flex w-full items-center justify-between gap-2">
              <div
                className="select-nameplate arcade-glass min-w-0 rounded-xl border-l-4 px-2.5 py-1"
                style={{ borderLeftColor: 'var(--theme-primary)' }}
              >
                <div className="select-nameplate-title truncate py-0.5 pr-2 font-display text-base font-bold uppercase leading-[1.18] text-white sm:text-lg">
                  {p1Cfg.name}
                </div>
                <div className="select-nameplate-sub truncate text-[10px] font-semibold text-[var(--theme-primary)]">
                  {p1Cfg.titleBadge}
                </div>
              </div>
              <div className="select-nameplate arcade-glass min-w-0 rounded-xl border-r-4 border-r-[#ef4444] px-2.5 py-1 text-right">
                <div className="select-nameplate-title truncate py-0.5 pr-2 font-display text-base font-bold uppercase leading-[1.18] text-white sm:text-lg">
                  {isEndless ? 'RANDOM CHALLENGERS' : p2Cfg.name}
                </div>
                <div className="select-nameplate-sub truncate text-[10px] font-semibold text-[#fda4af]">
                  {isEndless ? `BEST STREAK: ${endgameState.endlessBestStreak}` : p2Cfg.titleBadge}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: CPU / 2P Portrait Strip OR Endless Survival Rules Card */}
        {isEndless ? (
          <aside
            data-testid="endless-briefing-panel"
            className="select-strip arcade-glass pointer-events-auto flex h-full max-h-full min-h-0 w-[172px] shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#f97316]/65 p-2 sm:w-[228px] sm:p-2.5"
          >
            <div className="flex shrink-0 items-center justify-between gap-1 border-b border-white/15 pb-1">
              <span className="inline-flex items-center gap-1 bg-[#ea580c] px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-white sm:text-xs">
                <Flame className="h-3 w-3 text-[#fef08a]" aria-hidden="true" />
                <span>SURVIVAL</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono-num text-xs font-extrabold text-[#facc15]">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{endgameState.endlessBestStreak}</span>
              </span>
            </div>

            <div className="select-roster-scroll my-1.5 min-h-0 flex-1 overflow-y-auto pr-0.5">
              <h2 className="font-display text-base font-extrabold uppercase italic leading-tight text-[#facc15] sm:text-lg">
                ENDLESS GAUNTLET
              </h2>
              <p className="mt-0.5 text-[10px] leading-snug text-[#d6d3d1] sm:text-[11px]">
                Fight back-to-back random opponents until KO. Every win raises difficulty & bonus coins!
              </p>

              <ul className="mt-1.5 space-y-1 text-[10px] font-semibold leading-tight text-[#fef3c7] sm:mt-2 sm:space-y-1.5 sm:text-[11px]">
                <li className="border-l-2 border-[#facc15] pl-1.5">
                  Entry: {formatCoins(ENDLESS_ENTRY_COIN_COST)} Coins per run
                </li>
                <li className="border-l-2 border-[#4ade80] pl-1.5">+30% HP healed after each KO</li>
                <li className="border-l-2 border-[#fb923c] pl-1.5">Escalating Coins (60, 80, 100+)</li>
                <li className="border-l-2 border-[#38bdf8] pl-1.5">1-Round KOs · Faster AI each win</li>
              </ul>
            </div>

            <div className="shrink-0 border-t border-white/15 pt-1.5 text-center">
              <div className="text-[9px] font-bold uppercase tracking-widest text-[#a8a29e] sm:text-[10px]">
                YOUR RECORD
              </div>
              <div
                data-testid="endless-best-streak-card"
                className="font-mono-num text-base font-black leading-tight text-[#facc15] sm:text-xl"
              >
                {endgameState.endlessBestStreak} {endgameState.endlessBestStreak === 1 ? 'WIN' : 'WINS'}
              </div>
            </div>
          </aside>
        ) : (
          <aside
            data-testid="p2-roster-panel"
            className="select-strip arcade-glass pointer-events-auto flex h-full max-h-full min-h-0 w-[172px] shrink-0 flex-col rounded-2xl border border-[#ef4444]/60 p-2 shadow-[0_14px_34px_rgba(0,0,0,0.6),0_0_20px_rgba(239,68,68,0.2)] sm:w-[228px]"
          >
            <div className="select-strip-header mb-1.5 flex shrink-0 items-center justify-between gap-1 border-b border-white/15 pb-1">
              <span className="shrink-0 font-mono-num text-[11px] font-bold text-[#fda4af]">
                HP {p2Cfg.maxHp}
              </span>
              <span className="flex items-center gap-1 truncate rounded-md bg-[#dc2626] px-1.5 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-white">
                {!canPickP2 && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                <span className="truncate">{rightTag}</span>
              </span>
            </div>

            <div
              data-testid="p2-roster-scroll"
              className="select-strip-list select-roster-scroll flex min-h-0 flex-1 flex-col gap-1 pr-1"
            >
              {ROSTER_SLOTS.map((slot) => {
                const f = slot.fighter;
                const selected = f.id === p2Id;
                return (
                  <button
                    key={f.id}
                    ref={(el) => {
                      p2CardRefs.current[f.id] = el;
                    }}
                    type="button"
                    data-testid={`p2-fighter-${f.id}`}
                    disabled={!canPickP2}
                    onClick={() => {
                      if (canPickP2) onSelectP2(f.id);
                    }}
                    aria-label={`Select ${isOnline ? 'Player 2' : 'CPU Opponent'} ${f.name} (${f.maxHp} HP)`}
                    aria-pressed={selected}
                    className={`select-fighter-btn flex min-h-[54px] shrink-0 flex-row-reverse items-center gap-2 rounded-xl border px-2 py-1 text-right transition-all active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-white ${
                      selected
                        ? 'border-[#ef4444] bg-gradient-to-l from-[#dc2626]/90 to-[#7f1d1d]/85 shadow-[0_0_16px_rgba(239,68,68,0.4)]'
                        : canPickP2
                          ? 'cursor-pointer border-white/12 bg-white/5 hover:border-[#ef4444]/75 hover:bg-white/10'
                          : 'cursor-not-allowed border-white/10 bg-black/30 opacity-65'
                    }`}
                  >
                    <FighterPortrait
                      id={f.id}
                      alt={f.name}
                      className="select-fighter-avatar h-10 w-10 shrink-0 rounded-lg border border-black/60 object-cover sm:h-11 sm:w-11"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="shrink-0 font-mono-num text-[9px] font-bold text-[#fda4af]/90">
                          {f.maxHp}
                        </span>
                        <span className="select-fighter-name truncate py-0.5 pr-1.5 font-display text-sm font-bold uppercase leading-[1.2] text-white sm:text-base">
                          {SHORT_NAMES[f.id]}
                        </span>
                      </div>
                      <div className="select-fighter-special mt-0.5 truncate text-[10px] font-semibold text-[#fecdd3] sm:text-[11px]">
                        {f.special.shortLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="select-strip-footer mt-1.5 shrink-0 border-t border-white/15 pt-1.5 text-right text-[10px] leading-tight text-[#e7e5e4]">
              <div className="flex items-center justify-between gap-1">
                {!canPickP2 ? (
                  <span className="shrink-0 text-[9px] font-bold uppercase text-[#a8a29e]">
                    FRIEND PICKS
                  </span>
                ) : (
                  <span />
                )}
                <span className="truncate font-bold uppercase text-[#fb7185]">{p2Cfg.name}</span>
              </div>
              <div className="mt-0.5 truncate text-[#d6d3d1]">{p2Cfg.special.name}</div>
            </div>
          </aside>
        )}
      </div>

      {/* BOTTOM DOCKED CONTROL BAR: Stage Pills | CPU Difficulty (Normal Offline) | FIGHT! or UNLOCK CTA */}
      <footer className="select-footer arcade-glass-accent pointer-events-auto mx-auto flex w-full max-w-6xl shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2">
        {isEndless ? (
          <div className="flex min-w-0 items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#fde68a]">
            <Flame className="h-4 w-4 shrink-0 text-[#f97316]" aria-hidden="true" />
            <span className="truncate">RANDOM ARENAS · ESCALATING DIFFICULTY · +30% HP PER KO</span>
          </div>
        ) : (
          <>
            {/* Stage Compact Selector */}
            <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
              <div className="flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[var(--theme-primary)]">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">STAGE:</span>
              </div>
              <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Select 3D Stage">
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
                      title={`${st.name} — ${st.subtitle}`}
                      className={`select-stage-btn inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 font-display text-xs font-extrabold uppercase tracking-wide transition-all active:scale-[0.95] sm:px-2.5 sm:text-sm ${
                        selected
                          ? 'theme-cta-primary'
                          : canPickStage
                            ? stageLocked
                              ? 'cursor-pointer border-white/15 bg-white/5 text-white/60 hover:border-[var(--theme-primary)]'
                              : 'cursor-pointer border-white/20 bg-white/8 text-white hover:border-[var(--theme-primary)]'
                            : 'cursor-not-allowed border-white/15 bg-black/35 text-white/45'
                      }`}
                    >
                      {stageLocked && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                      <span>{idx + 1}</span>
                    </button>
                  );
                })}
              </div>
              <span className="hidden max-w-[165px] truncate text-xs font-bold text-[#fde68a] xl:inline">
                {activeStage.name}
                {!isOnline && (
                  <span className="ml-1.5 font-mono-num text-[10px] text-[var(--theme-primary)]">
                    (AI LV.{stageAiTier})
                  </span>
                )}
              </span>
            </div>

            {/* CPU Difficulty Selector (Hidden in Friend Room 2P mode) */}
            {!isOnline && (
              <div
                data-testid="cpu-difficulty-selector"
                className="flex shrink-0 items-center gap-1"
                role="group"
                aria-label="CPU Difficulty"
              >
                <span className="hidden font-display text-xs font-extrabold uppercase tracking-wider text-[#a8a29e] md:inline">
                  CPU:
                </span>
                {DIFFICULTIES.map((d) => {
                  const active = difficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectDifficulty(d.id)}
                      aria-pressed={active}
                      className={`select-diff-btn cursor-pointer shrink-0 rounded-lg border px-2 py-1 font-display text-xs font-extrabold uppercase tracking-wider transition-all active:scale-[0.95] sm:px-2.5 sm:text-sm ${
                        active
                          ? 'theme-cta-primary'
                          : 'border-white/20 bg-white/8 text-white hover:border-[var(--theme-primary)]'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Right Action: Dual Unlock Modal CTA (if locked) or FIGHT! Button */}
        <div className="flex shrink-0 items-center gap-2">
          {isLocalFighterLocked ? (
            <button
              type="button"
              data-testid="unlock-fighter-btn"
              onClick={() => setUnlockModalFighterId(localSelectedId)}
              aria-label={`Unlock ${p1Cfg.name} (${localFighterCost} coins or ${localFighterAds.watched}/${localFighterAds.required} ads)`}
              title={`Unlock ${p1Cfg.name}`}
              className="select-fight-btn theme-cta-primary flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-4 py-1.5 font-display text-lg font-extrabold uppercase tracking-wider transition hover:brightness-110 active:scale-[0.96] sm:px-5 sm:text-xl"
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>UNLOCK {SHORT_NAMES[localSelectedId]}</span>
            </button>
          ) : isStageLocked && canStartFight ? (
            <button
              type="button"
              data-testid="unlock-stage-btn"
              disabled={safeCoins < activeStageCost}
              onClick={() => onUnlockStage(activeStageNum)}
              aria-label={`Unlock Stage ${activeStageNum} for ${formatCoins(activeStageCost)} coins`}
              title={`Unlock Stage ${activeStageNum} for ${formatCoins(activeStageCost)} coins`}
              className="select-fight-btn theme-cta-primary flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-4 py-1.5 font-display text-lg font-extrabold uppercase tracking-wider transition hover:brightness-110 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-55 sm:px-5 sm:text-xl"
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>UNLOCK S{activeStageNum} ({formatCoins(activeStageCost)})</span>
            </button>
          ) : canStartFight ? (
            <button
              type="button"
              data-start="true"
              data-testid={isEndless ? 'start-endless-btn' : 'start-normal-btn'}
              onClick={onStartFight}
              className="select-fight-btn flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-white/35 bg-gradient-to-r from-[#dc2626] via-[#ef4444] to-[#dc2626] px-5 py-1.5 font-display text-xl font-extrabold uppercase italic tracking-wider text-white shadow-[0_8px_24px_rgba(220,38,38,0.5),0_0_16px_var(--theme-glow)] transition-transform hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-white sm:px-7 sm:text-2xl"
            >
              <Swords className="h-4 w-4 text-[var(--theme-primary)] sm:h-5 sm:w-5" aria-hidden="true" />
              <span>{isEndless ? 'START ENDLESS!' : 'FIGHT!'}</span>
              {isEndless && (
                <span
                  data-testid="select-endless-entry-badge"
                  className="ml-1 rounded-md bg-black/60 px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold not-italic tracking-normal text-[var(--theme-primary)]"
                >
                  Entry: {formatCoins(ENDLESS_ENTRY_COIN_COST)} Coins
                </span>
              )}
            </button>
          ) : (
            <div
              data-testid="waiting-for-host-badge"
              className="arcade-glass flex items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--theme-primary)] px-4 py-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base"
            >
              <span>WAITING FOR HOST TO START...</span>
            </div>
          )}
        </div>
      </footer>

      {/* Sleek Dual Unlock Modal (Coins OR Rewarded Ads) */}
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
