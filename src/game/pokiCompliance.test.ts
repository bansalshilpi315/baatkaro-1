import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { FIGHTER_CONFIGS, STAGE_CONFIGS } from './characters/configs';
import { PEER_ICE_SERVERS } from './friendRoomProtocol';

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

const EXTERNAL_URL_PATTERN =
  /https?:\/\/|stun:[a-z0-9.-]+|turn:[a-z0-9.-]+|fonts\.googleapis\.com|fonts\.gstatic\.com|firestore\.googleapis\.com|peerjs\.com|unpkg\.com|jsdelivr\.net|cdnjs\.cloudflare\.com|crazygames/i;

// Standard XML namespace URIs inside SVG attributes are non-network identifiers, not external fetches.
const ALLOWED_XML_NS = /https?:\/\/www\.w3\.org\/(2000\/svg|1999\/xlink|1999\/xhtml)/gi;

test('Poki compliance: zero external URLs or CDN/API references exist in index.html, manifest, CSS, or active TS/TSX sources', () => {
  const root = process.cwd();
  const filesToScan = [
    path.join(root, 'index.html'),
    path.join(root, 'public/manifest.json'),
    ...walkFiles(path.join(root, 'src')).filter(
      (f) => /\.(ts|tsx|css|js|jsx|html)$/.test(f) && !f.endsWith('.test.ts'),
    ),
  ];

  const violations: string[] = [];
  for (const filePath of filesToScan) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const stripped = raw.replace(ALLOWED_XML_NS, '');
    const match = stripped.match(EXTERNAL_URL_PATTERN);
    if (match) {
      violations.push(`${path.relative(root, filePath)}: matched "${match[0]}"`);
    }
  }

  assert.deepEqual(violations, [], `Found forbidden external URLs:\n${violations.join('\n')}`);
  assert.equal(PEER_ICE_SERVERS.length, 0, 'PEER_ICE_SERVERS must be empty for zero external network calls');
});

test('Poki copyright safety: Billa Boss is redesigned as an original ginger tabby and brand/franchise references are sanitized', () => {
  assert.equal(FIGHTER_CONFIGS.billa.name, 'Billa Boss');
  assert.equal(FIGHTER_CONFIGS.billa.titleBadge, 'BILLA BOSS');
  assert.equal(FIGHTER_CONFIGS.billa.accentHex, '#F28C28');
  assert.equal(STAGE_CONFIGS.railway.subtitle.includes('9¾'), false);
  assert.equal(STAGE_CONFIGS.railway.subtitle.includes('Platform No. 9'), true);

  const root = process.cwd();
  const srcFiles = walkFiles(path.join(root, 'src')).filter(
    (f) => /\.(ts|tsx|css)$/.test(f) && !f.endsWith('.test.ts'),
  );
  const copyrightPattern = /\bBlue Billa\b|\bOggy\b|\bArmani\b|9¾/i;
  const hits: string[] = [];
  for (const filePath of srcFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const m = content.match(copyrightPattern);
    if (m) {
      hits.push(`${path.relative(root, filePath)}: matched "${m[0]}"`);
    }
  }
  assert.deepEqual(hits, [], `Found unsanitized copyright references:\n${hits.join('\n')}`);
});

test('Poki kid-safety & privacy: Sign In / Sign Up UI and password inputs are completely removed', () => {
  const root = process.cwd();
  const removedComponents = [
    'src/components/AuthGateScreen.tsx',
    'src/components/PlayerAccountModal.tsx',
    'src/components/FriendRoomModal.tsx',
  ];
  for (const rel of removedComponents) {
    assert.equal(fs.existsSync(path.join(root, rel)), false, `${rel} must be deleted`);
  }

  const componentFiles = walkFiles(path.join(root, 'src/components')).filter((f) =>
    /\.(ts|tsx)$/.test(f),
  );
  for (const filePath of componentFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(
      /type=["']password["']|SIGN IN \/ UP|CREATE ACCOUNT/i.test(content),
      false,
      `${path.basename(filePath)} must not render auth/password collection UI`,
    );
  }
});
