import { useEffect } from 'react';
import { Flame, Music, Settings, Users, Volume2, VolumeX } from 'lucide-react';
import { ENDLESS_ENTRY_COIN_COST } from '../game/endgameProgression';
import { formatCoins } from '../game/playerAccount';
import type { ThemeId } from '../game/theme';
import { GameLogoBadge } from './GameLogoBadge';
import { ThemeSwitcherButton } from './ThemeSwitcherButton';

interface TitleScreenProps {
  themeId: ThemeId;
  globalMuted: boolean;
  musicMuted: boolean;
  modalOpen?: boolean;
  endlessBestStreak?: number;
  onQuickFight: () => void;
  onStart: () => void;
  onStartEndless: () => void;
  onOpenSettings: () => void;
  onCycleTheme: () => void;
  onToggleGlobalMute: () => void;
  onToggleMusic: () => void;
  onOpenHowToPlay: () => void;
  onOpenSatireNotice: () => void;
  onOpenLegal: () => void;
  onOpenAbout: () => void;
}

export function TitleScreen({
  themeId,
  globalMuted,
  musicMuted,
  modalOpen = false,
  endlessBestStreak = 0,
  onQuickFight,
  onStart,
  onStartEndless,
  onOpenSettings,
  onCycleTheme,
  onToggleGlobalMute,
  onToggleMusic,
  onOpenHowToPlay,
  onOpenSatireNotice,
  onOpenLegal,
  onOpenAbout,
}: TitleScreenProps) {
  useEffect(() => {
    if (modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          active.tagName === 'BUTTON' &&
          active.dataset.start !== 'true'
        ) {
          return;
        }
        e.preventDefault();
        onQuickFight();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onQuickFight, modalOpen]);

  const effectiveMusicMuted = globalMuted || musicMuted;

  return (
    <div className="safe-pad-screen pointer-events-none fixed inset-0 z-20 flex h-[100dvh] w-[100dvw] flex-col justify-between overflow-hidden select-none touch-none sm:p-7">
      {/* Subtle radial espresso vignette so bold hero lockup pops cleanly over the live 3D arena */}
      <div className="fk-title-vignette pointer-events-none fixed inset-0 -z-10" aria-hidden="true" />

      {/* Top Bar: Official Logo Emblem + Live Broadcast Badge (Left) & Theme / Settings / Audio Toggles (Right) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <GameLogoBadge
            testId="title-logo-emblem"
            shape="rounded"
            variant="corner"
            sizeClass="h-9 w-9 sm:h-11 sm:w-11"
          />
          <div className="arcade-glass flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold tracking-widest text-[#ffe3a0]">
            <span
              className="fk-live-dot inline-block h-2 w-2 rounded-full bg-[#ef4444]"
              style={{ boxShadow: '0 0 8px rgba(239, 68, 68, 0.85)' }}
              aria-hidden="true"
            />
            <span className="font-display tracking-[0.14em] text-[#fff2c0]">
              LIVE · BREAKING BAKWAS ARENA
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <ThemeSwitcherButton themeId={themeId} onCycleTheme={onCycleTheme} showLabel />

          <button
            type="button"
            data-testid="title-settings-btn"
            onClick={onOpenSettings}
            aria-label="Settings"
            title="Broadcast Settings"
            className="title-util-btn arcade-glass-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#ffe3a0] active:scale-[0.95]"
          >
            <Settings className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="global-mute-btn"
            onClick={onToggleGlobalMute}
            aria-label={globalMuted ? 'Unmute All Audio' : 'Mute All Audio'}
            aria-pressed={globalMuted}
            title={globalMuted ? 'Audio Muted (Click to Unmute)' : 'Mute All Audio (M)'}
            className={`title-util-btn arcade-glass-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full active:scale-[0.95] ${
              globalMuted
                ? '!border-[#ef4444]/80 text-[#f87171]'
                : 'text-[#ffe3a0]'
            }`}
          >
            {globalMuted ? (
              <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={effectiveMusicMuted ? 'Unmute Music' : 'Mute Music'}
            title={effectiveMusicMuted ? 'Music: OFF' : 'Music: ON'}
            className={`title-util-btn arcade-glass-btn relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full active:scale-[0.95] ${
              effectiveMusicMuted ? 'text-[#a8a29e]' : 'text-[#ffe3a0]'
            }`}
          >
            <Music className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            {effectiveMusicMuted && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-0.5 w-6 -rotate-45 bg-[#ef4444]"
              />
            )}
          </button>
        </div>
      </div>

      {/* Hero Lockup & Pulsing CTA over Live Panning 3D Arena */}
      <div className="title-hero-wrap mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-between py-2 text-center">
        {/* Bold Stacked Saffron-Orange / Electric Sky-Blue Broadcast Showdown Wordmark */}
        <div
          className="title-crest-svg mt-1 mb-auto flex flex-col items-center justify-center px-4 sm:mt-2"
          role="img"
          aria-label="OG SHERU: STREET BRAWL"
        >
          <h1 className="flex flex-col items-center overflow-visible font-display font-black uppercase italic leading-[0.9] tracking-[0.06em]">
            <span className="fk-hero-top block px-5 text-[clamp(3rem,8.4vw,6.1rem)]">
              OG SHERU
            </span>
            <span className="fk-hero-bottom block px-5 text-[clamp(1.75rem,4.6vw,3.4rem)] tracking-[0.1em]">
              STREET BRAWL
            </span>
          </h1>
          <div className="mt-1.5 rounded-md border border-[#ffe3a0]/45 bg-[#120602]/76 px-3.5 py-0.5 font-display text-[clamp(0.68rem,1.65vw,1rem)] font-bold uppercase tracking-[0.26em] text-[#ffe3a0] shadow-[0_3px_10px_rgba(0,0,0,0.75)]">
            SATIRICAL 3D SHOWDOWN · 10 FIGHTERS
          </div>
        </div>

        {/* 1-Click Play CTA + Select Fighter + Endless Survival */}
        <div className="title-cta-wrap mb-3 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
          <button
            type="button"
            data-start="true"
            data-tv-autofocus="true"
            onClick={onQuickFight}
            className="title-cta-btn theme-cta-primary cta-pulse pointer-events-auto cursor-pointer whitespace-nowrap shrink-0 rounded-xl px-8 py-3 font-display text-xl font-extrabold uppercase italic tracking-[0.08em] transition-transform hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.96] sm:px-10 sm:py-3.5 sm:text-3xl"
          >
            PLAY NOW · FIGHT!
          </button>

          <button
            type="button"
            data-testid="title-select-btn"
            onClick={onStart}
            className="title-cta-btn arcade-glass-btn pointer-events-auto flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border-2 border-[#ffe3a0]/75 px-5 py-3 font-display text-lg font-extrabold uppercase italic tracking-wider text-[#fff2c0] transition hover:-translate-y-0.5 hover:border-[var(--theme-primary)] active:scale-[0.96] sm:px-6 sm:py-3.5 sm:text-xl"
          >
            <Users className="h-5 w-5 shrink-0 text-[#ff9933]" aria-hidden="true" />
            <span>FIGHTERS</span>
          </button>

          <button
            type="button"
            data-testid="title-endless-btn"
            onClick={onStartEndless}
            className="title-cta-btn pointer-events-auto flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border-2 border-[#ffd000]/80 bg-gradient-to-b from-[#c81e1e] to-[#7f1d1d] px-5 py-3 font-display text-lg font-extrabold uppercase italic tracking-wider text-white shadow-[0_12px_28px_rgba(185,28,28,0.48)] transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.96] sm:px-6 sm:py-3.5 sm:text-xl"
          >
            <Flame className="h-5 w-5 shrink-0 text-[#fde047]" aria-hidden="true" />
            <span>ENDLESS SURVIVAL</span>
            <span
              data-testid="title-endless-entry-badge"
              className="rounded-md border border-[#ffe3a0]/45 bg-[#120602]/80 px-2 py-0.5 font-mono-num text-[11px] font-extrabold not-italic tracking-normal text-[#ffe3a0]"
            >
              Entry: {formatCoins(ENDLESS_ENTRY_COIN_COST)} Coins
            </span>
            {endlessBestStreak > 0 && (
              <span
                data-testid="title-endless-best"
                className="rounded-md px-2 py-0.5 font-mono-num text-[11px] font-extrabold not-italic"
                style={{
                  backgroundColor: 'var(--theme-primary)',
                  color: 'var(--theme-text-on-primary)',
                }}
              >
                BEST {endlessBestStreak}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Subtle Cream-Gold Footer Links: How to Play · Satire Notice · Privacy & Terms · About */}
      <div className="flex flex-col items-center justify-center gap-1">
        <div className="title-bottom-bar arcade-glass pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full px-4 py-1.5 opacity-90 transition-opacity hover:opacity-100 sm:gap-3 sm:px-5 sm:py-1.5">
          <button
            type="button"
            onClick={onOpenHowToPlay}
            className="cursor-pointer whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-[#ffe3a0] underline-offset-4 transition hover:text-white hover:underline active:scale-[0.96] sm:text-sm"
          >
            How to Play
          </button>
          <span className="text-[#ffe3a0]/40" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenSatireNotice}
            className="cursor-pointer whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-[#f2e2b8]/90 underline-offset-4 transition hover:text-[#ffe3a0] hover:underline active:scale-[0.96] sm:text-sm"
          >
            Satire Notice
          </button>
          <span className="text-[#ffe3a0]/40" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            data-testid="title-legal-btn"
            onClick={onOpenLegal}
            className="cursor-pointer whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-[#f2e2b8]/90 underline-offset-4 transition hover:text-[#ffe3a0] hover:underline active:scale-[0.96] sm:text-sm"
          >
            Privacy &amp; Terms
          </button>
          <span className="text-[#ffe3a0]/40" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenAbout}
            className="cursor-pointer whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-[#f2e2b8]/90 underline-offset-4 transition hover:text-[#ffe3a0] hover:underline active:scale-[0.96] sm:text-sm"
          >
            About
          </button>
        </div>
      </div>
    </div>
  );
}

