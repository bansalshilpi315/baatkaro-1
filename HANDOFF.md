# HANDOFF — OG Sheru: Street Brawl (`bansalshilpi315/baatkaro-1`)

## Current Branch & Latest Commit Summary
- **Repository:** `bansalshilpi315/baatkaro-1` (`https://github.com/bansalshilpi315/baatkaro-1.git`)
- **Branch:** `main` (tracking `origin/main`)
- **Previous baseline commit:** `3a13155` — *Add Privacy Policy & Terms modal and queue SDK v3 lifecycle events until init completes*
- **Feature commit:** `f579ec9` — *Smooth fighter movement kinematics, redesign broadcast showdown UI, and add HANDOFF.md & AGENTS.md*
- **Current commit:** Reverted accidental Google AI Studio commit `c253c81` (which re-added unused/broken `src/components/CrazyGamesAdPlaceholderModal.tsx` referencing missing `PlaceholderAdState`) so the repo matches `f579ec9` cleanly without force-pushing.

## What Is Completed and Working
- **Movement-only smoothness upgrades (zero changes to character meshes, outfits, colors, textures, GLBs, `builders.ts`, or `faceCanvas.ts`):**
  - `src/game/characters/rig.ts`: Replaced all 21 `Math.max(dt, 0.008)` clamps with frame-rate-independent `safeDt = Math.min(Math.max(dt, 0), 0.05)` to remove high-refresh-rate damping floor jitter (>60Hz).
  - `src/game/characters/sheruGlbRig.ts`: Tightened `safeDt` clamp to `[0, 0.05]`, removed the `0.008` floor from `blendAlpha`, and upgraded Sheru's procedural idle boxing guard, grounded lunge walk (with hip-torso counter-twist), snappy jab/cross, chambered kick/sweep, high shell block, tight airborne jump tuck, hit recoil, and smooth knockdown/get-up curves.
  - `src/game/characters/kinematics.ts`: Refined `computeGuardPose`, grounded counter-twisted `walk` (eliminating rigid upper-body skating), tight airborne `jump` tuck, tighter `crouch`/`block`, and higher `snapRate` on strike impacts (`44`–`46`) and hit recoil (`44`) so `easeOutExpo` snaps cleanly without exponential damping lag. All `kinematics.test.ts` angle invariants still pass.
- **Broadcast showdown UI redesign (100% original `OG SHERU` / `BREAKING BAKWAS` / `BAATKARO TV` IP & CrazyGames compliant):**
  - `src/index.css`: Switched `.arcade-glass*` surface tokens to warm espresso/mahogany with cream-gold bevels while preserving all 5 themes (`royal-gold`, `cyber-neon`, `street-crimson`, `emerald-pulse`, `plasma-pink`). Added `.fk-title-vignette`, `.fk-hero-top`/`.fk-hero-bottom`, `.fk-plate-p1`/`.fk-plate-p2`, `.fk-hp-bar`/`.fk-hp-fill`/`.fk-hp-fill-low`, `.fk-shakti-track`/`.fk-shakti-fill-*`, `.fk-live-desk`, `.fk-ticker-strip`/`.fk-ticker-badge`, `.fk-timer-num*`, `.fk-super-strip`, and `prefers-reduced-motion` entries.
  - `src/components/TitleScreen.tsx`: Warm vignette, stacked italic `OG SHERU` (saffron-orange) / `STREET BRAWL` (sky-blue) wordmark positioned cleanly above the fighters with horizontal glyph padding so italic edges don't clip, `LIVE · BREAKING BAKWAS ARENA` badge, and warm cream-gold footer (`How to Play · Satire Notice · Privacy & Terms · About`). Kept `GameLogoBadge` (`title-logo-emblem`), no `FullscreenButton`, no sign-in/sign-up text.
  - `src/components/SelectScreen.tsx`: P1 saffron-orange (`#ff9933`) vs P2/CPU sky-blue (`#2e9bff`) dual-side contrast, italic saffron `VS` crest, angled trapezoidal fighter nameplates (`.fk-plate-p1` / `.fk-plate-p2`) darkened for contrast over bright stage crosswalks, and warm saffron-amber `FIGHT!` button. All existing `data-testid`s, unlocks, boosters, aura shop, and stage/difficulty controls preserved.
  - `src/components/FightHud.tsx` + `src/App.tsx`: Wired `engine.onHeadline` → `latestHeadline` prop. Upgraded top bar with `#ff9933` / `#2e9bff` portrait rims, `-18°` / `+18°` skewed cream-gold HP bars with crimson damage trail and low-HP pulse, glowing golden round-win orbs (strictly hidden in Endless Mode), and bold amber timer. Desktop/TV (`!showTouchControls`) renders bottom-left/bottom-right tricolor `SHAKTI` gauges, compact center `LIVE` broadcast desk, and crimson-gold `BREAKING` news ticker strip (with bottom-right PC key-hint arc scaled to `0.82` and lifted above the lower third with zero overlap). Touch mobile (`showTouchControls`) keeps `SHAKTI` in the top bar and hides the bottom desk/ticker so the floating joystick and 5-button thumb arc stay unobstructed. Kept `getEnglishSubtitle()` on speech bubbles and all `data-testid`s.
  - `src/components/PauseModal.tsx` & `src/components/VictoryScreen.tsx`: Matched warm espresso/crimson/cream-gold broadcast styling while preserving the `BREAKING BAKWAS` newspaper card and `GameLogoBadge` (`victory-newspaper-seal`).
- **Verification completed:**
  - Desktop `1280×720` screenshots captured and visually inspected via Playwright for Title, Select, Fight HUD Idle, Fight HUD Punch, and Fight HUD Kick.
  - Zero leftover `Math.max(..., 0.008)` clamps and zero third-party game/brand IP names in `src/` or `index.html`.
  - TypeScript lint, full unit test suite (185 tests), and Vite production build verified after the final polish edits (see commit message / run log).

## What Is In-Progress / Known Issues
- **Pending visual spot-checks (not yet captured in Playwright due to headless SwiftShader timeout):**
  - Re-verify the 3 micro-polish fixes patched right after inspecting the first screenshot batch: `SHERU BHAI` italic right-edge padding in `FightHud.tsx`, `BREAKING` ticker badge right border/padding in `FightHud.tsx`, and darker `.fk-plate-p1`/`.fk-plate-p2` contrast in `SelectScreen.tsx`.
  - Capture and visually inspect `PauseModal` (`1280×720`), `VictoryScreen` (`1280×720`), and mobile landscape `FightHud` (`844×390`, `hasTouch: true`).
  - Test live 60–144Hz gameplay feel on a hardware-accelerated GPU (headless SwiftShader runs ~2–4 FPS).
- **Pre-existing non-blocking build notices:**
  - Vite warns that `vite.config.ts:27` uses `__dirname` instead of `import.meta.dirname`.
  - Main JS chunk (`dist/assets/index-*.js`) is ~1.79 MB (475 KB gzipped) — consider code-splitting later if needed.
- **Note on local environment:** An old `vite preview` process was seen on port `4179` during testing; use a fresh port (e.g., `4189` or `--port 0`) if previewing locally.

## Exact Run / Build / Test Commands
```bash
# Install dependencies (if needed)
npm install

# Start local dev server
npm run dev

# Type-check (TypeScript, no emit)
npm run lint

# Run all unit & compliance tests (185 tests)
npx tsx --test $(find src -name '*.test.ts' | sort)

# Production build
npm run build

# Preview production build
npx vite preview --port 4189 --host 127.0.0.1
```

## Next 3 Concrete Steps to Continue
1. **Re-verify updated HUD & mobile screens in a real browser / Playwright:** Capture fresh screenshots of `TitleScreen`, `SelectScreen` (confirm darkened nameplates), `FightHud` (confirm `SHERU BHAI` unclipped & `BREAKING` badge gap), `PauseModal`, `VictoryScreen`, and mobile landscape (`844×390` touch mode confirming joystick + 5-button arc have zero overlap and bottom ticker/desk remain hidden).
2. **Playtest movement smoothness on real GPU (and fine-tune if needed):** Test idle, forward/back walk, crouch, jump, 3-hit punch combo, 3-hit kick combo, low sweep, grab/hip-throw, knockdown, and 2-stage get-up across Sheru (`sheruGlbRig.ts`) and procedural/photo-face fighters (`kinematics.ts` + `rig.ts`). Do **not** alter any character visual looks.
3. **Final CrazyGames pre-submission pass:** Run `crazyGamesCompliance.test.ts` + `logoBranding.test.ts` + `qaReadiness.test.ts`, optionally resolve the `vite.config.ts` `__dirname` warning and consider uploading a fresh GitHub Actions build zip (`crazygames-build.yml`) to CrazyGames QA.

## Important Decisions & Rules to Follow (And What to Avoid)
- **Canonical source:** ALWAYS start work from the latest pushed `origin/main` of `bansalshilpi315/baatkaro-1`.
- **DO NOT use or copy from `/home/antigravity/baatkaro-advanced`:** That unpushed local Blender experiment was explicitly rejected by the user.
- **DO NOT change character visual looks:** Leave meshes, outfits, colors, textures, GLBs (`public/models/*`), `src/game/characters/builders.ts`, and `faceCanvas.ts` untouched unless explicitly requested.
- **DO NOT modify real face photos or `ST. ROY CONVENT SCHOOL`:** User has explicit permission for them.
- **Preserve 100% CrazyGames SDK v3 & portal compliance:**
  - `index.html` must load only `https://sdk.crazygames.com/crazygames-sdk-v3.js` (no external CDNs/fonts, no Poki references).
  - Never add restricted brand/IP terms (or third-party game/character names) in code, UI, or comments.
  - Do NOT add `FullscreenButton` to `TitleScreen.tsx`, `SelectScreen.tsx`, or `FightHud.tsx`.
  - Keep `LegalModal` (`PRIVACY POLICY` & `TERMS & CONDITIONS`), `SatireNoticeModal`, `Privacy & Terms` link on `TitleScreen`, `GameLogoBadge` (`title-logo-emblem`, `settings-dev-logo`, `victory-newspaper-seal`), English subtitles via `getEnglishSubtitle()`, and `!hud.isEndlessMode` hiding round-win orbs.
  - Never commit `.env` files, API keys, or tokens.
