#!/usr/bin/env node
// Finds at most five web libraries that fit a need, out of data/web-libraries.json. Reads that one file; no network.
//
//   find-library.mjs "rolling number"                 free words, English or Korean
//   find-library.mjs --for interactive-object         one tag, or several joined by commas (`tags` lists them)
//     [--stack vanilla|react|vue|svelte]  default vanilla: entries that need a framework are left out
//     [--single-file]                     only what works pasted into one HTML file
//     [--max-kb 30]                       only files measured at or under this, compressed
//   find-library.mjs show <id> | tags
//
// Order: how much of the need it covers, a tested recipe, its main use, the page's own stack, free terms, smaller, newer. Games, music tools,
// emulators and entries with no readable licence appear only when they are asked for by name or by their own word.
// Exit 0 also when nothing fits: then build it from the kit.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SKILL_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SHOWN = 5;
const FRAMEWORKS = ["react", "vue", "svelte"];

// Tag -> the words people use for it. Korean words match anywhere in the request, English ones match whole words.
export const WORDS = Object.freeze({
  "hero-composition": "hero showpiece 히어로 첫화면 대표이미지",
  "type-set-piece": "headline title lettering 제목 헤드라인 큰글자",
  "data-moment": "statistic stat kpi metric 지표 통계",
  diagram: "diagram flowchart schematic 다이어그램 도식 흐름도 구조도",
  "motion-detail": "reveal entrance microinteraction 등장 나타나",
  "interactive-object": "interactive playful toy widget 만져 조작 가지고놀",
  chart: "chart charts graphs plot sparkline visualization dataviz 차트 그래프 시각화",
  "empty-state": "empty placeholder illustration 빈화면 비어있",
  "header-detail": "header logo 머리글 로고",
  "text-effect": "text letters scramble typewriter split glitch 글자 글씨 텍스트 타이핑 문구",
  typography: "typography font fonts type variable 타이포 폰트 활자 서체",
  handwriting: "handwriting handwritten signature calligraphy 손글씨 필기 서명",
  number: "number numbers digits digit counter count odometer ticker rolling 숫자 카운터 카운트 자릿수",
  icon: "icon icons avatar avatars 아이콘 아바타",
  background: "background backdrop gradient mesh aurora noise shader wallpaper 배경 그라데이션 그라디언트 셰이더",
  "image-effect": "image photo filter distortion duotone dither 이미지효과 사진효과 필터 디더 왜곡",
  gallery: "gallery photos lightbox masonry 갤러리 사진첩",
  carousel: "carousel slider slides swipe 캐러셀 슬라이드 슬라이더 넘기기",
  comparison: "comparison compare before after beforeafter 비교 전후",
  scroll: "scroll scrolling parallax scrollytelling sticky 스크롤 패럴랙스",
  "page-transition": "transition transitions navigation routes 전환 페이지이동 화면전환",
  "layout-animation": "flip reorder shuffle sort grid rearrange 재배치 정렬애니 자리바꿈",
  animation: "animation animate animated timeline tween spring motion lottie 애니메이션 움직임 움직이",
  drag: "drag draggable drop sortable resize 드래그 끌어",
  cursor: "cursor pointer mouse 커서 마우스",
  loader: "loader loading spinner progress skeleton 로딩 로더 스피너 진행표시",
  confetti: "confetti celebrate celebration fireworks success 축하 폭죽 꽃가루 컨페티",
  toast: "toast toasts notification notifications snackbar alert 토스트 알림",
  drawer: "drawer sheet bottomsheet sidebar panel 드로어 바텀시트 서랍",
  "command-menu": "command palette cmdk search spotlight 명령 커맨드 빠른검색",
  tooltip: "tooltip popover hint 툴팁 말풍선 도움말풍선",
  "form-control": "form input knob switch toggle picker checkbox button buttons 입력 버튼 토글 스위치 선택기 폼",
  "component-kit": "components component kit ui library shadcn 컴포넌트 부품모음",
  theme: "theme retro windows macos terminalcss stylesheet classless neobrutalism 테마 복고 레트로 윈도우",
  sketchy: "sketch sketchy handdrawn hand-drawn doodle pencil rough 손그림 스케치 낙서 그린듯 밑줄 동그라미 형광펜",
  pixel: "pixel pixels 8bit 8-bit nes 픽셀 도트",
  ascii: "ascii braille textmode 아스키 점자",
  terminal: "terminal console shell tui crt 터미널 콘솔",
  pattern: "pattern patterns texture textures hatch 패턴 무늬 질감",
  color: "color colors colour palette palettes 색상 팔레트 배색",
  map: "map maps globe earth geo world 지도 지구 지구본",
  graph: "network node nodes edges force 네트워크 관계망 노드",
  gauge: "gauge meter dial speedometer 게이지 계기판",
  code: "code syntax highlight snippet 코드 구문강조",
  editor: "editor whiteboard draw drawing canvas 에디터 편집기 화이트보드 그리기",
  "page-layout": "book magazine flipbook multicolumn editorial 책 잡지 책장 소책자",
  print: "print printing pdf paged 인쇄 출력물",
  "export-image": "screenshot export capture qr qrcode barcode 캡처 큐알 바코드 이미지로저장",
  "3d": "3d three threejs webgl model models 입체 삼차원 모델",
  physics: "physics gravity collide collision falling 물리 중력 충돌 떨어지",
  generative: "generative procedural algorithmic plotter art 생성예술 제너러티브 절차",
  sound: "sound sounds audio waveform voice 소리 오디오 음성 파형 효과음",
  music: "music synth synthesizer notation midi score sequencer piano 음악 악보 신디 작곡",
  video: "video player film 비디오 영상 동영상",
  game: "game games arcade 게임",
  emulator: "emulator emulate console-emulator 에뮬레이터",
});
const SEARCH_ONLY_TAGS = new Set(["game", "emulator", "music"]);
const NOISE = new Set("a an and the for with of to in on my our page site web website want need make add some effect effects library libraries that like as from by is it nice cool good when into".split(" "));

const words = (text) => String(text).toLowerCase().match(/[a-z0-9][a-z0-9-]*/gu) ?? [];

// What the request asks for: tags (from either language) and the English words left over.
export function readNeed(text) {
  const lower = String(text).toLowerCase();
  const packed = lower.replace(/\s+/gu, "");
  const asked = new Set(words(lower).filter((word) => !NOISE.has(word)));
  const tags = new Set();
  for (const [tag, list] of Object.entries(WORDS)) {
    const hit = list.split(" ").some((word) => (/[가-힣]/u.test(word) ? packed.includes(word) : asked.has(word)));
    if (hit || asked.has(tag)) tags.add(tag);
  }
  return { tags, words: asked, text: lower.trim() };
}

const sameName = (record, text) => [record.id, record.name.toLowerCase(), record.npm?.name].includes(text);

export function findLibraries(records, { text = "", tags = [], stack = "vanilla", singleFile = false, maxKb = null } = {}) {
  const need = readNeed(text);
  for (const tag of tags) need.tags.add(tag);
  const openTags = new Set([...need.tags].filter((tag) => SEARCH_ONLY_TAGS.has(tag)));
  const rows = [];
  for (const record of records) {
    const named = Boolean(need.text) && (sameName(record, need.text) || [...need.words].some((word) => word.length > 2 && sameName(record, word)));
    const fitsStack = !FRAMEWORKS.includes(record.stack) || record.stack === stack;
    if (!fitsStack || (singleFile && record.single_file !== "yes")) continue;
    if (maxKb !== null && !(record.npm?.kb <= maxKb)) continue;
    const quiet = record.tier === "search-only" || record.terms.kind === "unclear";
    if (quiet && !named && !record.use_for.some((tag) => openTags.has(tag))) continue;
    const hits = record.use_for.filter((tag) => need.tags.has(tag));
    const about = new Set(words(`${record.purpose} ${record.name}`));
    const overlap = [...need.words].filter((word) => about.has(word)).length;
    if (!named && hits.length === 0 && overlap < 2) continue;
    const covers = (named ? 100 : 0) + hits.length * 2 + Math.min(overlap, 2);
    rows.push({ record, hits, covers });
  }
  const rank = ({ record, covers }) => [-covers, record.tier === "recipe" ? 0 : 1, need.tags.has(record.use_for[0]) ? 0 : 1, record.stack === stack || record.also_react && stack === "react" ? 0 : 1, record.terms.kind === "free" ? 0 : 1, record.npm?.kb ?? 9999];
  rows.sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    for (let at = 0; at < x.length; at += 1) if (x[at] !== y[at]) return x[at] - y[at];
    return String(b.record.npm?.released ?? "").localeCompare(String(a.record.npm?.released ?? "")) || a.record.id.localeCompare(b.record.id);
  });
  return rows.slice(0, SHOWN);
}

const termsLine = ({ terms, licence }) => (terms.kind === "free" ? `${licence}, free to use` : `${licence || "no licence"}: ${terms.note}`);

// Four short lines per library.
export function describe({ record, hits }) {
  const facts = [record.npm?.kb ? `${record.npm.kb} KB compressed` : "size not measured", termsLine(record), record.npm?.released ? `released ${record.npm.released}` : null];
  const next = !record.npm ? `not on npm, nothing is fetched: ${record.source}`
    : record.tier === "recipe" ? `read recipes/${record.id}/notes.md, then add-library.mjs add ${record.id} --dir <project>`
      : `add-library.mjs add ${record.id} --dir <project>`;
  return [
    `${record.id}: ${record.purpose}`,
    `  fits: ${(hits.length ? hits : record.use_for).join(", ")} | ${record.stack} | one HTML file: ${record.single_file}${record.tier === "recipe" ? " | tested recipe" : ""}`,
    `  ${facts.filter(Boolean).join(" | ")} | reduced motion: ${record.motion}`,
    `  next: ${next}`,
  ];
}

// A folder under recipes/ is what makes an entry a tested recipe.
export function loadCatalogue() {
  return JSON.parse(readFileSync(join(SKILL_ROOT, "data/web-libraries.json"), "utf8")).libraries
    .map((record) => ({ ...record, tier: existsSync(join(SKILL_ROOT, "recipes", record.id)) ? "recipe" : record.tier === "recipe" ? "listed" : record.tier }));
}

export function main(argv, write = (line) => process.stdout.write(`${line}\n`)) {
  const records = loadCatalogue();
  if (argv[0] === "tags") { write(Object.keys(WORDS).join(", ")); return 0; }
  if (argv[0] === "show") {
    const record = records.find((item) => sameName(item, String(argv[1] ?? "").toLowerCase()));
    if (!record) { write(`No library "${argv[1] ?? ""}" in the catalogue; search by need instead.`); return 1; }
    for (const line of describe({ record, hits: [] })) write(line);
    write(`  install: ${record.install}`);
    write(`  source: ${record.source} | checked ${record.checked}${record.npm ? ` | pinned ${record.npm.version}` : ""}`);
    const recipe = ["html", "jsx"].map((kind) => `recipes/${record.id}/recipe.${kind}`).find((file) => existsSync(join(SKILL_ROOT, file)));
    if (recipe) write(`  recipe: ${recipe}`);
    return 0;
  }
  const options = { tags: [], text: "" };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--for") options.tags = String(argv[++index] ?? "").split(",").map((tag) => tag.trim()).filter(Boolean);
    else if (arg === "--stack") options.stack = argv[++index];
    else if (arg === "--single-file") options.singleFile = true;
    else if (arg === "--max-kb") options.maxKb = Number(argv[++index]);
    else if (arg.startsWith("--")) throw new Error(`unknown argument ${arg}`);
    else options.text = `${options.text} ${arg}`.trim();
  }
  const unknown = options.tags.filter((tag) => !(tag in WORDS));
  if (unknown.length) throw new Error(`no tag ${unknown.join(", ")}; the tags are ${Object.keys(WORDS).join(", ")}`);
  if (!["vanilla", ...FRAMEWORKS, undefined].includes(options.stack)) throw new Error(`--stack must be vanilla, ${FRAMEWORKS.join(", ")}`);
  if (options.maxKb !== undefined && !(options.maxKb > 0)) throw new Error("--max-kb needs a number");
  if (!options.text && !options.tags.length) throw new Error("usage: find-library.mjs \"<words>\" | --for <tag> [--stack vanilla|react|vue|svelte] [--single-file] [--max-kb <n>] | show <id> | tags");
  const found = findLibraries(records, options);
  if (!found.length) {
    write("Nothing in the catalogue fits. Build it from the project's own parts or the kit (kit/components.css, references/motion-guide.md).");
    return 0;
  }
  found.forEach((row, index) => { if (index) write(""); for (const line of describe(row)) write(line); });
  write("If the request names this effect, start from its tested recipe; otherwise pick one or none. At most one showpiece a page.");
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (error) { console.error(`find-library: ${error.message}`); process.exitCode = 1; }
}
