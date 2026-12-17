import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARCADE_THEMES,
  cycleNextTheme,
  DEFAULT_THEME_ID,
  getThemeConfig,
  getThemeCssVars,
  loadThemePreference,
  saveThemePreference,
  THEME_STORAGE_KEY,
} from './theme';
import {
  beginSpawnGlide,
  createSimulationFlags,
  createSpawnGlideState,
  markSimulationGameOver,
  resetSimulationFlagsForPlay,
  stepSpawnGlide,
} from './transitionReset';

test('Theme system defines all 5 requested themes, wraps cleanly on cycle, and falls back safely', () => {
  assert.equal(ARCADE_THEMES.length, 5);
  assert.deepEqual(
    ARCADE_THEMES.map((t) => t.id),
    ['royal-gold', 'cyber-neon', 'street-crimson', 'emerald-pulse', 'plasma-pink'],
  );

  let cur = DEFAULT_THEME_ID;
  assert.equal(cur, 'royal-gold');
  cur = cycleNextTheme(cur);
  assert.equal(cur, 'cyber-neon');
  cur = cycleNextTheme(cur);
  assert.equal(cur, 'street-crimson');
  cur = cycleNextTheme(cur);
  assert.equal(cur, 'emerald-pulse');
  cur = cycleNextTheme(cur);
  assert.equal(cur, 'plasma-pink');
  cur = cycleNextTheme(cur);
  assert.equal(cur, 'royal-gold');

  const cssVars = getThemeCssVars('cyber-neon');
  assert.equal(cssVars['--theme-primary'], '#22d3ee');
  assert.equal(cssVars['--theme-secondary'], '#a855f7');
  assert.equal(getThemeConfig('invalid-id').id, 'royal-gold');
});

test('Theme preference persists and loads cleanly with safe fallback on invalid storage values', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  assert.equal(loadThemePreference(mockStorage), 'royal-gold');
  saveThemePreference('plasma-pink', mockStorage);
  assert.equal(store.get(THEME_STORAGE_KEY), 'plasma-pink');
  assert.equal(loadThemePreference(mockStorage), 'plasma-pink');

  store.set(THEME_STORAGE_KEY, 'corrupted-theme');
  assert.equal(loadThemePreference(mockStorage), 'royal-gold');
});

test('Simulation flags reset cleanly from KO/freeze/pause/ad states on rematch or menu exit', () => {
  const flags = createSimulationFlags();
  flags.hitstopTimer = 0.08;
  flags.timeScale = 0.25;
  flags.isPaused = true;
  flags.isFrozen = true;
  flags.isGameOver = true;
  flags.adPaused = true;

  resetSimulationFlagsForPlay(flags);
  assert.deepEqual(flags, {
    hitstopTimer: 0,
    timeScale: 1,
    isPaused: false,
    isFrozen: false,
    isGameOver: false,
    adPaused: false,
  });

  flags.hitstopTimer = 0.05;
  flags.timeScale = 0.3;
  markSimulationGameOver(flags);
  assert.equal(flags.isGameOver, true);
  assert.equal(flags.timeScale, 1);
  assert.equal(flags.hitstopTimer, 0);
  assert.equal(flags.isFrozen, false);
  assert.equal(flags.isPaused, false);
});

test('Smooth spawn glide interpolates fighters smoothly to spawn points over ~360ms without hard snapping', () => {
  const glide = createSpawnGlideState();
  // Seed current positions from mid-arena after a KO
  stepSpawnGlide(glide, -5.0, 4.8, 0.016);
  assert.equal(glide.visualX[0], -5.0);
  assert.equal(glide.visualX[1], 4.8);

  // Rematch resets logical targets to -2.4 and +2.4: visual positions must glide, not snap immediately
  beginSpawnGlide(glide, -2.4, 2.4, 0.36);
  assert.equal(glide.active, true);

  const frame1 = stepSpawnGlide(glide, -2.4, 2.4, 0.05);
  assert.ok(frame1[0] < -2.4 && frame1[0] > -5.0, 'P1 should be smoothly gliding toward -2.4');
  assert.ok(frame1[1] > 2.4 && frame1[1] < 4.8, 'P2 should be smoothly gliding toward +2.4');

  // After total duration >= 0.36s, glide converges cleanly to exact targets
  stepSpawnGlide(glide, -2.4, 2.4, 0.16);
  const settled = stepSpawnGlide(glide, -2.4, 2.4, 0.2);
  assert.equal(settled[0], -2.4);
  assert.equal(settled[1], 2.4);
  assert.equal(glide.active, false);
});
