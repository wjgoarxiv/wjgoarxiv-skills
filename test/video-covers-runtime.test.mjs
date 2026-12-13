import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('..', import.meta.url).pathname;
const skill = join(root, 'plugins/video-covers/skills/lit-typographic-motion');
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

test('the Apache-2.0 licence ships with the skill and matches the pinned hash', () => {
  const manifest = JSON.parse(readFileSync(join(skill, 'fonts/manifest.json'), 'utf8'));
  const entry = manifest.fonts['meslo-400'].licence.find((l) => l.file === 'Apache-2.0.txt');
  assert.equal(entry.bundled, 'licences/Apache-2.0.txt');
  assert.equal(sha(join(skill, 'fonts', entry.bundled)), entry.sha256);
});

// Needs the fetched fonts in the local motion cache to serve them from a mirror; skipped without it.
const cache = join(homedir(), '.cache/litclaude/motion-runtime/fonts');
test('installFonts copies the bundled licence and never asks the mirror for it', { skip: !existsSync(join(cache, 'MesloLGS-NF-Regular.ttf')) && 'no local font cache' }, async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'motion-runtime-'));
  try {
    const mirror = join(tmp, 'mirror');
    mkdirSync(mirror);
    for (const name of readdirSync(cache)) if (name !== 'Apache-2.0.txt') copyFileSync(join(cache, name), join(mirror, sha(join(cache, name))));
    const runtime = await import(join(skill, 'engine/node/runtime.mjs'));
    const env = { LITCLAUDE_MOTION_RUNTIME: join(tmp, 'rt'), LITCLAUDE_MOTION_MIRROR: pathToFileURL(mirror).href };
    const done = await runtime.installFonts({ env });
    assert.ok(done.includes('meslo-400'));
    assert.equal(sha(join(tmp, 'rt/fonts/Apache-2.0.txt')), sha(join(skill, 'fonts/licences/Apache-2.0.txt')));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
