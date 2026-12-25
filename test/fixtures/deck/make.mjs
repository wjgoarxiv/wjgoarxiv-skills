// A made-up 12-page talk: the water loop of a greenhouse that does not exist. Every number is
// invented for the tests, and every picture is drawn here.
// usage: node make.mjs <empty folder> [--plant CODE | --plant all | --plant review]
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { deflateSync, crc32 } from "node:zlib";

/** Invented numbers. `page` lists where each one is shown. */
export const FACTS = [
  { id: "area", value: "480", unit: "m²", pages: [2] },
  { id: "use-before", value: "9.6", unit: "m³", pages: [3, 10] },
  { id: "drain-share", value: "35", unit: "%", pages: [3] },
  { id: "tank", value: "12", unit: "m³", pages: [4] },
  { id: "filter", value: "50", unit: "µm", pages: [5] },
  { id: "uv-dose", value: "40", unit: "mJ/cm²", pages: [6] },
  { id: "ec", value: "2.1", unit: "mS/cm", pages: [7] },
  { id: "dew", value: "0.8", unit: "m³", pages: [8] },
  { id: "use-after", value: "6.0", unit: "m³", pages: [10] },
];

/** RGB PNG from a function of x and y. */
export function png(width, height, colour) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) raw.set(colour(x, y), y * (width * 3 + 1) + 1 + x * 3);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const W = 640;
const H = 456;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/** Leaf temperature map: warm bands between plant rows. */
const leafMap = () => png(1280, 720, (x, y) => {
  const row = 0.5 + 0.5 * Math.sin((x / 1280) * Math.PI * 14);
  const drift = 0.5 + 0.5 * Math.sin(x / 210 + y / 160) * Math.cos(y / 240 - x / 400);
  const t = 0.65 * row + 0.35 * drift;
  return t < 0.5 ? mix([24, 78, 119], [82, 182, 154], t * 2) : mix([82, 182, 154], [249, 199, 79], t * 2 - 1);
});

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Pretendard, sans-serif">
<defs><pattern id="g" width="32" height="24" patternUnits="userSpaceOnUse"><path d="M32 0H0V24" fill="none" stroke="#c9dcd8"/></pattern></defs>
<rect width="${W}" height="${H}" fill="#e6f0ee"/><rect width="${W}" height="${H}" fill="url(#g)"/>${body}</svg>`;
const text = (x, y, s, size = 18, fill = "#12343b") => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="${fill}" text-anchor="middle">${s}</text>`;
const box = (x, y, w, h, s, fill = "#ffffff") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="#12343b" stroke-width="2"/>${text(x + w / 2, y + h / 2 + 6, s)}`;
const pipe = (d) => `<path d="${d}" fill="none" stroke="#1f7a8c" stroke-width="8" stroke-linejoin="round"/>`;
const plants = (y) => Array.from({ length: 9 }, (_, i) => {
  const x = 72 + i * 62;
  return `<path d="M${x} ${y}v-52" stroke="#3a7d44" stroke-width="6"/><ellipse cx="${x - 13}" cy="${y - 40}" rx="16" ry="9" fill="#5fa777"/><ellipse cx="${x + 13}" cy="${y - 56}" rx="16" ry="9" fill="#7cbf8e"/>`;
}).join("");
const house = `<path d="M40 210 320 60 600 210V400H40Z" fill="#f7fbfa" fill-opacity=".7" stroke="#12343b" stroke-width="4"/><path d="M133 160V400M226 110V400M320 60V400M414 110V400M507 160V400" stroke="#8fb0ae" stroke-width="2"/>`;
const bars = (rows, max) => rows.map(([name, v, fill], i) => {
  const h = (v / max) * 300;
  const x = 96 + i * (480 / rows.length);
  const w = 480 / rows.length - 40;
  return `<rect x="${x}" y="${380 - h}" width="${w}" height="${h}" fill="${fill}"/>${text(x + w / 2, 370 - h, v.toFixed(1), 22)}${text(x + w / 2, 414, name)}`;
}).join("") + `<path d="M72 380H592" stroke="#12343b" stroke-width="3"/>`;

const FIGURES = {
  "house.svg": svg(`${house}${plants(392)}${pipe("M40 420H600")}${text(320, 40, "가상 온실의 단면")}`),
  "loss.svg": svg(bars([["작물 흡수", 5.2, "#5fa777"], ["배액", 3.4, "#d1495b"], ["증발", 1.0, "#edae49"]], 6)),
  "tank.svg": svg(`<rect x="170" y="90" width="300" height="310" rx="14" fill="#fff" stroke="#12343b" stroke-width="5"/><path d="M173 190q37-16 74 0t74 0 74 0 72 0V386a12 12 0 0 1-12 12H185a12 12 0 0 1-12-12Z" fill="#7cc6d6"/>${pipe("M40 130H168")}${pipe("M472 360H600")}${text(102, 112, "배액 들어옴")}${text(540, 342, "순환수")}${text(320, 300, "저장조", 28)}`),
  "filter.svg": svg(`${box(230, 120, 180, 220, "")}${Array.from({ length: 9 }, (_, i) => `<path d="M${248 + i * 18} 134V326" stroke="#1f7a8c" stroke-width="5"/>`).join("")}${pipe("M40 230H228")}${pipe("M412 230H600")}${[[70, 200], [110, 262], [160, 196], [190, 258]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#8d5524"/>`).join("")}${text(120, 160, "찌꺼기 포함")}${text(520, 190, "맑은 물")}${text(320, 380, "디스크 여과기", 22)}`),
  "uv.svg": svg(`<rect x="80" y="150" width="480" height="150" rx="75" fill="#d9f0f5" stroke="#12343b" stroke-width="5"/><rect x="140" y="212" width="360" height="26" rx="13" fill="#7b5ea7"/>${Array.from({ length: 10 }, (_, i) => `<path d="M${165 + i * 34} 200V170M${165 + i * 34} 250V280" stroke="#a58bd0" stroke-width="4"/>`).join("")}${pipe("M20 226H80")}${pipe("M560 226H620")}${text(320, 350, "자외선 램프가 물속 균을 줄임", 22)}${text(320, 110, "살균기 단면")}`),
  "mix.svg": svg(`${box(60, 70, 150, 70, "양액 A", "#f6d6ad")}${box(245, 70, 150, 70, "양액 B", "#f3b8a5")}${box(430, 70, 150, 70, "산", "#d7c6ec")}${pipe("M135 142V230H300M320 142V230M505 142V230H340")}${box(200, 240, 240, 120, "혼합 탱크", "#7cc6d6")}${pipe("M320 362V430")}${text(400, 420, "작물로")}`),
  "dew.svg": svg(`${house}${[[150, 180], [210, 150], [270, 120], [370, 120], [430, 150], [490, 180]].map(([x, y]) => `<path d="M${x} ${y}q-12 20 0 27 12-7 0-27Z" fill="#1f7a8c"/>`).join("")}${pipe("M52 226V392H200")}${plants(392)}${text(320, 40, "지붕 안쪽 이슬을 홈통으로 모음")}`),
  "loop.svg": svg(`${box(40, 60, 160, 80, "재배 베드")}${box(440, 60, 160, 80, "저장조")}${box(440, 310, 160, 80, "여과·살균")}${box(40, 310, 160, 80, "혼합")}<path d="M202 100H436M520 142V306M438 350H204M120 308V144" fill="none" stroke="#1f7a8c" stroke-width="8"/>${text(320, 88, "배액")}${text(320, 338, "맑은 물")}${text(320, 230, "물은 버리지 않고 돈다", 24)}`),
  "saving.svg": svg(bars([["순환 전", 9.6, "#d1495b"], ["순환 후", 6.0, "#1f7a8c"]], 11)),
  "next.svg": svg(`${[["봄", "센서 교체"], ["여름", "이슬 회수 확대"], ["가을", "두 번째 동 적용"]].map(([a, b], i) => `${box(50 + i * 190, 150, 160, 130, "")}${text(130 + i * 190, 200, a, 24, "#1f7a8c")}${text(130 + i * 190, 240, b, 17)}`).join("")}<path d="M30 330H610" stroke="#12343b" stroke-width="5"/>${[130, 320, 510].map((x) => `<circle cx="${x}" cy="330" r="12" fill="#d1495b"/>`).join("")}${text(320, 90, "다음 한 해", 24)}`),
};

const fact = (id, count = false) => {
  const f = FACTS.find((r) => r.id === id);
  return `<b data-fact="${id}"${count ? " data-count" : ""}>${f.value} ${f.unit}</b>`;
};

/** A content page: title, one figure with its source line, two cards. */
const page = (title, figure, alt, cards) => `<section class="slide" data-kind="content">
  <h2 data-role="title" data-in>${title}</h2>
  <figure data-in data-step="1"><img src="../assets/${figure}" width="${W}" height="${H}" alt="${alt}"><span class="tag" data-role="label">가상 온실</span><figcaption data-role="source">출처: 시험용으로 지어낸 그림</figcaption></figure>
  <div class="cards">
${cards.map(([head, body], i) => `    <article class="card" data-role="card" data-in data-step="${i + 2}"><h3 data-role="label">${head}</h3><p data-role="body">${body}</p></article>`).join("\n")}
  </div>
</section>`;

const PAGES = [
  ["cover", `<section class="slide cover" data-kind="cover">
  <img src="../assets/leaf-map.png" alt="작물 줄 사이가 따뜻한 온도 지도">
  <div class="plate"><h1 data-role="title" data-in>온실의 물을 다시 쓰는 법</h1><p data-role="body" data-in data-step="1">가상 온실로 살펴보는 물 순환</p></div>
</section>`],
  ["house", page("작은 온실의 물 사용량", "house.svg", "작물이 줄지어 선 온실 단면", [
    ["대상", `바닥 넓이 ${fact("area")}인 가상 온실입니다. <mark class="key">작물 아래로 흐른 물</mark>은 지금까지 그대로 버려졌습니다.`],
    ["질문", `버리는 물을 <mark class="key">모아서 다시 주면</mark> 작물은 그대로 자라고 물은 얼마나 줄어들까요?`]])],
  ["loss", page("하루에 준 물의 행방", "loss.svg", "흡수, 배액, 증발의 하루 물 양 막대그래프", [
    ["하루 사용량", `온실은 하루에 ${fact("use-before", true)}를 씁니다. <mark class="key">작물이 마시는 양</mark>은 그보다 훨씬 적습니다.`],
    ["버려지는 몫", `그중 ${fact("drain-share")}가 배액, 곧 <mark class="key">뿌리를 지나 흘러나온 물</mark>입니다. 이 물부터 되살립니다.`]])],
  ["tank", page("배액을 모으는 저장조", "tank.svg", "배액이 들어와 순환수로 나가는 저장조", [
    ["저장조", `용량 ${fact("tank")}의 통에 배액을 모읍니다. <mark class="key">하루치보다 크게</mark> 잡아 흐린 날에도 넘치지 않습니다.`],
    ["위치", `재배 베드보다 낮은 곳에 둡니다. <mark class="key">펌프 없이</mark> 물이 스스로 흘러 들어옵니다.`]])],
  ["filter", page("디스크 여과", "filter.svg", "찌꺼기가 섞인 물이 여과기를 지나 맑아지는 그림", [
    ["여과", `${fact("filter")} 틈의 디스크로 거릅니다. <mark class="key">뿌리 조각과 흙</mark>이 여기서 걸립니다.`],
    ["관리", `앞뒤 압력 차이가 커지면 <mark class="key">물을 거꾸로 흘려</mark> 씻습니다. 사람이 열어 볼 일이 적습니다.`]])],
  ["uv", page("자외선 살균", "uv.svg", "자외선 램프가 들어 있는 살균기 단면", [
    ["살균", `자외선을 ${fact("uv-dose")}만큼 쬡니다. <mark class="key">약품을 넣지 않아</mark> 물맛과 성분이 그대로입니다.`],
    ["순서", `여과를 먼저 하는 까닭은 <mark class="key">흐린 물에서 빛이 막히기</mark> 때문입니다. 순서를 바꾸면 효과가 떨어집니다.`]])],
  ["mix", page("양분 농도와 산도 보정", "mix.svg", "두 양액과 산이 혼합 탱크로 모이는 그림", [
    ["농도", `전기전도도, 곧 물에 녹은 양분의 양을 ${fact("ec")}로 맞춥니다. <mark class="key">남은 양분을 먼저 재고</mark> 모자란 만큼 넣습니다.`],
    ["산도", `산을 조금 넣어 <mark class="key">뿌리가 양분을 빨아들이기 좋은</mark> 범위로 돌려놓습니다.`]])],
  ["dew", page("지붕 이슬 회수", "dew.svg", "지붕 안쪽 이슬이 홈통을 따라 모이는 그림", [
    ["이슬", `밤새 맺힌 이슬이 하루 ${fact("dew")}입니다. <mark class="key">양분이 없는 깨끗한 물</mark>이라 바로 섞을 수 있습니다.`],
    ["덤", `이슬이 작물에 떨어지지 않으니 <mark class="key">잎이 젖어 생기는 병</mark>도 함께 줄어듭니다.`]])],
  ["loop", page("네 단계의 물 순환 고리", "loop.svg", "재배 베드, 저장조, 여과와 살균, 혼합이 이어진 고리", [
    ["흐름", `물은 모으고, 거르고, 살균하고, 섞은 뒤 <mark class="key">다시 뿌리로</mark> 돌아갑니다. 빠지는 물은 작물이 마신 만큼입니다.`],
    ["약한 고리", `한 곳이 멈추면 <mark class="key">저장조가 하루를 버텨</mark> 줍니다. 그동안 고칠 시간을 법니다.`]])],
  ["saving", page("순환 전후의 하루 물 사용량", "saving.svg", "순환 전과 순환 후의 하루 물 사용량 막대그래프", [
    ["결과", `하루 사용량이 ${fact("use-before")}에서 ${fact("use-after", true)}로 줄었습니다. <mark class="key">수확량은 그대로</mark>였습니다.`],
    ["읽는 법", `이 값은 한 계절의 평균입니다. <mark class="key">더운 날에는 차이가 작아집니다</mark>. 작물이 물을 더 마시기 때문입니다. 흐린 날이 이어지면 차이가 다시 커지니 여러 날을 함께 봅니다.`]])],
  ["next", page("다음 해 확대 계획", "next.svg", "봄, 여름, 가을의 계획을 나타낸 띠", [
    ["할 일", `낡은 센서를 바꾸고 <mark class="key">이슬 회수를 온실 전체로</mark> 넓힙니다. 그다음 옆 동에 같은 고리를 놓습니다.`],
    ["확인할 것", `물을 오래 돌리면 <mark class="key">나트륨이 쌓이는지</mark> 살펴야 합니다. 달마다 한 번 물을 떠서 잽니다.`]])],
  ["closing", `<section class="slide cover" data-kind="closing">
  <img src="../assets/leaf-map.png" alt="작물 줄 사이가 따뜻한 온도 지도">
  <div class="plate"><h1 data-role="title" data-in>다시 쓰는 물, 줄어드는 비용</h1><p data-role="body" data-in data-step="1">모으고, 거르고, 다시 줍니다</p></div>
</section>`],
];

const CSS = `.slide { background: #f4f8f7; }
.slide h2 { position: absolute; left: 56px; top: 44px; margin: 0; font-size: 38px; line-height: 1.3; }
.slide figure { position: absolute; left: 56px; top: 132px; width: 696px; margin: 0; }
.slide figure img { width: 696px; height: 496px; }
.tag { position: absolute; left: 12px; top: 12px; height: 34px; padding: 0 14px; display: flex; align-items: center; border-radius: 6px; background: #12343b; color: #fff; font-size: 18px; line-height: 1.2; }
.slide figcaption { margin-top: 10px; font-size: 13px; line-height: 1.4; color: #51606b; }
.cards { position: absolute; left: 772px; top: 132px; width: 452px; height: 496px; display: grid; grid-template-rows: 1fr 1fr; gap: 20px; }
.card { padding: 20px 24px; border-radius: 10px; background: #fff; border: 1px solid #c9dcd8; display: flex; flex-direction: column; justify-content: center; }
.card h3 { margin: 0 0 10px; font-size: 18px; color: #1f7a8c; }
.card p { margin: 0; font-size: 22px; line-height: 1.55; }
mark.key { background: #ffe9a8; color: inherit; font-weight: 700; }
.cover > img { width: 1280px; height: 720px; object-fit: cover; }
.cover .plate { position: absolute; left: 56px; bottom: 72px; padding: 32px 40px; border-radius: 12px; background: #12343b; color: #fff; }
.cover h1 { margin: 0; font-size: 52px; line-height: 1.25; }
.cover p { margin: 10px 0 0; font-size: 24px; }
`;

// Per page: the message, the sentence that leads on, a likely question with its answer.
const STORY = [
  ["온실의 물은 다시 쓸 수 있다", "먼저 어떤 온실인지 보겠습니다."],
  ["작은 온실도 물을 많이 쓴다", "그 물이 어디로 가는지 따라가 봅니다.", "실제 온실인가요? 아닙니다. 설명을 위해 지어낸 온실입니다."],
  ["준 물의 셋 중 하나는 버려진다", "버려지는 물부터 모아 보겠습니다.", "증발은 못 줄이나요? 다음 단계에서 이슬로 일부를 되찾습니다."],
  ["흘러나온 물을 저장조에 모은다", "모은 물에는 찌꺼기가 섞여 있습니다.", "통이 넘치면요? 하루치보다 크게 잡아 여유가 있습니다."],
  ["디스크로 찌꺼기를 거른다", "맑아 보여도 균은 남아 있습니다.", "얼마나 자주 씻나요? 앞뒤 압력 차이를 보고 정합니다."],
  ["자외선으로 균을 줄인다", "깨끗해진 물에 양분을 맞출 차례입니다.", "약품이 더 싸지 않나요? 성분을 바꾸지 않으려고 빛을 골랐습니다."],
  ["모자란 양분만 채운다", "물이 들어오는 길이 하나 더 있습니다.", "남은 양분은 어떻게 아나요? 섞기 전에 농도를 잽니다."],
  ["지붕의 이슬도 모은다", "이제 전체를 한 바퀴로 이어 봅니다.", "낮에도 모이나요? 주로 밤에 맺힙니다."],
  ["네 단계가 한 바퀴를 이룬다", "그래서 얼마나 줄었을까요?", "한 곳이 멈추면요? 저장조가 하루를 버팁니다."],
  ["하루 물 사용량이 줄었다", "남은 일을 정리하겠습니다.", "여름에도 같은가요? 더운 날에는 차이가 작아집니다."],
  ["다음 해에는 범위를 넓힌다", "마지막으로 한 문장만 남기겠습니다.", "나트륨은 괜찮나요? 달마다 재서 확인합니다."],
  ["물은 버리는 순간부터 비용이다", ""],
];
const pageName = (i) => `${String(i + 1).padStart(2, "0")}-${PAGES[i][0]}`;
const pagesWith = (file) => PAGES.flatMap(([, html], i) => (html.includes(`../assets/${file}`) ? [pageName(i)] : []));
const spoken = (html) => [...html.matchAll(/<(h1|p)\b[^>]*data-role="(?:title|body)"[^>]*>([\s\S]*?)<\/\1>/gu)].map((m) => m[2].replace(/<[^>]*>/gu, "")).join(" ");

const ledgers = () => ({
  "brief.md": `# Brief

- Audience: 온실을 처음 보는 대학 신입생
- Minutes: 12
- Place: 가상 강의실, 1920 by 1080 화면
- Format: PPTX
- Profile: default
- Deadline: 2027-03-02
- Forbidden: none

## Requirements

| Requirement | Slides | Reason |
| --- | --- | --- |
| 물이 어디서 버려지는지 보여 주세요. | 03-loss | |
| 물을 되살리는 순서를 차례대로 설명해 주세요. | 04-tank, 05-filter, 06-uv, 07-mix | |
| 비용도 다뤄 주세요. | omitted | 지어낸 온실이라 비용 자료가 없음 |
`,
  "story.md": `# Story

${PAGES.map(([, html], i) => {
  const [message, bridge, question] = STORY[i];
  const kind = html.match(/data-kind="(\w+)"/u)[1];
  const lines = [`## ${pageName(i)}`, `Kind: ${kind}`, `Title: ${html.match(/data-role="title"[^>]*>([^<]+)</u)[1]}`, `Message: ${message}`, `Say: ${spoken(html)}`, ...(bridge ? [`Bridge: ${bridge}`] : []), ...(question ? [`Question: ${question}`] : []), `Minutes: ${kind === "content" ? 1 : 0.5}`, `Figures: ${html.match(/assets\/([\w.-]+)/u)[1]}`];
  return lines.join("\n");
}).join("\n\n")}

## Terms

| Term | Explanation | First page |
| --- | --- | --- |
| 배액 | 뿌리를 지나 흘러나온 물 | 03-loss |
| 전기전도도 | 물에 녹은 양분의 양을 나타내는 값 | 07-mix |
`,
  "facts.json": FACTS.map(({ id, value, unit, pages }) => ({ id, value, unit, pages: pages.map((n) => pageName(n - 1)), source: "test/fixtures/deck/make.mjs", quote: `${value} ${unit} (invented for the tests)`, read: "2026-12-24", state: "current" })),
  "assets.json": [["leaf-map.png", 1280, 720], ...Object.keys(FIGURES).map((f) => [f, W, H])].map(([file, w, h]) => ({ source: "generated", made: "hand: figures is not installed", id: file.split(".")[0], name: file, url: "", author: "test/fixtures/deck/make.mjs", licence: "CC0-1.0", retrieved: "2026-12-24", file, figure: "", pixels: [w, h], rights: "drawn for the tests, free to use", pages: pagesWith(file), caption: "시험용으로 지어낸 그림" })),
  "deck-tokens.json": {
    stage: { width: 1280, height: 720 },
    color: { ground: "#f4f8f7", ink: "#1d2433", muted: "#51606b", line: "#c9dcd8", accent: "#1f7a8c", accent2: "#d1495b" },
    font: { body: "Pretendard", mono: "JetBrains Mono" },
    size: { title: 38, lead: 24, body: 22, label: 18, source: 13 },
  },
  "private.json": { words: [], pictures: [] },
});

/** One defect per checker code: the page it goes on, and the edit that makes it. */
const PLANTS = {
  CROP: [2, (h) => h.replace(/<img[^>]*>/u, (img) => `<div style="width:696px;height:496px;overflow:hidden">${img.replace("<img", '<img style="width:900px;height:641px;max-width:none"')}</div>`)],
  LOW: [4, (h) => h.replace("tank.svg", "small.png")],
  BROKEN: [5, (h) => h.replace("<figcaption", '<img src="../assets/missing.png" alt="작은 그림" width="48" height="48" style="position:absolute;right:8px;top:8px;width:48px;height:48px"><figcaption')],
  DUP: [3, (h) => h.replace("<figcaption", '<img src="../assets/loss.svg" alt="같은 그림" style="position:absolute;right:8px;top:8px;width:120px;height:86px"><figcaption')],
  CLIP: [5, (h) => h.replace('<p data-role="body"', '<p style="height:50px;overflow:hidden" data-role="body"')],
  SAFE: [3, (h) => h.replace("<figcaption", '<figcaption style="position:absolute;left:0;top:556px;margin:0"')],
  SMALL: [6, (h) => h.replace("물맛과 성분이", '<span style="font-size:11px">물맛과 성분이</span>')],
  EMPTY: [6, (h) => h.replace("<img", '<img style="width:360px;height:256px"')],
  NOPIC: [7, (h) => h.replace(/<img[^>]*>/u, '<div style="width:696px;height:496px;background:repeating-linear-gradient(45deg,#cfe3df 0 6px,#8fb0ae 6px 12px)"></div>')],
  OVERLAP: [8, (h) => h.replace('<p data-role="body"', '<p style="margin-top:-30px" data-role="body"')],
  CONTRAST: [7, (h) => h.replace('<p data-role="body"', '<p style="color:#b9c4cc" data-role="body"')],
  CENTER: [9, (h) => h.replace('class="tag"', 'class="tag" style="align-items:flex-start"')],
  PAD: [9, (h) => h.replace('class="card"', 'class="card" style="padding-left:6px"')],
  RANK: [10, (h) => h.replace("<figcaption", '<figcaption style="font-size:23px"')],
  EMPH: [10, (h) => h.replace(/<mark class="key">(더운[^<]*)<\/mark>/u, "$1")],
  WORD: [2, (h) => h.replace("지어낸 그림</figcaption>", "만든 3D 렌더</figcaption>")],
  STATE: [8, (h) => h.replace("바로 섞을 수 있습니다.", '바로 섞을 수 있습니다.<style>@media (prefers-reduced-motion: reduce) { .late { display: none; } }</style><span class="late"> 끝.</span>')],
  TITLE: [11, (h) => h.replace("다음 해 확대 계획", "다음 해에는 범위를 넓힌다")],
  FACT: [4, (h) => h.replace(/ data-fact="tank"/u, "")],
};
export const PLANTED = Object.keys(PLANTS);

/** Faults only a reader can see: another tank size on page 9, a flow against its text on page 6, an overfull page 8. */
const REVIEW = {
  uv: [6, (h) => h.replace("그대로입니다.", "그대로입니다. 물은 왼쪽으로 들어와 오른쪽으로 나갑니다.")],
  dew: [8, (h) => h.replace("바로 섞을 수 있습니다.", "바로 섞을 수 있습니다. 이슬은 지붕 유리의 안쪽 면이 바깥 공기에 식어 이슬점보다 차가워질 때 맺히고, 유리의 기울기를 따라 처마 쪽 홈통으로 흘러 거름망과 역류 막이를 거쳐 저장조 윗부분으로 들어갑니다.").replace("함께 줄어듭니다.", "함께 줄어듭니다. 홈통의 기울기, 거름망의 틈, 배관의 지름, 청소 주기, 겨울철 얼음 막이, 넘침 배관의 높이를 함께 정해야 하며, 유리를 닦는 세제가 섞이지 않게 청소하는 날에는 밸브를 돌려 물을 버립니다.").replaceAll('<p data-role="body"', '<p style="font-size:15px;line-height:1.5" data-role="body"')],
  loop: [9, (h) => h.replace("저장조가 하루를", "10세제곱미터 저장조가 하루를")],
};

/** Write the deck into `dir`, with one planted defect, all of them, or none. Returns the number of pages. */
export function make(dir, plant = null) {
  const review = plant === "review";
  const table = review ? REVIEW : PLANTS;
  const defects = review ? Object.keys(REVIEW) : plant === "all" ? PLANTED : plant ? [plant] : [];
  if (defects.some((c) => !table[c])) throw new Error(`no plant ${plant}; there are ${PLANTED.join(", ")}`);
  if (existsSync(path.join(dir, "slides"))) throw new Error(`${dir} already holds a deck`);
  for (const d of ["slides", "css", "assets"]) mkdirSync(path.join(dir, d), { recursive: true });
  PAGES.forEach(([name, html], i) => writeFileSync(path.join(dir, "slides", `${String(i + 1).padStart(2, "0")}-${name}.html`), `${defects.filter((c) => table[c][0] === i + 1).reduce((h, c) => {
    const next = table[c][1](h);
    if (next === h) throw new Error(`${c} was not planted`);
    return next;
  }, html)}\n`));
  if (defects.includes("LOW")) writeFileSync(path.join(dir, "assets/small.png"), png(320, 228, (x, y) => mix([24, 78, 119], [249, 199, 79], 0.5 + 0.5 * Math.sin(x / 9) * Math.cos(y / 7))));
  writeFileSync(path.join(dir, "css/base.css"), CSS);
  writeFileSync(path.join(dir, "assets/leaf-map.png"), leafMap());
  for (const [name, body] of Object.entries(FIGURES)) writeFileSync(path.join(dir, "assets", name), body);
  if (review) {
    const uv = FIGURES["uv.svg"].replace("</svg>", `<path d="M600 250H566M560 250l14-8v16ZM74 250H40M34 250l14-8v16Z" fill="#d1495b" stroke="#d1495b" stroke-width="4"/>${text(590, 200, "들어옴", 16)}${text(48, 200, "나감", 16)}</svg>`);
    writeFileSync(path.join(dir, "assets/uv.svg"), uv);
  }
  for (const [name, body] of Object.entries(ledgers())) writeFileSync(path.join(dir, name), typeof body === "string" ? body : `${JSON.stringify(body, null, 2)}\n`);
  return PAGES.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) {
    console.error("usage: node make.mjs <empty folder> [--plant CODE | --plant all]");
    process.exitCode = 2;
  } else console.log(`${make(process.argv[2], process.argv[3] === "--plant" ? process.argv[4] : null)} pages in ${process.argv[2]}`);
}
