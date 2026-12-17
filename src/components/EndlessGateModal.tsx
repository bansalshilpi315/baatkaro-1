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
      className="safe-pad-modal fixed inset-0 z-50 flex items-center justify-center bg-[#050811]/74 px-4 backdrop-blur-xs select-none"
    >
      <div className="arcade-glass-accent relative w-full max-w-md rounded-2xl p-4 text-center text-white sm:p-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Endless Mode notice"
          data-testid="endless-gate-close-btn"
          className="arcade-glass-btn absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 hover:text-[var(--theme-primary)] active:scale-[0.94]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#ea580c] px-2.5 py-0.5 font-display text-xs font-extrabold uppercase tracking-[0.18em] text-white">
          <Flame className="h-3.5 w-3.5 text-[#fef08a]" aria-hidden="true" />
          <span>ENTRY: {formatCoins(ENDLESS_ENTRY_COIN_COST)} COINS</span>
        </div>

        <h2
          id="endless-gate-title"
          className="mt-2 font-display text-2xl font-extrabold uppercase italic tracking-wide text-[var(--theme-primary)] sm:text-3xl"
        >
          ENDLESS MODE LOCKED
        </h2>

        <p
          data-testid="endless-gate-message"
          className="mt-2 text-sm font-semibold leading-snug text-white/90"
        >
          Need {formatCoins(ENDLESS_ENTRY_COIN_COST)} Coins to enter Endless Mode! Play Normal Mode for FREE to earn {formatCoins(MATCH_WIN_COIN_REWARD)} Coins per match.
        </p>

        <div className="arcade-glass mt-3 flex items-center justify-center gap-3 rounded-xl px-3 py-2 font-mono-num text-xs font-extrabold">
          <span className="inline-flex items-center gap-1 text-[var(--theme-primary)]">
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
            className="theme-cta-primary flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider transition duration-150 hover:brightness-110 active:scale-[0.96]"
          >
            <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Play Normal Mode (Free)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="arcade-glass-btn flex w-full cursor-pointer items-center justify-center rounded-xl px-4 py-1.5 font-display text-xs font-extrabold uppercase tracking-widest text-white/80 hover:text-white active:scale-[0.96]"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
