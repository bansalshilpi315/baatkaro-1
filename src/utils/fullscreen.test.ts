import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkFullscreenSupport,
  createFullscreenHistoryGuard,
  enterFullscreen,
  exitFullscreen,
  FULLSCREEN_HISTORY_GUARD_STATE_KEY,
  hasUserManuallyExitedFullscreen,
  isEmbeddedInIframe,
  isEnterKeyEvent,
  isIosDevice,
  isStandaloneWebEnvironment,
  performManualFullscreenToggle,
  readIsFullscreen,
  resetFullscreenStateForTests,
  setUserManuallyExitedFullscreen,
  shouldAutoFullscreenOnEnter,
  tryAutoMobileFullscreen,
  type FullscreenWindowLike,
  type VendorFullscreenDocument,
} from './fullscreen';

test('checkFullscreenSupport returns false when document is missing or unsupported', () => {
  assert.equal(checkFullscreenSupport(undefined), false);
  assert.equal(checkFullscreenSupport({}), false);
  assert.equal(
    checkFullscreenSupport({
      fullscreenEnabled: false,
      documentElement: { requestFullscreen: async () => {} },
    }),
    false,
  );
});

test('checkFullscreenSupport detects standard, webkit, moz, and ms requestFullscreen APIs', () => {
  assert.equal(
    checkFullscreenSupport({
      fullscreenEnabled: true,
      documentElement: { requestFullscreen: async () => {} },
    }),
    true,
  );
  assert.equal(
    checkFullscreenSupport({
      webkitFullscreenEnabled: true,
      documentElement: { webkitRequestFullscreen: async () => {} },
    }),
    true,
  );
  assert.equal(
    checkFullscreenSupport({
      mozFullScreenEnabled: true,
      documentElement: { mozRequestFullScreen: async () => {} },
    }),
    true,
  );
  assert.equal(
    checkFullscreenSupport({
      msFullscreenEnabled: true,
      documentElement: { msRequestFullscreen: async () => {} },
    }),
    true,
  );
});

test('readIsFullscreen checks standard, webkit, moz, and ms fullscreen elements', () => {
  assert.equal(readIsFullscreen(undefined), false);
  assert.equal(
    readIsFullscreen({
      fullscreenElement: null,
      webkitFullscreenElement: null,
      mozFullScreenElement: null,
      msFullscreenElement: null,
    }),
    false,
  );
  assert.equal(readIsFullscreen({ fullscreenElement: {} as Element }), true);
  assert.equal(readIsFullscreen({ webkitFullscreenElement: {} as Element }), true);
  assert.equal(readIsFullscreen({ mozFullScreenElement: {} as Element }), true);
  assert.equal(readIsFullscreen({ msFullscreenElement: {} as Element }), true);
});

test('enterFullscreen and exitFullscreen invoke cross-browser vendor fallbacks cleanly', async () => {
  let entered = false;
  let exited = false;
  const mockDoc: VendorFullscreenDocument = {
    webkitFullscreenEnabled: true,
    documentElement: {
      webkitRequestFullscreen: () => {
        entered = true;
      },
    },
    webkitExitFullscreen: () => {
      exited = true;
    },
  };

  assert.equal(await enterFullscreen(mockDoc), true);
  assert.equal(entered, true);
  assert.equal(await exitFullscreen(mockDoc), true);
  assert.equal(exited, true);

  let mozExited = false;
  const mozDoc: VendorFullscreenDocument = {
    mozFullScreenElement: {} as Element,
    exitFullscreen: () => {
      throw new Error('standard exit unavailable');
    },
    mozCancelFullScreen: () => {
      mozExited = true;
    },
  };
  assert.equal(await exitFullscreen(mozDoc), true);
  assert.equal(mozExited, true);

  let msExited = false;
  const msDoc: VendorFullscreenDocument = {
    msFullscreenElement: {} as Element,
    msExitFullscreen: () => {
      msExited = true;
    },
  };
  assert.equal(await exitFullscreen(msDoc), true);
  assert.equal(msExited, true);
});

test('manual exit sets userManuallyExitedFullscreen, blocks auto-fullscreen re-entry, and resets only on explicit enter', async () => {
  resetFullscreenStateForTests();
  const fakeEl = {} as Element;
  let enterCount = 0;
  let exitCount = 0;

  const doc: VendorFullscreenDocument = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: {
      requestFullscreen: async () => {
        enterCount += 1;
        doc.fullscreenElement = fakeEl;
      },
    },
    exitFullscreen: async () => {
      exitCount += 1;
      doc.fullscreenElement = null;
    },
  };

  const mobileWin = {
    innerWidth: 844,
    innerHeight: 390,
    matchMedia: () => ({ matches: true }),
  };
  const mobileNav = {
    maxTouchPoints: 5,
    userAgent: 'Mozilla/5.0 (Linux; Android 14)',
  };

  // 1. Initial auto-fullscreen works on mobile
  assert.equal(hasUserManuallyExitedFullscreen(), false);
  assert.equal(await tryAutoMobileFullscreen(doc, mobileWin, mobileNav), true);
  assert.equal(readIsFullscreen(doc), true);
  assert.equal(enterCount, 1);

  // 2. Clicking Exit Fullscreen exits cleanly and sets userManuallyExitedFullscreen = true
  const exitRes = await performManualFullscreenToggle(doc, true);
  assert.equal(exitRes.action, 'exited');
  assert.equal(exitRes.isFullscreen, false);
  assert.equal(readIsFullscreen(doc), false);
  assert.equal(exitCount, 1);
  assert.equal(hasUserManuallyExitedFullscreen(), true);

  // 3. Subsequent taps / transitions must NOT re-trigger auto-fullscreen
  assert.equal(await tryAutoMobileFullscreen(doc, mobileWin, mobileNav), false);
  assert.equal(readIsFullscreen(doc), false);
  assert.equal(enterCount, 1);

  // 4. Explicitly clicking Fullscreen button resets flag and re-enters fullscreen
  const enterRes = await performManualFullscreenToggle(doc, false);
  assert.equal(enterRes.action, 'entered');
  assert.equal(enterRes.isFullscreen, true);
  assert.equal(readIsFullscreen(doc), true);
  assert.equal(hasUserManuallyExitedFullscreen(), false);
  assert.equal(enterCount, 2);

  resetFullscreenStateForTests();
});

function createStandaloneWindow(overrides?: Partial<FullscreenWindowLike>): FullscreenWindowLike {
  const win: FullscreenWindowLike = {
    location: { hostname: 'og-sheru.vercel.app' },
    ...overrides,
  };
  if (!overrides || !('self' in overrides)) {
    win.self = win;
  }
  if (!overrides || !('top' in overrides)) {
    win.top = win;
  }
  return win;
}

function createMockHistory(initialState: unknown = null) {
  const entries: unknown[] = [initialState];
  let index = 0;
  let pushCalls = 0;
  let backCalls = 0;

  const history = {
    get state() {
      return entries[index];
    },
    pushState(data: unknown) {
      pushCalls += 1;
      entries.splice(index + 1);
      entries.push(data);
      index = entries.length - 1;
    },
    back() {
      backCalls += 1;
      if (index > 0) {
        index -= 1;
      }
    },
    get pushCalls() {
      return pushCalls;
    },
    get backCalls() {
      return backCalls;
    },
    get index() {
      return index;
    },
    simulatePopState() {
      if (index > 0) {
        index -= 1;
      }
    },
  };

  return history;
}

test('isIosDevice detects iPhone, iPad, iPod, and iPadOS desktop-mode UA while excluding Android and desktop', () => {
  assert.equal(isIosDevice(undefined, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' }), true);
  assert.equal(isIosDevice(undefined, { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)' }), true);
  assert.equal(isIosDevice(undefined, { userAgent: 'Mozilla/5.0 (iPod touch; CPU iPhone OS 16_0 like Mac OS X)' }), true);
  assert.equal(
    isIosDevice(undefined, {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
      maxTouchPoints: 5,
    }),
    true,
  );

  // Android Chrome and desktop browsers must return false
  assert.equal(
    isIosDevice(undefined, {
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126.0.0.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
    }),
    false,
  );
  assert.equal(
    isIosDevice(undefined, {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      maxTouchPoints: 0,
    }),
    false,
  );
  assert.equal(
    isIosDevice(undefined, {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36',
      maxTouchPoints: 0,
    }),
    false,
  );
});

test('isEmbeddedInIframe distinguishes top-level, same-origin iframe, and cross-origin SecurityError', () => {
  assert.equal(isEmbeddedInIframe(undefined), false);
  assert.equal(isEmbeddedInIframe({}), false);

  const topWin = createStandaloneWindow();
  assert.equal(isEmbeddedInIframe(topWin), false);

  const iframeWin: FullscreenWindowLike = {};
  iframeWin.self = iframeWin;
  iframeWin.top = {};
  assert.equal(isEmbeddedInIframe(iframeWin), true);

  const crossOriginWin: Pick<FullscreenWindowLike, 'self' | 'top'> = {
    self: {},
    get top() {
      throw new Error('SecurityError: Blocked a frame with origin from accessing a cross-origin frame.');
    },
  };
  assert.equal(isEmbeddedInIframe(crossOriginWin), true);
});

test('isStandaloneWebEnvironment allows Vercel/localhost/custom domains and excludes iframes and CrazyGames', () => {
  const androidNav = { userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 };
  const doc: VendorFullscreenDocument = {
    fullscreenEnabled: true,
    documentElement: { requestFullscreen: async () => {} },
  };

  assert.equal(
    isStandaloneWebEnvironment(doc, createStandaloneWindow({ location: { hostname: 'og-sheru.vercel.app' } }), androidNav),
    true,
  );
  assert.equal(
    isStandaloneWebEnvironment(doc, createStandaloneWindow({ location: { hostname: 'localhost' } }), androidNav),
    true,
  );
  assert.equal(
    isStandaloneWebEnvironment(
      doc,
      createStandaloneWindow({
        location: { hostname: 'localhost' },
        CrazyGames: { SDK: { environment: 'local' } },
      }),
      androidNav,
    ),
    true,
  );
  assert.equal(
    isStandaloneWebEnvironment(doc, createStandaloneWindow({ location: { hostname: 'ogsheru.com' } }), androidNav),
    true,
  );

  // Embedded iframe -> false
  const embeddedWin = createStandaloneWindow({ top: {} });
  assert.equal(isStandaloneWebEnvironment(doc, embeddedWin, androidNav), false);

  // CrazyGames SDK environment -> false
  const cgSdkWin = createStandaloneWindow({
    CrazyGames: { SDK: { environment: 'crazygames' } },
  });
  assert.equal(isStandaloneWebEnvironment(doc, cgSdkWin, androidNav), false);

  // CrazyGames host -> false
  const cgHostWin = createStandaloneWindow({
    location: { hostname: 'www.crazygames.com' },
  });
  assert.equal(isStandaloneWebEnvironment(doc, cgHostWin, androidNav), false);
});

test('shouldAutoFullscreenOnEnter honors standalone, iOS opt-out, iframe, support, fullscreen state, and manual exit', () => {
  resetFullscreenStateForTests();
  const androidNav = { userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 };
  const desktopNav = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 };
  const iphoneNav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', maxTouchPoints: 5 };
  const ipadOsNav = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 };
  const supportedDoc: VendorFullscreenDocument = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: { requestFullscreen: async () => {} },
  };
  const vercelWin = createStandaloneWindow({ location: { hostname: 'og-sheru.vercel.app' } });

  assert.equal(shouldAutoFullscreenOnEnter(supportedDoc, vercelWin, androidNav), true);
  assert.equal(shouldAutoFullscreenOnEnter(supportedDoc, vercelWin, desktopNav), true);

  // iOS & iPadOS opt-out
  assert.equal(shouldAutoFullscreenOnEnter(supportedDoc, vercelWin, iphoneNav), false);
  assert.equal(shouldAutoFullscreenOnEnter(supportedDoc, vercelWin, ipadOsNav), false);

  // Iframe & CrazyGames opt-out
  assert.equal(shouldAutoFullscreenOnEnter(supportedDoc, createStandaloneWindow({ top: {} }), androidNav), false);
  assert.equal(
    shouldAutoFullscreenOnEnter(
      supportedDoc,
      createStandaloneWindow({ CrazyGames: { SDK: { environment: 'crazygames' } } }),
      androidNav,
    ),
    false,
  );

  // Unsupported or already fullscreen
  assert.equal(shouldAutoFullscreenOnEnter({}, vercelWin, androidNav), false);
  assert.equal(
    shouldAutoFullscreenOnEnter({ ...supportedDoc, fullscreenElement: {} as Element }, vercelWin, androidNav),
    false,
  );

  // Respect manual exit flag
  setUserManuallyExitedFullscreen(true);
  assert.equal(shouldAutoFullscreenOnEnter(supportedDoc, vercelWin, androidNav), false);
  resetFullscreenStateForTests();
});

test('isEnterKeyEvent matches Enter and NumpadEnter only', () => {
  assert.equal(isEnterKeyEvent({ code: 'Enter' }), true);
  assert.equal(isEnterKeyEvent({ code: 'NumpadEnter' }), true);
  assert.equal(isEnterKeyEvent({ key: 'Enter' }), true);
  assert.equal(isEnterKeyEvent({ code: 'Space', key: ' ' }), false);
  assert.equal(isEnterKeyEvent({ code: 'Escape', key: 'Escape' }), false);
});

test('createFullscreenHistoryGuard exits fullscreen on Android popstate without navigating or double-unwinding', async () => {
  resetFullscreenStateForTests();
  const fakeEl = {} as Element;
  let exitCalls = 0;
  let backExitHookCalls = 0;

  const history = createMockHistory({ page: 'game' });
  const doc: VendorFullscreenDocument = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: {
      requestFullscreen: async () => {
        doc.fullscreenElement = fakeEl;
      },
    },
    exitFullscreen: async () => {
      exitCalls += 1;
      doc.fullscreenElement = null;
    },
  };
  const win = createStandaloneWindow({ history });
  const androidNav = { userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 };

  const guard = createFullscreenHistoryGuard({
    doc,
    win,
    nav: androidNav,
    onExitByBack: () => {
      backExitHookCalls += 1;
    },
  });

  // Enter fullscreen -> pushes single guard entry while preserving existing state
  doc.fullscreenElement = fakeEl;
  guard.handleFullscreenChange();
  assert.equal(history.pushCalls, 1);
  assert.equal(history.index, 1);
  assert.deepEqual(history.state, { page: 'game', [FULLSCREEN_HISTORY_GUARD_STATE_KEY]: true });
  assert.equal(guard.getState().guardPushed, true);

  // Duplicate fullscreenchange while still fullscreen must not push a second guard entry
  guard.handleFullscreenChange();
  assert.equal(history.pushCalls, 1);

  // Simulate Android back gesture / nav bar back arrow popping the guard entry
  history.simulatePopState();
  const consumed = guard.handlePopState();
  await Promise.resolve();
  assert.equal(consumed, true);
  assert.equal(exitCalls, 1);
  assert.equal(backExitHookCalls, 1);
  assert.equal(readIsFullscreen(doc), false);
  assert.equal(hasUserManuallyExitedFullscreen(), true);
  assert.equal(guard.getState().guardPushed, false);

  // Subsequent fullscreenchange emitted by exitFullscreen must NOT call history.back()
  guard.handleFullscreenChange();
  assert.equal(history.backCalls, 0);

  // Next real popstate is NOT consumed
  assert.equal(guard.handlePopState(), false);
  resetFullscreenStateForTests();
});

test('createFullscreenHistoryGuard unwinds guard on Escape exit and ignores synthetic popstate', () => {
  resetFullscreenStateForTests();
  const fakeEl = {} as Element;
  const history = createMockHistory(null);
  const doc: VendorFullscreenDocument = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: { requestFullscreen: async () => {} },
    exitFullscreen: async () => {
      doc.fullscreenElement = null;
    },
  };
  const win = createStandaloneWindow({ history });
  const desktopNav = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 };

  const guard = createFullscreenHistoryGuard({ doc, win, nav: desktopNav });

  // Enter fullscreen
  doc.fullscreenElement = fakeEl;
  guard.handleFullscreenChange();
  assert.equal(history.pushCalls, 1);
  assert.equal(history.index, 1);

  // User presses Escape -> fullscreen exits directly
  doc.fullscreenElement = null;
  guard.handleFullscreenChange();
  assert.equal(hasUserManuallyExitedFullscreen(), true);
  assert.equal(history.backCalls, 1);
  assert.equal(history.index, 0);
  assert.equal(guard.getState().guardPushed, false);
  assert.equal(guard.getState().ignoringNextPopState, true);

  // Synthetic popstate triggered by history.back() is swallowed once
  assert.equal(guard.handlePopState(), true);
  assert.equal(guard.getState().ignoringNextPopState, false);

  // Following real back press is NOT swallowed
  assert.equal(guard.handlePopState(), false);
  resetFullscreenStateForTests();
});

test('createFullscreenHistoryGuard skips iOS/iframe/CrazyGames and tolerates restricted history APIs', () => {
  resetFullscreenStateForTests();
  const fakeEl = {} as Element;

  // iOS does not push history guard
  const iosHistory = createMockHistory(null);
  const iosDoc: VendorFullscreenDocument = { fullscreenElement: null };
  const iosGuard = createFullscreenHistoryGuard({
    doc: iosDoc,
    win: createStandaloneWindow({ history: iosHistory }),
    nav: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' },
  });
  iosDoc.fullscreenElement = fakeEl;
  iosGuard.handleFullscreenChange();
  assert.equal(iosHistory.pushCalls, 0);

  // Restricted history that throws SecurityError fails gracefully
  const throwingDoc: VendorFullscreenDocument = { fullscreenElement: null };
  const throwingGuard = createFullscreenHistoryGuard({
    doc: throwingDoc,
    win: createStandaloneWindow({
      history: {
        state: null,
        pushState: () => {
          throw new Error('History unavailable');
        },
        back: () => {
          throw new Error('History unavailable');
        },
      },
    }),
    nav: { userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 },
  });
  throwingDoc.fullscreenElement = fakeEl;
  assert.doesNotThrow(() => throwingGuard.handleFullscreenChange());
  assert.equal(throwingGuard.getState().guardPushed, false);

  // attach() wires listeners and detaches cleanly
  const docListeners = new Map<string, Set<EventListener>>();
  const winListeners = new Map<string, Set<EventListener>>();
  const hist = createMockHistory(null);
  const eventDoc: VendorFullscreenDocument = {
    fullscreenElement: null,
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type)!.add(fn);
    },
    removeEventListener: (type, fn) => {
      docListeners.get(type)?.delete(fn);
    },
  };
  const eventWin = createStandaloneWindow({
    history: hist,
    addEventListener: (type, fn) => {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type)!.add(fn);
    },
    removeEventListener: (type, fn) => {
      winListeners.get(type)?.delete(fn);
    },
  });
  const attachedGuard = createFullscreenHistoryGuard({
    doc: eventDoc,
    win: eventWin,
    nav: { userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 },
  });
  const detach = attachedGuard.attach();
  assert.equal(docListeners.get('fullscreenchange')?.size, 1);
  assert.equal(winListeners.get('popstate')?.size, 1);

  eventDoc.fullscreenElement = fakeEl;
  for (const fn of docListeners.get('fullscreenchange') ?? []) fn({} as Event);
  assert.equal(hist.pushCalls, 1);

  detach();
  assert.equal(docListeners.get('fullscreenchange')?.size, 0);
  assert.equal(winListeners.get('popstate')?.size, 0);
  resetFullscreenStateForTests();
});
