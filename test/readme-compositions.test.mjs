import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildWorld, contrast } from '../plugins/design/skills/ui-direction/scripts/world.mjs';

const dir = join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/readme-studio/compositions');
const { COMPOSITIONS, renderCover } = await import(join(dir, 'compositions.mjs'));
const { NEUTRAL, loadWorld, H, W } = await import(join(dir, 'kit.mjs'));

const seedDir = new URL('../plugins/design/skills/ui-direction/seeds/', import.meta.url).pathname;
const seeds = readdirSync(seedDir).filter((f) => f.endsWith('.json')).sort();
const worlds = [NEUTRAL, ...seeds.map((f) => buildWorld(JSON.parse(readFileSync(join(seedDir, f), 'utf8'))))];
const names = Object.keys(COMPOSITIONS);
const MODES = ['light', 'dark'];
const TITLE = 'Tidepool Almanac';
const LINE = 'Local-first tide tables and a small CLI to read them offline.';

const cover = (composition, world, mode, extra = {}) => renderCover({ composition, world, mode, title: TITLE, line: LINE, ...extra });
const attr = (svg, name) => svg.match(new RegExp(`${name}="([^"]*)"`, 'u'))?.[1];

// A small well-formedness check: balanced tags, quoted attributes, escaped text.
function assertWellFormed(svg) {
  const body = svg.replace(/<!--[\s\S]*?-->/gu, '');
  const stack = [];
  let last = 0;
  for (const m of body.matchAll(/<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/gu)) {
    const text = body.slice(last, m.index);
    assert.ok(!text.includes('<'), `stray < before ${m[2]}`);
    assert.ok(!/&(?!(amp|lt|gt|quot|apos);)/u.test(text), 'unescaped &');
    last = m.index + m[0].length;
    if (m[1]) assert.equal(stack.pop(), m[2], `closing ${m[2]}`);
    else if (!m[4]) stack.push(m[2]);
  }
  assert.deepEqual(stack, [], 'unclosed tags');
  assert.ok(!body.slice(last).includes('<'));
}

test('the neutral palette clears the contrast floors the compositions rely on', () => {
  for (const mode of MODES) {
    const c = NEUTRAL.color[mode];
    assert.ok(contrast(c.ink, c.canvas) >= 7, `${mode} ink on canvas`);
    for (const ground of ['canvas', 'surface', 'sunken']) assert.ok(contrast(c['ink-2'], c[ground]) >= 4.5, `${mode} ink-2 on ${ground}`);
    assert.ok(contrast(c['on-accent'], c.accent) >= 4.5, `${mode} on-accent on accent`);
    assert.ok(contrast(c.ink, c['accent-wash']) >= 7, `${mode} ink on accent-wash`);
  }
});

for (const world of worlds) {
  for (const composition of names) {
    test(`${composition} on ${world.id}: valid SVG with outlined type, in both modes`, () => {
      for (const mode of MODES) {
        const { svg, meta } = cover(composition, world, mode);
        assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1600 800"/u);
        assertWellFormed(svg);
        assert.ok(svg.includes(`<title id="t">${TITLE}</title>`), 'title carries the exact wording');
        assert.ok((svg.match(/<g data-role="title"[^>]*><path d="M[^"]{200,}"/u)), 'the title is path geometry');
        for (const banned of [/<text[\s>]/u, /font-family/u, /<script/u, /foreignObject/u, /<image/u, /\bhref=/u, /url\(\s*['"]?https?:/u, /@import/u, /\son[a-z]+=/u, /\/Users\//u, /\/private\//u, /NaN|Infinity|undefined/u]) {
          assert.ok(!banned.test(svg), `${composition}/${mode} must not match ${banned}`);
        }
        assert.ok(meta.bytes < 140 * 1024, `${composition} stays small (${meta.bytes} bytes)`);
        assert.equal(meta.lineOverflow, false, 'the one line fits');
      }
    });

    test(`${composition} on ${world.id}: title contrast is at least 4.5 on every ground, and every colour comes from the world`, () => {
      for (const mode of MODES) {
        const { svg } = cover(composition, world, mode);
        const group = svg.match(/<g data-role="title" fill="(#[0-9a-f]{6})" data-grounds="([^"]+)"/u);
        assert.ok(group, 'title group');
        const palette = world.color[mode];
        assert.equal(group[1], palette.ink, 'title uses the world ink');
        for (const ground of group[2].split(' ')) assert.ok(contrast(group[1], ground) >= 4.5, `${mode} title on ${ground}`);
        const allowed = new Set(Object.values(palette));
        const used = new Set(svg.match(/#[0-9a-f]{6}\b/giu)?.map((c) => c.toLowerCase()));
        assert.deepEqual([...used].filter((c) => !allowed.has(c)), [], `${mode} colours outside the world`);
        // the one line sits on canvas, surface or sunken, all of which ink-2 clears in a built world
        for (const ground of ['canvas', 'surface', 'sunken']) assert.ok(contrast(palette['ink-2'], palette[ground]) >= 4.5);
      }
    });

    test(`${composition} on ${world.id}: type stays inside the cover`, () => {
      for (const mode of MODES) {
        const { svg } = cover(composition, world, mode);
        for (const m of svg.matchAll(/<path d="([^"]+)" [^>]*data-role="line"|<g data-role="title"[^>]*><path d="([^"]+)"/gu)) {
          const nums = (m[1] ?? m[2]).match(/-?\d+(?:\.\d+)?/gu).map(Number);
          const xs = nums.filter((_, i) => i % 2 === 0);
          const ys = nums.filter((_, i) => i % 2 === 1);
          assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= W, `x within ${W}`);
          assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= H, `y within ${H}`);
        }
      }
    });

    test(`${composition} on ${world.id}: light and dark differ when the world has two palettes`, () => {
      const light = cover(composition, world, 'light').svg;
      const dark = cover(composition, world, 'dark').svg;
      if (JSON.stringify(world.color.light) === JSON.stringify(world.color.dark)) {
        assert.equal(light.replace('data-mode="light"', ''), dark.replace('data-mode="dark"', ''), 'a single-theme world renders the same art in both files');
      } else {
        assert.notEqual(light, dark);
        assert.notEqual(attr(light, 'fill'), attr(dark, 'fill'), 'the field colour changes');
      }
    });
  }
}

test('the poster title is at least a fifth of the cover height for each world', () => {
  for (const world of worlds) for (const mode of MODES) assert.ok(cover('poster', world, mode).meta.titleSize >= H / 5, `${world.id} ${mode}`);
});

test('the compositions differ in structure, not only in colour', () => {
  const shapes = names.map((n) => {
    const { svg } = cover(n, NEUTRAL, 'light');
    return { n, circles: (svg.match(/<circle/gu) ?? []).length, rects: (svg.match(/<rect/gu) ?? []).length, clip: svg.includes('<clipPath'), paths: (svg.match(/<path/gu) ?? []).length };
  }).filter((s) => s.n !== 'animated');
  const keys = new Set(shapes.map((s) => JSON.stringify([s.circles, s.rects, s.clip, s.paths])));
  assert.equal(keys.size, shapes.length);
});

test('the procedural cover says what it is, and is the only one that does', () => {
  for (const world of worlds) {
    const { svg } = cover('procedural', world, 'light');
    assert.match(svg, / data-procedural="true" data-seed="\d+"/u);
    assert.match(svg, /data-role="procedural-field"/u);
    assert.match(svg, /data-role="procedural-label"/u);
    assert.match(svg, /<desc id="d">[^<]*Procedural background: generated contour field, seed \d+\./u);
    for (const other of names.filter((n) => n !== 'procedural')) assert.ok(!/procedural/iu.test(cover(other, world, 'light').svg), other);
  }
  const a = cover('procedural', NEUTRAL, 'light', { seed: 7 }).svg;
  assert.equal(a, cover('procedural', NEUTRAL, 'light', { seed: 7 }).svg, 'a seed fixes the field');
  assert.notEqual(a, cover('procedural', NEUTRAL, 'light', { seed: 8 }).svg);
});

test('the animated cover loops in whole turns, never flashes, and carries a reduced-motion rule', () => {
  for (const world of worlds) {
    for (const mode of MODES) {
      const { svg, meta } = cover('animated', world, mode);
      const css = svg.match(/<style>([\s\S]*?)<\/style>/u)[1];
      assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[^}]*animation:none/u);
      const rules = [...css.matchAll(/\.([\w-]+)\{animation:([\w-]+) (\d+)s linear infinite\}/gu)];
      assert.equal(rules.length, 4);
      for (const [, , name, seconds] of rules) {
        assert.ok(Number(seconds) >= 12, 'slow enough to read as drift');
        const turn = css.match(new RegExp(`@keyframes ${name}\\{to\\{transform:rotate\\((-?\\d+)deg\\)\\}\\}`, 'u'));
        assert.ok(turn, `${name} keyframes`);
        assert.equal(Math.abs(Number(turn[1])) % 360, 0, `${name} ends on a whole turn, so the loop has no seam`);
        assert.ok(Math.abs(Number(turn[1])) / Number(seconds) <= 60, `${name} turns at most 60 degrees a second`);
      }
      assert.ok(!/opacity|visibility|display|filter|stroke-dashoffset/u.test(css), 'only transforms move');
      assert.ok(meta.bytes < 100 * 1024, `${meta.bytes} bytes against a 2.5 MiB GIF budget`);
      const still = cover('object', world, mode).svg;
      const stripped = svg.replace(/<style>[\s\S]*?<\/style>\n/u, '').replace('data-composition="animated"', 'data-composition="object"').replace(/Generated by readme-studio compositions \(animated\)/u, 'Generated by readme-studio compositions (object)');
      assert.equal(stripped, still, 'with the style block removed, the frame is the still');
    }
  }
});

test('non-Latin titles take Pretendard glyphs, and a missing glyph or a control character is refused', () => {
  const { svg } = renderCover({ composition: 'poster', mode: 'light', world: NEUTRAL, title: '연구 노트 Research Notes', line: '측정값과 메모를 한곳에 모으는 작은 도구.' });
  assertWellFormed(svg);
  assert.ok(!/<text[\s>]/u.test(svg));
  assert.match(svg, /lit-pptx\/fonts\/pretendard\/Pretendard-Bold\.otf/u);
  assert.throws(() => renderCover({ composition: 'poster', mode: 'light', title: 'Tide \u{1F30A}', line: '' }), /FONT_GLYPH_MISSING/u);
  assert.throws(() => renderCover({ composition: 'poster', mode: 'light', title: 'Tide\u0007', line: '' }), /INVALID_TEXT_RUN/u);
  assert.throws(() => renderCover({ composition: 'nope', mode: 'light', title: 'Tide' }), /UNKNOWN_COMPOSITION/u);
});

test('loadWorld reads a built style file and refuses a seed', () => {
  assert.throws(() => loadWorld(join(seedDir, seeds[0])), /WORLD_SCHEMA/u);
  const tmp = mkdtempSync(join(tmpdir(), 'readme-world-'));
  try {
    const file = join(tmp, 'style.json');
    writeFileSync(file, JSON.stringify(worlds[1]));
    assert.equal(loadWorld(file).id, worlds[1].id);
    const broken = structuredClone(worlds[1]);
    delete broken.color.dark['accent-wash'];
    writeFileSync(file, JSON.stringify(broken));
    assert.throws(() => loadWorld(file), /color\.dark lacks accent-wash/u);
    assert.equal(loadWorld(), NEUTRAL);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('the CLI writes light and dark files for every composition and never overwrites', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'readme-cover-'));
  try {
    const args = [join(dir, 'compose-cover.mjs'), '--composition', 'all', '--title', TITLE, '--line', LINE, '--out-dir', tmp, '--name', 'demo'];
    const first = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.equal(first.status, 0, first.stderr);
    assert.deepEqual(readdirSync(tmp).sort(), names.flatMap((n) => MODES.map((m) => `demo-${n}-${m}.svg`)).sort());
    const again = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.notEqual(again.status, 0, 'a second run into the same names fails');
    assert.match(again.stderr, /EEXIST/u);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
