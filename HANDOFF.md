# HANDOFF

## Current Branch
- `main` (tracking `origin/main` on `bansalshilpi315/baatkaro-1`)

## What Is Done
- Analyzed `fightkaro.com` live in browser (Title, Player/Opponent Select, Stage Picker, 3 Stages, HUD, and `ALOO SE SONA` / `TARIFF TSUNAMI` superpowers) and adapted its arcade broadcast layout & camera language using 100% original `baatkaro-1` branding and procedural assets.
- **Unified Single-Grid Selection & Inline Stage Picker (`src/components/SelectScreen.tsx`)**: Replaced the sidebars with an open-center live 3D showcase, angled P1/P2 bottom nameplates (`7px` accent bar, darkened espresso background for high contrast), frosted-glass bottom-center drawer with `1P PLAY AS` / `CPU FIGHT AGAINST` tabs, 5×2 unified portrait grid, inline amber-highlighted `STAGE` pills (live 3D arena swap), `CPU` difficulty row, and responsive desktop/mobile-landscape/narrow-portrait breakpoints (all 31 props & compliance preserved).
- **Shakti Bar Visibility Fix & HUD Polish (`src/components/FightHud.tsx`, `src/index.css`)**: Restored unmistakable Shakti bars directly under both P1 and P2 HP bars across desktop, TV, and mobile landscape (fixed mobile `.hud-shakti-bar` border crush from `0.8–1.6px` fill up to `8–10px` inner fill, added espresso backing pills behind `SHAKTI` / `%` / `READY!` labels, lifted mobile touch action buttons above the `BREAKING` ticker, lowered mobile `.tutorial-overlay-wrap` to clear Pause/Theme buttons, and kept `!hud.isEndlessMode` and `getEnglishSubtitle(`).
- **Short Signature-Only Superpower Overlays (`src/game/*Super.ts`)**: Trimmed wordy audio sentences and duplicate callouts so all 10 fighters display punchy signature text only (`$ TRILLION $`, `CHIRKUT!`, `LIGHTNING BLITZ!`, `RUSTICATED!`, `IAS POWER!`, `TOP SCORE!`, `10KG SMASH!`, `VANS, ATTACK!`, `WALL DROP!`, `GOL-GOL LADDOO!`), updating `billaNetaSuper.test.ts` and `andaMausiSuper.test.ts`.
- **Standalone Auto-Fullscreen on Enter & Android Back Exit (`src/utils/fullscreen.ts`, `src/utils/fullscreen.test.ts`, `src/App.tsx`)**: Added standalone web detection (skips CrazyGames and iframes), strict iOS/iPadOS opt-out, capture-phase `Enter`/`NumpadEnter` auto-fullscreen on menus/entry, and History API `fkFullscreenGuard` so Android sideways swipe back / nav-bar back arrow cleanly exits fullscreen without leaving the screen (`Escape` unwinds history in one step). Added 8 unit tests.
- **Stage Environments & Superpower Camera Choreography (`src/game/stages/builders.ts`, `src/game/stages/textures.ts`, `src/game/camera.ts`, `src/game/camera.test.ts`)**: Upgraded all 6 stages with stronger figure-ground contrast, central floor medallions/emblems/rings, Mohalla twin flagpoles/thelas/wires/water tanks, Railway horizon skyline, and crisp sky backdrops while keeping `ST. ROY CONVENT SCHOOL` untouched. Tuned `computeSuperCameraTarget()` for dramatic low-angle upward hero snaps, tighter zooms with headroom bounds, side-offset prop framing, and clean return to neutral view.
- Visually inspected `SelectScreen` and `FightHud` at `1280×720` and `844×390` via local Vite preview, fixing nameplate contrast, `SHAKTI` pill readability, mobile tutorial overlap, and mobile touch button clearance above the ticker.

## What Is Pending
- Re-verify the 4 post-screenshot polish fixes (`SelectScreen` darkened nameplates, `FightHud` `SHAKTI` label pills, mobile tutorial clearance, mobile touch action arc above ticker) and inspect a filled Shakti bar state (`100%` / `READY!`) visually on a hardware-accelerated GPU.
- Capture and inspect `PauseModal` (`1280×720`) and `VictoryScreen` (`1280×720`).
- Playtest live superpower camera zooms, standalone Vercel auto-fullscreen on Android + iOS opt-out, and movement smoothness on real devices (60–144Hz).

## Known Issues
- Headless SwiftShader runs at ~0.5–4 FPS (slow WebGL render loop behind menus and matches).
- Pre-existing Vite warning: `vite.config.ts:27` uses `__dirname` instead of `import.meta.dirname`.
- Pre-existing large JS bundle (~1.82 MB, ~482 KB gzipped).
- Repo has no `package-lock.json` (`bun.lock` v2 present); installing via `npm install --legacy-peer-deps --no-package-lock` works cleanly.
