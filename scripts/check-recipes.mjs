// Runs every library recipe of design:frontend-ui-ux the way a user would: the kit, the pinned files, one HTML
// file, a real browser. Writes a contact sheet to look at.
//
//   node scripts/check-recipes.mjs [--dir <recipes folder>] [--only a,b] [--out <folder>] [--built <folder>]
//
// A recipe with recipe.html is added and inlined here. A React recipe (recipe.jsx) needs a build first: give the
// folder that holds <id>/index.html with --built, or it is listed as not rendered and the run fails.
// `data-try` on one control of a recipe names the thing to press: it must change the picture, and under reduced
// motion the change must be there at once.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { download, main as libraryMain } from '../plugins/design/skills/frontend-ui-ux/scripts/add-library.mjs';
import { initLock, kitStyles, tokensCss } from '../plugins/design/skills/frontend-ui-ux/scripts/design-lock.mjs';
import { runProbe } from '../plugins/design/skills/frontend-ui-ux/scripts/interface-probe.mjs';
import { probeBrowserDriver, runBrowserCommand } from '../plugins/design/skills/browser-drive/scripts/capability-probe.mjs';

const SKILL = fileURLToPath(new URL('../plugins/design/skills/frontend-ui-ux', import.meta.url));
export const MAX_KB = 60;
export const MAX_NOTE_LINES = 25;
const VIEWS = [['390', 390, 844, []], ['1440', 1440, 900, []], ['390-reduced-motion', 390, 844, ['reduced-motion']]];

// Every custom property the kit gives a page.
const KIT_NAMES = new Set(`${tokensCss(kitStyles().find((style) => style.id === 'graphite'), [])}${readFileSync(path.join(SKILL, 'kit/components.css'), 'utf8')}`.match(/--[a-z][\w-]*(?=\s*:)/gu));

// What can be said without a browser. `record` is the library's catalogue entry.
export function staticFaults(dir, record) {
  const id = path.basename(dir);
  if (!record) return [`${id}: no such library in the catalogue`];
  const faults = [];
  const read = (name) => (existsSync(path.join(dir, name)) ? readFileSync(path.join(dir, name), 'utf8') : null);
  const notes = read('notes.md');
  const react = existsSync(path.join(dir, 'recipe.jsx'));
  const code = read(react ? 'recipe.jsx' : 'recipe.html');
  if (!notes) faults.push('no notes.md');
  else {
    if (notes.trimEnd().split('\n').length > MAX_NOTE_LINES) faults.push(`notes.md is longer than ${MAX_NOTE_LINES} lines`);
    for (const word of ['Use when:', 'Not when:', 'Reduced motion:', 'Without script:', 'In an existing project:']) if (!notes.includes(word)) faults.push(`notes.md lacks "${word}"`);
  }
  if (!code) return [...faults, 'no recipe.html or recipe.jsx'].map((fault) => `${id}: ${fault}`);
  const extra = readdirSync(dir).filter((name) => !['notes.md', 'recipe.html', 'recipe.jsx', 'recipe.css'].includes(name));
  if (extra.length) faults.push(`files that do not belong: ${extra.join(', ')}`);
  if (/(?:\b(?:src|href)\s*=\s*["']|\burl\(\s*["']?|\bimport\s*(?:\(\s*)?["']|\bfrom\s*["']|\bfetch\(\s*["'`])(?:https?:)?\/\//u.test(code.replace(/<a\b[^>]*>/gu, ''))) faults.push('loads something from the network');
  if (/#[0-9a-f]{3,8}\b(?!["']?\s*(?:>|\)))|\b(?:rgb|hsl)a?\(/iu.test(code.replace(/(?:href|for|aria-\w+)="#[^"]*"|url\(#[^)]*\)|getElementById\([^)]*\)|querySelector(?:All)?\([^)]*\)/gu, ''))) faults.push('sets its own colours; use the kit tokens');
  const own = new Set(code.match(/--[a-z][\w-]*(?=\s*:|['"]\s*,)/gu));
  const unknown = [...new Set([...code.matchAll(/var\((--[\w-]+)\s*\)/gu)].map((match) => match[1]))].filter((name) => !own.has(name) && !KIT_NAMES.has(name));
  if (unknown.length) faults.push(`uses names the kit does not have: ${unknown.join(', ')}`);
  if (code.length > 9000) faults.push('longer than 9,000 characters');
  if (!react) {
    if (!code.includes(`vendor/${id}/`)) faults.push(`does not load vendor/${id}/`);
    for (const name of ['ui/tokens.css', 'ui/components.css']) if (!code.includes(name)) faults.push(`does not use ${name}`);
    for (const [, name] of code.matchAll(new RegExp(`vendor/${id}/([^"']+)`, 'gu'))) if (!record.npm?.files?.includes(name)) faults.push(`loads ${name}, which the catalogue does not name`);
    if (record.terms.kind === 'free' && !(record.npm?.kb <= MAX_KB)) faults.push(`library files are ${record.npm?.kb} KB, over ${MAX_KB}`);
  }
  if (record.terms.kind === 'unclear') faults.push('its licence is unclear');
  return faults.map((fault) => `${id}: ${fault}`);
}

// ---- in the page (sent as text, so each stands alone) ------------------------------------------------
function outsideRequests() {
  return performance.getEntriesByType('resource').map((entry) => entry.name).filter((name) => /^https?:/u.test(name));
}
// Headings, paragraphs and list items a reader without script would not see.
function hiddenText() {
  const all = [...document.querySelectorAll('h1,h2,h3,p,li,figcaption')].filter((element) => element.textContent.trim() && !element.closest('[hidden]'));
  const unseen = all.filter((element) => !element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !element.getBoundingClientRect().height);
  return { shown: all.length - unseen.length, unseen: unseen.map((element) => element.textContent.trim().slice(0, 60)) };
}

// Packages are fetched once per machine; add-library checks the hash of what this returns.
async function cachedDownload(url) {
  const dir = path.join(tmpdir(), 'recipe-packages');
  const file = path.join(dir, createHash('sha256').update(url).digest('hex'));
  if (existsSync(file)) return readFileSync(file);
  const body = await download(url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, body);
  return body;
}

// One browser page; `act` gets the helpers and returns faults.
function visit(command, name, { width, height, media = [] }, url, act) {
  const session = `recipe-${process.pid}-${name}`;
  const run = (args, input) => runBrowserCommand(command, ['--session', session, ...args], { encoding: 'utf8', timeout: 30_000, env: { ...process.env, AGENT_BROWSER_HIDE_SCROLLBARS: 'true', AGENT_BROWSER_IDLE_TIMEOUT_MS: '120000' }, ...(input === undefined ? {} : { input }) });
  const must = (args, input) => {
    const result = run(args, input);
    if (result?.status !== 0 || result.error) throw new Error(`${args.slice(0, 2).join(' ')}: ${result?.error?.code ?? (result?.stderr || result?.stdout || 'failed').trim().slice(0, 200)}`);
    return result.stdout;
  };
  const listed = (kind) => {
    const data = JSON.parse(must([kind, '--json'])).data ?? {};
    return (data.errors ?? data.messages ?? []).filter((item) => kind === 'errors' || ['error', 'warning'].includes(item.type ?? item.level)).map((item) => String(item.text ?? item.message ?? JSON.stringify(item)).slice(0, 200));
  };
  try {
    must(['set', 'viewport', String(width), String(height)]);
    must(['set', 'media', 'light', ...media]);
    must(['open', url]);
    must(['wait', '1500']);
    return act({
      must, listed,
      evaluate: (fn) => JSON.parse(JSON.parse(must(['eval', '--json', '--stdin'], `JSON.stringify((${fn})())`)).data.result),
      shot: (file) => { must(['screenshot', file]); return readFileSync(file); },
    });
  } catch (error) {
    return [`${name}: ${error.message}`];
  } finally {
    run(['close']);
  }
}

async function checkOne(dir, record, { out, built, command }) {
  const id = path.basename(dir);
  const faults = staticFaults(dir, record);
  if (!record) return { id, faults, shots: [] };
  const say = (fault) => faults.push(`${id}: ${fault}`);
  const work = mkdtempSync(path.join(tmpdir(), `recipe-${id}-`));
  const shots = [];
  try {
    let page = path.join(work, 'page.html');
    if (existsSync(path.join(dir, 'recipe.jsx'))) {
      page = built && path.join(path.resolve(built), id, 'index.html');
      if (!page || !existsSync(page)) { say('not rendered: a React recipe needs --built'); return { id, faults, shots }; }
    } else {
      const site = path.join(work, 'site');
      mkdirSync(site);
      initLock({ dir: site, family: 'landing', styleId: 'graphite' });
      rmSync(path.join(site, 'design.lock.json')); // a recipe is one section, not a page that must follow a lock
      const lines = [];
      const write = (line) => lines.push(line);
      if (await libraryMain(['add', id, '--dir', site], { write, fetcher: cachedDownload })) { say(lines.join(' ')); return { id, faults, shots }; }
      writeFileSync(path.join(site, 'recipe.html'), readFileSync(path.join(dir, 'recipe.html')));
      if (await libraryMain(['inline', path.join(site, 'recipe.html'), '--out', page], { write })) { say(lines.join(' ')); return { id, faults, shots }; }
    }
    const pictures = path.join(out, id);
    mkdirSync(pictures, { recursive: true });

    const report = await runProbe({ target: page, out: path.join(work, 'probe'), viewports: VIEWS.map(([view]) => view), scope: 'fix' });
    for (const [view] of VIEWS) if (!report.manifest.viewports_run.includes(view)) say(`the probe did not run at ${view}`);
    for (const finding of report.findings) if (finding.severity === 'HIGH' && finding.tier !== 'not_verified') say(`HIGH ${finding.rule} at ${finding.viewport}: ${finding.selector} ${finding.value}`);

    const url = pathToFileURL(page).href;
    for (const [view, width, height, media] of VIEWS) {
      const file = (name) => path.join(pictures, `${view}${name}.png`);
      faults.push(...visit(command, `${id}-${view}`, { width, height, media }, url, ({ must, listed, evaluate, shot }) => {
        const found = [];
        const before = shot(file(''));
        shots.push(file(''));
        const still = media.length > 0;
        if (still) {
          must(['wait', '900']);
          if (!before.equals(shot(file('-later')))) found.push('something moves under reduced motion');
        }
        if (evaluate('() => document.querySelectorAll("[data-try]").length')) {
          // The page is scrolled to the control first, so the two pictures differ only by what the press did.
          must(['scrollintoview', '[data-try]']);
          must(['wait', '400']);
          const ready = shot(file('-ready'));
          must(['click', '[data-try]']);
          const pressed = shot(file('-pressed'));
          must(['wait', '1500']);
          const settled = shot(file('-after'));
          shots.push(file(still ? '-after' : '-pressed'));
          if (ready.equals(settled) && ready.equals(pressed)) found.push('pressing the data-try control changes nothing');
          if (still && !pressed.equals(settled)) found.push('the change after a press still moves under reduced motion');
        }
        found.push(...evaluate(outsideRequests).map((name) => `asks the network for ${name}`));
        found.push(...listed('errors').map((text) => `page error: ${text}`), ...listed('console').map((text) => `console: ${text}`));
        return found.map((fault) => `${id}: at ${view}, ${fault}`);
      }));
    }

    if (!existsSync(path.join(dir, 'recipe.jsx'))) {
      const bare = path.join(work, 'no-script.html');
      writeFileSync(bare, readFileSync(page, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/giu, ''));
      faults.push(...visit(command, `${id}-no-script`, { width: 390, height: 844 }, pathToFileURL(bare).href, ({ evaluate, shot }) => {
        shot(path.join(pictures, '390-no-script.png'));
        const text = evaluate(hiddenText);
        return [...(text.shown < 2 ? ['almost nothing to read'] : []), ...text.unseen.map((item) => `"${item}" is not shown`)].map((fault) => `${id}: without script, ${fault}`);
      }));
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return { id, faults, shots };
}

function contactSheet(results, out, command) {
  const cell = (file) => `<figure><img src="${pathToFileURL(file).href}"><figcaption>${path.basename(file, '.png')}</figcaption></figure>`;
  const rows = results.map(({ id, faults, shots }) => `<section><h2>${id} ${faults.length ? 'FAIL' : 'ok'}</h2><div>${shots.map(cell).join('')}</div></section>`);
  const page = path.join(out, 'sheet.html');
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><title>Recipes</title><style>body{font:16px system-ui;margin:16px;background:#ddd}section{break-inside:avoid;margin-bottom:20px}h2{margin:0 0 6px;font-size:18px}div{display:flex;gap:10px;align-items:start}figure{margin:0}img{height:300px;border:1px solid #888}figcaption{font-size:12px}</style>${rows.join('\n')}`);
  for (let at = 0; at < results.length; at += 5) {
    const part = path.join(out, `sheet-${at / 5 + 1}.html`);
    writeFileSync(part, readFileSync(page, 'utf8').replace(rows.join('\n'), () => rows.slice(at, at + 5).join('\n')));
    const faults = visit(command, `sheet-${at}`, { width: 1500, height: 30 + 375 * Math.min(5, results.length - at) }, pathToFileURL(part).href, ({ shot }) => { shot(part.replace(/html$/u, 'png')); return []; });
    faults.forEach((fault) => console.log(fault));
  }
}

async function main(argv) {
  const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
  const recipes = path.resolve(option('--dir') ?? path.join(SKILL, 'recipes'));
  const only = option('--only')?.split(',');
  const out = path.resolve(option('--out') ?? mkdtempSync(path.join(tmpdir(), 'recipe-check-')));
  const ids = readdirSync(recipes, { withFileTypes: true }).filter((entry) => entry.isDirectory() && (!only || only.includes(entry.name))).map((entry) => entry.name);
  const missing = (only ?? []).filter((id) => !ids.includes(id));
  if (missing.length || !ids.length) { console.log(`no recipe ${missing.join(', ') || 'found'} in ${recipes}`); return 2; }
  const driver = probeBrowserDriver();
  if (!['available', 'beyond-verified'].includes(driver.status)) { console.log(`BLOCKED: no browser driver (${driver.blocker})`); return 2; }
  const records = new Map(JSON.parse(readFileSync(path.join(SKILL, 'data/web-libraries.json'), 'utf8')).libraries.map((record) => [record.id, record]));
  mkdirSync(out, { recursive: true });
  const results = [];
  for (const id of ids) {
    const result = await checkOne(path.join(recipes, id), records.get(id), { out, built: option('--built'), command: driver.command });
    results.push(result);
    console.log(result.faults.length ? result.faults.join('\n') : `${id}: ok`);
  }
  contactSheet(results, out, driver.command);
  const failed = results.filter((result) => result.faults.length);
  console.log(`${failed.length ? `FAIL: ${failed.length} of ${results.length}` : `OK: ${results.length}`} recipe(s). Look at ${path.join(out, 'sheet-1.png')}`);
  return failed.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exitCode = await main(process.argv.slice(2));
