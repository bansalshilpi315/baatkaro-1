import { useEffect, useRef, useState } from 'react';
import { Coins, Flame, ShieldCheck, Skull, Tv } from 'lucide-react';
import {
  KO_REVIVE_COIN_COST,
  KO_REVIVE_COUNTDOWN_SECONDS,
} from '../game/endgameProgression';
import { formatCoins, sanitizeCoinInt } from '../game/playerAccount';
import { isCrazyGamesSdkReady } from '../utils/crazyGamesBridge';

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
  const crazyGamesAdReady = isCrazyGamesSdkReady();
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
      className="safe-pad-modal fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-xs select-none"
    >
      <div className="relative w-full max-w-md border-3 border-[#facc15] bg-[#140e0b]/98 p-4 text-center text-white shadow-[0_24px_60px_rgba(0,0,0,0.92),6px_6px_0_#dc2626] sm:p-5">
        {/* Countdown Ring + Badge */}
        <div className="mx-auto flex items-center justify-center gap-3">
          <div className="inline-flex items-center gap-1.5 bg-[#dc2626] px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-[0.2em] text-white">
            <Flame className="h-3.5 w-3.5 text-[#facc15]" aria-hidden="true" />
            <span>K.O. RECOVERY</span>
          </div>
          <div
            data-testid="revive-countdown"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#facc15] bg-[#24170c] font-mono-num text-2xl font-black text-[#fef08a] shadow-[0_0_18px_rgba(250,204,21,0.5)]"
          >
            {secondsLeft}
          </div>
        </div>

        <h2
          id="revive-modal-title"
          className="news-stroke mt-2 font-display text-3xl font-extrabold uppercase italic tracking-wider text-[#facc15] sm:text-4xl"
        >
          SECOND CHANCE!
        </h2>

        <p className="mt-1 flex items-center justify-center gap-1.5 text-xs font-bold text-[#fde68a]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#4ade80]" aria-hidden="true" />
          <span>Restore 50% HP + 100% Super + 2s Golden Shield</span>
        </p>

        {/* Smooth 5-Second Countdown Bar */}
        <div className="mt-3 h-2 w-full overflow-hidden border border-white/20 bg-[#0b0807]">
          <div
            className="h-full bg-gradient-to-r from-[#dc2626] via-[#f59e0b] to-[#facc15] transition-[width] duration-1000 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Live Coin Wallet */}
        <div className="mt-2.5 flex items-center justify-center gap-1.5 font-mono-num text-xs font-extrabold text-[#facc15]">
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
            className="flex w-full cursor-pointer items-center justify-center gap-2 border-2 border-[#0f0a06] bg-[#facc15] px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-[#110b08] shadow-[4px_4px_0_#dc2626] transition hover:bg-[#fde047] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {canAffordCoins
                ? `REVIVE — ${formatCoins(KO_REVIVE_COIN_COST)} COINS`
                : `REVIVE — ${formatCoins(KO_REVIVE_COIN_COST)} COINS (NEED ${formatCoins(shortfall)})`}
            </span>
          </button>

          {/* Option 2 (Visible ONLY when CrazyGames SDK is loaded) */}
          {crazyGamesAdReady && (
            <button
              type="button"
              data-testid="revive-ad-btn"
              data-tv-autofocus={!canAffordCoins ? 'true' : undefined}
              disabled={watchingAd}
              onClick={onReviveWithAd}
              className="flex w-full cursor-pointer items-center justify-center gap-2 border-2 border-[#38bdf8] bg-[#0c4a6e]/92 px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-white shadow-[4px_4px_0_#0284c7] transition hover:bg-[#0284c7] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Tv className="h-4 w-4 shrink-0 text-[#fde047]" aria-hidden="true" />
              <span>{watchingAd ? 'LOADING AD...' : 'WATCH AD TO REVIVE (FREE)'}</span>
            </button>
          )}

          {/* Option 3: Give Up / Continue */}
          <button
            type="button"
            data-testid="revive-giveup-btn"
            data-tv-autofocus={!canAffordCoins && !crazyGamesAdReady ? 'true' : undefined}
            disabled={watchingAd}
            onClick={onGiveUp}
            className="flex w-full cursor-pointer items-center justify-center gap-2 border border-white/25 bg-[#1c1512] px-4 py-2 font-display text-sm font-extrabold uppercase tracking-widest text-[#d6d3d1] transition hover:border-white/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Skull className="h-4 w-4 shrink-0 text-[#f87171]" aria-hidden="true" />
            <span>GIVE UP / CONTINUE</span>
          </button>
        </div>
      </div>
    </div>
  );
}
