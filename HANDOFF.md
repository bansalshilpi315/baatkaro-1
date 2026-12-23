# HANDOFF

## Current Branch
- `main` (tracking `origin/main` on `bansalshilpi315/baatkaro-1`)

## What Is Done
- Smoothed fighter movement kinematics and frame-rate-independent rig blending in `src/game/characters/rig.ts`, `src/game/characters/sheruGlbRig.ts`, and `src/game/characters/kinematics.ts` without changing any character visual looks.
- Redesigned UI in warm espresso/saffron/sky-blue broadcast showdown style across `src/index.css`, `src/components/TitleScreen.tsx`, `src/components/SelectScreen.tsx`, `src/components/FightHud.tsx`, `src/components/PauseModal.tsx`, `src/components/VictoryScreen.tsx`, and `src/App.tsx` while preserving CrazyGames SDK v3 compliance and original branding.
- Applied 3 UI micro-polish fixes: italic right-edge padding on fighter names in `FightHud.tsx`, right border/padding on `BREAKING` ticker badge, and darker `.fk-plate-p1`/`.fk-plate-p2` nameplate contrast in `SelectScreen.tsx`.
- Added `AGENTS.md` and `HANDOFF.md`.
- Reverted accidental Google AI Studio commit `c253c81` (`src/components/CrazyGamesAdPlaceholderModal.tsx`) so the tree matches `f579ec9` cleanly (`76ad893`), verified `npm run lint`, all 185 tests, and `npm run build` pass, and pushed `7425092` to `origin/main`.

## What Is Pending
- Re-verify the 3 micro-polish fixes (`SHERU BHAI` name padding, `BREAKING` ticker badge edge, darkened `SelectScreen` nameplates) visually in Playwright/browser.
- Capture and inspect `PauseModal` (`1280x720`), `VictoryScreen` (`1280x720`), and mobile landscape `FightHud` (`844x390`, touch mode).
- Playtest live movement smoothness on a hardware-accelerated GPU (60–144Hz).

## Known Issues
- Headless SwiftShader runs at ~2–4 FPS and previously timed out on multi-flow Playwright captures.
- Pre-existing Vite warning: `vite.config.ts:27` uses `__dirname` instead of `import.meta.dirname`.
- Pre-existing large JS bundle (~1.79 MB, ~475 KB gzipped).
