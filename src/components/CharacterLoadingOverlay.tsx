import { X } from 'lucide-react';

interface CharacterLoadingOverlayProps {
  label: string;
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
          className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-[75] flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border-2 border-white/90 bg-black/75 text-white shadow-[0_6px_20px_rgba(0,0,0,0.85)] transition-colors hover:border-[#facc15] hover:bg-[#dc2626] focus-visible:outline-2 focus-visible:outline-[#facc15]"
        >
          <X className="h-5 w-5 stroke-[2.75]" aria-hidden="true" />
        </button>
      )}

      <div className="w-full max-w-xs border-2 border-[#facc15] bg-[#140e0b]/95 px-5 py-4 text-center text-white shadow-[0_20px_50px_rgba(0,0,0,0.9),5px_5px_0_#dc2626]">
        {/* Crisp Arcade Spinner */}
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center">
          <div
            aria-hidden="true"
            className="h-10 w-10 animate-spin rounded-full border-4 border-[#facc15]/25 border-t-[#facc15] border-r-[#dc2626]"
          />
        </div>

        <p
          data-testid="character-loading-label"
          className="font-display text-lg font-extrabold uppercase italic tracking-wider text-[#facc15]"
        >
          {label}
        </p>

        {/* Smooth Progress Bar */}
        <div className="mt-3 h-3 w-full overflow-hidden border border-[#facc15]/60 bg-[#0b0807] p-0.5">
          <div
            data-testid="character-loading-bar"
            className="h-full bg-gradient-to-r from-[#dc2626] via-[#f97316] to-[#facc15] transition-[width] duration-150"
            style={{ width: `${clampedPct}%` }}
          />
        </div>

        <div
          data-testid="character-loading-pct"
          className="mt-1.5 font-mono-num text-[11px] font-bold tracking-widest text-[#fde68a]"
        >
          {clampedPct}%
        </div>
      </div>
    </div>
  );
}
