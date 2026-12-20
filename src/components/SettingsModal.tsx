import { useEffect, useRef, useState } from 'react';
import {
  Bug,
  Check,
  Code2,
  Coins,
  Copy,
  FileText,
  GraduationCap,
  Mail,
  Music,
  Palette,
  Settings,
  ShieldCheck,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { FIGHTER_LIST } from '../game/characters';
import {
  getDisplayNameForDevice,
  type DeviceMode,
} from '../game/deviceMode';
import type { PlayerProfile } from '../game/playerAccount';
import { ARCADE_THEMES, type ThemeId } from '../game/theme';
import {
  DEVELOPER_BUG_EMAIL,
  DEVELOPER_HOBBIES,
  DEVELOPER_NAME,
  DEVELOPER_ROLE_BADGE,
  DEVELOPER_VISION_NOTE,
} from '../utils/bugReport';
import { GameLogoBadge } from './GameLogoBadge';
import type { LegalTab } from './LegalModal';
import { ThemeSwitcherButton } from './ThemeSwitcherButton';

interface SettingsModalProps {
  profile: PlayerProfile;
  deviceMode: DeviceMode | null;
  themeId: ThemeId;
  muted: boolean;
  musicMuted: boolean;
  onCycleTheme: () => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onStartSuperPreview: () => void;
  onReplayTutorial: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
  onClose: () => void;
}

export function SettingsModal({
  profile,
  deviceMode,
  themeId,
  muted,
  musicMuted,
  onCycleTheme,
  onSelectTheme,
  onToggleMute,
  onToggleMusic,
  onStartSuperPreview,
  onReplayTutorial,
  onOpenLegal,
  onClose,
}: SettingsModalProps) {
  const [emailCopied, setEmailCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyEmail = async () => {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(DEVELOPER_BUG_EMAIL);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const helper = document.createElement('textarea');
        helper.value = DEVELOPER_BUG_EMAIL;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setEmailCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setEmailCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      data-testid="settings-modal"
      className="safe-pad-modal fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 py-3 backdrop-blur-sm select-none"
    >
      <div
        data-testid="settings-modal-scroll"
        className="arcade-glass-accent relative max-h-[92dvh] w-full max-w-md overflow-y-auto touch-pan-y rounded-2xl p-4 text-white sm:p-5"
      >
        {/* Header */}
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
            <h2
              id="settings-modal-title"
              className="font-display text-xl font-extrabold uppercase italic tracking-wider text-[var(--theme-primary)] sm:text-2xl"
            >
              ARCADE SETTINGS
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeSwitcherButton themeId={themeId} onCycleTheme={onCycleTheme} compact />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="arcade-glass-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-white/90 hover:border-[#ef4444] hover:bg-[#dc2626] hover:text-white active:scale-[0.95]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Local Guest Profile & Saved Progress Card (Zero Personal Data Collection) */}
        <div className="mb-3.5 flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#a8a29e]">
              <User className="h-3 w-3 text-[var(--theme-primary)]" aria-hidden="true" />
              <span>PLAYER PROFILE</span>
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span
                data-testid="settings-profile-name"
                className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-white"
              >
                {getDisplayNameForDevice(profile, deviceMode)}
              </span>
              <span className="flex items-center gap-1 font-mono-num text-xs font-extrabold text-[var(--theme-primary)]">
                <Coins className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{profile.coins.toLocaleString()}</span>
              </span>
            </div>
          </div>

          <span
            data-testid="settings-local-save-badge"
            className="whitespace-nowrap shrink-0 rounded-lg border border-[#22c55e]/60 bg-[#14532d]/55 px-2.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#bbf7d0]"
          >
            AUTO-SAVED
          </span>
        </div>

        {/* Primary Glowing Action: TEST SUPERS BEFORE FIGHTING */}
        <div className="mb-3.5">
          <button
            type="button"
            data-testid="test-supers-btn"
            onClick={onStartSuperPreview}
            className="theme-cta-primary flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-lg font-extrabold uppercase italic tracking-wider transition-transform hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.96] sm:text-xl"
          >
            <Zap className="h-5 w-5 fill-current" aria-hidden="true" />
            <span>TEST SUPERS BEFORE FIGHTING</span>
          </button>
          <p className="mt-1.5 text-center text-[11px] font-medium text-[#d6d3d1]">
            Preview all {FIGHTER_LIST.length} fighters&apos; full 3D Super Power cinematics &amp; custom audio live on stage.
          </p>
        </div>

        {/* UI Theme Color Switcher Swatches */}
        <section
          aria-labelledby="settings-theme-heading"
          data-testid="settings-theme-section"
          className="mb-3.5 rounded-xl border border-white/15 bg-white/5 p-3"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Palette className="h-4 w-4 text-[var(--theme-primary)]" aria-hidden="true" />
              <h3
                id="settings-theme-heading"
                className="font-display text-xs font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-sm"
              >
                UI THEME COLOR
              </h3>
            </div>
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-white/70">
              {ARCADE_THEMES.find((t) => t.id === themeId)?.name ?? 'Royal Gold'}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {ARCADE_THEMES.map((theme) => {
              const active = theme.id === themeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`theme-swatch-${theme.id}`}
                  aria-label={`Select ${theme.name} theme`}
                  aria-pressed={active}
                  onClick={() => onSelectTheme(theme.id)}
                  className={`group flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-1 py-1.5 transition-all active:scale-[0.95] ${
                    active
                      ? 'border-white bg-white/15 shadow-[0_0_14px_var(--theme-glow)]'
                      : 'border-white/15 bg-black/35 hover:border-white/45'
                  }`}
                >
                  <span
                    className="relative flex h-6 w-6 items-center justify-center rounded-full border border-white/50 shadow-inner"
                    style={{
                      background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.secondary} 100%)`,
                      boxShadow: active ? `0 0 12px ${theme.glow}` : undefined,
                    }}
                  >
                    {active && (
                      <Check
                        className="h-3.5 w-3.5 stroke-[3]"
                        style={{ color: theme.textOnPrimary }}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="truncate font-sans text-[10px] font-bold tracking-tight text-white/90">
                    {theme.shortName}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Quick Audio Toggles */}
        <div className="grid grid-cols-2 gap-2 border-t border-white/15 pt-3">
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={!muted}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-all active:scale-[0.96] sm:text-sm ${
              muted
                ? 'border-white/20 bg-white/5 text-[#a8a29e] hover:border-white/50'
                : 'border-[#22c55e]/80 bg-[#14532d]/55 text-[#bbf7d0] hover:bg-[#166534]/75'
            }`}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>SFX: {muted ? 'OFF' : 'ON'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-pressed={!musicMuted}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-all active:scale-[0.96] sm:text-sm ${
              musicMuted
                ? 'border-white/20 bg-white/5 text-[#a8a29e] hover:border-white/50'
                : 'border-[#38bdf8]/80 bg-[#0c4a6e]/55 text-[#bae6fd] hover:bg-[#075985]/75'
            }`}
          >
            <Music className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>BGM: {musicMuted ? 'OFF' : 'ON'}</span>
          </button>
        </div>

        {/* Interactive Tutorial Replay */}
        <div className="mt-2.5">
          <button
            type="button"
            data-testid="settings-replay-tutorial-btn"
            onClick={onReplayTutorial}
            className="flex w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-white/20 bg-white/5 px-2.5 py-2 text-center transition-all hover:border-[var(--theme-primary)] hover:bg-white/10 active:scale-[0.97]"
          >
            <span className="flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-white sm:text-sm">
              <GraduationCap className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
              <span>Replay Tutorial</span>
            </span>
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#a8a29e]">
              6-Step Combat Guide
            </span>
          </button>
        </div>

        {/* REPORT A BUG Section */}
        <section
          aria-labelledby="settings-bug-report-heading"
          data-testid="settings-bug-report-section"
          className="mt-4 rounded-xl border border-white/15 bg-white/5 p-3.5"
        >
          <div className="mb-1.5 flex items-center gap-1.5">
            <Bug className="h-4 w-4 text-[#ef4444]" aria-hidden="true" />
            <h3
              id="settings-bug-report-heading"
              className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)]"
            >
              REPORT A BUG
            </h3>
          </div>

          <p className="text-xs leading-relaxed text-[#d6d3d1]">
            Spotted a bug, visual glitch, or lag? Tap Copy Email below to reach the developer:
          </p>

          {/* Direct Email Pill + One-Tap Copy Email Action (Zero Outbound Redirects) */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/45 px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
              <span
                data-testid="bug-report-email"
                className="truncate font-mono-num text-xs font-bold text-[#fef08a] select-text"
              >
                {DEVELOPER_BUG_EMAIL}
              </span>
            </div>

            <button
              type="button"
              data-testid="copy-email-btn"
              onClick={handleCopyEmail}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider transition-all active:scale-[0.95] ${
                emailCopied
                  ? 'border-[#4ade80] bg-[#14532d]/80 text-[#bbf7d0]'
                  : 'border-[var(--theme-primary)] bg-white/5 text-[var(--theme-primary)] hover:bg-[var(--theme-bg-tint)]'
              }`}
            >
              {emailCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span data-testid="email-copied-badge">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Email</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* ABOUT DEVELOPER Section */}
        <section
          aria-labelledby="settings-about-dev-heading"
          data-testid="settings-about-developer-section"
          className="mt-4 rounded-2xl border border-[var(--theme-border-soft)] bg-black/35 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Code2 className="h-4 w-4 text-[var(--theme-primary)]" aria-hidden="true" />
              <h3
                id="settings-about-dev-heading"
                className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)]"
              >
                ABOUT DEVELOPER
              </h3>
            </div>
            <span className="rounded-lg border border-[var(--theme-border-soft)] bg-[var(--theme-bg-tint)] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[var(--theme-primary)]">
              {DEVELOPER_ROLE_BADGE}
            </span>
          </div>

          <div className="mt-2.5 flex items-center gap-3">
            <GameLogoBadge
              testId="settings-dev-logo"
              shape="rounded"
              variant="developer"
              sizeClass="h-12 w-12"
            />
            <div className="min-w-0">
              <div
                data-testid="about-developer-name"
                className="font-display text-2xl font-extrabold uppercase italic leading-none tracking-wide text-white"
              >
                {DEVELOPER_NAME}
              </div>
              <div className="mt-1 font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--theme-primary)]">
                OG SHERU: STREET BRAWL · OFFICIAL STUDIO
              </div>
            </div>
          </div>

          {/* 4 Hobbies & Interests Tags */}
          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Developer hobbies and interests">
            {DEVELOPER_HOBBIES.map((hobby) => (
              <span
                key={hobby}
                className="rounded-lg border border-white/15 bg-black/45 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#fef08a]"
              >
                {hobby}
              </span>
            ))}
          </div>

          {/* Creator Vision Note */}
          <p
            data-testid="about-developer-vision"
            className="mt-2.5 border-t border-white/10 pt-2.5 text-xs leading-relaxed text-[#e7e5e4]"
          >
            {DEVELOPER_VISION_NOTE}
          </p>
        </section>

        {/* Legal: Privacy Policy & Terms and Conditions */}
        {onOpenLegal && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              data-testid="settings-privacy-btn"
              onClick={() => onOpenLegal('privacy')}
              className="arcade-glass-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-white/90 hover:text-[var(--theme-primary)] active:scale-[0.96]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
              <span>Privacy Policy</span>
            </button>
            <button
              type="button"
              data-testid="settings-terms-btn"
              onClick={() => onOpenLegal('terms')}
              className="arcade-glass-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-white/90 hover:text-[var(--theme-primary)] active:scale-[0.96]"
            >
              <FileText className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
              <span>Terms &amp; Conditions</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

