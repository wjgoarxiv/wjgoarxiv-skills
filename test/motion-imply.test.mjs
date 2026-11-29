// lit-typographic-motion treatments imply their subject: a motif is named, and copy does not caption its shot or repeat the request.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const engine = join(root, 'plugins/video-covers/skills/lit-typographic-motion/engine');
const { validateTreatment, checkImply } = await import(join(engine, 'node/treatment.mjs'));
const base = JSON.parse(readFileSync(join(root, 'test/fixtures/stage-treatment.json'), 'utf8'));
const valid = (t) => validateTreatment(t, { examples: [] });

const mood = (over = {}) => ({
  genre: 'brand-mood',
  request: '새벽 산꼭대기 전망대에서 디제이 둘이 해 뜨는 걸 보며 음악을 트는 영상. 차분하게.',
  motif: { image: '바람에 천천히 흔들리는 헤드폰 줄 하나', why: 'the set is heard before it is seen' },
  copy: { source: 'invented', lines: ['아직 아무도 깨지 않았다', '소리가 먼저 올라간다'] },
  beats: [
    { onScreen: '어둠 속 헤드폰 줄이 바람에 흔들린다', lines: [0] },
    { onScreen: '줄 끝에 첫 빛이 닿는다', lines: [1] },
  ],
  world: { labels: ['바람', '첫 빛'] },
  ...over,
});

test('every treatment names a motif', () => {
  const { motif, ...none } = base;
  assert.throws(() => valid(none), /motif/u);
  assert.throws(() => valid({ ...base, motif: { image: '', why: 'x y z' } }), /motif\.image/u);
  assert.equal(valid(base).motif.image, base.motif.image);
});

test('a mood film passes when its copy neither captions its shot nor repeats the request', () => {
  assert.doesNotThrow(() => checkImply(mood()));
});

test('a copy line that names what its shot shows is refused', () => {
  const t = mood({ copy: { source: 'invented', lines: ['헤드폰 줄이 흔들린다', '소리가 먼저 올라간다'] } });
  assert.throws(() => checkImply(t), /copy\.lines\[0\].*(헤드폰|흔들)/u);
});

test('invented copy and world labels may not repeat a word of the request', () => {
  assert.throws(() => checkImply(mood({ copy: { source: 'invented', lines: ['디제이 둘', '소리가 먼저 올라간다'] } })), /copy\.lines\[0\].*디제이/u);
  assert.throws(() => checkImply(mood({ world: { labels: ['전망대'] } })), /world\.labels\[0\].*전망대/u);
});

test('user copy, quoted words and explainer films are left to their own rules', () => {
  assert.doesNotThrow(() => checkImply(mood({ request: '"디제이 둘" 이라는 문구로 만든 영상', copy: { source: 'invented', lines: ['디제이 둘', '소리가 먼저 올라간다'] } })));
  assert.doesNotThrow(() => checkImply(mood({ copy: { source: 'user', lines: ['디제이 둘이 해 뜨는 걸 보며'] } })));
  assert.doesNotThrow(() => checkImply(mood({ genre: 'explainer', copy: { source: 'invented', lines: ['헤드폰 줄이 흔들린다', '소리가 먼저 올라간다'] } })));
});
