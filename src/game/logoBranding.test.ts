import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  PRELOAD_BRAND_URLS,
  PRELOAD_LOGO_URL,
  STARTUP_ASSET_MANIFEST,
  TOTAL_STARTUP_PRELOAD_ASSETS,
} from './assetPreloader';

const ROOT_DIR = process.cwd();

test('index.html declares all official ./logo.png favicons, Apple Touch Icon, manifest, theme-color, social share tags, and zero CrazyGames SDK script', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');

  assert.ok(html.includes('<title>OG Sheru: Street Brawl</title>'));
  assert.ok(html.includes('<link rel="icon" type="image/png" href="./logo.png" />'));
  assert.ok(html.includes('<link rel="icon" type="image/png" sizes="32x32" href="./logo.png" />'));
  assert.ok(html.includes('<link rel="icon" type="image/png" sizes="192x192" href="./logo.png" />'));
  assert.ok(html.includes('<link rel="icon" type="image/png" sizes="512x512" href="./logo.png" />'));
  assert.ok(html.includes('<link rel="shortcut icon" type="image/png" href="./logo.png" />'));
  assert.ok(html.includes('<link rel="apple-touch-icon" sizes="180x180" href="./logo.png" />'));
  assert.ok(html.includes('<link rel="manifest" href="./manifest.json" />'));
  assert.ok(html.includes('<meta name="theme-color" content="#1a120b" />'));
  assert.ok(
    html.includes('<meta property="og:title" content="OG SHERU: STREET BRAWL" />'),
  );
  assert.ok(html.includes('<meta property="og:image" content="./logo.png" />'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary" />'));
  assert.ok(html.includes('<meta name="twitter:image" content="./logo.png" />'));
  assert.equal(html.includes('crazygames-sdk-v3.js'), false);
  assert.equal(/crazygames/i.test(html), false);
});

test('public/manifest.json defines valid PWA configuration with relative ./logo.png icons for 192x192 and 512x512', () => {
  const manifestPath = path.join(ROOT_DIR, 'public', 'manifest.json');
  assert.equal(fs.existsSync(manifestPath), true, 'public/manifest.json must exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    name: string;
    short_name: string;
    start_url: string;
    display: string;
    orientation: string;
    background_color: string;
    theme_color: string;
    icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
  };

  assert.equal(manifest.name, 'OG SHERU: STREET BRAWL');
  assert.equal(manifest.short_name, 'OG Sheru');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.orientation, 'landscape');
  assert.equal(manifest.background_color, '#1a120b');
  assert.equal(manifest.theme_color, '#f59e0b');
  assert.deepEqual(manifest.icons, [
    { src: './logo.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: './logo.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ]);
});

test('startup asset preloader includes ./logo.png in lightweight startup manifest (1 core asset)', () => {
  assert.equal(PRELOAD_LOGO_URL, './logo.png');
  assert.deepEqual([...PRELOAD_BRAND_URLS], ['./logo.png']);
  assert.deepEqual([...STARTUP_ASSET_MANIFEST.brandAssets], ['./logo.png']);
  assert.equal(TOTAL_STARTUP_PRELOAD_ASSETS, 1);
});

test('in-game branding surfaces wire #initial-splash (./logo.png on #0B0E17) in index.html without duplicate LoadingScreen.tsx, and GameLogoBadge in TitleScreen, SettingsModal, and VictoryScreen', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.ok(
    html.includes('<html lang="en" style="background:#0B0E17;margin:0;padding:0;overflow:hidden;">'),
    'html tag must inline #0B0E17 dark background to prevent blank/unstyled startup flash',
  );
  assert.ok(
    html.includes('style="background:#0B0E17;margin:0;padding:0;overflow:hidden;"'),
    'body tag must inline #0B0E17 dark background to prevent blank/unstyled startup flash',
  );
  assert.ok(html.includes('id="initial-splash"'), 'index.html must include instant #initial-splash overlay');
  assert.ok(html.includes('src="./logo.png"'), '#initial-splash must display ./logo.png immediately');
  assert.ok(html.includes('initialSplashSpin'), '#initial-splash must use pure CSS spinner');
  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'src', 'components', 'LoadingScreen.tsx')),
    false,
    'Redundant React LoadingScreen.tsx must be removed to prevent double loading flash',
  );

  const badgeSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src', 'components', 'GameLogoBadge.tsx'),
    'utf8',
  );
  assert.ok(badgeSrc.includes("export const GAME_LOGO_URL = './logo.png'"));

  const surfaces: Array<{ file: string; testId: string }> = [
    { file: 'TitleScreen.tsx', testId: 'title-logo-emblem' },
    { file: 'SettingsModal.tsx', testId: 'settings-dev-logo' },
    { file: 'VictoryScreen.tsx', testId: 'victory-newspaper-seal' },
  ];

  for (const surface of surfaces) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'src', 'components', surface.file), 'utf8');
    assert.ok(
      src.includes('GameLogoBadge'),
      `${surface.file} must import and render GameLogoBadge`,
    );
    assert.ok(
      src.includes(`testId="${surface.testId}"`),
      `${surface.file} must include testId="${surface.testId}"`,
    );
  }
});
