import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildWorld } from '../plugins/design/skills/ui-direction/scripts/world.mjs';
import { effectIssues } from '../plugins/design/skills/ui-direction/scripts/check-effects.mjs';

const root = new URL('..', import.meta.url).pathname;
const finish = join(root, 'plugins/design/skills/ui-direction/finish');
const hero = readFileSync(join(finish, 'hero.js'), 'utf8');
const seed = JSON.parse(readFileSync(join(root, 'plugins/design/skills/ui-direction/seeds/signal.json'), 'utf8'));
const world = buildWorld({ ...seed, id: 'hero-test', mode: 'experience', effects: ['shader'] });
const page = '<html lang="en" data-fx="shader"><section><canvas data-fx-hero="sweep"></canvas></section></html>';

test('hero.js waits for the shader effect, the palette and the canvas', () => {
  assert.match(hero, /includes\("shader"\)/u);
  assert.match(hero, /querySelector\("canvas\[data-fx-hero\]"\)/u);
  assert.match(hero, /getPropertyValue\("--c-accent"\)/u);
});

test('hero.js reads its colours from the page tokens and carries no hue of its own', () => {
  for (const name of ['--c-canvas', '--c-accent', '--c-accent-2', '--c-ink']) assert.ok(hero.includes(`"${name}"`), name);
  const code = hero.replace(/\/\/.*$/gmu, '');
  assert.deepEqual(code.match(/#[0-9a-f]{3,8}\b/giu), ['#000'], 'the only hex is the black that resets the colour reader');
  assert.ok(!/\b(rgba?|hsla?|oklch|oklab)\(/iu.test(code), 'no colour function');
  assert.ok(!/vec3\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*\)/u.test(code), 'no literal colour in the shader');
});

test('hero.js caps the pixel ratio, pauses off-screen and when hidden, and honours reduced motion', () => {
  assert.match(hero, /DPR_CAP = 2/u);
  assert.match(hero, /Math\.min\(window\.devicePixelRatio \|\| 1, DPR_CAP\)/u);
  assert.match(hero, /new IntersectionObserver/u);
  assert.match(hero, /visibilitychange/u);
  assert.match(hero, /document\.hidden/u);
  assert.match(hero, /prefers-reduced-motion: reduce/u);
  assert.match(hero, /!still/u, 'the loop does not start under reduced motion');
});

test('hero.js handles a lost and a restored context, and stays hidden without WebGL2', () => {
  assert.match(hero, /webglcontextlost/u);
  assert.match(hero, /webglcontextrestored/u);
  assert.match(hero, /preventDefault\(\)/u);
  assert.match(hero, /getContext\("webgl2"/u);
  assert.match(hero, /if \(!setup\(\)\) return;/u, 'the canvas is never marked ready when setup fails');
});

test('hero.js is deterministic for a given t and exposes the time hook', () => {
  assert.match(hero, /window\.fxHero = \{ frame/u);
  assert.match(hero, /dataset\.fxTime/u);
  assert.ok(!/Math\.random|Date\.now|u_rand/u.test(hero), 'no random or wall-clock input to a frame');
  assert.match(hero, /uniform float u_t/u);
});

test('hero.js stays small and ships three named fields', () => {
  assert.ok(hero.split('\n').length <= 130, 'hero.js grew past its budget');
  assert.match(hero, /FIELDS = \{ sweep: 0, ripple: 1, bands: 2 \}/u);
});

test('the field motion is slow: no time term above 0.4 rad/s in any field', () => {
  const shader = hero.slice(hero.indexOf('const FRAG'), hero.indexOf('const swatch'));
  const rates = [...shader.matchAll(/u_t\s*\*\s*\(?\s*([\d.]+)|\*\s*u_t/gu)].map((m) => Number(m[1])).filter(Number.isFinite);
  const rates2 = [...shader.matchAll(/u_t\s*\*\s*\([\d.]+\s*\+\s*[\d.]+\s*\*\s*f\)/gu)];
  assert.ok(rates.length >= 6 && rates2.length === 1);
  assert.ok(Math.max(...rates) <= 0.4, `fastest clock ${Math.max(...rates)}`);
  assert.match(shader, /u_t \* \(0\.18 \+ 0\.05 \* f\)/u, 'ripple: 0.18 to 0.33 rad/s');
});

test('the hero stylesheet rules wait for the shader effect and fade the canvas in', () => {
  const css = readFileSync(join(finish, 'effects.css'), 'utf8');
  assert.match(css, /:root\[data-fx~="shader"\] canvas\[data-fx-hero\] \{[^}]*opacity: 0/u);
  assert.match(css, /canvas\[data-fx-hero\]\[data-fx-ready\] \{ opacity: 1; \}/u);
  assert.match(css, /prefers-reduced-motion: reduce\) \{\s*:root\[data-fx~="shader"\][^}]*transition: none/u);
});

test('check-effects counts data-fx-hero as the shader effect and reports a second hero', () => {
  assert.deepEqual(effectIssues(world, page), []);
  const bare = effectIssues(buildWorld({ ...seed, id: 'hero-bare', mode: 'experience', effects: ['grain'] }), page.replace('data-fx="shader"', 'data-fx="grain"'));
  assert.ok(bare.some((issue) => issue.includes('uses shader')));
  assert.ok(effectIssues(world, page.replace('<canvas data-fx-hero="sweep"></canvas>', '')).some((issue) => issue.includes('declares shader')));
  const two = effectIssues(world, page + '<canvas class="x" data-fx-hero="bands"></canvas>');
  assert.ok(two.some((issue) => issue.includes('2 hero canvases')));
  assert.ok(!effectIssues(world, page + '<style>canvas[data-fx-hero]{}</style>').some((issue) => issue.includes('hero canvases')), 'a selector is not a canvas');
});

test('a persuade page cannot declare the shader', () => {
  assert.throws(() => buildWorld({ ...seed, id: 'hero-persuade', mode: 'persuade', effects: ['shader'] }), /not allowed/u);
});
