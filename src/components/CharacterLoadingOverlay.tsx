interface CharacterLoadingOverlayProps {
  label: string;
  percent: number;
}

/**
 * Sleek centered on-demand character loading overlay rendered over a darkened,
 * slightly blurred backdrop (`rgba(0, 0, 0, 0.75)` + `backdrop-filter: blur(4px)`).
 */
export function CharacterLoadingOverlay({
  label,
  percent,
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
