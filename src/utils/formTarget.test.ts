import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { isFormFieldTarget } from './formTarget';
import {
  clearSafeStorageFallbackForTests,
  safeGetItem,
  safeRemoveItem,
  safeSetItem,
} from './safeStorage';

const ROOT_DIR = process.cwd();

function walkSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx|css|html)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

test('index.html uses official CrazyGames SDK v3 with zero Poki tags and legacy SDK files stay deleted', () => {
  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'src', 'game', 'crazyGamesSdk.ts')),
    false,
    'legacy crazyGamesSdk.ts must remain deleted',
  );
  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'src', 'game', 'pokiSdk.ts')),
    false,
    'legacy pokiSdk.ts must be deleted',
  );

  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('https://sdk.crazygames.com/crazygames-sdk-v3.js'),
    'index.html must include official CrazyGames SDK v3 script',
  );
  assert.equal(/poki/i.test(indexHtml), false, 'index.html must not reference Poki');

  const files = walkSourceFiles(path.join(ROOT_DIR, 'src')).filter(
    (file) => !file.endsWith('.test.ts') && !file.endsWith('.test.tsx'),
  );
  const forbiddenPattern = /pokiSdk|PokiSDK|isPokiSdkReady/i;

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      forbiddenPattern.test(content),
      false,
      `Found forbidden legacy SDK reference in ${path.relative(ROOT_DIR, file)}`,
    );
  }
});

test('isFormFieldTarget identifies INPUT, TEXTAREA, SELECT, LABEL, FORM, contentEditable, and nested form elements', () => {
  assert.equal(isFormFieldTarget(null), false);
  assert.equal(isFormFieldTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isFormFieldTarget({ tagName: 'textarea' } as unknown as EventTarget), true);
  assert.equal(isFormFieldTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
  assert.equal(isFormFieldTarget({ tagName: 'LABEL' } as unknown as EventTarget), true);
  assert.equal(isFormFieldTarget({ tagName: 'FORM' } as unknown as EventTarget), true);
  assert.equal(
    isFormFieldTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget),
    true,
  );
  assert.equal(
    isFormFieldTarget({
      tagName: 'SPAN',
      closest: (sel: string) => (sel.includes('label') ? {} : null),
    } as unknown as EventTarget),
    true,
  );
  assert.equal(
    isFormFieldTarget({
      tagName: 'CANVAS',
      closest: () => null,
    } as unknown as EventTarget),
    false,
  );
  assert.equal(
    isFormFieldTarget({
      tagName: 'DIV',
      closest: () => null,
    } as unknown as EventTarget),
    false,
  );
});

test('global CSS keeps user-select/touch-action off html/body/#root and enables form input interaction explicitly', () => {
  const css = fs.readFileSync(path.join(ROOT_DIR, 'src', 'index.css'), 'utf8');
  const rootBlockMatch = css.match(/html,\s*body,\s*#root\s*\{([^}]*)\}/);
  assert.ok(rootBlockMatch, 'Expected html, body, #root rule block in src/index.css');
  assert.equal(/user-select\s*:\s*none/i.test(rootBlockMatch[1]), false);
  assert.equal(/touch-action\s*:\s*none/i.test(rootBlockMatch[1]), false);

  assert.ok(css.includes('user-select: text !important;'));
  assert.ok(css.includes('-webkit-user-select: text !important;'));
  assert.ok(css.includes('touch-action: manipulation !important;'));
  assert.ok(css.includes('pointer-events: auto !important;'));
});

test('safeStorage reads, writes, and removes directly via standard localStorage without any external SDK', () => {
  clearSafeStorageFallbackForTests();
  const backing = new Map<string, string>();
  const mockLocalStorage: Storage = {
    get length() {
      return backing.size;
    },
    clear: () => backing.clear(),
    key: (index: number) => Array.from(backing.keys())[index] ?? null,
    getItem: (key: string) => (backing.has(key) ? backing.get(key)! : null),
    setItem: (key: string, value: string) => {
      backing.set(key, value);
    },
    removeItem: (key: string) => {
      backing.delete(key);
    },
  };

  assert.equal(safeSetItem('test_profile', '{"coins":250}', mockLocalStorage), true);
  assert.equal(backing.get('test_profile'), '{"coins":250}');
  assert.equal(safeGetItem('test_profile', mockLocalStorage), '{"coins":250}');
  safeRemoveItem('test_profile', mockLocalStorage);
  assert.equal(backing.has('test_profile'), false);
  assert.equal(safeGetItem('test_profile', mockLocalStorage), null);
});
