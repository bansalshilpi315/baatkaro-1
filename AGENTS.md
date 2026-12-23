# AGENTS.md

Rules for AI coding assistants working in `bansalshilpi315/baatkaro-1`:

1. **Always read `HANDOFF.md` at the start of a session** before making plans or editing files, and start from the latest pushed `origin/main` branch.
2. **Keep `HANDOFF.md` updated and push changes to GitHub** (`origin/main` or the active working branch) at the end of every meaningful task or before stopping.
3. **Never commit secrets:** Confirm no `.env` files, API keys, or tokens are staged (keep `.env*` ignored while allowing `.env.example`).
4. **Preserve strict project & CrazyGames compliance:**
   - Do not modify character visual looks (meshes, outfits, colors, GLBs, `builders.ts`, `faceCanvas.ts`), real face photos, or `ST. ROY CONVENT SCHOOL` unless explicitly asked.
   - Never use or copy from the rejected local `/home/antigravity/baatkaro-advanced` directory.
   - Keep `index.html` using only `https://sdk.crazygames.com/crazygames-sdk-v3.js` (no external CDNs/fonts, no restricted brand/IP names, no `FullscreenButton` on Title/Select/HUD, keep `LegalModal`, `SatireNoticeModal`, `GameLogoBadge` test IDs, `getEnglishSubtitle()`, and `!hud.isEndlessMode`).
   - Run `npm run lint`, `npx tsx --test $(find src -name '*.test.ts' | sort)`, and `npm run build` before committing.
