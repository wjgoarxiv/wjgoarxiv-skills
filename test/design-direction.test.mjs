import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateStyle, tokensCss, kitStyles, lockRecord } from '../plugins/design/skills/frontend-ui-ux/scripts/design-lock.mjs';
import { buildWorld, contrastTable, contrast } from '../plugins/design/skills/ui-direction/scripts/world.mjs';
import { contractIssues, tooSimilar, DISPLAY_VH_FLOOR } from '../plugins/design/skills/ui-direction/scripts/check-contract.mjs';
import { imageSize, imageryIssues } from '../plugins/design/skills/ui-direction/scripts/check-imagery.mjs';
import { decodePng, groundContrast } from '../plugins/design/skills/design-critique/scripts/sample-contrast.mjs';
import { deflateSync } from 'node:zlib';
import { effectIssues } from '../plugins/design/skills/ui-direction/scripts/check-effects.mjs';
import { decide, MAX_NOTES } from '../plugins/design/skills/design-critique/scripts/score.mjs';

const root = new URL('..', import.meta.url).pathname;
const seedDir = join(root, 'plugins/design/skills/ui-direction/seeds');
const seeds = readdirSync(seedDir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(seedDir, f), 'utf8')));

test('ui-direction ships at least three seeds, each a different world', () => {
  assert.ok(seeds.length >= 3);
  assert.equal(new Set(seeds.map((s) => s.id)).size, seeds.length);
  assert.ok(new Set(seeds.map((s) => s.axes.imagery)).size >= 3, 'seeds differ in image source');
});

for (const seed of seeds) {
  test(`world ${seed.id}: the built style is one design-lock accepts and can turn into tokens`, () => {
    const style = buildWorld(seed);
    assert.deepEqual(validateStyle(style), []);
    assert.ok(!kitStyles().some((kit) => kit.id === style.id), 'a world never reuses a kit style id');
    const css = tokensCss(style, []);
    assert.match(css, new RegExp(`--ui-lock: "${seed.id}"`));
    assert.ok(!css.includes('undefined') && !css.includes('NaN'), 'no token is left unset');
  });

  test(`world ${seed.id}: every text pair clears 4.5 in both themes`, () => {
    const misses = contrastTable(buildWorld(seed)).filter((row) => row.ratio < 4.5);
    assert.deepEqual(misses.map((row) => `${row.theme} ${row.text} on ${row.ground} ${row.ratio.toFixed(2)}`), []);
  });

  test(`world ${seed.id}: display type is allowed past the kit's 96 px ceiling`, () => {
    const style = buildWorld(seed);
    assert.ok(style.type.display_px.max > 96);
    assert.ok(style.type.moment_px.max > style.type.display_px.max);
  });
}

test('a seed whose paper and ink are too close is refused', () => {
  assert.throws(() => buildWorld({ ...seeds[0], id: 'too-close', paper: '#777777', ink: '#888888' }), /contrast of 7/u);
});

test('a dark, saturated world stays readable', () => {
  const style = buildWorld({ ...seeds[0], id: 'night-test', paper: '#0b0b12', ink: '#f4f1ea', accent: '#ff3d2e', accent2: '#3d5bff' });
  assert.deepEqual(validateStyle(style), []);
  assert.deepEqual(contrastTable(style).filter((row) => row.ratio < 4.5), []);
  assert.ok(contrast(style.color.dark.canvas, style.color.dark.ink) >= 7);
});

test('a dark world is dark with no theme switch: its paper is the canvas in both themes', () => {
  const dark = buildWorld(seeds.find((seed) => seed.id === 'signal'));
  assert.equal(dark.color.light.canvas, '#0c0d10');
  assert.deepEqual(dark.color.dark, dark.color.light);
  const light = buildWorld(seeds.find((seed) => seed.id === 'workbench'));
  assert.equal(light.color.light.canvas, '#efe9dc');
  assert.notEqual(light.color.dark.canvas, light.color.light.canvas);
});

const CONTRACT = `mode: persuade
rut: a centred headline over a soft gradient with three feature cards
subject: one brass instrument valve, photographed close
imagery: macro photograph
colour: muted, earthy
light: one low window light from the left, long soft shadow
display_vh: 28
style: editorial, large type
interaction: scroll-driven reveal of the valve cutaway

## THESIS
A repair shop for brass instruments shows one part so closely that it reads as architecture.

## OWN-WORLD
Workbench felt, engraved serial plates, repair tags tied with string, the green of old lacquer.

## STORY
The page opens on the valve, pulls back to the whole horn, then to the bench and the people.

## FIRST VIEWPORT
The valve fills two thirds of the frame and cuts across the wordmark; body copy sits small at the foot.

## IMAGE PLAN
Valve close up first, the whole horn second, the bench third; the price list is type only.

## FORM
One column that breaks only for the cutaway; captions hang in the margin like repair tags.

## FINISH
Selection, focus and scrollbar take the lacquer green; the one moving thing is the cutaway.
`;

test('a complete direction contract passes, and each missing part is named', () => {
  assert.deepEqual(contractIssues(CONTRACT), []);
  assert.ok(contractIssues(CONTRACT.replace(/^rut:.*$/mu, 'rut:')).some((issue) => issue.startsWith('rut:')));
  assert.ok(contractIssues(CONTRACT.replace('## STORY', '## PLOT')).some((issue) => issue.includes('STORY')));
  assert.ok(contractIssues(CONTRACT.replace('display_vh: 28', `display_vh: ${DISPLAY_VH_FLOOR - 1}`)).some((issue) => issue.startsWith('display_vh:')));
  assert.ok(contractIssues(CONTRACT.replace('imagery: macro photograph', 'imagery: none')).some((issue) => issue.startsWith('imagery:')));
  assert.ok(contractIssues(CONTRACT.replace('## IMAGE PLAN', '## PICTURES')).some((issue) => issue.includes('IMAGE PLAN')));
  assert.deepEqual(contractIssues(CONTRACT.replace('mode: persuade', 'mode: operate').replace('display_vh: 28', 'display_vh: 6')), [], 'a work surface may stay small');
});

test('candidates that differ on fewer than two axes are reported', () => {
  const twin = CONTRACT.replace('colour: muted, earthy', 'colour: dark, gradient');
  const other = twin.replace('imagery: macro photograph', 'imagery: drawn illustration');
  assert.deepEqual(tooSimilar([CONTRACT, twin]), [[0, 1]]);
  assert.deepEqual(tooSimilar([CONTRACT, other]), []);
});

const note = { id: 1, text: 'the valve does not cut the wordmark', evidence: { contract: 'FIRST VIEWPORT', runtime: '1440 still, top 40%', correction: 'raise the image 96 px' } };
const round = (extra) => ({ round: 1, verdict: 'fix', notes: [note], rejected: [], ...extra });

test('a critique round is accepted only when the blind pair prefers the new render', () => {
  assert.equal(decide(round({})).stop, false);
  assert.equal(decide(round({ round: 2, pair: { previous: 'a', better: 'b' } })).accepted, true);
  const lost = decide(round({ round: 2, pair: { previous: 'a', better: 'a' } }));
  assert.equal(lost.accepted, false);
  assert.equal(lost.stop, true);
  assert.equal(decide(round({ round: 2, pair: { previous: 'b', better: 'same' } })).accepted, false);
});

test('a round file with weak evidence, too many notes or a noted ship verdict is invalid', () => {
  assert.equal(decide(round({ notes: [{ ...note, evidence: { contract: 'x', runtime: '', correction: 'y' } }] })).valid, false);
  assert.equal(decide(round({ notes: Array.from({ length: MAX_NOTES + 1 }, () => note) })).valid, false);
  assert.equal(decide(round({ verdict: 'ship' })).valid, false);
  assert.equal(decide(round({ verdict: 'ship', notes: [] })).stop, true);
  assert.equal(decide(round({ round: 2 })).valid, false, 'round 2 needs its pair');
  assert.equal(decide(round({ verdict: 'recapture', notes: [] })).stop, false);
});

test('an image must carry twice the width it is shown at, and its matte must match it', () => {
  const cover = imageSize(readFileSync(join(root, 'docs/assets/diagrams/big-picture.en.dark.png')));
  assert.ok(cover.width > 0 && cover.height > 0);
  assert.ok(imageSize(readFileSync(join(root, 'docs/assets/cover/poster-dark.webp'))).width > 0);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0x02, 0xd0, 0x05, 0x00, 3, 1, 0x11, 0]);
  assert.deepEqual(imageSize(jpeg), { width: 1280, height: 720 });
  assert.throws(() => imageSize(Buffer.from('plain text')), /PNG, JPEG or WebP/u);
  assert.match(imageryIssues({ width: 1280, height: 720 }, 1440)[0], /needs 2880 px/u);
  assert.deepEqual(imageryIssues({ width: 2880, height: 1620 }, 1440, { width: 2880, height: 1620 }), []);
  assert.match(imageryIssues({ width: 2880, height: 1620 }, 1440, { width: 1280, height: 720 })[0], /matte/u);
});

test('text contrast is measured on the pixels under the text, leaving the text itself out', () => {
  const width = 20; const height = 10;
  const rows = [];
  for (let y = 0; y < height; y += 1) {
    const row = [y % 2 ? 2 : 0];
    for (let x = 0; x < width; x += 1) {
      const pixel = x < 10 ? [10, 12, 10] : x < 14 ? [240, 234, 220] : [150, 220, 160];
      const stored = y % 2 && y ? pixel.map(() => 0) : pixel;
      row.push(...stored);
    }
    rows.push(Buffer.from(row));
  }
  const chunk = (type, body) => { const head = Buffer.alloc(8); head.writeUInt32BE(body.length, 0); head.write(type, 4, 'latin1'); return Buffer.concat([head, body, Buffer.alloc(4)]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = decodePng(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]));
  assert.deepEqual([png.width, png.height, png.data[9 * width * 3 + 19 * 3 + 1]], [20, 10, 220]);
  const dark = groundContrast(png, { x: 0, y: 0, w: 14, h: 10 }, '#f0eadc');
  assert.ok(dark.worst > 12 && dark.pixels === 100, 'bone ink on the dark ground, ink pixels left out');
  assert.ok(groundContrast(png, { x: 10, y: 0, w: 10, h: 10 }, '#f0eadc').worst < 1.6, 'bone ink on the bright green fails');
  assert.throws(() => groundContrast(png, { x: 10, y: 0, w: 4, h: 10 }, '#f0eadc'), /no ground pixels/u);
});

test('a seed may set Hangul display leading apart from Latin', () => {
  const style = buildWorld({ ...seeds[0], id: 'hangul-test', display_leading: 0.9, display_leading_korean: 1.12 });
  assert.equal(style.type.leading.display_latin, 0.9);
  assert.equal(style.type.leading.display_korean, 1.12);
  assert.deepEqual(validateStyle(style), []);
});

test('an effect is on only when the world declares it and the mode allows it', () => {
  const seed = seeds.find((s) => s.id === 'signal');
  assert.throws(() => buildWorld({ ...seed, id: 'fx-a', effects: ['sparkle'] }), /not one of/u);
  assert.throws(() => buildWorld({ ...seed, id: 'fx-b', mode: 'operate', effects: ['grain'] }), /not allowed on a operate page/u);
  assert.throws(() => buildWorld({ ...seed, id: 'fx-c', mode: 'persuade', effects: ['shader'] }), /not allowed/u);
  const world = buildWorld({ ...seed, id: 'fx-d', mode: 'persuade', effects: ['grain', 'pointer'] });
  const page = '<html lang="en" data-fx="grain pointer"><div class="fx-grain" data-fx-pointer></div></html>';
  assert.deepEqual(effectIssues(world, page), []);
  assert.ok(effectIssues(world, page, '.card { backdrop-filter: blur(12px); }').some((issue) => issue.includes('uses glass')));
  assert.ok(effectIssues(world, page.replace('grain pointer', 'grain pointer depth')).some((issue) => issue.includes('lists "depth"')));
  assert.ok(effectIssues(world, page.replace(' data-fx-pointer', '')).some((issue) => issue.includes('declares pointer')));
  assert.ok(effectIssues(world, page + '<i data-fx-pointer></i>').some((issue) => issue.includes('has one')));
  const css = readFileSync(join(root, 'plugins/design/skills/ui-direction/finish/effects.css'), 'utf8');
  const rules = css.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/@[^{]+\{/gu, '').match(/[^{}]+\{/gu).map((r) => r.trim());
  assert.ok(rules.every((rule) => rule.includes(':root[data-fx~=')), 'every rule in the finish layer waits for its effect to be listed');
});

test('the lock records the display leading so the probe can accept poster type in the moment', () => {
  const style = buildWorld({ ...seeds[0], id: 'leading-test', display_leading: 0.88 });
  assert.equal(lockRecord(style, 'landing').type.moment_leading, 0.88);
  const probe = readFileSync(join(root, 'plugins/design/skills/frontend-ui-ux/scripts/interface-probe.mjs'), 'utf8');
  const page = readFileSync(join(root, 'plugins/design/skills/frontend-ui-ux/scripts/interface-probe-page.mjs'), 'utf8');
  assert.match(probe, /momentLeading: lock\?\.type\?\.moment_leading \?\? null/u);
  assert.match(page, /options\.momentLeading && el\.closest\("\[data-ui-moment\]"\)/u);
});
