import { Coins, Flame, Sparkles, X, Zap } from 'lucide-react';
import {
  AURA_CATALOG,
  type AuraId,
  type EndgameState,
} from '../game/endgameProgression';
import { formatCoins, sanitizeCoinInt } from '../game/playerAccount';

interface AuraShopModalProps {
  coins: number;
  endgameState: EndgameState;
  onBuyAura: (auraId: AuraId) => void;
  onClose: () => void;
}

export function AuraShopModal({
  coins,
  endgameState,
  onBuyAura,
  onClose,
}: AuraShopModalProps) {
  const safeCoins = sanitizeCoinInt(coins, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aura-shop-title"
      data-testid="aura-shop-modal"
      className="safe-pad-modal fixed inset-0 z-50 flex items-center justify-center bg-black/78 px-4 backdrop-blur-xs select-none"
    >
      <div className="relative w-full max-w-lg border-3 border-[#facc15] bg-[#140e0b]/98 p-4 text-white shadow-[0_22px_54px_rgba(0,0,0,0.92),6px_6px_0_#dc2626] sm:p-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Aura Shop"
          data-testid="aura-shop-close-btn"
          className="absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center border border-white/25 bg-[#1f1713] text-[#d6d3d1] transition hover:border-[#facc15] hover:text-[#facc15]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 pr-9">
          <div>
            <div className="inline-flex items-center gap-1 bg-[#dc2626] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-[0.18em] text-white">
              <Sparkles className="h-3 w-3 text-[#facc15]" aria-hidden="true" />
              <span>3-MATCH VISUAL AURAS</span>
            </div>
            <h2
              id="aura-shop-title"
              className="mt-1 font-display text-2xl font-extrabold uppercase italic tracking-wide text-[#facc15] sm:text-3xl"
            >
              FIGHTER AURA SHOP
            </h2>
          </div>

          <div
            data-testid="aura-shop-coins"
            className="flex shrink-0 items-center gap-1.5 border border-[#facc15]/60 bg-[#22170d] px-2.5 py-1.5 font-mono-num text-sm font-extrabold text-[#facc15]"
          >
            <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formatCoins(safeCoins)}</span>
          </div>
        </div>

        <p className="mt-1.5 text-xs font-medium text-[#d6d3d1]">
          Equip glowing 3D aura VFX on your fighter for 3 full matches. Repeatable anytime!
        </p>

        {/* Aura Cards */}
        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {AURA_CATALOG.map((aura, idx) => {
            const matchesLeft = endgameState.auras[aura.id] ?? 0;
            const isActive = matchesLeft > 0;
            const canAfford = safeCoins >= aura.cost;
            const isFire = aura.id === 'fire_punch';

            return (
              <div
                key={aura.id}
                data-testid={`aura-card-${aura.id}`}
                className={`flex flex-col justify-between border-2 p-3 transition ${
                  isActive
                    ? isFire
                      ? 'border-[#fb923c] bg-[#2a1308]/95 shadow-[0_0_20px_rgba(249,115,22,0.28)]'
                      : 'border-[#facc15] bg-[#261e08]/95 shadow-[0_0_20px_rgba(250,204,21,0.28)]'
                    : 'border-white/20 bg-[#1a1410]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center border ${
                        isFire
                          ? 'border-[#fb923c] bg-[#7c2d12]/70 text-[#fdba74]'
                          : 'border-[#facc15] bg-[#713f12]/70 text-[#fef08a]'
                      }`}
                    >
                      {isFire ? (
                        <Flame className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Zap className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>
                    {isActive ? (
                      <span
                        data-testid={`aura-remaining-${aura.id}`}
                        className={`px-2 py-0.5 font-mono-num text-[10px] font-extrabold uppercase tracking-wider ${
                          isFire
                            ? 'bg-[#ea580c] text-white'
                            : 'bg-[#facc15] text-[#110b08]'
                        }`}
                      >
                        {matchesLeft} {matchesLeft === 1 ? 'MATCH' : 'MATCHES'} LEFT
                      </span>
                    ) : (
                      <span className="border border-white/15 bg-black/45 px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#a8a29e]">
                        {aura.matches} MATCHES
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 font-display text-lg font-extrabold uppercase italic leading-tight text-white">
                    {aura.name}
                  </h3>
                  <p className="mt-1 text-[11px] leading-snug text-[#d6d3d1]">
                    {aura.description}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`buy-aura-${aura.id}`}
                  data-tv-autofocus={idx === 0 ? 'true' : undefined}
                  disabled={!canAfford}
                  onClick={() => onBuyAura(aura.id)}
                  className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 border-2 border-[#0f0a06] bg-[#facc15] px-3 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#110b08] shadow-[3px_3px_0_#dc2626] transition hover:bg-[#fde047] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {canAfford
                      ? isActive
                        ? `+${aura.matches} MATCHES (${formatCoins(aura.cost)})`
                        : `EQUIP — ${formatCoins(aura.cost)} COINS`
                      : `NEED ${formatCoins(Math.max(0, aura.cost - safeCoins))} MORE`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
