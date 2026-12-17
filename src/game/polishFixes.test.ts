import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createMatchState, stepMatch, createEmptyInput } from './combat';

const ROOT_DIR = process.cwd();

test('Match state initializes fighters at exact default spawn positions, zero velocities, and idle stance', () => {
  const match = createMatchState('sheru', 'billa', true);
  assert.equal(match.fighters[0].x, -2.4);
  assert.equal(match.fighters[0].y, 0);
  assert.equal(match.fighters[0].vx, 0);
  assert.equal(match.fighters[0].vy, 0);
  assert.equal(match.fighters[0].facing, 1);
  assert.equal(match.fighters[0].action, 'idle');

  assert.equal(match.fighters[1].x, 2.4);
  assert.equal(match.fighters[1].y, 0);
  assert.equal(match.fighters[1].vx, 0);
  assert.equal(match.fighters[1].vy, 0);
  assert.equal(match.fighters[1].facing, -1);
  assert.equal(match.fighters[1].action, 'idle');

  // After moving/jumping/knockdown, creating a fresh match state restores exact spawn defaults
  const moveRight = createEmptyInput();
  moveRight.right = true;
  for (let i = 0; i < 10; i++) {
    stepMatch(match, [moveRight, createEmptyInput()], 0.016);
  }
  assert.ok(match.fighters[0].x > -2.4);

  const fresh = createMatchState('utkarsh', 'father', false);
  assert.equal(fresh.fighters[0].x, -2.4);
  assert.equal(fresh.fighters[0].y, 0);
  assert.equal(fresh.fighters[0].facing, 1);
  assert.equal(fresh.fighters[0].action, 'idle');
  assert.equal(fresh.fighters[1].x, 2.4);
  assert.equal(fresh.fighters[1].y, 0);
  assert.equal(fresh.fighters[1].facing, -1);
  assert.equal(fresh.fighters[1].action, 'idle');
});

test('Endless Mode removes round-win circles completely from FightHud and keeps ad buttons visible in UI modals', () => {
  const fightHudSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src', 'components', 'FightHud.tsx'),
    'utf8',
  );
  assert.ok(
    fightHudSrc.includes('!hud.isEndlessMode'),
    'FightHud must suppress round-win dot circles completely when hud.isEndlessMode is active',
  );

  for (const rel of [
    'src/components/ReviveModal.tsx',
    'src/components/UnlockFighterModal.tsx',
    'src/components/SelectScreen.tsx',
  ]) {
    const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    assert.equal(
      src.includes('isCrazyGamesSdkReady'),
      false,
      `${rel} must keep Watch Ad / Free Coins buttons visible instead of hiding them behind isCrazyGamesSdkReady()`,
    );
  }
});

test('DAHI KHATAM! and WINNER banner typography uses crisp thin stroke and bright solid fill without thick dark muddying', () => {
  const css = fs.readFileSync(path.join(ROOT_DIR, 'src', 'index.css'), 'utf8');
  assert.ok(css.includes('.arcade-banner-ko'));
  assert.ok(css.includes('.arcade-banner-winner'));
  assert.ok(css.includes('paint-order: stroke fill;'));
  assert.equal(
    /\.arcade-banner-ko[\s\S]*?-webkit-text-stroke:\s*4px/i.test(css),
    false,
    '.arcade-banner-ko must not use heavy 4px dark stroke',
  );
  assert.equal(
    /\.arcade-banner-ko[\s\S]*?-webkit-text-fill-color:\s*transparent/i.test(css),
    false,
    '.arcade-banner-ko must not use transparent fill gradient that turns dark on stroke overlap',
  );
});
