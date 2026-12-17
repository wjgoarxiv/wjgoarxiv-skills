import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const skill = join(root, 'plugins/video-covers/skills/lit-typographic-motion');
const recipesDir = join(skill, 'stage-recipes');
const { scanStage, STAGE_FAMILIES } = await import(join(skill, 'engine/node/stage-serve.mjs'));
const { validateTreatment, FORMATS } = await import(join(skill, 'engine/node/treatment.mjs'));
const { compile, lintStage, readPage } = await import(join(skill, 'engine/node/stage-lint.mjs'));

const recipes = readdirSync(recipesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const read = (name, file) => readFileSync(join(recipesDir, name, file), 'utf8');
const lint = (name) => lintStage(readPage(join(recipesDir, name, 'index.html')).text);
const status = (result, rule) => result.findings.filter((f) => f.rule === rule).map((f) => f.status);

test('the five recipes ship, each with a page, a treatment and a recipe note', () => {
  assert.deepEqual(recipes, ['cut-paper', 'depth-field', 'line-write', 'pixel-handoff', 'type-in-scene']);
  for (const name of recipes) {
    const note = read(name, 'recipe.md');
    assert.ok(note.trim().split('\n').length <= 30, `${name}/recipe.md stays a few lines`);
    assert.match(note, /Change first/u, `${name}/recipe.md says what to change first`);
  }
});

for (const name of recipes) {
  test(`${name}: the treatment validates and the page passes the stage contract scan`, () => {
    const treatment = validateTreatment(JSON.parse(read(name, 'treatment.json')), { examples: [] });
    const page = read(name, 'index.html');
    const dir = mkdtempSync(join(tmpdir(), 'stage-recipe-'));
    try {
      cpSync(join(recipesDir, name, 'index.html'), join(dir, 'index.html'));
      const scan = scanStage(dir);
      assert.deepEqual(scan.warnings, [], 'no stage warning');
      assert.equal(scan.rasters.length, 0, 'a recipe draws everything itself');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    const [width, height] = FORMATS[treatment.format];
    assert.match(page, new RegExp(`define\\(\\{ width: ${width}, height: ${height}, fps: ${treatment.fps}, duration: ${treatment.durationSec},`, 'u'), 'define() matches the treatment');
    for (const route of ['/lit/fonts.css', '/lit/style.css', '/lit/style.js', '/lit/stage-kit.js']) assert.ok(page.includes(`"${route}"`), `loads ${route}`);
    const copy = /const COPY = (\[[^\]]*\]);/u.exec(page);
    assert.ok(copy, 'one COPY array');
    assert.deepEqual(JSON.parse(copy[1]), treatment.copy.lines, 'COPY holds the treatment\'s lines verbatim');
  });

  test(`${name}: the page draws from the clock only and uses the product's fonts`, () => {
    const page = read(name, 'index.html');
    assert.doesNotMatch(page, /Math\.random|Date\.now|new Date|performance\.now|requestAnimationFrame|setTimeout|setInterval/u);
    for (const m of page.matchAll(/font-family:\s*([^;}]+)/gu)) {
      const families = m[1].split(',').map((f) => f.trim().replace(/["']/gu, ''));
      assert.ok(families.every((f) => STAGE_FAMILIES.includes(f) || /^(?:var\(|sans-serif|serif|monospace)/u.test(f)), `font-family ${m[1]}`);
    }
  });

  test(`${name}: stage-lint reads the page and finds none of the three faults`, () => {
    const result = lint(name);
    assert.equal(result.readable, true);
    assert.deepEqual(result.findings.filter((f) => f.status === 'fault' || f.status === 'check'), []);
  });
}

test('each recipe shows its own language to the lint: eased stagger, a fade that adds to 1, blur from the depth kit, a hand-off driven by t', () => {
  assert.deepEqual(status(lint('pixel-handoff'), 'handoff'), ['ok']);
  assert.match(lint('pixel-handoff').findings.find((f) => f.rule === 'handoff').detail, /blockCut p from at\(t, 3\.4, 1\.2, ease\.inOutSine\)/u);
  assert.deepEqual(status(lint('line-write'), 'stagger'), ['ok']);
  assert.match(lint('line-write').findings[0].detail, /steps 0\.11 to 0\.39 s/u);
  assert.deepEqual(status(lint('cut-paper'), 'crossfade'), ['ok']);
  assert.match(lint('cut-paper').findings.find((f) => f.rule === 'crossfade').detail, /add to 1 at the midpoint/u);
  assert.deepEqual(status(lint('depth-field'), 'blur'), ['ok']);
});

// The three faults first films share, seeded into small pages.
const page = (script) => `<!doctype html><html><body><script>${script}</script></body></html>`;
const FIXTURES = {
  'identical stagger steps across six elements': {
    rule: 'stagger',
    source: page('const DELAYS = [0, 0.1, 0.2, 0.3, 0.4, 0.5];\nitems.forEach((el, i) => drawPath(el, at(t, DELAYS[i], 0.8, ease.outCubic)));'),
    detail: /6 elements at identical steps of 0\.1 s/u,
  },
  'a cross-fade whose opacities add to 1.75 at the midpoint': {
    rule: 'crossfade',
    source: page('const p = at(t, 3, 2, ease.inOutSine);\nday.style.opacity = ease.outCubic(1 - p);\nnight.style.opacity = ease.outCubic(p);'),
    detail: /add to 1\.75 at the midpoint/u,
  },
  'one blur value on every layer': {
    rule: 'blur',
    source: page('const LAYERS = [far, mid, near];\nLAYERS.forEach((layer) => {\n  layer.style.filter = "blur(4px)";\n});'),
    detail: /one blur value \(4px\) on 2 layers/u,
  },
};
for (const [name, { rule, source, detail }] of Object.entries(FIXTURES)) {
  test(`stage-lint reports a seeded defect: ${name}`, () => {
    const result = lintStage(source);
    const found = result.findings.find((f) => f.rule === rule && f.status === 'fault');
    assert.ok(found, JSON.stringify(result.findings));
    assert.match(found.detail, detail);
    assert.ok(found.line >= 1);
  });
}

test('stage-lint reports a blur on a selector list, and a stagger() call with a literal count', () => {
  const css = lintStage('<style>.far, .mid, .near { filter: blur(3px); }</style><script>1</script>');
  assert.equal(css.findings.find((f) => f.rule === 'blur').status, 'fault');
  const kit = lintStage(page('const d = stagger(i, 0.06, { count: 6 });'));
  assert.equal(kit.findings.find((f) => f.rule === 'stagger').status, 'fault');
});

test('the same three things done properly are not reported', () => {
  const result = lintStage(page([
    'const DELAYS = [0, 0.08, 0.27, 0.61, 0.8, 0.88];',
    'const p = at(t, 3, 2, ease.inOutSine);',
    'day.style.opacity = String(1 - p);',
    'night.style.opacity = String(p);',
    'layers.forEach((l, i) => { l.style.filter = `blur(${i * 2}px)`; });',
  ].join('\n')));
  assert.deepEqual(result.findings.map((f) => f.status), ['ok', 'ok', 'ok']);
});

test('a page written another way is "not readable", never a fault', () => {
  const external = lintStage('<!doctype html><script src="/lit/stage-kit.js"></script><script src="main.js"></script>');
  assert.equal(external.readable, false);
  assert.deepEqual(external.findings.map((f) => f.status), ['not readable']);
  const other = lintStage(page('el.style.opacity = Math.random();\nel2.style.opacity = pick(t);'));
  assert.ok(other.findings.every((f) => f.status === 'not readable'));
});

test('the expression reader evaluates the kit\'s eases and refuses anything outside its whitelist', () => {
  assert.equal(compile('1 - p').run({ p: 0.25 }), 0.75);
  assert.ok(Math.abs(compile('ease.outCubic(p)').run({ p: 0.5 }) - 0.875) < 1e-9);
  assert.equal(compile('String(Math.min(1, p * 2))').run({ p: 0.4 }), 0.8);
  assert.equal(compile('process.exit(1)'), null);
  assert.equal(compile('require("fs")'), null);
});
