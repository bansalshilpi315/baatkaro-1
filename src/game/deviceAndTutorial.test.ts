import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearDeviceMode,
  DEVICE_STORAGE_KEY,
  getDisplayNameForDevice,
  hasHeldCombatDirection,
  loadDeviceMode,
  loadTutorialDone,
  mapCombatKeyCode,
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
