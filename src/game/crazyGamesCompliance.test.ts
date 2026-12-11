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

test('Zero external URLs, Google Fonts, CDN links, or Poki/CrazyGames script tags in index.html, CSS, and TS/TSX source', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.equal(/https?:\/\//i.test(indexHtml), false, 'index.html must contain zero external URLs');
  assert.equal(/fonts\.googleapis|fonts\.gstatic/i.test(indexHtml), false);
  assert.equal(/poki/i.test(indexHtml), false, 'index.html must contain zero Poki references');
  assert.equal(/crazygames/i.test(indexHtml), false, 'index.html must not embed CrazyGames script tag yet');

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

test('Zero copyrighted brand names, franchise identifiers, or Sign In/Sign Up login gates remain in runtime UI', () => {
  const srcFiles = collectFiles(path.join(ROOT_DIR, 'src'), /\.(ts|tsx)$/).filter(
    (f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'),
  );

  const bannedCopy = /\b(nike|adidas|rolex|bollywood|wwe|street\s*fighter|mortal\s*kombat|tekken|disney|marvel)\b/i;
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT_DIR, file);
    assert.equal(bannedCopy.test(content), false, `Found copyrighted brand/franchise term in ${rel}`);
  }

  const titleSrc = fs.readFileSync(path.join(ROOT_DIR, 'src', 'components', 'TitleScreen.tsx'), 'utf8');
  assert.equal(/sign\s*in|sign\s*up/i.test(titleSrc), false, 'TitleScreen must not show Sign In / Sign Up walls');
});

test('vite.config.ts and .github/workflows/crazygames-build.yml enforce relative paths, esbuild minify, no sourcemaps, no Draco, and <20MB root zip', () => {
  const viteCfg = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  assert.ok(viteCfg.includes("base: './'"));
  assert.ok(viteCfg.includes('sourcemap: false'));
  assert.ok(viteCfg.includes("minify: 'esbuild'"));

  const workflowPath = path.join(ROOT_DIR, '.github', 'workflows', 'crazygames-build.yml');
  assert.equal(fs.existsSync(workflowPath), true, 'crazygames-build.yml workflow must exist');
  const workflow = fs.readFileSync(workflowPath, 'utf8');
  assert.ok(workflow.includes('branches:') && workflow.includes('- main'));
  assert.ok(workflow.includes('workflow_dispatch'));
  assert.ok(workflow.includes('--compress false'), 'GLB optimization must avoid Draco so standard GLTFLoader works');
  assert.ok(workflow.includes('20971520'), 'Workflow must enforce strict 20MB unzipped byte limit');
  assert.ok(workflow.includes('cd dist && zip -r -9 ../og-sheru-street-brawl-crazygames.zip .'));
  assert.ok(workflow.includes("grep -qx 'index.html'"));
  assert.ok(workflow.includes('actions/upload-artifact@v4'));
});
