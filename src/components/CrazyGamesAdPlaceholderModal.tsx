import { ShieldCheck, Tv } from 'lucide-react';
import type { PlaceholderAdState } from '../utils/crazyGamesBridge';

interface CrazyGamesAdPlaceholderModalProps {
  state: PlaceholderAdState;
}

export function CrazyGamesAdPlaceholderModal({ state }: CrazyGamesAdPlaceholderModalProps) {
  if (!state.active) return null;

  const pct = Math.max(0, Math.min(100, state.progressPercent));
  const countdownText =
    state.type === 'rewarded'
      ? `Granting reward in ${state.secondsLeft}s...`
      : `Resuming game in ${state.secondsLeft}s...`;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="cg-ad-placeholder-title"
      data-testid="cg-ad-placeholder-modal"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#050811]/92 px-4 text-white backdrop-blur-md select-none"
    >
      <div className="arcade-glass-accent w-full max-w-md rounded-2xl p-5 text-center sm:p-6">
        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#38bdf8]/55 bg-[#082f49]/85 px-3 py-1 font-display text-xs font-extrabold uppercase tracking-[0.2em] text-[#7dd3fc]">
          <Tv className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
          <span>CRAZYGAMES AD PREVIEW</span>
        </div>

        <h2
          id="cg-ad-placeholder-title"
          data-testid="cg-ad-placeholder-title"
          className="mt-3 font-display text-2xl font-extrabold uppercase italic tracking-wide text-[var(--theme-primary)] sm:text-3xl"
        >
          CrazyGames Ad Placeholder
        </h2>

        <p
          data-testid="cg-ad-placeholder-subtext"
          className="mt-2 text-sm font-medium leading-snug text-[#cbd5e1]"
        >
          Ads will play automatically after applying the CrazyGames SDK.
        </p>

        <div className="mt-4 rounded-xl border border-[#38bdf8]/35 bg-[#020617]/80 px-4 py-3">
          <div
            data-testid="cg-ad-placeholder-countdown"
            className="font-mono-num text-base font-black tracking-wide text-[#fef08a] sm:text-lg"
          >
            {countdownText}
          </div>

          <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full border border-[#38bdf8]/45 bg-[#0f172a] p-0.5">
            <div
              data-testid="cg-ad-placeholder-bar"
              className="h-full rounded-full bg-gradient-to-r from-[#0284c7] via-[#38bdf8] to-[var(--theme-primary)] transition-[width] duration-100 ease-linear"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#94a3b8]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#4ade80]" aria-hidden="true" />
          <span>Gameplay & audio paused during ad preview</span>
        </div>
      </div>
    </div>
  );
}
