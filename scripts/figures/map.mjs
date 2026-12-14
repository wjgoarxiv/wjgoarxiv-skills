// Skill map + family slices, rendered to PNG at 2x with headless Chromium.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const OUT = process.argv[2] || './out';
mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME; // Chromium path; unset uses playwright's own browser

const T = {
  en: {
    title: 'Fifteen skills, six families, and what they hand each other',
    sub: 'Each skill makes one kind of file. Charts and diagrams flow into decks and documents; a chosen direction flows into the build, and the build into its checks.',
    fam: { figures: 'figures · 3 skills', documents: 'documents', decks: 'decks', sheets: 'sheets', design: 'design · 4 skills', video: 'video-covers · 5 skills' },
    cc: 'Claude Code only',
    lab: { chart: 'chart PNG', diagram: 'diagram PNG', built: 'built interface', cover: 'cover loop', world: 'locked world' },
    which: ['Which figure skill?', 'Measured data → the plot', 'An idea or a system → diagram', 'Real hardware → schematic'],
    legend: ['Reading the map', 'A handoff the skill names', 'A pairing that suits a README', 'output', 'The file the skill makes'],
    note: ['Claude Code only:', 'ui-direction, design-critique, video,', 'lit-strobe-reel and agentvfx.', 'The other six agents get the other ten.'],
    s: {
      sciviz: ['Plots of measured data', 'publication figure'], diagram: ['Pictures of ideas and systems', 'diagram SVG + PNG'],
      schematic: ['Real equipment and piping', 'P&ID · cutaway SVG'], docx: ['Reports, briefs, manuscripts', 'document .docx'],
      pptx: ['Decks with native charts', 'deck .pptx'], xlsx: ['Workbooks with live formulas', 'workbook .xlsx'],
      uiux: ['Builds pages and app screens', 'interface'], vqa: ['Checks a built interface', 'visual QA report'],
      dir: ['Settles the concept before the build', 'three directions · world'], crit: ['Judges the result, blind', 'five notes · verdict'],
      motion: ['Short films and cover loops', 'film · cover loop'], readme: ['READMEs with inspected covers', 'README'],
      video: ['Picks the right video skill', 'one of four skills'], vfx: ['Music-reactive shader clips', 'VFX clip · loop'],
      strobe: ['16:9 strobe reels with sound', 'reel with sound'],
    },
  },
  ko: {
    title: '여섯 패밀리, 열다섯 스킬, 그리고 서로 주고받는 것',
    sub: '스킬마다 만드는 파일이 정해져 있습니다. 차트와 다이어그램은 발표자료와 문서로, 고른 방향은 화면 제작으로, 완성된 화면은 점검으로 넘어갑니다.',
    fam: { figures: 'figures · 그림', documents: 'documents · 문서', decks: 'decks · 발표자료', sheets: 'sheets · 엑셀', design: 'design · 디자인 · 스킬 4개', video: 'video-covers · 영상과 커버 · 스킬 5개' },
    cc: 'Claude Code 전용',
    lab: { chart: '차트 PNG', diagram: '다이어그램 PNG', built: '완성된 화면', cover: '커버 루프', world: '고정한 world' },
    which: ['어떤 그림 스킬을 쓸까', '측정한 데이터라면 → 플롯', '아이디어나 시스템 → 다이어그램', '실제 장비와 배관 → 설비 도면'],
    legend: ['지도 읽는 법', '스킬 문서가 직접 넘기는 결과물', 'README에 함께 쓰면 좋은 조합', '결과물', '스킬이 만들어 내는 파일'],
    note: ['Claude Code 전용:', 'ui-direction, design-critique, video,', 'lit-strobe-reel, agentvfx', '다른 여섯 에이전트에는 나머지 열 개가 들어갑니다.'],
    s: {
      sciviz: ['측정한 데이터로 그린 출판용 그림', '출판용 그림'], diagram: ['아이디어와 시스템의 구조도', '다이어그램 SVG + PNG'],
      schematic: ['실제 장비, 배관, 계기', 'P&ID · 단면도 SVG'], docx: ['보고서, 기획서, 논문 원고', '문서 .docx'],
      pptx: ['편집 가능한 차트가 든 발표자료', '발표자료 .pptx'], xlsx: ['수식이 살아 있는 엑셀 파일', '엑셀 .xlsx'],
      uiux: ['페이지와 앱 화면 만들기', '인터페이스'], vqa: ['만든 화면을 여러 크기로 점검', '시각 QA 보고서'],
      dir: ['만들기 전에 컨셉을 정하기', '방향 셋 · world'], crit: ['결과를 블라인드로 평가', '메모 다섯 · 판정'],
      motion: ['짧은 영상과 README 커버 루프', '영상 · 커버 루프'], readme: ['검수한 커버를 단 README', 'README'],
      video: ['맞는 영상 스킬을 골라 실행', '네 스킬 가운데 하나'], vfx: ['음악에 반응하는 셰이더 클립', 'VFX 클립 · 루프'],
      strobe: ['소리까지 붙은 16:9 점멸 릴', '소리 붙은 릴'],
    },
  },
};
const NAME = { sciviz: 'lit-scientific-visualization', diagram: 'lit-diagram-drawer', schematic: 'lit-schematic', docx: 'lit-docx', pptx: 'lit-pptx', xlsx: 'lit-xlsx', uiux: 'frontend-ui-ux', vqa: 'visual-qa', dir: 'ui-direction', crit: 'design-critique', motion: 'lit-typographic-motion', readme: 'readme-studio', video: 'video', vfx: 'agentvfx', strobe: 'lit-strobe-reel' };
const CC = new Set(['dir', 'crit', 'video', 'vfx', 'strobe']);

// Tokyo Night day / night for the map
const MAP = {
  light: { bg: '#e1e2e7', title: '#3760bf', text: '#3b4261', card: '#e9e9ed', arrow: '#2e7de9', legendFill: '#d0d5e3', legendLine: '#a8aecb', legendArrow: '#6172b0',
    fam: { figures: ['#2e7de9', '#d0dcef'], documents: ['#8c6c3e', '#e2dcd8'], decks: ['#b15c00', '#e5d9cf'], design: ['#9854f1', '#e0d7f2'], video: ['#587539', '#d9ddd6'], sheets: ['#118c74', '#d2e3e0'] } },
  dark: { bg: '#1a1b26', title: '#c0caf5', text: '#a9b1d6', card: '#16161e', arrow: '#7aa2f7', legendFill: '#232638', legendLine: '#3b4261', legendArrow: '#7982a9',
    fam: { figures: ['#7aa2f7', '#232a43'], documents: ['#e0af68', '#2f2a28'], decks: ['#ff9e64', '#322826'], design: ['#bb9af7', '#2c2840'], video: ['#9ece6a', '#262e26'], sheets: ['#73daca', '#1f302f'] } },
};
// slice palette (the family pictures keep their own look)
const SLICE = {
  light: { bg: '#f7f7f3', title: '#202c2f', text: '#5b6b6f', card: '#ffffff',
    fam: { design: ['#2e7d7a', '#ddefec', '#2a706d'], video: ['#8c4a86', '#f1e2ef', '#8c4a86'], sheets: ['#3f8a45', '#e1efdf', '#2f6b33'] } },
  dark: { bg: '#172327', title: '#f1f3ee', text: '#a8b4b2', card: '#1d2b2f',
    fam: { design: ['#6cc4bd', '#1f3b3a', '#6cc4bd'], video: ['#d493cb', '#3a2738', '#d493cb'], sheets: ['#8ccf8e', '#22392a', '#8ccf8e'] } },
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
function videoBlock(t, P, col, ox, oy, arrowIdx, withNote, noteFill, noteLine) {
  const x1 = ox, x2 = ox + CW + 116, gy = 60;
  const ys = [oy, oy + CH + gy, oy + 2 * (CH + gy)];
  let h = card(t, 'motion', x1, ys[0], col, P) + card(t, 'video', x2, ys[0], col, P) + card(t, 'readme', x1, ys[1], col, P)
    + card(t, 'vfx', x2, ys[1], col, P) + card(t, 'strobe', x1, ys[2], col, P);
  const svg = path(`M${x1 + CW / 2},${ys[0] + CH} L${x1 + CW / 2},${ys[1] - 2}`, col, arrowIdx, '6 5');
  h += label(x1 + CW / 2 + 14, ys[0] + CH + 18, t.lab.cover, P.text, 13.5, 600);
  if (withNote) {
    h += `<div class="box" style="left:${x2}px;top:${ys[2]}px;width:${CW}px;height:${CH}px;background:${noteFill};border:1.5px solid ${noteLine};border-radius:8px;padding:12px 14px;font-size:12.5px;line-height:1.55;color:${P.text}"><b style="color:${P.title}">${esc(t.note[0])}</b><br>${t.note.slice(1).map(esc).join('<br>')}</div>`;
  }
  return { h, svg, hgt: ys[2] + CH - oy };
}

function mapHTML(lang, theme) {
  const t = T[lang], P0 = MAP[theme], F = P0.fam;
  const W = 1600, H = 1012;
  const famCol = Object.values(F).map((v) => v[0]);
  const ai = (k) => Object.keys(F).indexOf(k);
  let h = '', svg = '';
  h += label(48, 30, t.title, P0.title, 36, 800, 'letter-spacing:-.6px');
  h += label(48, 84, t.sub, P0.text, 15, 500);
  // left: figures
  const fP = { ...P0, pillFill: F.figures[1] };
  h += label(48, 112, t.fam.figures, F.figures[0]);
  h += box(32, 140, 308, 556, F.figures[1]);
  h += card(t, 'sciviz', 48, 162, F.figures[0], fP) + card(t, 'diagram', 48, 348, F.figures[0], fP) + card(t, 'schematic', 48, 572, F.figures[0], fP);
  h += `<div class="box" style="left:32px;top:720px;width:308px;height:${H - 760}px;background:${P0.legendFill};border:1.5px solid ${P0.legendLine};padding:18px 16px;color:${P0.text};font-size:14.5px;line-height:2.15"><b style="color:${P0.title}">${esc(t.which[0])}</b><br>${t.which.slice(1).map(esc).join('<br>')}</div>`;
  // middle
  const mid = (k, key, y) => { const p = { ...P0, pillFill: F[k][1] }; h += label(472, y - 28, t.fam[k], F[k][0]); h += box(456, y, 308, 148, F[k][1]); h += card(t, key, 470, y + 22, F[k][0], p); };
  mid('documents', 'docx', 140); mid('decks', 'pptx', 322); mid('sheets', 'xlsx', 504);
  // legend
  const ly = 676; const lg = t.legend;
  let leg = `<div class="box" style="left:456px;top:${ly}px;width:308px;height:${H - 40 - ly}px;background:${P0.legendFill};border:1.5px solid ${P0.legendLine}"></div>`;
  leg += label(472, ly + 16, lg[0], P0.title, 14.5, 700);
  leg += label(530, ly + 50, lg[1], P0.text, 14, 500) + label(530, ly + 80, lg[2], P0.text, 14, 500);
  leg += `<div class="pill lb" style="left:472px;top:${ly + 104}px;margin:0;border-color:${P0.title};color:${P0.title};background:${P0.card}">${esc(lg[3])}</div>` + label(560, ly + 110, lg[4], P0.text, 14, 500);
  const sw = ['figures', 'documents', 'decks', 'design', 'video', 'sheets'];
  sw.forEach((k, i) => { const x = 472 + (i % 2) * 146, y = ly + 152 + Math.floor(i / 2) * 32; leg += `<div class="abs" style="left:${x}px;top:${y}px;width:18px;height:18px;border:2px solid ${F[k][0]};background:${F[k][1]};border-radius:4px"></div>` + `<div class="lb mono" style="left:${x + 28}px;top:${y - 2}px;color:${P0.text};font-size:15px">${k === 'video' ? 'video-covers' : k}</div>`; });
  h += leg;
  const lgA = famCol.length;
  svg += path(`M472,${ly + 59} L516,${ly + 59}`, P0.legendArrow, lgA) + path(`M472,${ly + 89} L516,${ly + 89}`, P0.legendArrow, lgA, '6 5');
  // handoff arrows
  const A = ai('figures');
  svg += path(`M326,214 L468,214`, F.figures[0], A);
  svg += path(`M326,242 L356,242 L356,384 L468,384`, F.figures[0], A);
  svg += path(`M326,420 L468,420`, F.figures[0], A);
  h += label(360, 192, t.lab.chart, P0.text, 13.5, 600, 'width:100px;text-align:center');
  h += label(364, 362, t.lab.chart, P0.text, 13.5, 600, 'width:100px;text-align:center');
  h += label(340, 398, t.lab.diagram, P0.text, 13.5, 600, 'width:130px;text-align:center');
  // right: design
  const dP = { ...P0, pillFill: F.design[1], boxFill: F.design[1] };
  h += label(864, 112, t.fam.design, F.design[0]);
  h += box(848, 140, 720, 320, F.design[1]);
  const d = designBlock(t, dP, F.design[0], 870, 160, ai('design')); h += d.h; svg += d.svg;
  // right: video
  const vP = { ...P0, pillFill: F.video[1] };
  h += label(864, 482, t.fam.video, F.video[0]);
  h += box(848, 510, 720, H - 40 - 510, F.video[1]);
  const v = videoBlock(t, vP, F.video[0], 870, 530, ai('video'), true, P0.legendFill, P0.legendLine); h += v.h; svg += v.svg;
  return page(W, H, P0.bg, h, `<defs>${arrowDefs([...famCol, P0.legendArrow])}</defs>${svg}`);
}

function sliceHTML(kind, lang, theme) {
  const t = T[lang], S = SLICE[theme], [col, fill, lab] = S.fam[kind];
  const P = { ...S, pillFill: fill, boxFill: fill };
  const head = kind === 'design' ? t.fam.design : kind === 'video' ? t.fam.video : t.fam.sheets;
  let h = label(22, 12, head, lab, 14, 700), svg = '', W, H;
  if (kind === 'design') {
    const d = designBlock(t, P, col, 22, 58, 0); W = d.w + 44; H = 58 + d.hgt + 38;
    h = box(6, 34, W - 12, H - 40, fill) + h + d.h; svg = d.svg;
  } else if (kind === 'video') {
    const v = videoBlock(t, P, col, 22, 58, 0, false); W = 2 * CW + 116 + 60; H = 58 + v.hgt + 38;
    h = box(6, 34, W - 12, H - 40, fill) + h + v.h; svg = v.svg;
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
const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1600, height: 1020 } });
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
  for (const [k, f] of [['design', 'design'], ['video', 'video-covers'], ['sheets', 'sheets']]) await shot(sliceHTML(k, lang, theme), `${f}.${lang}.${theme}.png`);
}
await browser.close();
console.log('done');
