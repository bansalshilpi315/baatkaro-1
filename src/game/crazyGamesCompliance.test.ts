import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT_DIR = process.cwd();

function collectFiles(dir: string, exts: RegExp): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

test('index.html loads official CrazyGames SDK v3 and zero other external URLs, Google Fonts, CDN links, or Poki scripts', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>'),
    'index.html must load official CrazyGames SDK v3 in <head>',
  );
  const withoutSdk = indexHtml.replace(
    'https://sdk.crazygames.com/crazygames-sdk-v3.js',
    '',
  );
  assert.equal(/https?:\/\//i.test(withoutSdk), false, 'index.html must contain zero other external URLs');
  assert.equal(/fonts\.googleapis|fonts\.gstatic/i.test(indexHtml), false);
  assert.equal(/poki/i.test(indexHtml), false, 'index.html must contain zero Poki references');

  const srcFiles = collectFiles(path.join(ROOT_DIR, 'src'), /\.(ts|tsx|css)$/).filter(
    (f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'),
  );

  const externalUrlRegex = /https?:\/\/|fonts\.googleapis|fonts\.gstatic|unpkg\.com|jsdelivr\.net|cdnjs\.cloudflare/i;
  const pokiRegex = /\bpoki\b|PokiSDK|pokiSdk/i;

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT_DIR, file);
    assert.equal(externalUrlRegex.test(content), false, `Found external URL in ${rel}`);
    assert.equal(pokiRegex.test(content), false, `Found lingering Poki reference in ${rel}`);
  }
});

test('Zero copyrighted brand names, franchise identifiers, fake placeholder ads, or custom fullscreen buttons remain in runtime UI', () => {
  const srcFiles = collectFiles(path.join(ROOT_DIR, 'src'), /\.(ts|tsx)$/).filter(
    (f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'),
  );

  const bannedCopy = /\b(nike|adidas|rolex|bollywood|wwe|street\s*fighter|mortal\s*kombat|tekken|disney|marvel|laxmikanth|systumm)\b/i;
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT_DIR, file);
    assert.equal(bannedCopy.test(content), false, `Found restricted brand/IP term in ${rel}`);
  }

  for (const screenFile of ['TitleScreen.tsx', 'SelectScreen.tsx', 'FightHud.tsx']) {
    const screenSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'components', screenFile), 'utf8');
    assert.equal(/FullscreenButton/i.test(screenSrc), false, `${screenFile} must not render prohibited custom fullscreen button`);
  }

  const fightHudSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'components', 'FightHud.tsx'), 'utf8');
  assert.ok(fightHudSrc.includes('getEnglishSubtitle('), 'FightHud must render English subtitles for Hinglish dialogue');

  const appSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'App.tsx'), 'utf8');
  assert.equal(/CrazyGamesAdPlaceholderModal/i.test(appSrc), false, 'App must not render fake placeholder ad modal');
  assert.ok(appSrc.includes('LegalModal'), 'App must render LegalModal for Privacy Policy and Terms & Conditions');

  const legalSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'components', 'LegalModal.tsx'), 'utf8');
  assert.ok(legalSrc.includes('PRIVACY POLICY'), 'LegalModal must include Privacy Policy');
  assert.ok(legalSrc.includes('TERMS & CONDITIONS'), 'LegalModal must include Terms & Conditions');

  const titleSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'components', 'TitleScreen.tsx'), 'utf8');
  assert.equal(/sign\s*in|sign\s*up/i.test(titleSrc), false, 'TitleScreen must not show Sign In / Sign Up walls');
  assert.ok(titleSrc.includes('Privacy &amp; Terms'), 'TitleScreen must provide access to Privacy Policy and Terms');
});

test('vite.config.ts and .github/workflows/crazygames-build.yml enforce relative paths, esbuild minify, no sourcemaps, recursive audio compression, no Draco, and <20MB root zip', () => {
  const viteCfg = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  assert.ok(viteCfg.includes("base: './'"));
  assert.ok(viteCfg.includes('sourcemap: false'));
  assert.ok(viteCfg.includes("minify: 'esbuild'"));

  const workflowPath = path.join(ROOT_DIR, '.github', 'workflows', 'crazygames-build.yml');
  assert.equal(fs.existsSync(workflowPath), true, 'crazygames-build.yml workflow must exist');
  const workflow = fs.readFileSync(workflowPath, 'utf8');
  assert.ok(workflow.includes('branches:') && workflow.includes('- main'));
  assert.ok(workflow.includes('workflow_dispatch'));
  assert.ok(workflow.includes('rm -rf dist/draco'));
  assert.ok(workflow.includes('rm -rf dist/src/assets'));
  assert.ok(workflow.includes("find dist/audio -type f -name '*.mp3'"));
  assert.ok(workflow.includes('--compress false'), 'GLB optimization must avoid Draco so standard GLTFLoader works');
  assert.ok(workflow.includes('20971520'), 'Workflow must enforce strict 20MB unzipped byte limit');
  assert.ok(workflow.includes('cd dist && zip -r -9 ../og-sheru-street-brawl-crazygames.zip .'));
  assert.ok(workflow.includes("grep -qx 'index.html'"));
  assert.ok(workflow.includes('actions/upload-artifact@v4'));
});
