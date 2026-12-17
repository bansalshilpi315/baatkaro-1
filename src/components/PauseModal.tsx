import { LogOut, Monitor, Music, Play, Volume2, VolumeX } from 'lucide-react';
import type { GraphicsQuality } from '../game/types';

interface PauseModalProps {
  globalMuted: boolean;
  muted: boolean;
  musicMuted: boolean;
  graphics: GraphicsQuality;
  autoPaused?: boolean;
  onResume: () => void;
  onToggleGlobalMute: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleGraphics: () => void;
  onQuitToSelect: () => void;
}

export function PauseModal({
  globalMuted,
  muted,
  musicMuted,
  graphics,
  autoPaused = false,
  onResume,
  onToggleGlobalMute,
  onToggleMute,
  onToggleMusic,
  onToggleGraphics,
  onQuitToSelect,
}: PauseModalProps) {
  const effectiveSfxMuted = globalMuted || muted;
  const effectiveMusicMuted = globalMuted || musicMuted;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      data-testid="pause-overlay"
      className="safe-pad-modal fixed inset-0 z-40 flex h-[100dvh] w-[100dvw] items-center justify-center overflow-hidden bg-[#050811]/72 backdrop-blur-xs"
    >
      <div className="arcade-glass-accent max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-2xl touch-pan-y">
        {/* Clean Glassmorphic PAUSED Header */}
        <div className="border-b border-white/10 bg-gradient-to-r from-[#dc2626]/90 to-[#b91c1c]/85 px-5 py-3 text-center">
          <h2
            id="pause-title"
            className="font-display text-2xl font-extrabold uppercase italic tracking-wider text-white sm:text-3xl"
          >
            PAUSED
          </h2>
          <p className="mt-0.5 text-xs font-semibold text-white/85">
            {autoPaused
              ? 'Match paused while window was inactive.'
              : 'Match paused — press Resume to continue.'}
          </p>
        </div>

        {/* Actions */}
        <div className="modal-compact-body flex flex-col space-y-2.5 p-5">
          <button
            type="button"
            data-testid="pause-resume-btn"
            onClick={onResume}
            className="theme-cta-primary flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 font-display text-xl font-extrabold uppercase tracking-wider transition duration-150 hover:brightness-110 active:scale-[0.96]"
          >
            <Play className="h-5 w-5" aria-hidden="true" />
            <span>RESUME</span>
          </button>

          <button
            type="button"
            onClick={onToggleGlobalMute}
            className="arcade-glass-btn flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-2 text-sm font-bold text-white active:scale-[0.96]"
          >
            <span className="flex items-center gap-2">
              {globalMuted ? (
                <VolumeX className="h-4 w-4 text-[#fb7185]" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#4ade80]" aria-hidden="true" />
              )}
              <span>ALL AUDIO</span>
            </span>
            <span className="font-mono-num text-xs font-extrabold uppercase text-[var(--theme-primary)]">
              {globalMuted ? 'MUTED' : 'ON'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="arcade-glass-btn flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-2 text-sm font-bold text-white active:scale-[0.96]"
          >
            <span className="flex items-center gap-2">
              {effectiveSfxMuted ? (
                <VolumeX className="h-4 w-4 text-[#fb7185]" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#4ade80]" aria-hidden="true" />
              )}
              <span>SOUND FX</span>
            </span>
            <span className="font-mono-num text-xs font-extrabold uppercase text-[var(--theme-primary)]">
              {effectiveSfxMuted ? 'OFF' : 'ON'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            className="arcade-glass-btn flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-2 text-sm font-bold text-white active:scale-[0.96]"
          >
            <span className="flex items-center gap-2">
              <Music
                className={`h-4 w-4 ${effectiveMusicMuted ? 'text-[#fb7185]' : 'text-[#4ade80]'}`}
                aria-hidden="true"
              />
              <span>MUSIC</span>
            </span>
            <span className="font-mono-num text-xs font-extrabold uppercase text-[var(--theme-primary)]">
              {effectiveMusicMuted ? 'OFF' : 'ON'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleGraphics}
            className="arcade-glass-btn flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-2 text-sm font-bold text-white active:scale-[0.96]"
          >
            <span className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
              <span>GRAPHICS</span>
            </span>
            <span className="font-mono-num text-xs font-extrabold uppercase text-[var(--theme-primary)]">
              {graphics === 'high' ? 'HIGH' : 'LOW'}
            </span>
          </button>

          <button
            type="button"
            onClick={onQuitToSelect}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#ef4444]/70 bg-[#2a1215]/85 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-[#fda4af] transition duration-150 hover:bg-[#dc2626] hover:text-white active:scale-[0.96]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>CHARACTER SELECT</span>
          </button>
        </div>
      </div>
    </div>
  );
}
