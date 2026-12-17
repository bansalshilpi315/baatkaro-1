import { useEffect } from 'react';
import { Gamepad2, Info, Sparkles, X } from 'lucide-react';
import { FIGHTER_LIST, STAGE_LIST } from '../game/characters';

interface ModalProps {
  onClose: () => void;
}

export function HowToPlayModal({ onClose }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-play-title"
      className="safe-pad-modal fixed inset-0 z-50 flex h-[100dvh] w-[100dvw] items-center justify-center overflow-hidden bg-[#050811]/76 backdrop-blur-xs"
    >
      <div className="arcade-glass-accent max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl touch-pan-y">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#dc2626]/90 to-[#b91c1c]/85 px-5 py-3">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
            <h2
              id="how-to-play-title"
              className="font-display text-2xl font-extrabold uppercase italic tracking-wider text-white"
            >
              HOW TO PLAY · CONTROLS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How to Play"
            className="arcade-glass-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white hover:text-[var(--theme-primary)] active:scale-[0.94]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm text-[#e7e5e4]">
          {/* Keyboard, TV Remote & Touch Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="arcade-glass rounded-xl p-3.5">
              <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-[var(--theme-primary)]">
                PC Keyboard Controls
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs">
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Move Left / Right</span>
                  <span className="font-mono-num font-bold text-white">A / D or ← / →</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Jump / Crouch</span>
                  <span className="font-mono-num font-bold text-white">W / S or ↑ / ↓</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Block Attack</span>
                  <span className="font-mono-num font-bold text-white">Hold Back</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Punch / Kick / Grab</span>
                  <span className="font-mono-num font-bold text-[#facc15]">J / K / I</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Signature Move</span>
                  <span className="font-mono-num font-bold text-[#fde047]">E / B</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Super Power (100%)</span>
                  <span className="font-mono-num font-bold text-[#fb923c]">L</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Pause / Mute</span>
                  <span className="font-mono-num font-bold text-white">ESC / M</span>
                </li>
              </ul>
            </div>

            <div className="arcade-glass-accent rounded-xl p-3.5">
              <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-[var(--theme-primary)]">
                TV Remote Controls
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs">
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Move Left / Right</span>
                  <span className="font-mono-num font-bold text-white">4 / 6 or ← / →</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Jump</span>
                  <span className="font-mono-num font-bold text-white">2 or ↑</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Punch</span>
                  <span className="font-mono-num font-bold text-[#facc15]">5 or OK / Enter</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Kick · Grab</span>
                  <span className="font-mono-num font-bold text-[#38bdf8]">[8] · [7]</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Special Move</span>
                  <span className="font-mono-num font-bold text-[#fde047]">9</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Super Power</span>
                  <span className="font-mono-num font-bold text-[#fb923c]">0</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#d6d3d1]">Menus / Back</span>
                  <span className="font-mono-num font-bold text-white">D-Pad + OK / Back</span>
                </li>
              </ul>
            </div>

            <div className="arcade-glass rounded-xl p-3.5">
              <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-[var(--theme-primary)]">
                Mobile &amp; Touch
              </h3>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#d6d3d1]">
                <li>
                  <strong className="text-white">Left Virtual Stick:</strong> Slide left/right to walk, pull back to block, push up to jump, or down to crouch.
                </li>
                <li>
                  <strong className="text-white">Right Arcade Buttons:</strong> Tap <strong className="text-[var(--theme-primary)]">PUNCH</strong>, <strong className="text-[#38bdf8]">KICK</strong>, <strong className="text-[#34d399]">GRAB</strong>, and <strong className="text-[#fb923c]">SUPER</strong>.
                </li>
                <li>
                  <strong className="text-white">Signature Ring:</strong> Tap the purple signature button whenever its radial ring fills.
                </li>
              </ul>
            </div>
          </div>

          {/* Character Signature Moves Reference */}
          <div className="arcade-glass rounded-xl p-3.5">
            <h3 className="flex items-center gap-1.5 font-display text-lg font-extrabold uppercase tracking-wider text-[var(--theme-primary)]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Unique Signature Moves (Keys: E / B)</span>
            </h3>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FIGHTER_LIST.map((f) => (
                <div key={f.id} className="rounded-lg border border-white/12 bg-[#0b101d]/75 px-3 py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-extrabold uppercase text-white">
                      {f.name}
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-[var(--theme-primary)]">
                      {f.special.name} ({f.special.cooldown.toFixed(1)}s)
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-white/70">
                    {f.special.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="theme-cta-primary cursor-pointer rounded-xl px-6 py-2 font-display text-lg font-extrabold uppercase tracking-wider transition duration-150 hover:brightness-110 active:scale-[0.96]"
            >
              GOT IT · BACK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AboutModal({ onClose }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-game-title"
      className="safe-pad-modal fixed inset-0 z-50 flex h-[100dvh] w-[100dvw] items-center justify-center overflow-hidden bg-[#050811]/76 backdrop-blur-xs"
    >
      <div className="arcade-glass-accent max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl touch-pan-y">
        <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#dc2626]/90 to-[#b91c1c]/85 px-5 py-3">
          <div className="flex items-center gap-2">
            <Info className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
            <h2
              id="about-game-title"
              className="font-display text-2xl font-extrabold uppercase italic tracking-wider text-white"
            >
              ABOUT OG SHERU: STREET BRAWL
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About"
            className="arcade-glass-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white hover:text-[var(--theme-primary)] active:scale-[0.94]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-sm leading-relaxed text-[#e7e5e4]">
          <p>
            <strong className="text-[var(--theme-primary)]">OG SHERU: STREET BRAWL</strong> is a 2.5D Indian street satire arcade fighter celebrating over-the-top prime-time TV news drama, iconic desi archetypes, and fast 60 FPS arcade action.
          </p>
          <p className="text-xs text-[#d6d3d1]">
            Built with articulated 3D fighters, custom 3D head models, living Desi stages with cheering spectators, signature voice lines with English subtitles, and gapless Web Audio soundtrack playback — 100% self-contained with zero external CDNs.
          </p>
          <div className="border-t border-white/15 pt-3 text-xs text-white/85">
            <strong>Full Arcade Edition:</strong> {FIGHTER_LIST.length} Playable Fighters · {STAGE_LIST.length} Living 3D Stages · 5-Stage Progressive CPU AI · TV / PC / Mobile Ready · Super Power Test Lab.
          </div>
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="theme-cta-primary cursor-pointer rounded-xl px-6 py-2 font-display text-lg font-extrabold uppercase tracking-wider transition duration-150 hover:brightness-110 active:scale-[0.96]"
            >
              CLOSE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
