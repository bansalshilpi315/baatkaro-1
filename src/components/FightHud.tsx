import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Pause, Volume2, VolumeX } from 'lucide-react';
import { FIGHTER_CONFIGS } from '../game/characters';
import { isFormFieldTarget } from '../utils/formTarget';
import type { OnlineRole } from '../game/friendRoomProtocol';
import type { FighterId, FloatingCallout, HudSnapshot, StageId } from '../game/types';
import {
  clampJoystickAnchor,
  computeJoystickOutput,
  JOYSTICK_ACTIVE_OPACITY,
  JOYSTICK_DEADZONE_PX,
  JOYSTICK_IDLE_BOTTOM_PX,
  JOYSTICK_IDLE_LEFT_PX,
  JOYSTICK_IDLE_OPACITY,
  JOYSTICK_MAX_RADIUS_PX,
  JOYSTICK_TOP_EXCLUSION_PX,
  type JoystickAnchor,
} from '../game/virtualJoystick';
import { getEnglishSubtitle } from '../game/dialogue';
import { FighterPortrait } from './FighterPortrait';
import { ThemeSwitcherButton } from './ThemeSwitcherButton';
import {
  getActionButtonHints,
  shouldShowTouchControls,
  type DeviceMode,
} from '../game/deviceMode';
import type { ThemeId } from '../game/theme';
import type { TutorialMobileHighlight } from '../game/tutorialState';

import type { ActiveAuraFlags } from '../game/endgameProgression';

export interface EndlessTransitionBanner {
  streak: number;
  coinsEarned: number;
  nextOpponentName: string;
}

interface FightHudProps {
  p1Id: FighterId;
  p2Id: FighterId;
  stageId: StageId;
  hud: HudSnapshot;
  callouts: FloatingCallout[];
  globalMuted: boolean;
  onlineRole?: OnlineRole;
  roomCode?: string;
  deviceMode?: DeviceMode | null;
  tutorialHighlight?: TutorialMobileHighlight;
  activeAuras?: ActiveAuraFlags;
  powerFistsActive?: boolean;
  endlessTransitionBanner?: EndlessTransitionBanner | null;
  themeId: ThemeId;
  onCycleTheme: () => void;
  onPause: () => void;
  onToggleGlobalMute: () => void;
  onSkipIntro: () => void;
  onTouchDirection: (dir: { left: boolean; right: boolean; up: boolean; down: boolean }) => void;
  onTouchAction: (action: 'punch' | 'kick' | 'grab' | 'special' | 'superMove') => void;
}

function CompactSpeechBubble({
  bubble,
}: {
  bubble: HudSnapshot['speechBubbles'][number];
}) {
  const [visibleChars, setVisibleChars] = useState(0);

  useEffect(() => {
    setVisibleChars(1);
    const total = bubble.text.length;
    if (total <= 1) return;
    let count = 1;
    const stepMs = Math.max(12, Math.min(20, Math.floor(540 / total)));
    const timer = window.setInterval(() => {
      count += 2;
      if (count >= total) {
        setVisibleChars(total);
        window.clearInterval(timer);
      } else {
        setVisibleChars(count);
      }
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [bubble.id, bubble.text]);

  const tailPosClass =
    bubble.tailSide === 'left'
      ? '-left-[5px] top-1/2 -translate-y-1/2 border-b-2 border-l-2'
      : bubble.tailSide === 'right'
        ? '-right-[5px] top-1/2 -translate-y-1/2 border-t-2 border-r-2'
        : '-bottom-[5px] left-1/2 -translate-x-1/2 border-r-2 border-b-2';

  const revealed = bubble.text.slice(0, Math.max(1, visibleChars));
  const englishSubtitle = getEnglishSubtitle(bubble.text);

  return (
    <div
      data-testid="comic-speech-bubble"
      data-slot={bubble.slot}
      className="pointer-events-none fixed z-30"
      style={{
        left: `${bubble.screenX}px`,
        top: `${bubble.screenY}px`,
        opacity: bubble.opacity,
        transform: 'translate(-50%, -100%)',
      }}
    >
      <div className="comic-bubble-pop relative flex max-w-[16rem] flex-col gap-0.5 rounded-2xl border-2 border-[#110b08] bg-white/95 px-3 py-1 text-[#110b08] shadow-[3px_3px_0_#110b08] sm:max-w-[22rem] sm:px-3.5 sm:py-1.5">
        <div className="flex items-center gap-1.5">
          <span className="shrink-0 rounded-full bg-[#dc2626] px-1.5 py-0.5 font-display text-[9px] font-extrabold uppercase leading-none tracking-wider text-white sm:text-[10px]">
            {bubble.speakerName.split(' ')[0]}
          </span>
          <span
            data-testid="comic-speech-line"
            className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-display text-[11px] font-extrabold leading-none tracking-wide text-[#110b08] sm:text-xs"
          >
            &ldquo;{revealed}&rdquo;
          </span>
        </div>
        {englishSubtitle && (
          <span
            data-testid="comic-speech-subtitle"
            className="truncate pl-0.5 text-[9px] font-semibold leading-tight text-[#44403c] sm:text-[10px]"
          >
            {englishSubtitle}
          </span>
        )}
        <div
          aria-hidden="true"
          className={`absolute h-2 w-2 rotate-45 border-[#110b08] bg-white/95 ${tailPosClass}`}
        />
      </div>
    </div>
  );
}

export function FightHud({
  p1Id,
  p2Id,
  hud,
  callouts,
  globalMuted,
  onlineRole = 'offline',
  roomCode = '',
  deviceMode = null,
  tutorialHighlight = null,
  activeAuras,
  powerFistsActive = false,
  endlessTransitionBanner = null,
  themeId,
  onCycleTheme,
  onPause,
  onToggleGlobalMute,
  onSkipIntro,
  onTouchDirection,
  onTouchAction,
}: FightHudProps) {
  const showTouchControls = shouldShowTouchControls(deviceMode);
  const actionHints = getActionButtonHints(deviceMode);
  const p1Cfg = FIGHTER_CONFIGS[p1Id];
  const p2Cfg = FIGHTER_CONFIGS[p2Id];
  const isGuest = onlineRole === 'guest';
  const isOnline = onlineRole !== 'offline';
  const localCfg = isGuest ? p2Cfg : p1Cfg;
  const leftRoleLabel = onlineRole === 'host' ? '1P · YOU' : isGuest ? '1P · HOST' : 'P1';
  const rightRoleLabel = isGuest ? '2P · YOU' : onlineRole === 'host' ? '2P · FRIEND' : 'CPU';

  const p1HpDisplay = Math.max(0, Math.ceil(hud.p1Hp));
  const p1MaxHpDisplay = Math.max(1, Math.round(hud.p1MaxHp));
  const p2HpDisplay = Math.max(0, Math.ceil(hud.p2Hp));
  const p2MaxHpDisplay = Math.max(1, Math.round(hud.p2MaxHp));
  const p1Pct = Math.max(0, Math.min(100, (hud.p1Hp / p1MaxHpDisplay) * 100));
  const p2Pct = Math.max(0, Math.min(100, (hud.p2Hp / p2MaxHpDisplay) * 100));

  // Smooth red trailing damage indicator
  const [p1Trail, setP1Trail] = useState(100);
  const [p2Trail, setP2Trail] = useState(100);

  useEffect(() => {
    if (p1Pct > p1Trail) {
      setP1Trail(p1Pct);
      return;
    }
    const t = window.setTimeout(() => setP1Trail(p1Pct), 220);
    return () => clearTimeout(t);
  }, [p1Pct, p1Trail]);

  useEffect(() => {
    if (p2Pct > p2Trail) {
      setP2Trail(p2Pct);
      return;
    }
    const t = window.setTimeout(() => setP2Trail(p2Pct), 220);
    return () => clearTimeout(t);
  }, [p2Pct, p2Trail]);

  // Auto-hide touch controls during pre-fight intros, cinematic Supers, Revive modal, and KO/Victory
  const controlsHidden =
    hud.phase === 'intro' ||
    hud.phase === 'revive_pending' ||
    hud.isSuperCinematic ||
    hud.phase === 'ko_freeze' ||
    hud.phase === 'finished';

  // Dynamic Floating Left-Half Virtual Joystick State (strict pointerId multi-touch isolation)
  const [stickActive, setStickActive] = useState(false);
  const [stickAnchor, setStickAnchor] = useState<JoystickAnchor>({
    x: JOYSTICK_IDLE_LEFT_PX,
    y: 0,
  });
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);
  const activeAnchorRef = useRef<JoystickAnchor>({ x: JOYSTICK_IDLE_LEFT_PX, y: 0 });
  const lastDirRef = useRef({ left: false, right: false, up: false, down: false });

  // Cache last active super banner payload so the DOM overlay stays pre-allocated in the tree
  const lastSuperBannerRef = useRef<NonNullable<HudSnapshot['superBanner']>>({
    slot: 0,
    fighterId: p1Id,
    fighterName: p1Cfg.name,
    superName: p1Cfg.superName,
  });
  if (hud.superBanner) {
    lastSuperBannerRef.current = hud.superBanner;
  }

  const emitDirectionIfChanged = useCallback(
    (dir: { left: boolean; right: boolean; up: boolean; down: boolean }) => {
      const prev = lastDirRef.current;
      if (
        prev.left === dir.left &&
        prev.right === dir.right &&
        prev.up === dir.up &&
        prev.down === dir.down
      ) {
        return;
      }
      lastDirRef.current = dir;
      onTouchDirection(dir);
    },
    [onTouchDirection],
  );

  const resetStick = useCallback(() => {
    activePointerId.current = null;
    setStickActive(false);
    setKnobPos({ x: 0, y: 0 });
    lastDirRef.current = { left: false, right: false, up: false, down: false };
    onTouchDirection({ left: false, right: false, up: false, down: false });
  }, [onTouchDirection]);

  useEffect(() => {
    if (controlsHidden && (activePointerId.current !== null || stickActive)) {
      resetStick();
    }
  }, [controlsHidden, stickActive, resetStick]);

  const updateStickFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const anchor = activeAnchorRef.current;
      const out = computeJoystickOutput(
        anchor.x,
        anchor.y,
        clientX,
        clientY,
        JOYSTICK_MAX_RADIUS_PX,
        JOYSTICK_DEADZONE_PX,
      );
      setKnobPos({ x: out.knobX, y: out.knobY });
      emitDirectionIfChanged({
        left: out.left,
        right: out.right,
        up: out.up,
        down: out.down,
      });
    },
    [emitDirectionIfChanged],
  );

  const handleZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (controlsHidden || isFormFieldTarget(e.target)) return;
    // Ignore additional fingers on the left half while one finger already owns the stick
    if (activePointerId.current !== null) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in automated browsers may not support pointer capture
    }
    const clamped = clampJoystickAnchor(
      e.clientX,
      e.clientY,
      window.innerWidth,
      window.innerHeight,
      JOYSTICK_MAX_RADIUS_PX,
      JOYSTICK_TOP_EXCLUSION_PX,
    );
    activePointerId.current = e.pointerId;
    activeAnchorRef.current = clamped;
    setStickAnchor(clamped);
    setStickActive(true);
    updateStickFromPoint(e.clientX, e.clientY);
  };

  const handleZonePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isFormFieldTarget(e.target)) return;
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStickFromPoint(e.clientX, e.clientY);
  };

  const handleZonePointerRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    resetStick();
  };

  const p1SuperReady = hud.p1Shakti >= 100;
  const p2SuperReady = hud.p2Shakti >= 100;
  const localShakti = isGuest ? hud.p2Shakti : hud.p1Shakti;
  const localSuperReady = localShakti >= 100;
  const localSpecialCd = isGuest ? hud.p2SpecialCd : hud.p1SpecialCd;
  const localSpecialMaxCd = isGuest ? hud.p2SpecialMaxCd : hud.p1SpecialMaxCd;
  const timerUrgent = hud.roundTime <= 10;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex h-[100dvh] w-[100dvw] flex-col justify-between overflow-hidden select-none touch-none">
      {/* =================================================================
          TOP ARCADE HUD BAR (SPACIOUS, CLEAN, ZERO BOTTOM TICKER)
          ================================================================= */}
      <header className="safe-pad-hud-top relative z-20 w-full">
        <div className="mx-auto flex w-full max-w-6xl items-start gap-2 sm:gap-3">
          {/* ---------------- LEFT: P1 PORTRAIT + HP + ROUNDS + SHAKTI ---------------- */}
          <div className="flex min-w-0 flex-1 items-start gap-2 sm:gap-2.5">
            {/* Far-Left Rounded Glassmorphic Portrait */}
            <div className="hud-portrait relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-[var(--theme-primary)] bg-[#0f1422]/85 shadow-[0_6px_18px_rgba(0,0,0,0.65),0_0_14px_var(--theme-glow)] sm:h-16 sm:w-16">
              <FighterPortrait
                id={p1Id}
                alt={p1Cfg.name}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1">
              {/* Fighter Name + P1 Tag + Live Current/Max HP */}
              <div className="mb-1 flex items-baseline justify-between gap-2 px-0.5">
                <div className="flex min-w-0 items-baseline gap-1.5">
                  <span className="hud-role-tag font-display text-xs font-extrabold uppercase tracking-wider text-[var(--theme-primary)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] sm:text-sm">
                    {leftRoleLabel}
                  </span>
                  <span className="hud-fighter-name truncate py-0.5 pr-1.5 font-display text-sm font-bold uppercase leading-[1.2] text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] sm:text-lg">
                    {p1Cfg.name}
                  </span>
                </div>
                <span
                  data-testid="p1-hp-text"
                  aria-label={`Player 1 health ${p1HpDisplay} out of ${p1MaxHpDisplay}`}
                  className="hud-hp-num shrink-0 whitespace-nowrap font-mono-num text-xs font-black tracking-tight text-white sm:text-sm"
                >
                  {p1HpDisplay} / {p1MaxHpDisplay}
                </span>
              </div>

              {/* Sleek Glassmorphic Skewed HP Bar + Smooth Red Trailing Damage Indicator */}
              <div
                data-testid="p1-hp-bar"
                className="hud-hp-bar relative h-4 w-full -skew-x-[12deg] overflow-hidden rounded-md border border-[var(--theme-primary)]/85 bg-[#0f1422]/82 shadow-[0_6px_16px_rgba(0,0,0,0.6),0_0_10px_var(--theme-bg-tint)] backdrop-blur-xs sm:h-5"
              >
                {/* Red trailing damage bar */}
                <div
                  className="theme-hp-trailing absolute inset-y-0 left-0 bg-gradient-to-b from-[#ef4444] to-[#b91c1c]"
                  style={{ width: `${p1Trail}%` }}
                />
                {/* Golden-yellow active health fill */}
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] transition-[width] duration-100"
                  style={{ width: `${p1Pct}%` }}
                />
                {/* Subtle top specular gloss */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[38%] bg-white/25" />
              </div>

              {/* 2 Round-Win Indicator Circles (Best of 3 — hidden completely in Endless Mode) */}
              {(!hud.isEndlessMode || p1SuperReady) && (
                <div
                  data-testid="p1-rounds"
                  className="mt-1 flex items-center gap-1.5 px-0.5"
                  aria-label={
                    hud.isEndlessMode
                      ? 'Endless Survival Shakti Status'
                      : `P1 rounds won: ${hud.p1RoundsWon} of 2`
                  }
                >
                  {!hud.isEndlessMode &&
                    [0, 1].map((idx) => {
                      const won = hud.p1RoundsWon > idx;
                      return (
                        <span
                          key={idx}
                          data-won={won ? 'true' : 'false'}
                          className={`hud-round-dot h-3 w-3 rounded-full border-[1.5px] transition-all duration-200 ${
                            won
                              ? 'border-white bg-[var(--theme-primary)] shadow-[0_0_10px_var(--theme-glow)]'
                              : 'border-[var(--theme-primary)]/55 bg-[#0f1422]/75'
                          }`}
                        />
                      );
                    })}
                  {p1SuperReady && (
                    <span
                      data-testid="p1-shakti-ready"
                      className="hud-shakti-ready-text ml-auto font-display text-[11px] font-extrabold uppercase tracking-wider text-[var(--theme-primary)] [-webkit-text-stroke:0.6px_#140d04] drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] sm:text-xs"
                    >
                      SHAKTI READY!
                    </span>
                  )}
                </div>
              )}

              {/* Sleek Emerald-to-Theme Shakti Bar */}
              <div
                data-testid="p1-shakti-bar"
                className={`hud-shakti-bar mt-1 h-2 w-full -skew-x-[12deg] overflow-hidden rounded-sm border bg-[#0f1422]/80 transition-all ${
                  p1SuperReady
                    ? 'shakti-ready-pulse border-[var(--theme-primary)]'
                    : 'border-white/20'
                }`}
              >
                <div
                  className={`h-full transition-[width] duration-150 ${
                    p1SuperReady
                      ? 'bg-gradient-to-r from-[#fef08a] via-[var(--theme-primary)] to-[var(--theme-secondary)]'
                      : 'bg-gradient-to-r from-[#059669] via-[#10b981] to-[var(--theme-primary)]'
                  }`}
                  style={{ width: `${Math.min(100, hud.p1Shakti)}%` }}
                />
              </div>
              {(powerFistsActive || activeAuras?.goldenLightning || activeAuras?.firePunch) && (
                <div
                  data-testid="p1-active-buffs"
                  className="mt-1 flex flex-wrap items-center gap-1"
                >
                  {powerFistsActive && (
                    <span className="rounded-md border border-[#fb923c]/70 bg-[#0f1422]/80 px-1.5 py-0.2 font-mono-num text-[9px] font-extrabold uppercase tracking-wider text-[#fed7aa] backdrop-blur-xs">
                      +20% FISTS
                    </span>
                  )}
                  {activeAuras?.goldenLightning && (
                    <span className="rounded-md border border-[var(--theme-primary)]/75 bg-[#0f1422]/80 px-1.5 py-0.2 font-mono-num text-[9px] font-extrabold uppercase tracking-wider text-[#fef08a] backdrop-blur-xs">
                      LIGHTNING AURA
                    </span>
                  )}
                  {activeAuras?.firePunch && (
                    <span className="rounded-md border border-[#f97316]/75 bg-[#0f1422]/80 px-1.5 py-0.2 font-mono-num text-[9px] font-extrabold uppercase tracking-wider text-[#ffedd5] backdrop-blur-xs">
                      FIRE TRAIL
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ---------------- CENTER: CRISP 60s TIMER + PAUSE & THEME SWITCHER ---------------- */}
          <div className="flex shrink-0 flex-col items-center px-1 sm:px-2">
            <div
              data-testid="hud-timer"
              className={`hud-timer-num font-sans font-mono-num text-4xl font-black leading-none tracking-tight drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)] sm:text-5xl ${
                timerUrgent ? 'text-[#f87171]' : 'text-white'
              }`}
            >
              {String(hud.roundTime).padStart(2, '0')}
            </div>
            <div className="pointer-events-auto mt-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause Game"
                data-testid="hud-pause-btn"
                className="hud-pause-btn arcade-glass-btn flex h-7 w-9 cursor-pointer items-center justify-center rounded-lg text-white transition active:scale-[0.94] hover:text-[var(--theme-primary)]"
              >
                <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </button>
              <ThemeSwitcherButton
                themeId={themeId}
                onCycleTheme={onCycleTheme}
                compact
                extraClassName="hud-util-btn"
              />
            </div>
            {hud.isEndlessMode && (
              <div
                data-testid="hud-endless-streak"
                className="arcade-glass-accent mt-1 whitespace-nowrap rounded-lg px-2 py-0.5 font-mono-num text-[9px] font-extrabold uppercase tracking-wider text-[var(--theme-primary)]"
              >
                STREAK {hud.endlessStreak ?? 0} · BEST {hud.endlessBestStreak ?? 0}
              </div>
            )}
            {isOnline && roomCode && (
              <div className="arcade-glass mt-1 rounded-md px-1.5 py-0.5 font-mono-num text-[9px] font-bold tracking-wider text-[#86efac]">
                #{roomCode}
              </div>
            )}
          </div>

          {/* ---------------- RIGHT: CPU / 2P HP + ROUNDS + SHAKTI + PORTRAIT ---------------- */}
          <div className="flex min-w-0 flex-1 items-start gap-2 sm:gap-2.5">
            <div className="min-w-0 flex-1">
              {/* Live Current/Max HP + Fighter Name + CPU / 2P Tag */}
              <div className="mb-1 flex items-baseline justify-between gap-2 px-0.5">
                <span
                  data-testid="p2-hp-text"
                  aria-label={`Opponent health ${p2HpDisplay} out of ${p2MaxHpDisplay}`}
                  className="hud-hp-num shrink-0 whitespace-nowrap font-mono-num text-xs font-black tracking-tight text-white sm:text-sm"
                >
                  {p2HpDisplay} / {p2MaxHpDisplay}
                </span>
                <div className="flex min-w-0 items-baseline justify-end gap-1.5">
                  <span className="hud-fighter-name truncate py-0.5 pr-1.5 font-display text-sm font-bold uppercase leading-[1.2] text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] sm:text-lg">
                    {p2Cfg.name}
                  </span>
                  <span className="hud-role-tag font-display text-xs font-extrabold uppercase tracking-wider text-[var(--theme-primary)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] sm:text-sm">
                    {rightRoleLabel}
                  </span>
                </div>
              </div>

              {/* Sleek Glassmorphic Skewed HP Bar (Drains Right-to-Left) */}
              <div
                data-testid="p2-hp-bar"
                className="hud-hp-bar relative h-4 w-full skew-x-[12deg] overflow-hidden rounded-md border border-[var(--theme-primary)]/85 bg-[#0f1422]/82 shadow-[0_6px_16px_rgba(0,0,0,0.6),0_0_10px_var(--theme-bg-tint)] backdrop-blur-xs sm:h-5"
              >
                {/* Red trailing damage bar */}
                <div
                  className="theme-hp-trailing absolute inset-y-0 right-0 bg-gradient-to-b from-[#ef4444] to-[#b91c1c]"
                  style={{ width: `${p2Trail}%` }}
                />
                {/* Golden-yellow active health fill */}
                <div
                  className="absolute inset-y-0 right-0 bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] transition-[width] duration-100"
                  style={{ width: `${p2Pct}%` }}
                />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[38%] bg-white/25" />
              </div>

              {/* 2 Round-Win Indicator Circles (Right-aligned — hidden completely in Endless Mode) */}
              {(!hud.isEndlessMode || p2SuperReady) && (
                <div
                  data-testid="p2-rounds"
                  className="mt-1 flex items-center justify-end gap-1.5 px-0.5"
                  aria-label={
                    hud.isEndlessMode
                      ? 'Endless Opponent Shakti Status'
                      : `CPU rounds won: ${hud.p2RoundsWon} of 2`
                  }
                >
                  {p2SuperReady && (
                    <span className="hud-shakti-ready-text mr-auto font-display text-[11px] font-extrabold uppercase tracking-wider text-[var(--theme-primary)] [-webkit-text-stroke:0.6px_#140d04] drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] sm:text-xs">
                      SHAKTI READY!
                    </span>
                  )}
                  {!hud.isEndlessMode &&
                    [1, 0].map((idx) => {
                      const won = hud.p2RoundsWon > idx;
                      return (
                        <span
                          key={idx}
                          data-won={won ? 'true' : 'false'}
                          className={`hud-round-dot h-3 w-3 rounded-full border-[1.5px] transition-all duration-200 ${
                            won
                              ? 'border-white bg-[var(--theme-primary)] shadow-[0_0_10px_var(--theme-glow)]'
                              : 'border-[var(--theme-primary)]/55 bg-[#0f1422]/75'
                          }`}
                        />
                      );
                    })}
                </div>
              )}

              {/* Sleek Emerald-to-Theme Shakti Bar (Fills Right-to-Left) */}
              <div
                data-testid="p2-shakti-bar"
                className={`hud-shakti-bar mt-1 flex h-2 w-full skew-x-[12deg] justify-end overflow-hidden rounded-sm border bg-[#0f1422]/80 transition-all ${
                  p2SuperReady
                    ? 'shakti-ready-pulse border-[var(--theme-primary)]'
                    : 'border-white/20'
                }`}
              >
                <div
                  className={`h-full transition-[width] duration-150 ${
                    p2SuperReady
                      ? 'bg-gradient-to-l from-[#fef08a] via-[var(--theme-primary)] to-[var(--theme-secondary)]'
                      : 'bg-gradient-to-l from-[#059669] via-[#10b981] to-[var(--theme-primary)]'
                  }`}
                  style={{ width: `${Math.min(100, hud.p2Shakti)}%` }}
                />
              </div>
            </div>

            {/* Far-Right Rounded Glassmorphic Portrait */}
            <div className="hud-portrait relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-[var(--theme-primary)] bg-[#0f1422]/85 shadow-[0_6px_18px_rgba(0,0,0,0.65),0_0_14px_var(--theme-glow)] sm:h-16 sm:w-16">
              <FighterPortrait
                id={p2Id}
                alt={p2Cfg.name}
                className="h-full w-full -scale-x-100 object-cover"
              />
            </div>

            {/* Compact Top-Right Utility Control (Mute) Tucked Cleanly Beside Portrait */}
            <div className="pointer-events-auto flex shrink-0 flex-col gap-1">
              <button
                type="button"
                data-testid="global-mute-btn"
                onClick={onToggleGlobalMute}
                aria-label={globalMuted ? 'Unmute All Audio' : 'Mute All Audio'}
                aria-pressed={globalMuted}
                title={globalMuted ? 'Unmute All Audio (M)' : 'Mute All Audio (M)'}
                className={`hud-util-btn arcade-glass-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-full active:scale-[0.94] hover:text-[var(--theme-primary)] ${
                  globalMuted
                    ? '!border-[#f87171]/80 text-[#f87171]'
                    : 'text-white'
                }`}
              >
                {globalMuted ? (
                  <VolumeX className="h-3.5 w-3.5 text-[#f87171]" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Combo Counters + Floating Top-Center Move Callout */}
        <div className="hud-combo-row mx-auto mt-1 flex w-full max-w-6xl items-center justify-between px-16 sm:px-20">
          <div className="h-7 min-w-[7rem]">
            {hud.p1Combo >= 2 && (
              <div
                data-testid="p1-combo-counter"
                className="hud-combo-text news-stroke font-display text-2xl font-bold uppercase tracking-wide text-[#facc15] sm:text-3xl"
              >
                <span className="font-sans font-mono-num font-black">{hud.p1Combo}</span>{' '}
                <span>HITS</span>
              </div>
            )}
          </div>

          <div className="flex h-7 items-center justify-center">
            {hud.moveCallout && !hud.superBanner && !hud.bannerText && (
              <div
                data-testid="move-callout"
                className="move-callout-pop news-stroke -skew-x-[10deg] font-display text-lg font-bold uppercase tracking-wider text-[#fde047] sm:text-2xl"
              >
                {hud.moveCallout}
              </div>
            )}
          </div>

          <div className="h-7 min-w-[7rem] text-right">
            {hud.p2Combo >= 2 && (
              <div
                data-testid="p2-combo-counter"
                className="hud-combo-text news-stroke font-display text-2xl font-bold uppercase tracking-wide text-[#facc15] sm:text-3xl"
              >
                <span className="font-sans font-mono-num font-black">{hud.p2Combo}</span>{' '}
                <span>HITS</span>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* =================================================================
          FLOATING COMIC-BOOK CALLOUTS (AND SIGNATURE SUPER FINISHER POP-UPS)
          ================================================================= */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {callouts.map((c) => {
          const isLongSignature = Boolean(c.isSignature && c.text.length > 26);
          return (
            <div
              key={c.id}
              data-testid={c.isSignature ? 'super-signature-callout' : 'floating-comic-callout'}
              data-signature={c.isSignature ? 'true' : 'false'}
              className={`comic-pop-text absolute ${
                isLongSignature
                  ? 'comic-pop-signature max-w-[86vw] whitespace-normal text-center text-xl leading-tight sm:text-3xl'
                  : c.isSignature
                    ? 'comic-pop-signature whitespace-nowrap text-3xl sm:text-5xl'
                    : 'whitespace-nowrap text-2xl sm:text-4xl'
              }`}
              style={{
                left: isLongSignature ? '50%' : `${c.screenX}px`,
                top: isLongSignature ? '28%' : `${c.screenY}px`,
                color: c.color,
              }}
            >
              {c.text}
            </div>
          );
        })}
      </div>

      {/* =================================================================
          COMPACT 1-LINE TYPEWRITER SPEECH PILLS (NON-BLOCKING, 2.0s AUTO-DISMISS)
          ================================================================= */}
      {hud.speechBubbles.map((bubble) => (
        <CompactSpeechBubble key={bubble.id} bubble={bubble} />
      ))}

      {/* Subtle Tap to Skip overlay & badge during Round 1 intro dialogues ONLY */}
      {hud.canSkipIntro && (
        <>
          <button
            type="button"
            aria-label="Tap to Skip Intro"
            data-testid="intro-tap-skip-overlay"
            onClick={onSkipIntro}
            className="pointer-events-auto fixed inset-0 z-10 cursor-pointer bg-transparent"
          />
          <div className="pointer-events-auto fixed right-4 bottom-4 z-30">
            <button
              type="button"
              data-testid="skip-intro-btn"
              onClick={onSkipIntro}
              className="arcade-glass-btn flex cursor-pointer items-center gap-1 rounded-xl px-3.5 py-1.5 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--theme-primary)] active:scale-[0.95] sm:text-xs"
            >
              <span>Tap to Skip</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </>
      )}

      {/* =================================================================
          PRE-ALLOCATED DARK TRANSLUCENT HORIZONTAL SUPER POWER BANNER STRIP
          (Kept permanently mounted in DOM so activating Super causes zero DOM creation stall)
          ================================================================= */}
      {(() => {
        const superBannerVisible = Boolean(hud.superBanner);
        const bannerData = hud.superBanner ?? lastSuperBannerRef.current;
        return (
          <div
            aria-hidden={!superBannerVisible}
            data-testid={
              superBannerVisible
                ? bannerData.fighterId === 'sheru'
                  ? 'sheru-super-banner'
                  : 'super-banner'
                : 'super-banner-prewarmed'
            }
            data-visible={superBannerVisible ? 'true' : 'false'}
            className={`pointer-events-none fixed inset-x-0 bottom-[10%] z-30 border-y-2 border-[var(--theme-primary)] bg-[#0b0e17]/88 shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_24px_var(--theme-glow)] backdrop-blur-md transition-opacity duration-150 ${
              superBannerVisible ? 'super-strip-in visible opacity-100' : 'invisible opacity-0'
            }`}
          >
            <div
              className={`mx-auto flex max-w-5xl items-center gap-4 px-5 py-2 sm:gap-6 sm:px-8 sm:py-3 ${
                bannerData.slot === 1 ? 'flex-row-reverse text-right' : 'flex-row text-left'
              }`}
            >
              <div className="hud-super-portrait relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-[var(--theme-primary)] bg-[#0f1422] shadow-[0_0_20px_var(--theme-glow)] sm:h-20 sm:w-20">
                <FighterPortrait
                  id={bannerData.fighterId}
                  alt={bannerData.fighterName}
                  className={`h-full w-full object-cover ${
                    bannerData.slot === 1 ? '-scale-x-100' : ''
                  }`}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="font-display text-xs font-extrabold uppercase tracking-[0.26em] text-[var(--theme-primary)] sm:text-sm">
                  {bannerData.fighterName} · SUPER POWER
                </div>
                <div className="hud-super-title news-stroke truncate py-0.5 pr-2 font-display text-3xl font-bold uppercase leading-[1.15] tracking-wider text-white sm:text-6xl">
                  {bannerData.superName}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =================================================================
          HUGE SLANTED ARCADE CALLOUTS: ROUND 1 / DAHI KHATAM! / <NAME> WINS
          ================================================================= */}
      {hud.bannerText && !endlessTransitionBanner && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center px-4">
          <div
            data-testid="arcade-center-banner"
            data-tone={hud.bannerTone}
            className={`hud-arcade-banner font-display font-bold uppercase leading-[1.12] tracking-wider ${
              hud.bannerTone === 'ko'
                ? 'arcade-banner-ko text-5xl sm:text-8xl'
                : hud.bannerTone === 'winner'
                  ? 'arcade-banner-winner text-4xl sm:text-7xl'
                  : 'arcade-banner-round text-5xl sm:text-8xl'
            }`}
          >
            {hud.bannerText}
          </div>
        </div>
      )}

      {/* Endless Survival Inter-Bout Victory & HP Recovery Banner */}
      {endlessTransitionBanner && (
        <div
          data-testid="endless-transition-banner"
          className="pointer-events-none fixed inset-0 z-35 flex items-center justify-center px-4"
        >
          <div className="arcade-glass-accent rounded-2xl px-6 py-4 text-center">
            <div className="font-display text-xs font-bold uppercase tracking-[0.22em] text-[#4ade80]">
              ENDLESS WIN STREAK: {endlessTransitionBanner.streak}
            </div>
            <div className="news-stroke mt-1 py-0.5 font-display text-3xl font-bold uppercase leading-[1.12] tracking-wider text-[var(--theme-primary)] sm:text-5xl">
              NEXT: {endlessTransitionBanner.nextOpponentName}!
            </div>
            <div className="mt-1.5 flex items-center justify-center gap-3 font-mono-num text-xs font-extrabold uppercase text-white/90 sm:text-sm">
              <span className="text-[#4ade80]">+30% HP RECOVERED</span>
              <span className="text-white/40">·</span>
              <span className="text-[var(--theme-primary)]">+{endlessTransitionBanner.coinsEarned} COINS</span>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MOBILE-ONLY VIRTUAL MOVEMENT JOYSTICK (HIDDEN ON TV & PC)
          ================================================================= */}
      {showTouchControls && (
        <>
          <div
            data-testid="joystick-touch-zone"
            aria-label="Left Half Virtual Joystick Touch Zone"
            onPointerDown={handleZonePointerDown}
            onPointerMove={handleZonePointerMove}
            onPointerUp={handleZonePointerRelease}
            onPointerCancel={handleZonePointerRelease}
            onLostPointerCapture={handleZonePointerRelease}
            className={`fixed bottom-0 left-0 z-20 w-1/2 touch-none select-none ${
              controlsHidden ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
            style={{ top: `${JOYSTICK_TOP_EXCLUSION_PX}px` }}
          />

          {/* Visual Floating Joystick Outer Ring + Glowing Golden-Orange Thumb Orb */}
          <div
            aria-label="Virtual Movement Joystick"
            data-testid="virtual-joystick"
            data-active={stickActive ? 'true' : 'false'}
            data-tutorial-highlight={tutorialHighlight === 'joystick' ? 'true' : 'false'}
            className={`hud-stick-base pointer-events-none fixed z-20 flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/30 bg-black/45 shadow-[inset_0_0_24px_rgba(0,0,0,0.65),0_4px_16px_rgba(0,0,0,0.45)] backdrop-blur-sm sm:h-32 sm:w-32 ${
              tutorialHighlight === 'joystick' ? 'tutorial-pulse-ring' : ''
            }`}
            style={{
              left: stickActive ? `${stickAnchor.x}px` : `${JOYSTICK_IDLE_LEFT_PX}px`,
              top: stickActive ? `${stickAnchor.y}px` : undefined,
              bottom: stickActive ? undefined : `${JOYSTICK_IDLE_BOTTOM_PX}px`,
              transform: stickActive ? 'translate(-50%, -50%)' : 'translate(-50%, 50%)',
              opacity: controlsHidden
                ? 0
                : stickActive || tutorialHighlight === 'joystick'
                  ? JOYSTICK_ACTIVE_OPACITY
                  : JOYSTICK_IDLE_OPACITY,
              transition: stickActive ? 'none' : 'opacity 0.2s ease',
            }}
          >
            {/* Subtle inner guide ring & directional pips */}
            <div className="pointer-events-none absolute inset-4 rounded-full border border-white/15" />
            <span className="pointer-events-none absolute top-2 h-1.5 w-1.5 rounded-full bg-white/40" />
            <span className="pointer-events-none absolute bottom-2 h-1.5 w-1.5 rounded-full bg-white/40" />
            <span className="pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full bg-white/40" />
            <span className="pointer-events-none absolute right-2 h-1.5 w-1.5 rounded-full bg-white/40" />

            {/* Glowing Golden-Orange Thumbstick Orb */}
            <div
              data-testid="virtual-joystick-knob"
              className="hud-stick-knob pointer-events-none h-11 w-11 rounded-full border-2 border-[#fef3c7]/90 bg-gradient-to-br from-[#fef08a] via-[#f59e0b] to-[#ea580c] shadow-[0_0_20px_rgba(245,158,11,0.85),inset_0_2px_4px_rgba(255,255,255,0.65)] sm:h-12 sm:w-12"
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            />
          </div>
        </>
      )}

      {/* =================================================================
          BOTTOM-RIGHT 5 ARCADE ACTION BUTTONS (CLEAN TOUCH ON MOBILE;
          DYNAMIC KEYBOARD / REMOTE HINTS UNDERNEATH ON PC & TV)
          ================================================================= */}
      <div
        data-testid="touch-controls-layer"
        data-hidden={controlsHidden ? 'true' : 'false'}
        data-has-hints={actionHints ? 'true' : 'false'}
        className={`safe-pad-hud-controls relative z-20 mt-auto flex w-full items-end justify-end transition-all duration-200 ${
          actionHints ? 'pb-4 sm:pb-5' : 'pb-3 sm:pb-4'
        } ${
          controlsHidden
            ? 'pointer-events-none translate-y-4 opacity-0'
            : 'pointer-events-none translate-y-0 opacity-100'
        }`}
      >
        {/* Bottom-Right: 5 Translucent Circular Arcade Buttons in an Ergonomic Arc */}
        <div
          data-testid="touch-action-arc"
          className={`hud-thumb-arc ${actionHints ? 'hud-thumb-arc-hints' : ''} ${
            controlsHidden ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          {/* PUNCH — Warm Amber-Gold Tint */}
          <div className="hud-arc-slot hud-arc-slot-punch">
            <button
              type="button"
              data-testid="btn-punch"
              data-tutorial-highlight={tutorialHighlight === 'punch' ? 'true' : 'false'}
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchAction('punch');
              }}
              className={`hud-arc-btn hud-arc-punch cursor-pointer border-amber-300/80 bg-amber-500/35 text-amber-50 shadow-[0_0_16px_rgba(245,158,11,0.35),inset_0_1px_4px_rgba(255,255,255,0.35)] hover:bg-amber-500/45 ${
                tutorialHighlight === 'punch' ? 'tutorial-pulse-ring' : ''
              }`}
            >
              <span className="hud-arc-label font-display text-[15px] font-extrabold uppercase tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                PUNCH
              </span>
            </button>
            {actionHints && (
              <span data-testid="hint-punch" className="hud-key-hint">
                {actionHints.punch}
              </span>
            )}
          </div>

          {/* KICK — Sky-Blue Tint */}
          <div className="hud-arc-slot hud-arc-slot-kick">
            <button
              type="button"
              data-testid="btn-kick"
              data-tutorial-highlight={tutorialHighlight === 'kick' ? 'true' : 'false'}
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchAction('kick');
              }}
              className={`hud-arc-btn hud-arc-kick cursor-pointer border-sky-300/80 bg-sky-500/35 text-sky-50 shadow-[0_0_16px_rgba(56,189,248,0.35),inset_0_1px_4px_rgba(255,255,255,0.35)] hover:bg-sky-500/45 ${
                tutorialHighlight === 'kick' ? 'tutorial-pulse-ring' : ''
              }`}
            >
              <span className="hud-arc-label font-display text-[15px] font-extrabold uppercase tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                KICK
              </span>
            </button>
            {actionHints && (
              <span data-testid="hint-kick" className="hud-key-hint">
                {actionHints.kick}
              </span>
            )}
          </div>

          {/* GRAB — Fresh Green Tint */}
          <div className="hud-arc-slot hud-arc-slot-grab">
            <button
              type="button"
              data-testid="btn-grab"
              data-tutorial-highlight={tutorialHighlight === 'special_grab' ? 'true' : 'false'}
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchAction('grab');
              }}
              className={`hud-arc-btn hud-arc-grab cursor-pointer border-emerald-300/80 bg-emerald-500/35 text-emerald-50 shadow-[0_0_16px_rgba(16,185,129,0.35),inset_0_1px_4px_rgba(255,255,255,0.35)] hover:bg-emerald-500/45 ${
                tutorialHighlight === 'special_grab' ? 'tutorial-pulse-ring' : ''
              }`}
            >
              <span className="hud-arc-label font-display text-[15px] font-extrabold uppercase tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                GRAB
              </span>
            </button>
            {actionHints && (
              <span data-testid="hint-grab" className="hud-key-hint">
                {actionHints.grab}
              </span>
            )}
          </div>

          {/* SIGNATURE MOVE (5th Button) — Vibrant Purple/Violet Tint + Dynamic 2-Line Move Name + 3.5s Radial Cooldown Ring */}
          {(() => {
            const maxCd = Math.max(0.5, localSpecialMaxCd || 3.5);
            const cdRemaining = Math.max(0, localSpecialCd);
            const sigReady = cdRemaining <= 0.01;
            const fillRatio = sigReady ? 1 : Math.max(0, Math.min(1, 1 - cdRemaining / maxCd));
            const ringRadius = 29;
            const ringCirc = 2 * Math.PI * ringRadius;
            const dashOffset = ringCirc * (1 - fillRatio);
            const words = localCfg.special.shortLabel.split(' ');
            const line1 = words[0] ?? localCfg.special.shortLabel;
            const line2 = words.slice(1).join(' ');
            return (
              <div className="hud-arc-slot hud-arc-slot-signature">
                <button
                  type="button"
                  data-testid="btn-signature"
                  data-ready={sigReady ? 'true' : 'false'}
                  data-tutorial-highlight={tutorialHighlight === 'special_grab' ? 'true' : 'false'}
                  aria-label={`${localCfg.special.shortLabel}${sigReady ? ' ready' : ` cooling down ${cdRemaining.toFixed(1)} seconds`}`}
                  disabled={!sigReady}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (sigReady) onTouchAction('special');
                  }}
                  className={`hud-arc-btn hud-arc-signature relative overflow-hidden ${
                    sigReady
                      ? 'cursor-pointer border-violet-300/90 bg-purple-600/45 text-purple-50 shadow-[0_0_20px_rgba(168,85,247,0.68),inset_0_1px_5px_rgba(255,255,255,0.4)] hover:bg-purple-500/55'
                      : 'cursor-not-allowed border-purple-400/35 bg-purple-950/60 text-purple-200/60'
                  } ${tutorialHighlight === 'special_grab' && sigReady ? 'tutorial-pulse-ring' : ''}`}
                >
                  {/* 3.5-Second Radial Cooldown Progress Ring */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 64 64"
                    className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                  >
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(216, 180, 254, 0.22)"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke={sigReady ? '#e9d5ff' : '#a855f7'}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={dashOffset}
                    />
                  </svg>

                  <span className="hud-arc-sig-label relative z-10 flex flex-col items-center justify-center px-1 text-center font-display text-xs font-extrabold uppercase leading-[0.98] tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    <span>{line1}</span>
                    {line2 && <span>{line2}</span>}
                  </span>
                  {!sigReady && (
                    <span className="hud-arc-sig-cd relative z-10 mt-0.5 font-mono-num text-[10px] font-bold leading-none text-purple-200">
                      {cdRemaining.toFixed(1)}s
                    </span>
                  )}
                </button>
                {actionHints && (
                  <span data-testid="hint-signature" className="hud-key-hint">
                    {actionHints.special}
                  </span>
                )}
              </div>
            );
          })()}

          {/* SUPER — Muted Translucent Grey While Charging; Bright Glowing Gold at 100% Shakti */}
          <div className="hud-arc-slot hud-arc-slot-super">
            <button
              type="button"
              data-testid="btn-super"
              data-tutorial-highlight={tutorialHighlight === 'super' ? 'true' : 'false'}
              disabled={!localSuperReady}
              onPointerDown={(e) => {
                e.preventDefault();
                if (localSuperReady) onTouchAction('superMove');
              }}
              className={`hud-arc-btn hud-arc-super ${
                localSuperReady
                  ? 'shakti-ready-pulse cursor-pointer border-[#fef9c3] bg-gradient-to-br from-[#fef08a]/92 via-[#facc15]/88 to-[#ea580c]/90 text-[#1c1004] shadow-[0_0_24px_rgba(250,204,21,0.95),inset_0_2px_5px_rgba(255,255,255,0.65)]'
                  : 'cursor-not-allowed border-zinc-400/45 bg-zinc-800/45 text-zinc-300/80'
              } ${tutorialHighlight === 'super' ? 'tutorial-pulse-ring' : ''}`}
            >
              <span className="hud-arc-label font-display text-[15px] font-extrabold uppercase tracking-wider">
                SUPER
              </span>
              {!localSuperReady && (
                <span className="font-mono-num text-[11px] font-bold opacity-85">
                  {localShakti}%
                </span>
              )}
            </button>
            {actionHints && (
              <span data-testid="hint-super" className="hud-key-hint">
                {actionHints.superMove}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* =================================================================
          TV REMOTE MOVEMENT LEGEND BAR (KEPT CLEAR OF BOTTOM-RIGHT ARC)
          ================================================================= */}
      {deviceMode === 'tv' && !controlsHidden && (
        <div
          data-testid="tv-remote-legend"
          className="tv-legend-bar pointer-events-none fixed inset-x-0 bottom-4 z-25 flex justify-start px-5 md:justify-center"
        >
          <div className="arcade-glass-accent flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-xl px-3.5 py-1.5 font-mono-num text-xs font-bold tracking-wide text-[var(--theme-primary)]">
            <span>[4/6] Move</span>
            <span className="text-white/35" aria-hidden="true">•</span>
            <span>[2] Jump</span>
            <span className="text-white/35" aria-hidden="true">•</span>
            <span>[OK] Punch</span>
          </div>
        </div>
      )}
    </div>
  );
}
