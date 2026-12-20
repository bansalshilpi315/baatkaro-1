import { useEffect, useRef, useState } from 'react';
import { Check, Copy, FileText, Mail, ShieldCheck, X } from 'lucide-react';
import { DEVELOPER_BUG_EMAIL, DEVELOPER_NAME } from '../utils/bugReport';

export type LegalTab = 'privacy' | 'terms';

interface LegalModalProps {
  initialTab?: LegalTab;
  onClose: () => void;
}

const EFFECTIVE_DATE = 'December 20, 2026';

export function LegalModal({ initialTab = 'privacy', onClose }: LegalModalProps) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);
  const [emailCopied, setEmailCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [onClose]);

  const handleCopyEmail = () => {
    const markCopied = () => {
      setEmailCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setEmailCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    };

    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard
          .writeText(DEVELOPER_BUG_EMAIL)
          .then(markCopied)
          .catch(markCopied);
        return;
      }
    } catch {
      // Ignore clipboard permission errors
    }
    markCopied();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      data-testid="legal-modal"
      className="safe-pad-modal fixed inset-0 z-50 flex h-[100dvh] w-[100dvw] items-center justify-center overflow-hidden bg-[#050811]/80 backdrop-blur-xs"
    >
      <div className="arcade-glass-accent flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#dc2626]/90 to-[#b91c1c]/85 px-5 py-3">
          <div className="flex items-center gap-2">
            {activeTab === 'privacy' ? (
              <ShieldCheck className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
            ) : (
              <FileText className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
            )}
            <div>
              <h2
                id="legal-modal-title"
                className="font-display text-xl font-extrabold uppercase italic leading-none tracking-wider text-white sm:text-2xl"
              >
                {activeTab === 'privacy' ? 'PRIVACY POLICY' : 'TERMS & CONDITIONS'}
              </h2>
              <p className="mt-0.5 text-[11px] font-semibold text-white/80">
                OG Sheru: Street Brawl · Effective {EFFECTIVE_DATE}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Privacy Policy and Terms"
            className="arcade-glass-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white hover:text-[var(--theme-primary)] active:scale-[0.94]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 gap-2 border-b border-white/10 bg-black/35 px-5 py-2.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'privacy'}
            data-testid="legal-tab-privacy"
            onClick={() => setActiveTab('privacy')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition active:scale-[0.96] sm:text-sm ${
              activeTab === 'privacy'
                ? 'theme-cta-primary border-transparent'
                : 'border-white/15 bg-white/5 text-white/85 hover:border-[var(--theme-primary)] hover:text-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Privacy Policy</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'terms'}
            data-testid="legal-tab-terms"
            onClick={() => setActiveTab('terms')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition active:scale-[0.96] sm:text-sm ${
              activeTab === 'terms'
                ? 'theme-cta-primary border-transparent'
                : 'border-white/15 bg-white/5 text-white/85 hover:border-[var(--theme-primary)] hover:text-white'
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Terms &amp; Conditions</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-[#e7e5e4] touch-pan-y sm:text-sm">
          {activeTab === 'privacy' ? (
            <>
              <p className="text-[#d6d3d1]">
                This Privacy Policy explains how <strong className="text-white">OG Sheru: Street Brawl</strong> (developed by <strong className="text-white">{DEVELOPER_NAME}</strong>) handles data when you play in your browser or on third-party game portals such as CrazyGames.
              </p>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  1. No Personal Sign-Up Required
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  You can play immediately as a guest without creating an account. The game itself does not ask for or directly collect your full name, email address, phone number, home address, camera, microphone, or payment card details.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  2. Save Data &amp; Browser Storage
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  To save your progress, the game stores non-sensitive gameplay data in your browser&apos;s local storage (such as unlocked fighters and stages, virtual coin balance, active boosters/auras, career win/loss stats, Endless best streak, tutorial completion, audio mute preferences, UI theme, and device control mode). When you play on CrazyGames, this same save data may also be synced using the official CrazyGames SDK Data Module if you are signed into a CrazyGames account.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  3. CrazyGames Platform &amp; Advertising
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  When hosted on CrazyGames, this game integrates the official CrazyGames HTML5 SDK v3 to support gameplay lifecycle tracking, platform mute/device settings, cloud save sync, and optional midgame or rewarded video ads. CrazyGames and its advertising partners may process technical information (such as device type, browser, language/locale, approximate region, IP address, cookies, and ad interactions) in accordance with CrazyGames&apos; own Privacy Policy and cookie/consent controls.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  4. Cookies &amp; Consent Choices
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  The game does not place custom third-party tracking pixels of its own. Any advertising or analytics cookies on a hosting portal are managed by that portal&apos;s consent banner and privacy settings. You may also clear locally stored game progress anytime through your browser&apos;s site data settings.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  5. Age Rating &amp; Children&apos;s Privacy
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  OG Sheru: Street Brawl features mild cartoon arcade satire intended for audiences aged 13+ (PEGI 12). We do not knowingly collect personal information from children under 13. If you believe personal data was inadvertently submitted, please contact us so we can address it promptly.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  6. Your Rights &amp; Updates
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  Depending on your region (including GDPR/EEA, UK, and India&apos;s DPDP Act), you may have rights to access, correct, or delete personal data held by platform controllers, or withdraw cookie consent through the hosting platform. We may update this policy as game features change, with the revised effective date shown above.
                </p>
              </section>
            </>
          ) : (
            <>
              <p className="text-[#d6d3d1]">
                By accessing or playing <strong className="text-white">OG Sheru: Street Brawl</strong>, you agree to these Terms &amp; Conditions. If you play on CrazyGames or another web portal, that platform&apos;s terms of service also apply.
              </p>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  1. License to Play
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  You are granted a personal, non-exclusive, non-transferable, revocable license to play this game in a compatible web browser for entertainment purposes. You may not copy, resell, redistribute modified builds, exploit bugs to disrupt platform services, or attempt to bypass ad/SDK functionality.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  2. Satire &amp; Entertainment Notice
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  This is a lighthearted, fictionalized 3D cartoon fighting game inspired by exaggerated comedy archetypes. All characters, school signage, dialogue, and arena events are presented purely for parody and entertainment — not to harass, defame, threaten, or promote real-world harm or violence.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  3. Virtual Coins, Unlocks &amp; Optional Ads
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  Virtual coins, match boosters, cosmetic auras, unlocked fighters, and stages have <strong className="text-white">zero real-world cash value</strong> and cannot be sold, transferred, or redeemed for money. Normal Arcade Mode is free to play. Optional rewarded video ads may grant bonus virtual coins, revives, boosters, or unlock progress when ads are available.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  4. Intellectual Property
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  All game source code, UI layouts, custom artwork, 3D animations, and original sound/branding belong to {DEVELOPER_NAME} and their respective rights holders/licensors. Any recognizable likenesses included in the game are used with permission.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  5. Availability &amp; Changes
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  The game is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of any kind. We may update characters, balance, coin costs, stages, or features at any time, and local browser progress may be reset if you clear browser data or change devices without platform cloud sync.
                </p>
              </section>

              <section className="arcade-glass rounded-xl p-3.5">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--theme-primary)] sm:text-base">
                  6. Limitation of Liability
                </h3>
                <p className="mt-1 text-[#d6d3d1]">
                  To the maximum extent permitted by applicable law, the developer is not liable for indirect, incidental, or consequential damages arising from your use of, or inability to use, this free browser game, including loss of local save data or temporary service interruptions.
                </p>
              </section>
            </>
          )}

          {/* Contact Block (Copyable Email, Zero External Links) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--theme-border-soft)] bg-black/40 p-3">
            <div className="flex items-center gap-2 text-xs">
              <Mail className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" aria-hidden="true" />
              <span className="text-[#d6d3d1]">
                Questions or requests:{' '}
                <strong className="select-text text-white">{DEVELOPER_BUG_EMAIL}</strong>
              </span>
            </div>
            <button
              type="button"
              data-testid="legal-copy-email-btn"
              onClick={handleCopyEmail}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] active:scale-[0.96]"
            >
              {emailCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#4ade80]" aria-hidden="true" />
                  <span className="text-[#bbf7d0]">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Email</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 justify-end border-t border-white/10 bg-black/35 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="theme-cta-primary cursor-pointer rounded-xl px-6 py-2 font-display text-base font-extrabold uppercase tracking-wider transition duration-150 hover:brightness-110 active:scale-[0.96] sm:text-lg"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
