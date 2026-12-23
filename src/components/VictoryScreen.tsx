import { Coins, RotateCcw, Users } from 'lucide-react';
import { getWinRatePercent, type CareerStats } from '../game/careerStats';
import { FIGHTER_CONFIGS } from '../game/characters';
import { ENDLESS_ENTRY_COIN_COST } from '../game/endgameProgression';
import type { OnlineRole } from '../game/friendRoomProtocol';
import { formatCoins, sanitizeCoinInt } from '../game/playerAccount';
import type { MatchResultSnapshot } from '../game/types';
import { FighterPortrait } from './FighterPortrait';
import { GameLogoBadge } from './GameLogoBadge';

interface VictoryScreenProps {
  result: MatchResultSnapshot;
  careerStats: CareerStats;
  onlineRole?: OnlineRole;
  isNewEndlessBest?: boolean;
  onRematch: () => void;
  onCharacterSelect: () => void;
}

function formatTodayEditionDate(): string {
  const now = new Date();
  return now
    .toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    .toUpperCase();
}

export function VictoryScreen({
  result,
  careerStats,
  onlineRole = 'offline',
  isNewEndlessBest = false,
  onRematch,
  onCharacterSelect,
}: VictoryScreenProps) {
  const winRate = getWinRatePercent(careerStats);
  const winnerCfg =
    result.winnerSlot === 0
      ? FIGHTER_CONFIGS[result.p1Id]
      : result.winnerSlot === 1
        ? FIGHTER_CONFIGS[result.p2Id]
        : FIGHTER_CONFIGS[result.p1Id];

  const localSlot = onlineRole === 'guest' ? 1 : 0;
  const isLocalWin = result.winnerSlot === localSlot;
  const isDraw = result.winnerSlot === 'draw';
  const isEndless = Boolean(result.isEndlessMode);
  const editionDate = formatTodayEditionDate();

  const announcementTitle = isEndless
    ? `STREAK: ${result.endlessStreak ?? 0}`
    : isDraw
      ? 'MATCH TIED!'
      : `${winnerCfg.name.toUpperCase()} WINS!`;

  const announcementEyebrow = isEndless
    ? 'ENDLESS SURVIVAL · RUN COMPLETE'
    : isDraw
      ? 'FINAL VERDICT · DRAW'
      : onlineRole !== 'offline'
        ? result.winnerSlot === 0
          ? '1P (HOST) VICTORY · ONLINE 2P'
          : '2P (FRIEND) VICTORY · ONLINE 2P'
        : isLocalWin
          ? 'P1 VICTORY · BEST OF 3'
          : 'CPU VICTORY · BEST OF 3';

  const displayStampText = isDraw
    ? 'DRAW!'
    : onlineRole === 'guest'
      ? isLocalWin
        ? 'YOU WIN!'
        : 'YOU LOSE!'
      : result.stampText;

  const stampColorClass = isDraw
    ? 'border-[#b45309] text-[#b45309]'
    : isLocalWin
      ? 'border-[#15803d] text-[#15803d]'
      : 'border-[#dc2626] text-[#dc2626]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="breaking-bakwas-masthead"
      data-testid="victory-screen"
      className="safe-pad-modal fixed inset-0 z-30 flex h-[100dvh] w-[100dvw] items-center justify-center overflow-hidden bg-[#0a0400]/74 backdrop-blur-[1.5px] select-none touch-none"
    >
      {/* 2-Column Arcade Victory / Game Over Layout over Darkened 3D Arena */}
      <div className="victory-layout mx-auto flex w-full max-w-5xl items-center justify-center gap-6 px-4 sm:gap-10 sm:px-6">
        {/* ===============================================================
            LEFT COLUMN: SLIGHTLY TILTED OFF-WHITE NEWSPAPER CARD
            =============================================================== */}
        <article
          data-testid="breaking-bakwas-paper"
          className="victory-paper relative w-full max-w-[430px] -rotate-[1.5deg] border-2 border-[#231d18] bg-[#f5efe0] px-5 py-4 text-[#191512] shadow-[0_18px_45px_rgba(0,0,0,0.75),6px_6px_0_rgba(17,11,8,0.85)]"
        >
          {/* Thin Double Rules + Bold Serif Masthead + Official OG Sheru Seal */}
          <header className="flex items-center justify-between gap-2 border-y-[3px] border-double border-[#1c1917] py-1.5">
            <h1
              id="breaking-bakwas-masthead"
              className="victory-masthead flex-1 whitespace-nowrap text-center font-serif-news text-[1.5rem] font-black uppercase tracking-[0.04em] text-[#14110e] sm:text-[1.9rem]"
            >
              BREAKING BAKWAS
            </h1>
            <GameLogoBadge
              testId="victory-newspaper-seal"
              shape="circle"
              variant="seal"
              sizeClass="h-9 w-9 -rotate-6 sm:h-11 sm:w-11"
              alt="OG SHERU: STREET BRAWL Official Newspaper Seal"
            />
          </header>

          {/* Sub-Header: Today's Date + PRICE ₹5 · SATIRE EDITION */}
          <div className="victory-submeta mt-1 flex items-center justify-between border-b border-[#1c1917]/75 pb-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#44403c] sm:text-[11px]">
            <span>{editionDate}</span>
            <span>PRICE ₹5 · SATIRE EDITION</span>
          </div>

          {/* Dynamic Satirical Headline + Best-of-3 Score */}
          <div className="mt-2.5">
            <h2
              data-testid="newspaper-headline"
              className="victory-headline font-serif-news text-xl font-black uppercase leading-tight text-[#120e0b] sm:text-2xl"
            >
              {result.headline}
            </h2>
            <p
              data-testid="newspaper-score"
              className="victory-score mt-1 font-display text-xs font-extrabold uppercase tracking-wider text-[#991b1b] sm:text-sm"
            >
              {result.scoreSummary}
            </p>
            <p
              data-testid="satirical-report"
              className="victory-quote mt-1.5 border-l-2 border-[#1c1917]/40 pl-2.5 text-xs italic leading-snug text-[#292524] sm:text-[13px]"
            >
              {result.loserQuote}
            </p>
          </div>

          {/* Bottom Row: Grayscale/Sepia Winner Portrait (Left) + Tilted Rubber Stamp (Right) */}
          <div className="mt-3 flex items-end justify-between gap-3 border-t border-[#1c1917]/30 pt-2.5">
            <div className="flex items-end gap-2.5">
              <div className="shrink-0 bg-[#ebe2cc] p-1 shadow-[2px_2px_0_rgba(28,25,23,0.35)]">
                <FighterPortrait
                  id={winnerCfg.id}
                  alt={winnerCfg.name}
                  className="victory-portrait h-20 w-20 border border-[#1c1917] object-cover grayscale sepia-[0.38] contrast-[1.08]"
                />
              </div>
              <div className="pb-0.5">
                <div className="text-[9px] font-bold uppercase tracking-widest text-[#57534e]">
                  {isDraw ? 'FEATURED' : 'FRONT PAGE STAR'}
                </div>
                <div className="font-display text-sm font-extrabold uppercase tracking-wide text-[#191512]">
                  {winnerCfg.name}
                </div>
              </div>
            </div>

            {/* Tilted Bold Rubber Stamp: Green YOU WIN! / Red YOU LOSE! */}
            <div
              data-testid="newspaper-stamp"
              className={`victory-stamp shrink-0 -rotate-12 border-[3px] bg-[#f5efe0]/85 px-3 py-1 font-display text-2xl font-extrabold uppercase tracking-widest shadow-[inset_0_0_0_1px_currentColor] sm:text-3xl ${stampColorClass}`}
            >
              {displayStampText}
            </div>
          </div>
        </article>

        {/* ===============================================================
            RIGHT COLUMN: WINNER ANNOUNCEMENT + ACTION PANEL
            =============================================================== */}
        <aside className="victory-action-col flex w-full max-w-[300px] flex-col items-stretch gap-3.5 text-left">
          <div className="arcade-glass-accent rounded-2xl border-2 border-[#ffe3a0]/55 p-4">
            <div
              data-testid="victory-ko-banner"
              className="mb-1.5 inline-block rounded-md border border-[#ffd000]/80 bg-gradient-to-b from-[#dc2626] to-[#991b1b] px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#fff2c0] shadow-[0_4px_14px_rgba(220,38,38,0.45)] sm:text-sm"
            >
              {result.finishReason === 'ko'
                ? 'K.O.! — DAHI KHATAM!'
                : 'TIME UP! — TIME KHATAM!'}
            </div>
            <div className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#ff9933] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] sm:text-sm">
              {announcementEyebrow}
            </div>
            <h2 className="victory-winner-title news-stroke mt-0.5 py-0.5 font-display text-4xl font-bold uppercase italic leading-[1.12] tracking-wide text-[#ffe3a0] [text-shadow:3px_3px_0_#4a1400] sm:text-5xl">
              {announcementTitle}
            </h2>
            <div className="mt-1.5 flex items-center gap-2 font-mono-num text-xs font-bold uppercase tracking-wider text-white/80">
              <span>
                ROUNDS {result.p1RoundsWon} - {result.p2RoundsWon}
              </span>
              <span className="text-[var(--theme-primary)]">·</span>
              <span>{result.finishReason === 'ko' ? 'KNOCKOUT' : 'TIME UP'}</span>
            </div>

            {/* Endless Survival Run Summary OR Normal Mode Coin Reward + Career Stats */}
            {isEndless ? (
              <div
                data-testid="endless-summary-card"
                className="arcade-glass mt-2.5 rounded-xl p-2.5 font-mono-num text-xs uppercase text-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/80">BEST STREAK</span>
                  <span className="flex items-center gap-1.5 font-extrabold text-[var(--theme-primary)]">
                    {result.endlessBestStreak ?? 0}
                    {isNewEndlessBest && (
                      <span className="rounded-md bg-[#dc2626] px-1.5 py-0.5 text-[9px] text-white">
                        NEW RECORD!
                      </span>
                    )}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-[#d6d3d1]">BONUS COINS</span>
                  <span className="font-extrabold text-[#4ade80]">
                    +{formatCoins(result.endlessCoinsEarned ?? 0)}
                  </span>
                </div>
              </div>
            ) : (
              <>
                {sanitizeCoinInt(result.normalCoinsEarned, 0) > 0 && (
                  <div
                    data-testid="normal-coin-reward-badge"
                    className="arcade-glass-accent mt-2.5 flex items-center justify-between gap-2 rounded-xl px-3 py-1.5"
                  >
                    <div className="flex items-center gap-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-white">
                      <Coins className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
                      <span>MATCH REWARD</span>
                    </div>
                    <span
                      data-testid="normal-coin-reward-amount"
                      className="font-mono-num text-sm font-black text-[#4ade80]"
                    >
                      +{formatCoins(result.normalCoinsEarned)} Coins
                    </span>
                  </div>
                )}
                <div
                  data-testid="career-stats-counter"
                  aria-label={`Career stats: ${careerStats.wins} wins, ${careerStats.losses} losses${careerStats.draws > 0 ? `, ${careerStats.draws} draws` : ''}`}
                  className="arcade-glass mt-2 flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 font-mono-num text-[11px] font-bold uppercase tracking-wider text-white/80"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[var(--theme-primary)]">CAREER</span>
                    <span className="text-white/30">|</span>
                    <span className="text-[#86efac]">{careerStats.wins}W</span>
                    <span className="text-white/35">-</span>
                    <span className="text-[#fca5a5]">{careerStats.losses}L</span>
                    {careerStats.draws > 0 && (
                      <>
                        <span className="text-white/35">-</span>
                        <span className="text-[#fde68a]">{careerStats.draws}D</span>
                      </>
                    )}
                  </div>
                  <span className="text-white/65">
                    {careerStats.currentStreak >= 2
                      ? `${careerStats.currentStreak} STREAK`
                      : `${winRate}% WIN`}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            {/* Theme-Responsive Primary REMATCH Button */}
            <button
              type="button"
              data-start="true"
              data-testid="victory-rematch-btn"
              onClick={onRematch}
              className="victory-cta-btn theme-cta-primary relative flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl px-5 py-3 font-display text-xl font-bold uppercase tracking-wider transition duration-150 hover:scale-[1.01] hover:brightness-110 active:scale-[0.96] sm:text-2xl"
            >
              <RotateCcw className="h-5 w-5 shrink-0 stroke-[2.6]" aria-hidden="true" />
              <span>
                {isEndless
                  ? `ENDLESS AGAIN (${formatCoins(ENDLESS_ENTRY_COIN_COST)})`
                  : 'REMATCH (FREE)'}
              </span>
            </button>

            {/* Glassmorphic CHARACTER SELECT Button */}
            <button
              type="button"
              data-testid="victory-select-btn"
              onClick={onCharacterSelect}
              className="victory-cta-btn arcade-glass-btn flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl px-6 py-3 font-display text-xl font-extrabold uppercase tracking-wider text-white transition duration-150 hover:scale-[1.01] active:scale-[0.96]"
            >
              <Users className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
              <span>CHARACTER SELECT</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
