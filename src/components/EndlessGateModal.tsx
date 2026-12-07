import { Coins, Flame, Swords, X } from 'lucide-react';
import { ENDLESS_ENTRY_COIN_COST } from '../game/endgameProgression';
import { formatCoins, MATCH_WIN_COIN_REWARD, sanitizeCoinInt } from '../game/playerAccount';

interface EndlessGateModalProps {
  coins: number;
  onPlayNormalFree: () => void;
  onClose: () => void;
}

export function EndlessGateModal({
  coins,
  onPlayNormalFree,
  onClose,
}: EndlessGateModalProps) {
  const safeCoins = sanitizeCoinInt(coins, 0);
  const shortfall = Math.max(0, ENDLESS_ENTRY_COIN_COST - safeCoins);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="endless-gate-title"
      data-testid="endless-gate-modal"
      className="safe-pad-modal fixed inset-0 z-50 flex items-center justify-center bg-black/78 px-4 backdrop-blur-xs select-none"
    >
      <div className="relative w-full max-w-md border-3 border-[#facc15] bg-[#140e0b]/98 p-4 text-center text-white shadow-[0_22px_54px_rgba(0,0,0,0.92),6px_6px_0_#dc2626] sm:p-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Endless Mode notice"
          data-testid="endless-gate-close-btn"
          className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center border border-white/25 bg-[#1f1713] text-[#d6d3d1] transition hover:border-[#facc15] hover:text-[#facc15]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="inline-flex items-center gap-1.5 bg-[#ea580c] px-2.5 py-0.5 font-display text-xs font-extrabold uppercase tracking-[0.18em] text-white">
          <Flame className="h-3.5 w-3.5 text-[#fef08a]" aria-hidden="true" />
          <span>ENTRY: {formatCoins(ENDLESS_ENTRY_COIN_COST)} COINS</span>
        </div>

        <h2
          id="endless-gate-title"
          className="mt-2 font-display text-2xl font-extrabold uppercase italic tracking-wide text-[#facc15] sm:text-3xl"
        >
          ENDLESS MODE LOCKED
        </h2>

        <p
          data-testid="endless-gate-message"
          className="mt-2 text-sm font-semibold leading-snug text-[#fef3c7]"
        >
          Need {formatCoins(ENDLESS_ENTRY_COIN_COST)} Coins to enter Endless Mode! Play Normal Mode for FREE to earn {formatCoins(MATCH_WIN_COIN_REWARD)} Coins per match.
        </p>

        <div className="mt-3 flex items-center justify-center gap-3 border border-[#facc15]/45 bg-[#22170d] px-3 py-2 font-mono-num text-xs font-extrabold">
          <span className="inline-flex items-center gap-1 text-[#facc15]">
            <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              YOUR COINS: {formatCoins(safeCoins)} / {formatCoins(ENDLESS_ENTRY_COIN_COST)}
            </span>
          </span>
          <span className="text-white/30">·</span>
          <span className="text-[#fca5a5]">NEED {formatCoins(shortfall)} MORE</span>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            data-testid="endless-gate-play-normal-btn"
            data-tv-autofocus="true"
            onClick={onPlayNormalFree}
            className="flex w-full cursor-pointer items-center justify-center gap-2 border-2 border-[#0f0a06] bg-[#facc15] px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-[#110b08] shadow-[4px_4px_0_#dc2626] transition hover:bg-[#fde047]"
          >
            <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Play Normal Mode (Free)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex w-full cursor-pointer items-center justify-center border border-white/25 bg-[#1c1512] px-4 py-1.5 font-display text-xs font-extrabold uppercase tracking-widest text-[#d6d3d1] transition hover:border-white/60 hover:text-white"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
