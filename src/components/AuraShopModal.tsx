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
      className="safe-pad-modal fixed inset-0 z-50 flex items-center justify-center bg-[#050811]/74 px-4 backdrop-blur-xs select-none"
    >
      <div className="arcade-glass-accent relative w-full max-w-lg rounded-2xl p-4 text-white sm:p-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Aura Shop"
          data-testid="aura-shop-close-btn"
          className="arcade-glass-btn absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 hover:text-[var(--theme-primary)] active:scale-[0.94]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 pr-9">
          <div>
            <div className="inline-flex items-center gap-1 rounded-md bg-[#dc2626] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-[0.18em] text-white">
              <Sparkles className="h-3 w-3 text-[var(--theme-primary)]" aria-hidden="true" />
              <span>3-MATCH VISUAL AURAS</span>
            </div>
            <h2
              id="aura-shop-title"
              className="mt-1 font-display text-2xl font-extrabold uppercase italic tracking-wide text-[var(--theme-primary)] sm:text-3xl"
            >
              FIGHTER AURA SHOP
            </h2>
          </div>

          <div
            data-testid="aura-shop-coins"
            className="arcade-glass-pill flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono-num text-sm font-extrabold text-[var(--theme-primary)]"
          >
            <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formatCoins(safeCoins)}</span>
          </div>
        </div>

        <p className="mt-1.5 text-xs font-medium text-white/80">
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
                className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                  isActive
                    ? isFire
                      ? 'border-[#fb923c] bg-[#2a1308]/85 shadow-[0_0_20px_rgba(249,115,22,0.28)]'
                      : 'border-[var(--theme-primary)] bg-[#0f1628]/88 shadow-[0_0_20px_var(--theme-glow)]'
                    : 'border-white/15 bg-[#0b101c]/75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        isFire
                          ? 'border-[#fb923c] bg-[#7c2d12]/70 text-[#fdba74]'
                          : 'border-[var(--theme-primary)] bg-[#0f172a]/85 text-[var(--theme-primary)]'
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
                        className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-extrabold uppercase tracking-wider ${
                          isFire
                            ? 'bg-[#ea580c] text-white'
                            : 'bg-[var(--theme-primary)] text-[var(--theme-text-on-primary)]'
                        }`}
                      >
                        {matchesLeft} {matchesLeft === 1 ? 'MATCH' : 'MATCHES'} LEFT
                      </span>
                    ) : (
                      <span className="rounded-md border border-white/15 bg-black/40 px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-white/70">
                        {aura.matches} MATCHES
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 font-display text-lg font-extrabold uppercase italic leading-tight text-white">
                    {aura.name}
                  </h3>
                  <p className="mt-1 text-[11px] leading-snug text-white/75">
                    {aura.description}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`buy-aura-${aura.id}`}
                  data-tv-autofocus={idx === 0 ? 'true' : undefined}
                  disabled={!canAfford}
                  onClick={() => onBuyAura(aura.id)}
                  className="theme-cta-primary mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 font-display text-sm font-extrabold uppercase tracking-wider transition duration-150 hover:brightness-110 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45"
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
