import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const CHROME = process.env.CHROME; // Chromium path; unset uses playwright's own browser
const SRC = new URL('../../docs/assets/schematic', import.meta.url).pathname;
const OUT = process.argv[2] || './out';
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: CHROME });
const pg = await b.newPage({ viewport: { width: 1585, height: 2144 } });
const jobs = [['en', '', 'light'], ['en', '.dark', 'dark'], ['ko', '', 'light'], ['ko', '.dark', 'dark']];
for (const [lang, suf, th] of jobs) {
  const bg = th === 'dark' ? '#1a1b26' : '#e1e2e7', ink = th === 'dark' ? '#c0caf5' : '#3760bf', pur = th === 'dark' ? '#bb9af7' : '#9854f1';
  const lab = lang === 'en' ? 'Design · 4 skills' : '디자인 · 스킬 4개';
  const t = (x, y, s, c) => `<div style="position:absolute;left:${x}px;top:${y - 10}px;line-height:22px;font-size:19px;color:${c};white-space:nowrap">${s}</div>`;
  const html = `<html><body style="margin:0;font-family:Arial,'Apple SD Gothic Neo',sans-serif;-webkit-font-smoothing:antialiased">
  <img src="file://${SRC}/skill-plant.${lang}${suf}.png" style="position:absolute;left:0;top:0">
  <div style="position:absolute;left:330px;top:926px;width:212px;height:31px;background:${bg}"></div>
  <div style="position:absolute;left:330px;top:${942 - 10}px;width:212px;text-align:center;line-height:22px;font-size:20px;color:${pur}">${lab}</div>
  ${t(867, 1904, 'ui-direction', ink)}${t(867, 1943, 'design-critique', ink)}
  ${process.env.CHECK ? t(867, 1827, 'frontend-ui-ux', 'red') : ''}
  </body></html>`;
  writeFileSync(`${OUT}/plant-tmp.html`, html); await pg.goto('file://' + new URL(`${OUT}/plant-tmp.html`, 'file://' + process.cwd() + '/').pathname); await pg.waitForLoadState('load'); await pg.evaluate(() => document.fonts.ready);
  await pg.screenshot({ path: `${OUT}/skill-plant.${lang}${suf}.png` });
}
await b.close(); console.log('ok');
