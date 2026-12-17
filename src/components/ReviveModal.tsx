import { useEffect, useRef, useState } from 'react';
import { Coins, Flame, ShieldCheck, Skull, Tv } from 'lucide-react';
import {
  KO_REVIVE_COIN_COST,
  KO_REVIVE_COUNTDOWN_SECONDS,
} from '../game/endgameProgression';
import { formatCoins, sanitizeCoinInt } from '../game/playerAccount';

interface ReviveModalProps {
  coins: number;
  watchingAd?: boolean;
  onReviveWithCoins: () => void;
  onReviveWithAd: () => void;
  onGiveUp: () => void;
}

export function ReviveModal({
  coins,
  watchingAd = false,
  onReviveWithCoins,
  onReviveWithAd,
  onGiveUp,
}: ReviveModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(KO_REVIVE_COUNTDOWN_SECONDS);
  const expiredRef = useRef(false);
  const safeCoins = sanitizeCoinInt(coins, 0);
  const canAffordCoins = safeCoins >= KO_REVIVE_COIN_COST;
  const shortfall = Math.max(0, KO_REVIVE_COIN_COST - safeCoins);

  useEffect(() => {
    if (watchingAd || expiredRef.current) return;
    if (secondsLeft <= 0) {
      expiredRef.current = true;
      onGiveUp();
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, watchingAd, onGiveUp]);

  const pct = Math.max(0, Math.min(100, (secondsLeft / KO_REVIVE_COUNTDOWN_SECONDS) * 100));

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="revive-modal-title"
      data-testid="ko-revive-modal"
      className="safe-pad-modal fixed inset-0 z-50 flex items-center justify-center bg-[#050811]/74 px-4 backdrop-blur-xs select-none"
    >
      <div className="arcade-glass-accent relative w-full max-w-md rounded-2xl p-4 text-center text-white sm:p-5">
        {/* Countdown Ring + Badge */}
        <div className="mx-auto flex items-center justify-center gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#dc2626] px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-[0.2em] text-white">
            <Flame className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
            <span>K.O. RECOVERY</span>
          </div>
          <div
            data-testid="revive-countdown"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[var(--theme-primary)] bg-[#0b101d] font-mono-num text-2xl font-black text-[var(--theme-primary)] shadow-[0_0_18px_var(--theme-glow)]"
          >
            {secondsLeft}
          </div>
        </div>

        <h2
          id="revive-modal-title"
          className="news-stroke mt-2 font-display text-3xl font-extrabold uppercase italic tracking-wider text-[var(--theme-primary)] sm:text-4xl"
        >
          SECOND CHANCE!
        </h2>

        <p className="mt-1 flex items-center justify-center gap-1.5 text-xs font-bold text-white/90">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#4ade80]" aria-hidden="true" />
          <span>Restore 50% HP + 100% Super + 2s Golden Shield</span>
        </p>

        {/* Smooth 5-Second Countdown Bar */}
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-white/15 bg-[#0b0e17]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#dc2626] via-[var(--theme-secondary)] to-[var(--theme-primary)] transition-[width] duration-1000 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Live Coin Wallet */}
        <div className="mt-2.5 flex items-center justify-center gap-1.5 font-mono-num text-xs font-extrabold text-[var(--theme-primary)]">
          <Coins className="h-3.5 w-3.5" aria-hidden="true" />
          <span>YOUR COINS: {formatCoins(safeCoins)}</span>
        </div>

        {/* Action Buttons */}
        <div className="mt-3.5 flex flex-col gap-2">
          {/* Option 1 (Always Visible): Revive with 1,000 Coins */}
          <button
            type="button"
            data-testid="revive-coins-btn"
            data-tv-autofocus={canAffordCoins ? 'true' : undefined}
            disabled={!canAffordCoins || watchingAd}
            onClick={onReviveWithCoins}
            className="theme-cta-primary flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider transition duration-150 hover:brightness-110 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {canAffordCoins
                ? `REVIVE — ${formatCoins(KO_REVIVE_COIN_COST)} COINS`
                : `REVIVE — ${formatCoins(KO_REVIVE_COIN_COST)} COINS (NEED ${formatCoins(shortfall)})`}
            </span>
          </button>

          {/* Option 2 (Always Visible: Real CrazyGames Ad or 5s Placeholder) */}
          <button
            type="button"
            data-testid="revive-ad-btn"
            data-tv-autofocus={!canAffordCoins ? 'true' : undefined}
            disabled={watchingAd}
            onClick={onReviveWithAd}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#38bdf8]/80 bg-[#0c4a6e]/85 px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_rgba(2,132,199,0.35)] transition duration-150 hover:bg-[#0284c7] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Tv className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
            <span>{watchingAd ? 'PLAYING AD...' : 'WATCH AD TO REVIVE (FREE)'}</span>
          </button>

          {/* Option 3: Give Up / Continue */}
          <button
            type="button"
            data-testid="revive-giveup-btn"
            disabled={watchingAd}
            onClick={onGiveUp}
            className="arcade-glass-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 font-display text-sm font-extrabold uppercase tracking-widest text-[#d6d3d1] hover:text-white active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Skull className="h-4 w-4 shrink-0 text-[#f87171]" aria-hidden="true" />
            <span>GIVE UP / CONTINUE</span>
          </button>
        </div>
      </div>
    </div>
  );
}
