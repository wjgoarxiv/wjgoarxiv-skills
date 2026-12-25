// Skill map + family slices, rendered to PNG at 2x with headless Chromium.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const OUT = process.argv[2] || './out';
mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME; // Chromium path; unset uses playwright's own browser

const T = {
  en: {
    title: '24 skills, seven families, and what they hand each other',
    sub: 'Each skill makes one kind of file. Charts and diagrams flow into decks and documents, a chosen direction into the page build, and a drawing into a 3D model.',
    fam: { figures: 'figures · 3 skills', documents: 'documents', decks: 'decks · 2 skills', sheets: 'sheets', design: 'design · 4 skills', video: 'video-covers · 6 skills', three: '3dscenes · 7 skills' },
    cc: 'Claude Code only',
    lab: { figs: 'charts, diagrams', chart: 'chart PNG', diagram: 'diagram PNG', built: 'built interface', cover: 'cover loop', world: 'locked world', pid: 'P&ID SVG', brief: 'scene brief', scene: 'scene .blend', still: 'still, clip', lib: 'models, HDRIs' },
    which: ['Which figure skill?', 'Measured data → the plot', 'An idea or a system → diagram', 'Real hardware → schematic'],
    legend: ['Reading the map', 'A handoff the skill names', 'A pairing that suits a README', 'output', 'The file the skill makes'],
    note: ['Claude Code only', 'The marked skills have no edition for the other six agents, which get the other 17.'],
    s: {
      sciviz: ['Plots of measured data', 'publication figure'], diagram: ['Pictures of ideas and systems', 'diagram SVG + PNG'],
      schematic: ['Real equipment and piping', 'P&ID · cutaway SVG'], docx: ['Reports, briefs, manuscripts', 'document .docx'],
      talk: ['A talk from your own figures', 'talk .pptx · PDF'],
      pptx: ['Decks with native charts', 'deck .pptx'], xlsx: ['Workbooks with live formulas', 'workbook .xlsx'],
      uiux: ['Builds pages and app screens', 'interface'], vqa: ['Checks a built interface', 'visual QA report'],
      dir: ['Settles the concept before the build', 'three directions · world'], crit: ['Judges the result, blind', 'five notes · verdict'],
      motion: ['Short films and cover loops', 'film · cover loop'], readme: ['READMEs with inspected covers', 'README'],
      video: ['Picks the right video skill', 'one of five skills'], vfx: ['Music-reactive shader clips', 'VFX clip · loop'],
      strobe: ['16:9 strobe reels with sound', 'reel with sound'], vreview: ['Checks a video you have', 'timecoded findings'],
      plant: ['A drawing into an exact model', 'STEP · STL · render'], director: ['Briefs a scene, picks the route', 'brief · engine'],
      build: ['Models and edits scenes', '.blend · glTF'], look: ['Camera, light, materials, render', 'still · clip'],
      assets: ['Licensed models, textures, HDRIs', 'assets · credits'], web: ['three.js scenes and captures', 'page · capture'], review3: ['Measures and critiques only', 'critique file'],
    },
  },
  ko: {
    title: '일곱 패밀리, 스물네 스킬, 그리고 서로 주고받는 것',
    sub: '스킬마다 만드는 파일이 정해져 있습니다. 차트와 다이어그램은 발표자료와 문서로, 고른 방향은 화면 제작으로, 도면은 3D 모델로 넘어갑니다.',
    fam: { figures: 'figures · 그림', documents: 'documents · 문서', decks: 'decks · 발표자료 · 스킬 2개', sheets: 'sheets · 엑셀', design: 'design · 디자인 · 스킬 4개', video: 'video-covers · 영상과 커버 · 스킬 6개', three: '3dscenes · 3D · 스킬 7개' },
    cc: 'Claude Code 전용',
    lab: { figs: '차트, 다이어그램', chart: '차트 PNG', diagram: '다이어그램 PNG', built: '완성된 화면', cover: '커버 루프', world: '고정한 world', pid: 'P&ID SVG', brief: '장면 브리프', scene: '장면 .blend', still: '스틸, 클립', lib: '모델, HDRI' },
    which: ['어떤 그림 스킬을 쓸까', '측정한 데이터라면 → 플롯', '아이디어나 시스템 → 다이어그램', '실제 장비와 배관 → 설비 도면'],
    legend: ['지도 읽는 법', '스킬 문서가 직접 넘기는 결과물', 'README에 함께 쓰면 좋은 조합', '결과물', '스킬이 만들어 내는 파일'],
    note: ['Claude Code 전용', '표시된 스킬은 다른 여섯 에이전트용 에디션이 없습니다. 그쪽에는 나머지 17개가 들어갑니다.'],
    s: {
      sciviz: ['측정한 데이터로 그린 출판용 그림', '출판용 그림'], diagram: ['아이디어와 시스템의 구조도', '다이어그램 SVG + PNG'],
      schematic: ['실제 장비, 배관, 계기', 'P&ID · 단면도 SVG'], docx: ['보고서, 기획서, 논문 원고', '문서 .docx'],
      talk: ['가진 그림으로 만드는 발표', '발표 .pptx · PDF'],
      pptx: ['편집 가능한 차트가 든 발표자료', '발표자료 .pptx'], xlsx: ['수식이 살아 있는 엑셀 파일', '엑셀 .xlsx'],
      uiux: ['페이지와 앱 화면 만들기', '인터페이스'], vqa: ['만든 화면을 여러 크기로 점검', '시각 QA 보고서'],
      dir: ['만들기 전에 컨셉을 정하기', '방향 셋 · world'], crit: ['결과를 블라인드로 평가', '메모 다섯 · 판정'],
      motion: ['짧은 영상과 README 커버 루프', '영상 · 커버 루프'], readme: ['검수한 커버를 단 README', 'README'],
      video: ['맞는 영상 스킬을 골라 실행', '다섯 스킬 가운데 하나'], vfx: ['음악에 반응하는 셰이더 클립', 'VFX 클립 · 루프'],
      strobe: ['소리까지 붙은 16:9 점멸 릴', '소리 붙은 릴'], vreview: ['이미 있는 영상을 점검', '타임코드 붙은 지적'],
      plant: ['도면을 정확한 3D 모델로', 'STEP · STL · 렌더'], director: ['장면을 정리하고 경로를 고르기', '브리프 · 엔진'],
      build: ['장면을 만들고 고치기', '.blend · glTF'], look: ['카메라, 조명, 재질, 렌더', '스틸 · 클립'],
      assets: ['라이선스가 확인된 모델과 텍스처', '에셋 · 크레딧'], web: ['three.js 장면과 캡처', '페이지 · 캡처'], review3: ['측정하고 비평만, 수정은 안 함', '비평 파일'],
    },
  },
};
const NAME = { sciviz: 'lit-scientific-visualization', diagram: 'lit-diagram-drawer', schematic: 'lit-schematic', docx: 'lit-docx', pptx: 'lit-pptx', talk: 'deck-director', xlsx: 'lit-xlsx', uiux: 'frontend-ui-ux', vqa: 'visual-qa', dir: 'ui-direction', crit: 'design-critique', motion: 'lit-typographic-motion', readme: 'readme-studio', video: 'video', vfx: 'agentvfx', strobe: 'lit-strobe-reel', vreview: 'video-review', plant: '3d-plant', director: '3d-director', build: '3d-build', look: '3d-lookdev', assets: '3d-assets', web: '3d-web', review3: '3d-review' };
const CC = new Set(['talk', 'dir', 'crit', 'video', 'vfx', 'strobe', 'vreview']);

// Tokyo Night day / night for the map
const MAP = {
  light: { bg: '#e1e2e7', title: '#3760bf', text: '#3b4261', card: '#e9e9ed', arrow: '#2e7de9', legendFill: '#d0d5e3', legendLine: '#a8aecb', legendArrow: '#6172b0',
    fam: { figures: ['#2e7de9', '#d0dcef'], documents: ['#8c6c3e', '#e2dcd8'], decks: ['#b15c00', '#e5d9cf'], design: ['#9854f1', '#e0d7f2'], video: ['#587539', '#d9ddd6'], sheets: ['#118c74', '#d2e3e0'], three: ['#c2375e', '#ecd6dd'] } },
  dark: { bg: '#1a1b26', title: '#c0caf5', text: '#a9b1d6', card: '#16161e', arrow: '#7aa2f7', legendFill: '#232638', legendLine: '#3b4261', legendArrow: '#7982a9',
    fam: { figures: ['#7aa2f7', '#232a43'], documents: ['#e0af68', '#2f2a28'], decks: ['#ff9e64', '#322826'], design: ['#bb9af7', '#2c2840'], video: ['#9ece6a', '#262e26'], sheets: ['#73daca', '#1f302f'], three: ['#f7768e', '#35232c'] } },
};
// slice palette (the family pictures keep their own look)
const SLICE = {
  light: { bg: '#f7f7f3', title: '#202c2f', text: '#5b6b6f', card: '#ffffff',
    fam: { figures: ['#4a5bab', '#e3e6f5', '#4a5bab'], decks: ['#b85c43', '#f4e6de', '#9a452f'], design: ['#2e7d7a', '#ddefec', '#2a706d'], video: ['#8c4a86', '#f1e2ef', '#8c4a86'], sheets: ['#3f8a45', '#e1efdf', '#2f6b33'], three: ['#b0413e', '#f4e0de', '#9a3532'] } },
  dark: { bg: '#172327', title: '#f1f3ee', text: '#a8b4b2', card: '#1d2b2f',
    fam: { figures: ['#9aa8ee', '#262f4d', '#9aa8ee'], decks: ['#eb9a80', '#3d2a24', '#eb9a80'], design: ['#6cc4bd', '#1f3b3a', '#6cc4bd'], video: ['#d493cb', '#3a2738', '#d493cb'], sheets: ['#8ccf8e', '#22392a', '#8ccf8e'], three: ['#ef8f88', '#3d2526', '#ef8f88'] } },
};

const CW = 280, CH = 104;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function card(t, key, x, y, col, P, w = CW) {
  const [desc, pill] = t.s[key];
  const tag = CC.has(key) ? `<div class="cc" style="color:${col}">${esc(t.cc)}</div>` : '';
  return `<div class="card" style="left:${x}px;top:${y}px;width:${w}px;border-color:${col};background:${P.card}">
    <div class="nm" style="color:${P.title}">${NAME[key]}</div>${tag}
    <div class="ds" style="color:${P.text}">${esc(desc)}</div>
    <div class="pill" style="border-color:${col};background:${P.pillFill || 'transparent'};color:${P.title}">${esc(pill)}</div></div>`;
}
const box = (x, y, w, h, fill, stroke = 'none') => `<div class="box" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${fill};${stroke !== 'none' ? `border:1.5px solid ${stroke};` : ''}"></div>`;
const label = (x, y, txt, color, size = 13, weight = 700, extra = '') => `<div class="lb" style="left:${x}px;top:${y}px;color:${color};font-size:${size}px;font-weight:${weight};${extra}">${esc(txt)}</div>`;
function arrowDefs(colors) {
  return colors.map((c, i) => `<marker id="a${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join('');
}
const path = (d, c, m, dash = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" ${dash ? `stroke-dasharray="${dash}"` : ''} ${m !== null ? `marker-end="url(#a${m})"` : ''}/>`;

const CSS = `*{margin:0;box-sizing:border-box}body{font-family:Pretendard,sans-serif;-webkit-font-smoothing:antialiased}
.abs,.card,.box,.lb{position:absolute}.box{border-radius:14px}
.card{height:${CH}px;border:2px solid;border-radius:8px;padding:14px 18px}
.nm{font-size:19px;font-weight:700;letter-spacing:-.1px}.ds{font-size:14.5px;margin-top:6px}
.cc{position:absolute;right:14px;top:18px;font-size:11.5px;font-weight:700}
.pill{display:inline-block;margin-top:10px;border:1.6px solid;border-radius:999px;padding:3px 17px;font-size:14px;font-weight:700}
.lb{white-space:nowrap}.mono{font-family:'JetBrainsMono NFM','JetBrains Mono',monospace}`;

// Design block: dir -> uiux, trunk from uiux down to crit and vqa
function designBlock(t, P, col, ox, oy, arrowIdx) {
  const x1 = ox, x2 = ox + CW + 116, y1 = oy, y2 = oy + CH + 70;
  let h = card(t, 'dir', x1, y1, col, P) + card(t, 'uiux', x2, y1, col, P) + card(t, 'crit', x1, y2, col, P) + card(t, 'vqa', x2, y2, col, P);
  const ay = y1 + CH / 2, jy = y1 + CH + 30, cx1 = x1 + CW / 2, cx2 = x2 + CW / 2;
  const svg = path(`M${x1 + CW},${ay} L${x2 - 2},${ay}`, col, arrowIdx)
    + path(`M${cx2},${y1 + CH} L${cx2},${y2 - 2}`, col, arrowIdx)
    + path(`M${cx2},${jy} L${cx1},${jy} L${cx1},${y2 - 2}`, col, arrowIdx);
  h += label(x1 + CW + 8, ay - 26, t.lab.world, P.text, 13.5, 600, `width:100px;text-align:center`);
  h += label(x1 + CW / 2 + 20, jy - 22, t.lab.built, P.text, 13.5, 600, `background:${P.boxFill};padding:0 6px`);
  return { h, svg, w: x2 + CW - ox, hgt: y2 + CH - oy };
}
function videoBlock(t, P, col, ox, oy, arrowIdx, gy = 60) {
  const x1 = ox, x2 = ox + CW + 116;
  const ys = [oy, oy + CH + gy, oy + 2 * (CH + gy)];
  let h = card(t, 'motion', x1, ys[0], col, P) + card(t, 'video', x2, ys[0], col, P) + card(t, 'readme', x1, ys[1], col, P)
    + card(t, 'vfx', x2, ys[1], col, P) + card(t, 'strobe', x1, ys[2], col, P) + card(t, 'vreview', x2, ys[2], col, P);
  const svg = path(`M${x1 + CW / 2},${ys[0] + CH} L${x1 + CW / 2},${ys[1] - 2}`, col, arrowIdx, '6 5');
  h += label(x1 + CW / 2 + 14, ys[0] + CH + 18, t.lab.cover, P.text, 13.5, 600);
  return { h, svg, hgt: ys[2] + CH - oy };
}

// 3dscenes block: director -> build -> lookdev, lookdev down to review, assets up to build; the note fills the free cell
function threeBlock(t, P, col, ox, oy, arrowIdx, note) {
  const x = [0, 1, 2, 3].map((i) => ox + i * (CW + 128)), y1 = oy, y2 = oy + CH + 56, ay = y1 + CH / 2;
  let h = [['plant', 0, y1], ['director', 1, y1], ['build', 2, y1], ['look', 3, y1], ['web', 1, y2], ['assets', 2, y2], ['review3', 3, y2]]
    .map(([k, c, y]) => card(t, k, x[c], y, col, P)).join('');
  const down = (c) => x[c] + CW / 2;
  const svg = path(`M${x[1] + CW},${ay} L${x[2] - 2},${ay}`, col, arrowIdx) + path(`M${x[2] + CW},${ay} L${x[3] - 2},${ay}`, col, arrowIdx)
    + path(`M${down(3)},${y1 + CH} L${down(3)},${y2 - 2}`, col, arrowIdx) + path(`M${down(2)},${y2} L${down(2)},${y1 + CH + 2}`, col, arrowIdx);
  h += label(x[1] + CW + 4, ay - 26, t.lab.brief, P.text, 13.5, 600, 'width:116px;text-align:center')
    + label(x[2] + CW + 4, ay - 26, t.lab.scene, P.text, 13.5, 600, 'width:116px;text-align:center')
    + label(down(3) + 14, y1 + CH + 17, t.lab.still, P.text, 13.5, 600) + label(down(2) + 14, y1 + CH + 17, t.lab.lib, P.text, 13.5, 600);
  if (note) h += `<div class="box" style="left:${x[0]}px;top:${y2}px;width:${CW}px;height:${CH}px;background:${note.legendFill};border:1.5px solid ${note.legendLine};border-radius:8px;padding:12px 14px;font-size:13px;line-height:1.5;color:${P.text}"><b style="color:${P.title}">${esc(t.note[0])}</b><br>${esc(t.note[1])}</div>`;
  return { h, svg, w: x[3] + CW - ox, hgt: y2 + CH - oy };
}

function mapHTML(lang, theme) {
  const t = T[lang], P0 = MAP[theme], F = P0.fam;
  const W = 1600, H = 1138, FULL_H = 1492; // H ends the upper part; the 3dscenes band sits below it
  const famCol = Object.values(F).map((v) => v[0]);
  const ai = (k) => Object.keys(F).indexOf(k);
  let h = '', svg = '';
  h += label(48, 30, t.title, P0.title, 36, 800, 'letter-spacing:-.6px');
  h += label(48, 84, t.sub, P0.text, 15, 500);
  // left: figures
  const fP = { ...P0, pillFill: F.figures[1] };
  h += label(48, 112, t.fam.figures, F.figures[0]);
  h += box(32, 140, 308, 682, F.figures[1]);
  h += card(t, 'sciviz', 48, 162, F.figures[0], fP) + card(t, 'diagram', 48, 348, F.figures[0], fP) + card(t, 'schematic', 48, 698, F.figures[0], fP);
  h += `<div class="box" style="left:32px;top:846px;width:308px;height:${H - 886}px;background:${P0.legendFill};border:1.5px solid ${P0.legendLine};padding:18px 16px;color:${P0.text};font-size:14.5px;line-height:2.15"><b style="color:${P0.title}">${esc(t.which[0])}</b><br>${t.which.slice(1).map(esc).join('<br>')}</div>`;
  // middle
  const mid = (k, key, y) => { const p = { ...P0, pillFill: F[k][1] }; h += label(472, y - 28, t.fam[k], F[k][0]); h += box(456, y, 308, 148, F[k][1]); h += card(t, key, 470, y + 22, F[k][0], p); };
  mid('documents', 'docx', 140); mid('decks', 'pptx', 322); mid('sheets', 'xlsx', 630);
  h += box(456, 456, 308, 140, F.decks[1]) + card(t, 'talk', 470, 470, F.decks[0], { ...P0, pillFill: F.decks[1] });
  // legend
  const ly = 802; const lg = t.legend;
  let leg = `<div class="box" style="left:456px;top:${ly}px;width:308px;height:${H - 40 - ly}px;background:${P0.legendFill};border:1.5px solid ${P0.legendLine}"></div>`;
  leg += label(472, ly + 16, lg[0], P0.title, 14.5, 700);
  leg += label(530, ly + 50, lg[1], P0.text, 14, 500) + label(530, ly + 80, lg[2], P0.text, 14, 500);
  leg += `<div class="pill lb" style="left:472px;top:${ly + 104}px;margin:0;border-color:${P0.title};color:${P0.title};background:${P0.card}">${esc(lg[3])}</div>` + label(560, ly + 110, lg[4], P0.text, 14, 500);
  const sw = ['figures', 'documents', 'decks', 'design', 'video', 'sheets', 'three'];
  sw.forEach((k, i) => { const x = 472 + (i % 2) * 146, y = ly + 152 + Math.floor(i / 2) * 32; leg += `<div class="abs" style="left:${x}px;top:${y}px;width:18px;height:18px;border:2px solid ${F[k][0]};background:${F[k][1]};border-radius:4px"></div>` + `<div class="lb mono" style="left:${x + 28}px;top:${y - 2}px;color:${P0.text};font-size:15px">${k === 'video' ? 'video-covers' : k === 'three' ? '3dscenes' : k}</div>`; });
  h += leg;
  const lgA = famCol.length;
  svg += path(`M472,${ly + 59} L516,${ly + 59}`, P0.legendArrow, lgA) + path(`M472,${ly + 89} L516,${ly + 89}`, P0.legendArrow, lgA, '6 5');
  // handoff arrows
  const A = ai('figures');
  svg += path(`M326,214 L468,214`, F.figures[0], A);
  svg += path(`M326,242 L356,242 L356,384 L468,384`, F.figures[0], A);
  svg += path(`M326,420 L468,420`, F.figures[0], A);
  svg += path(`M356,384 L356,522 L468,522`, F.figures[0], A);
  h += label(360, 192, t.lab.chart, P0.text, 13.5, 600, 'width:100px;text-align:center');
  h += label(364, 362, t.lab.chart, P0.text, 13.5, 600, 'width:100px;text-align:center');
  h += label(340, 398, t.lab.diagram, P0.text, 13.5, 600, 'width:130px;text-align:center');
  h += label(342, 532, t.lab.figs, P0.text, 13.5, 600, 'width:112px;text-align:center');
  // right: design
  const dP = { ...P0, pillFill: F.design[1], boxFill: F.design[1] };
  h += label(864, 112, t.fam.design, F.design[0]);
  h += box(848, 140, 720, 320, F.design[1]);
  const d = designBlock(t, dP, F.design[0], 870, 160, ai('design')); h += d.h; svg += d.svg;
  // right: video
  const vP = { ...P0, pillFill: F.video[1] };
  h += label(864, 482, t.fam.video, F.video[0]);
  h += box(848, 510, 720, H - 40 - 510, F.video[1]);
  const v = videoBlock(t, vP, F.video[0], 870, 530, ai('video'), 123); h += v.h; svg += v.svg;
  // bottom: 3dscenes
  const tP = { ...P0, pillFill: F.three[1] }, by = 1148;
  h += label(48, by - 28, t.fam.three, F.three[0]);
  h += box(32, by, 1536, 308, F.three[1]);
  const b = threeBlock(t, tP, F.three[0], 48, by + 22, ai('three'), P0); h += b.h; svg += b.svg;
  svg += path(`M326,766 L398,766 L398,${by + 22 + CH / 2} L330,${by + 22 + CH / 2}`, F.figures[0], A);
  h += label(406, 766, t.lab.pid, P0.text, 13.5, 600, 'transform:rotate(90deg);transform-origin:0 0;margin-left:20px');
  return page(W, FULL_H, P0.bg, h, `<defs>${arrowDefs([...famCol, P0.legendArrow])}</defs>${svg}`);
}

// decks slice: both figure skills on the left feed both deck skills on the right
function decksHTML(lang, theme) {
  const t = T[lang], S = SLICE[theme], F = S.fam, x2 = 22 + CW + 160, y2 = 58 + CH + 34, W = x2 + CW + 22, H = y2 + CH + 38;
  const a = F.figures[0], tx = 22 + CW + 112, y = [58 + CH / 2, y2 + CH / 2];
  let h = '', svg = '';
  [['figures', ['sciviz', 'diagram'], 22], ['decks', ['pptx', 'talk'], x2]].forEach(([k, keys, x]) => {
    h += box(x - 16, 34, CW + 32, H - 40, F[k][1]) + label(x, 12, k === 'figures' ? k : t.fam[k], F[k][2], 14, 700);
    keys.forEach((key, i) => { h += card(t, key, x, [58, y2][i], F[k][0], { ...S, pillFill: F[k][1] }); });
  });
  y.forEach((v) => { svg += path(`M${22 + CW},${v} L${x2 - 2},${v}`, a, 0); });
  svg += path(`M${tx},${y[0]} L${tx},${y[1]}`, a, null);
  h += label(22 + CW + 16, y[0] - 24, t.lab.chart, S.text, 13, 600, 'width:96px;text-align:center')
    + label(22 + CW + 16, y[1] - 24, t.lab.diagram, S.text, 13, 600, 'width:96px;text-align:center');
  return page(W, H, S.bg, h, `<defs>${arrowDefs([a])}</defs>${svg}`);
}

function sliceHTML(kind, lang, theme) {
  const t = T[lang], S = SLICE[theme], [col, fill, lab] = S.fam[kind];
  const P = { ...S, pillFill: fill, boxFill: fill };
  const head = kind === 'design' ? t.fam.design : kind === 'video' ? t.fam.video : kind === 'three' ? t.fam.three : t.fam.sheets;
  let h = label(22, 12, head, lab, 14, 700), svg = '', W, H;
  if (kind === 'design') {
    const d = designBlock(t, P, col, 22, 58, 0); W = d.w + 44; H = 58 + d.hgt + 38;
    h = box(6, 34, W - 12, H - 40, fill) + h + d.h; svg = d.svg;
  } else if (kind === 'video') {
    const v = videoBlock(t, P, col, 22, 58, 0); W = 2 * CW + 116 + 60; H = 58 + v.hgt + 38;
    h = box(6, 34, W - 12, H - 40, fill) + h + v.h; svg = v.svg;
  } else if (kind === 'three') {
    const b = threeBlock(t, P, col, 22, 58, 0, null); W = b.w + 44; H = 58 + b.hgt + 38;
    h = box(6, 34, W - 12, H - 40, fill) + h + b.h; svg = b.svg;
  } else {
    W = CW + 60; H = 58 + CH + 38;
    h = box(6, 34, W - 12, H - 40, fill) + h + card(t, 'xlsx', 22, 58, col, P);
  }
  return page(W, H, S.bg, h, `<defs>${arrowDefs([col])}</defs>${svg}`);
}

function page(W, H, bg, html, svg) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}body{width:${W}px;height:${H}px;background:${bg};position:relative;overflow:hidden}</style></head><body>${html}<svg class="abs" style="left:0;top:0;pointer-events:none" width="${W}" height="${H}">${svg}</svg></body></html>`;
}

const browser = await chromium.launch({ executablePath: CHROME });
const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1600, height: 1400 } });
const pg = await ctx.newPage();
async function shot(html, file) {
  await pg.setContent(html); await pg.evaluate(() => document.fonts.ready);
  const { w, h } = await pg.evaluate(() => ({ w: document.body.offsetWidth, h: document.body.offsetHeight }));
  const p2 = await ctx.newPage(); await p2.setViewportSize({ width: w, height: h });
  await p2.setContent(html); await p2.evaluate(() => document.fonts.ready); await p2.waitForTimeout(100);
  await p2.screenshot({ path: `${OUT}/${file}` }); await p2.close();
}
for (const lang of ['en', 'ko']) for (const theme of ['light', 'dark']) {
  await shot(mapHTML(lang, theme), `skill-map.${lang}.${theme}.png`);
  await shot(decksHTML(lang, theme), `decks.${lang}.${theme}.png`);
  for (const [k, f] of [['design', 'design'], ['video', 'video-covers'], ['sheets', 'sheets'], ['three', '3dscenes']]) await shot(sliceHTML(k, lang, theme), `${f}.${lang}.${theme}.png`);
}
await browser.close();
console.log('done');
