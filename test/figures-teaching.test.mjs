// lit-schematic's small figures for slides: the teaching mode, two scene starters, deck colours, the drawing without its page.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { inflateSync } from 'node:zlib';

const skill = resolve('plugins/figures/skills/lit-schematic');
const lib = (name) => import(join(skill, 'scripts/lib', name));
const { check } = await lib('qa-core.mjs');
const { createFigure } = await lib('figure.mjs');
const { createIsoView } = await lib('iso.mjs');
const { readTokens } = await lib('tokens.mjs');
const { findChrome, withoutPage } = await import(join(skill, 'scripts/render.mjs'));

const work = mkdtempSync(join(tmpdir(), 'teaching-'));
after(() => rmSync(work, { recursive: true, force: true }));
const env = { ...process.env, LITCLAUDE_MARK: 'off' };
const build = (name, dir, ...more) => {
  const done = spawnSync(process.execPath, [join(skill, 'examples', name, 'build.mjs'), join(work, dir), ...more], { encoding: 'utf8', env });
  assert.equal(done.status, 0, done.stderr);
  assert.equal(done.stderr, '', name);
  return readFileSync(join(work, dir, `${name}.svg`), 'utf8');
};
const NAMES = ['teaching-sand-filter', 'scene-reservoir', 'scene-offshore'];
const TOKENS = {
  color: { ground: '#fdf6e3', ink: '#102a43', muted: '#627d98', line: '#bcccdc', accent: '#c4572a', accent2: '#1f7a8c' },
  font: { body: 'Pretendard' },
};
const tokenFile = join(work, 'deck-tokens.json');
writeFileSync(tokenFile, JSON.stringify(TOKENS));
const run = (script, ...args) => spawnSync(process.execPath, [join(skill, 'scripts', script), ...args], { encoding: 'utf8', env });

const boxes = (count, mode = 'teaching') => {
  const v = createIsoView();
  for (let i = 0; i < count; i++) v.box({ name: `part ${i}`, plan: { x: i * 20, y: 0, w: 10, d: 10 }, z: 0, h: 10 });
  const fig = createFigure({ width: 160, height: 80, mode, title: 'Boxes' });
  fig.panel(null, [0, 0, 160, 80]).iso(v);
  return check(fig.render()).findings.map((f) => f.code);
};

test('the teaching figure and both scenes pass QA without a build warning', () => {
  for (const name of NAMES) {
    const svg = build(name, 'plain');
    const qa = check(svg);
    assert.equal(qa.verdict, 'PASS', `${name}: ${qa.findings.map((f) => `${f.code} ${f.message}`).join('; ')}`);
    assert.match(svg, /data-schematic-mode="teaching"/u);
    assert.doesNotMatch(svg, /—/u);
  }
});

test('teaching asks for 8 to 25 named parts, and the other modes do not', () => {
  assert.ok(boxes(7).includes('PARTS.TEACHING'));
  assert.ok(!boxes(8).includes('PARTS.TEACHING'));
  assert.ok(!boxes(25).includes('PARTS.TEACHING'));
  assert.ok(boxes(26).includes('PARTS.TEACHING'));
  assert.ok(!boxes(7, 'iso').includes('PARTS.TEACHING'));
});

test('with deck tokens every colour is a token colour or a step from one to ink or ground', () => {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const { ink, ground } = TOKENS.color;
  // distance of a colour from the straight line between two others
  const off = (c, a, b) => {
    const ab = b.map((v, i) => v - a[i]);
    const len2 = ab.reduce((s, v) => s + v * v, 0) || 1;
    const t = Math.min(1, Math.max(0, c.reduce((s, v, i) => s + (v - a[i]) * ab[i], 0) / len2));
    return Math.hypot(...c.map((v, i) => v - a[i] - ab[i] * t));
  };
  for (const name of NAMES) {
    const svg = build(name, 'tokens', '--tokens', tokenFile);
    assert.equal(check(svg).verdict, 'PASS', name);
    const used = new Set(svg.match(/#[0-9a-f]{6}\b/giu));
    assert.ok(used.has(ground) && used.has(ink));
    for (const colour of used) {
      const best = Math.min(...Object.values(TOKENS.color).flatMap((c) => [off(rgb(colour), rgb(c), rgb(ink)), off(rgb(colour), rgb(c), rgb(ground))]));
      assert.ok(best < 2, `${name}: ${colour} is ${best.toFixed(1)} away from the deck's colours`);
    }
    assert.doesNotMatch(svg, /(?:fill|stroke)="(?!none|#)/u);
    assert.deepEqual([...new Set(svg.match(/font-family="[^",]+/gu))], ['font-family="Pretendard']);
  }
});

test('water takes the bluer accent whichever name it has', () => {
  const { color } = TOKENS;
  const swapped = join(work, 'swapped.json');
  writeFileSync(swapped, JSON.stringify({ ...TOKENS, color: { ...color, accent: color.accent2, accent2: color.accent } }));
  assert.equal(build('scene-offshore', 'a', '--tokens', tokenFile), build('scene-offshore', 'b', '--tokens', swapped));
});

test('a token file with a missing or odd colour is refused by name', () => {
  const bad = join(work, 'bad.json');
  writeFileSync(bad, JSON.stringify({ ...TOKENS, color: { ...TOKENS.color, accent: 'teal', line: undefined } }));
  assert.throws(() => readTokens(bad), /color\.line, color\.accent/u);
});

test('the older examples are drawn exactly as before', () => {
  for (const [name, sha] of [
    ['pid-dosing-skid', '5ba8258d3f9ca68f6faee30ce07b708ed637e1f49d021862c3056b299c4c62d6'],
    ['journal-adsorption-rig', '9a2b031056e15971330e5eff99ab42621a87e7655a99fca58036df7dfd341a60'],
    ['iso-heat-exchanger', '7addbc538a43b3d3fa1fa5da3df0c77963e999e0c34945f7272f46e9a0d68e47'],
  ]) assert.equal(createHash('sha256').update(build(name, 'old')).digest('hex'), sha, name);
});

test('each new starter is copied by scaffold.mjs and builds from the copy', () => {
  for (const [kind, name] of [['teaching', NAMES[0]], ['reservoir', NAMES[1]], ['offshore', NAMES[2]]]) {
    const dir = join(work, `copy-${kind}`);
    assert.equal(run('scaffold.mjs', kind, dir).status, 0);
    execFileSync(process.execPath, [join(dir, 'build.mjs'), dir], { stdio: 'pipe', env });
    assert.equal(readFileSync(join(dir, `${name}.svg`), 'utf8'), build(name, 'plain'));
  }
});

test('--transparent writes an SVG without the page and never over the drawing', () => {
  const svg = build(NAMES[0], 'plain');
  const input = join(work, 'plain', `${NAMES[0]}.svg`);
  const out = join(work, 'clear.svg');
  const done = run('render.mjs', '--transparent', input, '--svg', out);
  assert.equal(done.status, 0, done.stderr);
  const clear = readFileSync(out, 'utf8');
  assert.equal(svg.length - clear.length, svg.match(/<rect\b[^>]*>/u)[0].length);
  assert.throws(() => withoutPage(clear), /NO_PAGE/u);
  assert.notEqual(run('render.mjs', input, '--transparent', '--svg', input).status, 0);
  assert.notEqual(run('render.mjs', input, '--svg', out).status, 0);
  assert.equal(readFileSync(input, 'utf8'), svg);
});

// Alpha of the four corners of an 8-bit RGBA PNG.
function corners(file) {
  const png = readFileSync(file);
  const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  assert.equal(png[25], 6, 'the PNG has an alpha channel');
  const parts = [];
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) if (png.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  const raw = inflateSync(Buffer.concat(parts));
  const stride = w * 4;
  let prev = new Uint8Array(stride);
  const rows = [];
  for (let y = 0; y < h; y++) {
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const filter = raw[y * (stride + 1)];
    const row = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const [a, b, c] = [i > 3 ? row[i - 4] : 0, prev[i], i > 3 ? prev[i - 4] : 0];
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      row[i] = line[i] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
    }
    if (y === 0 || y === h - 1) rows.push(row);
    prev = row;
  }
  return rows.flatMap((row) => [row[3], row[stride - 1]]);
}

test('a transparent PNG is clear in its corners, and small label edges raise no false alarm', { skip: !findChrome() && 'no Chrome' }, () => {
  for (const name of NAMES) {
    build(name, 'plain');
    const png = join(work, `${name}.png`);
    const done = run('render.mjs', join(work, 'plain', `${name}.svg`), '--transparent', '--png', png, '--dpi', '150');
    assert.equal(done.status, 0, done.stderr);
    assert.deepEqual(corners(png), [0, 0, 0, 0], name);
  }
});
