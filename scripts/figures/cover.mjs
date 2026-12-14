import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const CHROME = process.env.CHROME; // Chromium path; unset uses playwright's own browser
const [mode = 'stills', ...themes] = process.argv.slice(2);
const OUT = process.env.OUT || '.';
const b = await chromium.launch({ executablePath: CHROME });
const pg = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await pg.goto('file://' + new URL('./cover.html', import.meta.url).pathname);
await pg.evaluate(() => document.fonts.ready);
for (const th of themes.length ? themes : ['dark', 'light']) {
  await pg.evaluate((t) => window.setTheme(t), th);
  if (mode === 'stills') {
    mkdirSync(`${OUT}/stills`, { recursive: true });
    for (const t of [0.4, 1.3, 4.5, 7.9]) { await pg.evaluate((x) => window.render(x), t); await pg.screenshot({ path: `${OUT}/stills/${th}-${t}.png` }); }
  } else {
    mkdirSync(`${OUT}/frames/${th}`, { recursive: true });
    for (let i = 0; i < 252; i++) { await pg.evaluate((x) => window.render(x), i / 30); await pg.screenshot({ path: `${OUT}/frames/${th}/${String(i).padStart(4, '0')}.png` }); }
  }
}
await b.close();
console.log('ok');
