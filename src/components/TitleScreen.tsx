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
      {/* Top Bar: Official Logo Emblem + Live Arena Badge (Left) & Theme / Settings / Audio Toggles (Right) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <GameLogoBadge
            testId="title-logo-emblem"
            shape="rounded"
            variant="corner"
            sizeClass="h-9 w-9 sm:h-11 sm:w-11"
          />
          <div className="arcade-glass flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-xs font-bold tracking-widest text-white">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{
                backgroundColor: 'var(--theme-primary)',
                boxShadow: '0 0 8px var(--theme-glow)',
              }}
              aria-hidden="true"
            />
            <span className="font-display tracking-wider text-white/95">
              LIVE · STREET BRAWL ARENA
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
            title="Arcade Settings"
            className="title-util-btn arcade-glass-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[var(--theme-primary)] active:scale-[0.95]"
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
            className={`title-util-btn arcade-glass-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl active:scale-[0.95] ${
              globalMuted
                ? 'border-[#ef4444]/75 text-[#f87171]'
                : 'text-[var(--theme-primary)]'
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
            className={`title-util-btn arcade-glass-btn relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl active:scale-[0.95] ${
              effectiveMusicMuted
                ? 'text-[#a8a29e]'
                : 'text-[var(--theme-primary)]'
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
      <div className="title-hero-wrap mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col items-center justify-between py-2 text-center">
        {/* Bold Skewed TV-News / Arcade SVG Crest */}
        <svg
          viewBox="0 0 740 205"
          className="title-crest-svg w-full max-w-[600px] shrink drop-shadow-[0_14px_26px_rgba(0,0,0,0.85)]"
          role="img"
          aria-label="OG SHERU: STREET BRAWL"
        >
          <polygon
            points="32,18 716,8 698,124 18,134"
            fill="#DC2626"
            stroke="#0F0A06"
            strokeWidth="8"
          />
          <polygon
            points="62,122 680,114 666,184 48,192"
            fill="var(--theme-primary)"
            stroke="#0F0A06"
            strokeWidth="6"
          />
          <polygon points="24,18 74,16 58,56 18,56" fill="var(--theme-primary)" />
          <polygon points="668,10 716,8 710,48 662,50" fill="#0F0A06" />

          <text
            x="370"
            y="102"
            textAnchor="middle"
            fontFamily="'Kaushan Script', 'Russo One', cursive"
            fontWeight="700"
            fontSize="88"
            letterSpacing="3"
            fill="#FFFFFF"
            stroke="#0F0A06"
            strokeWidth="12"
            paintOrder="stroke fill"
          >
            OG SHERU
          </text>

          <text
            x="365"
            y="164"
            textAnchor="middle"
            fontFamily="'Kaushan Script', 'Russo One', cursive"
            fontWeight="700"
            fontSize="34"
            letterSpacing="5"
            fill="var(--theme-text-on-primary)"
          >
            STREET BRAWL
          </text>
        </svg>

        {/* 1-Click Play CTA + Select Fighter + Endless Survival */}
        <div className="title-cta-wrap mb-3 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
          <button
            type="button"
            data-start="true"
            data-tv-autofocus="true"
            onClick={onQuickFight}
            className="title-cta-btn theme-cta-primary cta-pulse pointer-events-auto cursor-pointer whitespace-nowrap shrink-0 rounded-2xl px-7 py-3 font-display text-xl font-extrabold uppercase italic tracking-wider transition-transform hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.96] sm:px-9 sm:py-3.5 sm:text-3xl"
          >
            PLAY NOW · FIGHT!
          </button>

          <button
            type="button"
            data-testid="title-select-btn"
            onClick={onStart}
            className="title-cta-btn arcade-glass-btn pointer-events-auto flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-2xl border border-[var(--theme-border-soft)] px-5 py-3 font-display text-lg font-extrabold uppercase italic tracking-wider text-white transition hover:-translate-y-0.5 hover:border-[var(--theme-primary)] active:scale-[0.96] sm:px-6 sm:py-3.5 sm:text-xl"
          >
            <Users className="h-5 w-5 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
            <span>FIGHTERS</span>
          </button>

          <button
            type="button"
            data-testid="title-endless-btn"
            onClick={onStartEndless}
            className="title-cta-btn arcade-glass pointer-events-auto flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-2xl border border-[#f97316]/65 bg-gradient-to-br from-[#dc2626]/90 via-[#b91c1c]/88 to-[#7c2d12]/90 px-5 py-3 font-display text-lg font-extrabold uppercase italic tracking-wider text-white shadow-[0_12px_28px_rgba(220,38,38,0.45)] transition hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.96] sm:px-6 sm:py-3.5 sm:text-xl"
          >
            <Flame className="h-5 w-5 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
            <span>ENDLESS SURVIVAL</span>
            <span
              data-testid="title-endless-entry-badge"
              className="rounded-lg border border-white/20 bg-black/55 px-2 py-0.5 font-mono-num text-[11px] font-extrabold not-italic tracking-normal text-[var(--theme-primary)]"
            >
              Entry: {formatCoins(ENDLESS_ENTRY_COIN_COST)} Coins
            </span>
            {endlessBestStreak > 0 && (
              <span
                data-testid="title-endless-best"
                className="rounded-lg px-2 py-0.5 font-mono-num text-[11px] font-extrabold not-italic"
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

      {/* Clean Glass Bottom Bar: How to Play · Satire Notice · Privacy & Terms · About */}
      <div className="flex items-center justify-center">
        <div className="title-bottom-bar arcade-glass pointer-events-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full px-4 py-1.5 sm:gap-3 sm:px-5 sm:py-2">
          <button
            type="button"
            onClick={onOpenHowToPlay}
            className="cursor-pointer whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-[var(--theme-primary)] transition hover:text-white active:scale-[0.96] sm:text-base"
          >
            How to Play
          </button>
          <span className="text-white/30" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenSatireNotice}
            className="cursor-pointer whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-white/85 transition hover:text-[var(--theme-primary)] active:scale-[0.96] sm:text-base"
          >
            Satire Notice
          </button>
          <span className="text-white/30" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            data-testid="title-legal-btn"
            onClick={onOpenLegal}
            className="cursor-pointer whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-white/85 transition hover:text-[var(--theme-primary)] active:scale-[0.96] sm:text-base"
          >
            Privacy &amp; Terms
          </button>
          <span className="text-white/30" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={onOpenAbout}
            className="cursor-pointer whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-wider text-white/85 transition hover:text-[var(--theme-primary)] active:scale-[0.96] sm:text-base"
          >
            About
          </button>
        </div>
      </div>
    </div>
  );
}

