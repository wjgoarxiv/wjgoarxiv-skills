// deck-director: words about making the deck are found, and ordinary Korean slides are left alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const decks = new URL('../plugins/decks/skills/', import.meta.url).pathname;
const { judgeText, sentenceTitle } = await import(join(decks, 'deck-director/scripts/lib/check-rules.mjs'));
const read = (f) => readFileSync(join(decks, f), 'utf8');
const words = { ...JSON.parse(read('deck-director/profiles/maker-words.json')), private: [] };
// Abbreviations are another rule with its own tests; here every one counts as explained.
const profile = { knownAbbreviations: { includes: () => true } };
const look = (texts) => judgeText([{ page: '1', texts }], { profile, words }).findings;

const PLANTED = ['여과기 3D 렌더', '유량 2 L/min (예시 값)', '임의 값으로 계산', 'AI로 만든 그림', 'AI 생성 이미지', '저자 구분: 공동 연구', '본인 작성', '승인본 기준', '최종본 수치', '녹화본 재생',
  '추후 보완', '추후 삽입 예정', '흐름도 그림 자리', '임시 그림', 'FB-12 반영', '슬라이드 12 참고', '농도 30 mg/L (확인 필요)', '[출처 미정]', 'tank_v2.png', '제작 메모: 색 통일', 'Photo to be replaced', 'TBD'];

test('planted maker words are all found', () => {
  assert.ok(PLANTED.length >= 20);
  for (const text of PLANTED) assert.ok(look([text]).some((f) => f.code === 'WORD' && f.level === 'fail'), text);
});

test('words a talk may well be about only warn, and near neighbours are left alone', () => {
  assert.deepEqual(look(['사람이 승인한 값', '수업 녹화 방식', '발표 v2', '초안 수치']).map((f) => f.level), ['warn', 'warn', 'warn', 'warn']);
  for (const text of ['신약 승인 절차', '규정 초안 공유', '설계 문서 v3.2', '시안의 옛 성벽', '이전 연구와의 차이', '배관 설치 자리', '기존 도로망', '값의 분포', '모델의 예측값', '원본 자료의 단위', '물 수지 (단위: mm)', '측정값 미확인 구간', 'Node.js 서버', '확인 필요 사항 세 가지', '환경 변수의 입력', '2.5 m 깊이'])
    assert.deepEqual(look([text]), [], text);
});

test('the Korean example decks of lit-pptx have no maker word', () => {
  const dir = 'lit-pptx/references/examples';
  const files = readdirSync(join(decks, dir)).filter((f) => f.endsWith('-ko.md'));
  assert.ok(files.length >= 10);
  // Only what an audience reads: no frontmatter, no layout keys, no picture paths.
  const shown = (md) => md.replace(/^---\n[\s\S]*?\n---\n/u, '').split('\n')
    .map((l) => l.replace(/!\[([^\]]*)\]\([^)]*\)/gu, '$1').replace(/^[#>*\-\s|]+/u, '').replace(/\*\*/gu, '').trim())
    .filter((l) => l && !/^(?:[a-z_-]+:|:::|<!--)/iu.test(l));
  for (const f of files) assert.deepEqual(look(shown(read(join(dir, f)))), [], f);
});

test('the Korean guide follows its own rules', () => {
  const guide = read('deck-director/references/slide-korean.md');
  const rows = (heading) => guide.split(`## ${heading}`)[1].split('\n## ')[0].split('\n').filter((l) => /^\| (?!---|자리|말 \||만든)/u.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  const [title, lead] = rows('자리마다 끝맺음');
  assert.deepEqual([sentenceTitle(title[2]), sentenceTitle(title[3]), sentenceTitle(lead[2])], [false, true, false]);
  for (const [term, meaning] of rows('처음 나오는 말은 여섯 단어 안에서')) assert.ok(meaning.split(' ').length <= 6, term);
  const pairs = rows('만든 사람의 말과 듣는 사람의 말');
  assert.ok(pairs.length >= 10);
  for (const [maker, audience] of pairs) {
    assert.ok(look([maker]).length, `${maker} is not in the list`);
    assert.deepEqual(look([audience]), [], audience);
  }
});
