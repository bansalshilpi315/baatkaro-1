import { X } from 'lucide-react';

interface CharacterLoadingOverlayProps {
  label: string;
  tip?: string;
  percent: number;
  onCancel?: () => void;
}

/**
 * Sleek centered on-demand character loading overlay rendered over a darkened,
 * slightly blurred backdrop (`rgba(0, 0, 0, 0.75)` + `backdrop-filter: blur(4px)`).
 * Includes a high-contrast top-right `×` cancel button (>= 40x40px touch target)
 * so slow asset loads can always be aborted safely.
 */
export function CharacterLoadingOverlay({
  label,
  tip,
  percent,
  onCancel,
}: CharacterLoadingOverlayProps) {
  const clampedPct = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-testid="character-loading-overlay"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(0,0,0,0.75)] px-4 backdrop-blur-[4px] select-none"
    >
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel loading"
          title="Cancel (Esc / Back)"
          data-testid="character-loading-cancel-btn"
          className="fixed top-[max(1rem,var(--safe-area-inset-top,env(safe-area-inset-top)))] right-[max(1rem,var(--safe-area-inset-right,env(safe-area-inset-right)))] z-[75] flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border-2 border-white/90 bg-black/75 text-white shadow-[0_6px_20px_rgba(0,0,0,0.85)] transition-colors hover:border-[#facc15] hover:bg-[#dc2626] focus-visible:outline-2 focus-visible:outline-[#facc15]"
        >
          <X className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
        </button>
      )}

      <div className="arcade-glass-accent w-full max-w-sm rounded-2xl px-6 py-5 text-center text-white">
        {/* Crisp Arcade Spinner */}
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center">
          <div
            aria-hidden="true"
            className="h-10 w-10 animate-spin rounded-full border-4 border-white/15 border-t-[var(--theme-primary)] border-r-[var(--theme-secondary)]"
          />
        </div>

        <p
          data-testid="character-loading-label"
          className="py-0.5 font-display text-xl font-bold leading-[1.2] tracking-wide text-[var(--theme-primary)] sm:text-2xl"
        >
          {label}
        </p>

        {/* Smooth Progress Bar */}
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full border border-white/20 bg-[#0b0e17] p-0.5">
          <div
            data-testid="character-loading-bar"
            className="h-full rounded-full bg-gradient-to-r from-[var(--theme-secondary)] to-[var(--theme-primary)] transition-[width] duration-150"
            style={{ width: `${clampedPct}%` }}
          />
        </div>

        <div
          data-testid="character-loading-pct"
          className="mt-1.5 font-sans font-mono-num text-[11px] font-bold tracking-widest text-white/85"
        >
          {clampedPct}%
        </div>

        {tip && (
          <p
            data-testid="character-loading-tip"
            className="mt-2.5 border-t border-white/10 pt-2.5 font-sans text-[11px] font-medium leading-snug text-white/75 sm:text-xs"
          >
            {tip}
          </p>
        )}
      </div>
    </div>
  );
}
