import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearDeviceMode,
  detectDeviceMode,
  detectDeviceType,
  DEVICE_STORAGE_KEY,
  getActionButtonHints,
  getDisplayNameForDevice,
  hasHeldCombatDirection,
  loadDeviceMode,
  loadTutorialDone,
  mapCombatKeyCode,
  resolveActiveDeviceMode,
  saveDeviceMode,
  saveTutorialDone,
  shouldShowTouchControls,
  TUTORIAL_DONE_STORAGE_KEY,
} from './deviceMode';
import {
  advanceTutorialState,
  createInitialTutorialState,
  getTutorialStepCopy,
} from './tutorialState';
import { pickNextFocusableIndex, type FocusRect } from '../utils/tvRemoteNav';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
  (globalThis as Record<string, unknown>).window = { localStorage: mockStorage };
  (globalThis as Record<string, unknown>).localStorage = mockStorage;
  return store;
}

test('deviceMode persists under exact key desi_dangal_device and controls touch visibility', () => {
  const store = installMockLocalStorage();
  assert.equal(DEVICE_STORAGE_KEY, 'desi_dangal_device');
  assert.equal(loadDeviceMode(), null);

  saveDeviceMode('tv');
  assert.equal(store.get('desi_dangal_device'), 'tv');
  assert.equal(loadDeviceMode(), 'tv');
  assert.equal(shouldShowTouchControls('tv'), false);

  saveDeviceMode('pc');
  assert.equal(loadDeviceMode(), 'pc');
  assert.equal(shouldShowTouchControls('pc'), false);

  saveDeviceMode('mobile');
  assert.equal(loadDeviceMode(), 'mobile');
  assert.equal(shouldShowTouchControls('mobile'), true);

  clearDeviceMode();
  assert.equal(loadDeviceMode(), null);
});

test('tutorial done flag persists under exact key desi_dangal_tutorial_done', () => {
  const store = installMockLocalStorage();
  assert.equal(TUTORIAL_DONE_STORAGE_KEY, 'desi_dangal_tutorial_done');
  assert.equal(loadTutorialDone(), false);

  saveTutorialDone(true);
  assert.equal(store.get('desi_dangal_tutorial_done'), 'true');
  assert.equal(loadTutorialDone(), true);

  saveTutorialDone(false);
  assert.equal(loadTutorialDone(), false);
});

test('TV guest displays TV Guest while account names and non-TV guests remain intact', () => {
  assert.equal(
    getDisplayNameForDevice({ mode: 'guest', displayName: 'Guest Player' }, 'tv'),
    'TV Guest',
  );
  assert.equal(
    getDisplayNameForDevice({ mode: 'guest', displayName: 'Guest Player' }, 'pc'),
    'Guest Player',
  );
  assert.equal(
    getDisplayNameForDevice({ mode: 'account', displayName: 'SheruKing' }, 'tv'),
    'SheruKing',
  );
});

test('TV remote number keys, numpad keys, arrows, Enter, and PC keys map accurately', () => {
  // TV Remote Number Pad
  assert.equal(mapCombatKeyCode('Digit4'), 'left');
  assert.equal(mapCombatKeyCode('Numpad4'), 'left');
  assert.equal(mapCombatKeyCode('Digit6'), 'right');
  assert.equal(mapCombatKeyCode('Numpad6'), 'right');
  assert.equal(mapCombatKeyCode('Digit2'), 'up');
  assert.equal(mapCombatKeyCode('Numpad2'), 'up');
  assert.equal(mapCombatKeyCode('Digit5'), 'punch');
  assert.equal(mapCombatKeyCode('Numpad5'), 'punch');
  assert.equal(mapCombatKeyCode('Enter'), 'punch');
  assert.equal(mapCombatKeyCode('Digit8'), 'kick');
  assert.equal(mapCombatKeyCode('Numpad8'), 'kick');
  assert.equal(mapCombatKeyCode('Digit7'), 'grab');
  assert.equal(mapCombatKeyCode('Numpad7'), 'grab');
  assert.equal(mapCombatKeyCode('Digit9'), 'special');
  assert.equal(mapCombatKeyCode('Numpad9'), 'special');
  assert.equal(mapCombatKeyCode('Digit0'), 'superMove');
  assert.equal(mapCombatKeyCode('Numpad0'), 'superMove');

  // Existing PC Keyboard Controls preserved
  assert.equal(mapCombatKeyCode('KeyA'), 'left');
  assert.equal(mapCombatKeyCode('ArrowLeft'), 'left');
  assert.equal(mapCombatKeyCode('KeyD'), 'right');
  assert.equal(mapCombatKeyCode('ArrowRight'), 'right');
  assert.equal(mapCombatKeyCode('KeyW'), 'up');
  assert.equal(mapCombatKeyCode('ArrowUp'), 'up');
  assert.equal(mapCombatKeyCode('Space'), 'up');
  assert.equal(mapCombatKeyCode('KeyS'), 'down');
  assert.equal(mapCombatKeyCode('ArrowDown'), 'down');
  assert.equal(mapCombatKeyCode('KeyJ'), 'punch');
  assert.equal(mapCombatKeyCode('KeyK'), 'kick');
  assert.equal(mapCombatKeyCode('KeyI'), 'grab');
  assert.equal(mapCombatKeyCode('KeyE'), 'special');
  assert.equal(mapCombatKeyCode('KeyB'), 'special');
  assert.equal(mapCombatKeyCode('KeyL'), 'superMove');

  // Smart TV browsers that omit event.code and only populate event.key
  assert.equal(mapCombatKeyCode('', '4'), 'left');
  assert.equal(mapCombatKeyCode('', '6'), 'right');
  assert.equal(mapCombatKeyCode('', '2'), 'up');
  assert.equal(mapCombatKeyCode('', '5'), 'punch');
  assert.equal(mapCombatKeyCode('', 'Select'), 'punch');
  assert.equal(mapCombatKeyCode('', '8'), 'kick');
  assert.equal(mapCombatKeyCode('', '7'), 'grab');
  assert.equal(mapCombatKeyCode('', '9'), 'special');
  assert.equal(mapCombatKeyCode('', '0'), 'superMove');

  // Held direction helper works for both TV digits and PC keys
  assert.equal(hasHeldCombatDirection(new Set(['Digit4']), 'left'), true);
  assert.equal(hasHeldCombatDirection(new Set(['Numpad6']), 'right'), true);
  assert.equal(hasHeldCombatDirection(new Set(['4']), 'left'), true);
  assert.equal(hasHeldCombatDirection(new Set(['KeyD']), 'right'), true);
  assert.equal(hasHeldCombatDirection(new Set(['Digit5']), 'left'), false);
});

test('interactive 6-step tutorial advances cleanly through all steps and adapts copy per device', () => {
  let state = createInitialTutorialState(true);
  assert.equal(state.active, true);
  assert.equal(state.step, 'move');

  // Step 1 requires both left and right
  state = advanceTutorialState(state, 'move_left');
  assert.equal(state.step, 'move');
  assert.equal(state.movedLeft, true);
  assert.equal(state.movedRight, false);

  state = advanceTutorialState(state, 'move_right');
  assert.equal(state.step, 'jump');

  // Step 2 -> 3 -> 4 -> 5 -> 6 -> complete
  state = advanceTutorialState(state, 'jump');
  assert.equal(state.step, 'punch');

  state = advanceTutorialState(state, 'land_punch');
  assert.equal(state.step, 'kick');

  state = advanceTutorialState(state, 'land_kick');
  assert.equal(state.step, 'special_grab');

  state = advanceTutorialState(state, 'use_special_or_grab');
  assert.equal(state.step, 'super');

  state = advanceTutorialState(state, 'use_super');
  assert.equal(state.step, 'complete');
  assert.equal(state.active, false);

  // Device-tailored hints
  assert.match(getTutorialStepCopy('move', 'tv').controlHint, /4/);
  assert.match(getTutorialStepCopy('move', 'pc').controlHint, /A \/ D/);
  assert.equal(getTutorialStepCopy('punch', 'mobile').mobileHighlight, 'punch');
  assert.equal(getTutorialStepCopy('super', 'mobile').mobileHighlight, 'super');
  assert.match(getTutorialStepCopy('super', 'tv').controlHint, /0/);
});

test('2D spatial D-pad navigation picks nearest element in each cardinal direction', () => {
  const rects: FocusRect[] = [
    { left: 100, top: 100, width: 200, height: 120 }, // 0: TV card
    { left: 340, top: 100, width: 200, height: 120 }, // 1: PC card
    { left: 580, top: 100, width: 200, height: 120 }, // 2: Mobile card
    { left: 340, top: 280, width: 200, height: 60 }, // 3: Bottom CTA
  ];

  assert.equal(pickNextFocusableIndex(rects, 0, 'right'), 1);
  assert.equal(pickNextFocusableIndex(rects, 1, 'right'), 2);
  assert.equal(pickNextFocusableIndex(rects, 2, 'left'), 1);
  assert.equal(pickNextFocusableIndex(rects, 1, 'down'), 3);
  assert.equal(pickNextFocusableIndex(rects, 3, 'up'), 1);
  assert.equal(pickNextFocusableIndex(rects, 0, 'left'), -1);
});

test('smart auto-device detection prioritizes TV signatures over Android/Mobile', () => {
  const tvUserAgents = [
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36',
    'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/87.0',
    'Mozilla/5.0 (Linux; WebOS 5.0) AppleWebKit/537.36',
    'Mozilla/5.0 (Linux; Android 11; Android TV Build/RTM) AppleWebKit/537.36',
    'Mozilla/5.0 (Linux; Android 12; GoogleTV Streamer) AppleWebKit/537.36',
    'Mozilla/5.0 (Linux; Android 10; BRAVIA 4K VH2) AppleWebKit/537.36',
    'Mozilla/5.0 (Linux; Android 9; AFTMM Build/PS7285) AppleWebKit/537.36',
    'Mozilla/5.0 (Linux; FireTV Stick) AppleWebKit/537.36',
    'Mozilla/5.0 (AppleTV; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    'Mozilla/5.0 (Apple TV; CPU TVOS 17_2) AppleWebKit/605.1.15',
    'HbbTV/1.5.1 (+DL; Samsung; SmartTV2022)',
    'Mozilla/5.0 (Linux; NetCast.TV-2021) AppleWebKit/537.36',
    'Mozilla/5.0 (Linux; Viera; rv:40.0) Gecko/20100101',
    'Roku/DVP-11.5 (11.5.0.4312)',
    'Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 CrKey/1.56',
  ];

  for (const ua of tvUserAgents) {
    assert.equal(
      detectDeviceType({
        userAgent: ua,
        maxTouchPoints: 0,
        pointerCoarse: false,
        hoverNone: false,
      }),
      'tv',
      `Expected TV detection for UA: ${ua}`,
    );
  }
});

test('smart auto-device detection classifies Mobile (including iPadOS & Desktop Site mode) vs Touchscreen Laptop vs PC accurately', () => {
  // Standard Mobile Phone UA
  assert.equal(
    detectDeviceType({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36',
      maxTouchPoints: 5,
      pointerCoarse: true,
      hoverNone: true,
    }),
    'mobile',
  );

  // Mobile phone with "Desktop Site" mode enabled (sends desktop UA, but coarse pointer)
  assert.equal(
    detectDeviceType({
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
      maxTouchPoints: 5,
      pointerCoarse: true,
      hoverNone: true,
    }),
    'mobile',
  );

  // iPad / iPadOS Safari in "Request Desktop Website" mode (Macintosh UA + maxTouchPoints > 1, even if hoverNone is false)
  assert.equal(
    detectDeviceType({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
      maxTouchPoints: 5,
      pointerCoarse: false,
      hoverNone: false,
    }),
    'mobile',
  );

  // Touchscreen Windows laptop (desktop UA, fine pointer + hover capable) -> stays 'pc'
  assert.equal(
    detectDeviceMode({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
      maxTouchPoints: 10,
      pointerCoarse: false,
      hoverNone: false,
    }),
    'pc',
  );

  // Standard Desktop PC
  assert.equal(
    detectDeviceMode({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
      maxTouchPoints: 0,
      pointerCoarse: false,
      hoverNone: false,
    }),
    'pc',
  );
});

test('resolveActiveDeviceMode uses auto-detection by default and honors manual overrides without breaking storage key', () => {
  installMockLocalStorage();
  const desktopEnv = {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0',
    maxTouchPoints: 0,
    pointerCoarse: false,
    hoverNone: false,
  };

  assert.deepEqual(resolveActiveDeviceMode(desktopEnv), { mode: 'pc', source: 'auto' });

  saveDeviceMode('tv');
  assert.deepEqual(resolveActiveDeviceMode(desktopEnv), { mode: 'tv', source: 'manual' });

  clearDeviceMode();
  assert.deepEqual(resolveActiveDeviceMode(desktopEnv), { mode: 'pc', source: 'auto' });
  assert.equal(detectDeviceType, detectDeviceMode);
});

test('getActionButtonHints returns exact PC/TV key labels and null on Mobile', () => {
  assert.deepEqual(getActionButtonHints('pc'), {
    punch: 'J',
    kick: 'K',
    grab: 'I',
    special: 'E',
    superMove: 'L',
  });
  assert.deepEqual(getActionButtonHints('tv'), {
    punch: '5',
    kick: '8',
    grab: '7',
    special: '9',
    superMove: '0',
  });
  assert.equal(getActionButtonHints('mobile'), null);
});

test('CrazyGames <20MB production build workflow exists in .github/workflows/crazygames-build.yml', () => {
  const workflowDir = path.join(process.cwd(), '.github', 'workflows');
  assert.equal(fs.existsSync(workflowDir), true);
  const files = fs.readdirSync(workflowDir);
  const cgFiles = files.filter((f) => /crazygames/i.test(f));
  assert.deepEqual(cgFiles, ['crazygames-build.yml']);
});
