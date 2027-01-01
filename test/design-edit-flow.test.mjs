// design:frontend-ui-ux on a page that already exists: old findings never block an edit, new ones do, and lost content is named.
// Everything here runs in this process: no browser and no child process.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { applyBaseline, loadBaseline, lostContent, matchKnown, readInventory } from '../plugins/design/skills/frontend-ui-ux/scripts/interface-probe-baseline.mjs';
import { decideExit, parseArgs, renderTable } from '../plugins/design/skills/frontend-ui-ux/scripts/interface-probe.mjs';
import { EXIT, main as freezeMain } from '../plugins/design/skills/frontend-ui-ux/scripts/freeze-controls.mjs';
import { decideFinalControls, decideLiveControls, scanFinal } from '../plugins/design/skills/frontend-ui-ux/scripts/interface-probe-live.mjs';

const SKILL = path.join(new URL('..', import.meta.url).pathname, 'plugins/design/skills/frontend-ui-ux');
const ROWS = ['320', '390', '768', '1440', '390-dark', '390-reduced-motion', '1440-zoom200'];
const high = (over = {}) => ({ rule: 'CF-201', severity: 'HIGH', tier: 'derived', viewport: '390', selector: 'main > p:nth-of-type(2)', value: '2.9:1', threshold: '≥ 4.5:1', ...over });
const inventory = (over = {}) => ({ links: ['/guide'], buttons: ['Start a trial'], fields: [{ name: 'email', id: '', label: 'Email' }], texts: ['Every plan keeps your logbook'], pageText: 'Everyplankeepsyourlogbook', ...over });
const report = (findings, over = {}) => ({ manifest: { url: 'http://x/', viewports_run: ROWS, not_verified: [], screenshots: [], blocked_reason: null, design_lock: null, ...over }, findings, inventory: inventory() });
const baselineOf = (findings) => ({ path: '/before/findings.json', ...report(findings) });
const exitOf = (r) => decideExit({ findings: r.findings, viewportsRun: r.manifest.viewports_run, blockedReason: null }).exitCode;

test('the same page twice has nothing new and does not block', () => {
  const after = applyBaseline(report([high(), high({ viewport: '320' })]), baselineOf([high(), high({ viewport: '320' })]));
  assert.equal(after.manifest.baseline.known, 2);
  assert.equal(after.manifest.baseline.fresh, 0);
  assert.equal(exitOf(after), 0);
});

test('a new HIGH blocks, and so does an old one whose value changed', () => {
  const added = applyBaseline(report([high(), high({ selector: 'main > a', value: '1.8:1' })]), baselineOf([high()]));
  assert.equal(exitOf(added), 1);
  assert.deepEqual(added.findings.filter((f) => !f.known).map((f) => f.selector), ['main > a']);
  assert.equal(exitOf(applyBaseline(report([high({ value: '1.2:1' })]), baselineOf([high()]))), 1);
});

test('an element inserted above keeps an old finding old, one for one', () => {
  const moved = high({ selector: 'main > p:nth-of-type(3)' });
  assert.equal(matchKnown([moved], [high()]).size, 1);
  assert.equal(matchKnown([moved, high({ selector: 'main > p:nth-of-type(4)' })], [high()]).size, 1, 'one old finding excuses one, not two');
  assert.equal(matchKnown([high({ selector: 'aside > p:nth-of-type(2)' })], [high()]).size, 0);
});

test('a changed class on an untouched problem keeps it old; another element or value does not', () => {
  const before = high({ selector: 'article.card:nth-of-type(2) > div.mt-2 > button.w-\\[9rem\\].rounded-md', value: '2.9:1 "Start a trial"' });
  assert.equal(matchKnown([{ ...before, selector: 'article.card:nth-of-type(2) > div.mt-6 > button.rounded-md' }], [before]).size, 1);
  assert.equal(matchKnown([{ ...before, selector: 'article.card:nth-of-type(2) > div.mt-6 > a.rounded-md' }], [before]).size, 0);
  assert.equal(matchKnown([{ ...before, selector: 'article.card:nth-of-type(2) > div.mt-6 > button.rounded-md', value: '1.2:1 "Start a trial"' }], [before]).size, 0);
});

test('a viewport the baseline never ran makes its findings new and says so', () => {
  const before = baselineOf([]);
  before.manifest.viewports_run = ROWS.filter((id) => id !== '390');
  const after = applyBaseline(report([high()]), before);
  assert.equal(exitOf(after), 1);
  assert.ok(after.manifest.not_verified.some((n) => n.rule === 'BASELINE' && /390/u.test(n.reason)));
});

test('lost links, buttons and fields are HIGH, lost text is MEDIUM, moved or reworded content is kept', () => {
  const now = inventory({ links: [], buttons: [], fields: [], texts: [], pageText: '' });
  const lost = lostContent(inventory(), now);
  assert.deepEqual(lost.map((f) => [f.rule, f.severity]), [['KEEP-001', 'HIGH'], ['KEEP-001', 'HIGH'], ['KEEP-001', 'HIGH'], ['KEEP-002', 'MEDIUM']]);
  const moved = inventory({ buttons: ['Start a trial today'], fields: [{ name: '', id: 'mail', label: 'Email address' }], texts: [], pageText: 'x EveryPlankeepsyourlogbook'.replace(' ', '') });
  assert.deepEqual(lostContent(inventory(), moved), []);
  const many = lostContent(inventory({ texts: Array.from({ length: 20 }, (_, i) => `line number ${i} here`) }), inventory());
  assert.equal(many.filter((f) => f.rule === 'KEEP-002').length, 13, 'twelve rows and one that counts the rest');
  assert.equal(exitOf(applyBaseline({ ...report([]), inventory: now }, baselineOf([]))), 1);
});

test('a control is lost when only a longer name is left, and one item of today stands for one of before', () => {
  const values = (before, now) => lostContent(inventory(before), inventory(now)).filter((f) => f.rule === 'KEEP-001').map((f) => `${f.selector}: ${f.value}`);
  assert.match(values({ buttons: ['Save', 'Save as draft'] }, { buttons: ['Save as draft'] }).join(), /^button "Save"/u);
  assert.equal(values({ buttons: ['Buy', 'Buy', 'Buy'] }, { buttons: ['Buy', 'Buy'] }).length, 1);
  assert.deepEqual(values({ buttons: ['Save', 'Save as draft'] }, { buttons: ['Save as draft', 'Save now'] }), []);
  const bare = { name: '', id: '', label: '' };
  assert.deepEqual(values({ fields: [bare] }, { fields: [bare] }), [], 'a field without a name is still there');
  assert.deepEqual(values({ fields: [bare] }, { fields: [{ ...bare, label: 'Email' }] }), [], 'giving it a label is a repair');
  assert.equal(values({ fields: [bare, bare] }, { fields: [bare] }).length, 1);
  const plan = (label) => ({ name: 'plan', id: '', label });
  assert.match(values({ fields: [plan('Small'), plan('Large')] }, { fields: [plan('Large')] }).join(), /Small/u);
});

test('a control that is only hidden now is named as hidden, and one that was always hidden is not', () => {
  const hidden = { links: [], buttons: ['Delete'], fields: [] };
  const [only, ...rest] = lostContent(inventory({ buttons: ['Delete'] }), inventory({ buttons: [], hidden }));
  assert.match(only.value, /hidden/u);
  assert.equal(rest.length, 0);
  assert.deepEqual(lostContent(inventory({ hidden }), inventory({ hidden })), []);
  assert.deepEqual(lostContent(inventory({ hidden }), inventory({ buttons: ['Start a trial', 'Delete'] })), []);
  assert.equal(lostContent(inventory({ hidden }), inventory()).length, 1, 'the button of a closed dialog counts too');
});

test('a dead link or button that became a real link of the same name is a repair', () => {
  const dead = { links: [], buttons: ['Pricing'], linkNames: [] };
  assert.deepEqual(lostContent(inventory(dead), inventory({ links: ['/pricing'], buttons: [], linkNames: ['Pricing'] })), []);
  const both = { links: ['/pricing'], buttons: ['Pricing'], linkNames: ['Pricing'] };
  assert.equal(lostContent(inventory(both), inventory({ ...both, buttons: [] })).length, 1, 'a link that was there before replaces nothing');
});

test('the longer of two similar names is matched first', () => {
  assert.deepEqual(lostContent(inventory({ buttons: ['Add', 'Add user'] }), inventory({ buttons: ['Add user now', 'Add item'] })), []);
});

test('a typed quote mark that became a curly one loses nothing', () => {
  const before = inventory({ buttons: ["See what's on"], texts: ["Your grandmother's clock", '"It runs."'], pageText: `Yourgrandmother'sclock"Itruns."` });
  const now = inventory({ buttons: ['See what\u2019s on'], texts: [], pageText: 'Yourgrandmother\u2019sclock\u201cItruns.\u201d' });
  assert.deepEqual(lostContent(before, now), []);
});

test('a missing panel never becomes an old problem', () => {
  const panel = { rule: 'LC-001', severity: 'HIGH', tier: 'measured', viewport: 'static', selector: 'page source', value: 'no createControls( call in the page source' };
  assert.equal(exitOf(applyBaseline(report([panel]), baselineOf([panel]))), 1);
});

test('the table shows twelve places of a rule and counts the rest', () => {
  const many = Array.from({ length: 15 }, (_, i) => high({ selector: `#p${i}` }));
  const rows = renderTable(report(many)).split('\n').filter((line) => line.startsWith('| HIGH | CF-201 |'));
  assert.equal(rows.length, 13);
  assert.match(rows.at(-1), /3 more/u);
});

test('the baseline folder is recognised through a link', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'baseline-link-'));
  mkdirSync(path.join(dir, 'before'));
  writeFileSync(path.join(dir, 'before/findings.json'), JSON.stringify(report([])));
  symlinkSync(path.join(dir, 'before'), path.join(dir, 'alias'));
  symlinkSync(path.join(dir, 'before/findings.json'), path.join(dir, 'old.json'));
  assert.match(loadBaseline(path.join(dir, 'before/findings.json'), path.join(dir, 'alias')).error, /new folder/u);
  assert.match(loadBaseline(path.join(dir, 'old.json'), path.join(dir, 'before')).error, /new folder/u);
  const copied = report([], { screenshots: [{ viewport: '390', path: path.join(dir, 'before/screenshots/390.png') }] });
  writeFileSync(path.join(dir, 'copy.json'), JSON.stringify(copied));
  assert.match(loadBaseline(path.join(dir, 'copy.json'), path.join(dir, 'before')).error, /new folder/u, 'the before pictures are in there');
  assert.equal(loadBaseline(path.join(dir, 'copy.json'), path.join(dir, 'after')).error, undefined);
});

test('a baseline that cannot serve is refused with its reason', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'baseline-'));
  const file = (name, text) => { const p = path.join(dir, name); writeFileSync(p, text); return p; };
  assert.match(loadBaseline(path.join(dir, 'none.json')).error, /cannot read/u);
  assert.match(loadBaseline(file('bad.json', '{')).error, /cannot read/u);
  assert.match(loadBaseline(file('other.json', '{"rows":[]}')).error, /not a findings\.json/u);
  assert.match(loadBaseline(file('blocked.json', JSON.stringify({ findings: [], manifest: { viewports_run: [], blocked_reason: 'browser unavailable' } }))).error, /browser unavailable/u);
  const good = file('findings.json', JSON.stringify(report([])));
  assert.match(loadBaseline(good, dir).error, /new folder/u);
  assert.equal(loadBaseline(good, path.join(dir, 'after')).baseline.findings.length, 0);
});

test('the probe takes a scope and a baseline, and a fix needs no live panel', () => {
  assert.equal(parseArgs(['page.html']).scope, 'new');
  const options = parseArgs(['page.html', '--scope', 'fix', '--baseline', 'before/findings.json']);
  assert.deepEqual([options.scope, options.baseline], ['fix', 'before/findings.json']);
  assert.throws(() => parseArgs(['page.html', '--scope', 'tweak']), /--scope must be one of/u);
  const none = { source: { found: false, at: null, problem: 'no createControls( call', optOut: null }, rendered: null };
  assert.equal(decideLiveControls({ ...none, scope: 'fix' }).status, 'not-applicable');
  for (const scope of ['improve', 'overhaul', 'new', undefined]) assert.equal(decideLiveControls({ ...none, scope }).status, 'fail', scope);
});

test('the table keeps old findings apart and talks about the project, not the kit, when there is no lock', () => {
  const shots = (dir) => [{ viewport: '390', path: `${dir}/390.png` }];
  const before = baselineOf([high()]);
  before.manifest.screenshots = shots('/before');
  const after = applyBaseline(report([high(), high({ selector: 'main > a', value: '1.8:1' })], { screenshots: shots('/after') }), before);
  const table = renderTable(after);
  assert.match(table, /Already there before this edit/u);
  assert.ok(table.indexOf('main > a') < table.indexOf('Already there before this edit'));
  assert.ok(table.indexOf('main > p:nth-of-type(2)') > table.indexOf('Already there before this edit'));
  assert.match(table, /before \/before\/390\.png, after \/after\/390\.png/u);
  assert.match(table, /Verdict: Block \(1 HIGH\)/u);
  assert.doesNotMatch(table, /data-ui-moment|Kit, not costume/u);
  const locked = renderTable(report([], { design_lock: { style: 'graphite' }, screenshots: shots('/after') }));
  assert.match(locked, /data-ui-moment/u);
});

test('the in-page inventory is self-contained', () => {
  assert.doesNotMatch(readInventory.toString(), /\bimport\b|\brequire\b|KEEP_RULES|MAX_TEXT_ROWS/u);
});

// ---- the control panel inside an app repository: freeze only the files that carry it ------------------
const APP = `/* live-controls:start */
import { createControls } from './live-controls.js';
/* live-controls:end */
const TUNED = /* live-controls:values */ { "gap": 8 } /* live-controls:values-end */;
export default () => <main style={{ gap: TUNED.gap }}>{/* live-controls:start */}<Panel />{/* live-controls:end */}</main>;
`;
function repo() {
  const root = mkdtempSync(path.join(tmpdir(), 'freeze-only-'));
  const work = path.join(root, 'app');
  const files = { 'app/src/App.jsx': APP, 'app/src/live-controls.js': 'export function createControls() {}', 'app/src/other.js': 'export const a = 1;', 'app/node_modules/react/index.js': 'createControls(', 'secret.txt': 'outside', 'values.json': '{"gap":24}' };
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    writeFileSync(path.join(root, name), text);
  }
  const run = (...args) => { const lines = []; return { code: freezeMain(args, (line) => lines.push(line)), text: lines.join('\n') }; };
  return { root, work, run, values: path.join(root, 'values.json'), out: path.join(root, 'frozen') };
}

test('freeze --only writes just the named files and leaves the repository alone', () => {
  const { work, run, values, out } = repo();
  const result = run(work, '--values', values, '--out', out, '--only', 'src/App.jsx,src/live-controls.js');
  assert.equal(result.code, EXIT.ok, result.text);
  assert.deepEqual(readdirSync(out, { recursive: true }).sort(), ['src', path.join('src', 'App.jsx')]);
  const frozen = readFileSync(path.join(out, 'src/App.jsx'), 'utf8');
  assert.match(frozen, /"gap":24/u);
  assert.doesNotMatch(frozen, /createControls|Panel|live-controls:start/u);
  assert.match(result.text, /^write back src\/App\.jsx$/mu);
  assert.match(result.text, /^delete src\/live-controls\.js$/mu);
  assert.equal(readFileSync(path.join(work, 'src/App.jsx'), 'utf8'), APP);
});

test('check --only reads just the named files', () => {
  const { work, run } = repo();
  assert.equal(run('check', work, '--only', 'src/other.js').code, EXIT.ok);
  const dirty = run('check', work, '--only', 'src/other.js,src/App.jsx');
  assert.equal(dirty.code, EXIT.leftover);
  assert.match(dirty.text, /src\/App\.jsx:\d+ still has/u);
});

test('--only refuses a path that leaves the work dir, and then nothing is written', () => {
  const { root, work, run, values, out } = repo();
  symlinkSync(path.join(root, 'secret.txt'), path.join(work, 'src/link.js'));
  const before = readdirSync(work, { recursive: true }).sort();
  for (const only of ['../secret.txt', 'src/../../secret.txt', path.join(root, 'secret.txt'), 'src/link.js', 'src', 'src/gone.js', '']) {
    assert.equal(run(work, '--values', values, '--out', out, '--only', only).code, EXIT.refused, only);
    assert.equal(run('check', work, '--only', only).code, EXIT.refused, only);
  }
  assert.equal(run(work, '--values', values, '--out', path.join(work, 'frozen'), '--only', 'src/App.jsx').code, EXIT.refused);
  assert.equal(existsSync(out), false);
  assert.deepEqual(readdirSync(work, { recursive: true }).sort(), before);
});

test('freeze keeps the code between two panel blocks when a marker shares its line', () => {
  const { work, run, values, out } = repo();
  const shared = APP.replace("/* live-controls:end */\nconst TUNED", '/* live-controls:end */ const KEEP_ME = 1;\nconst TUNED')
    + '/* live-controls:start */\nmountPanel();\n/* live-controls:end */\n';
  writeFileSync(path.join(work, 'src/App.jsx'), shared);
  assert.equal(run(work, '--values', values, '--out', out, '--only', 'src/App.jsx').code, EXIT.ok);
  const frozen = readFileSync(path.join(out, 'src/App.jsx'), 'utf8');
  assert.match(frozen, /const KEEP_ME = 1;/u);
  assert.match(frozen, /export default/u);
  assert.doesNotMatch(frozen, /mountPanel/u);
});

test('freeze copies a file in another encoding byte for byte, and refuses one that carries markers', () => {
  const { work, run, values, out } = repo();
  const korean = Buffer.from([0x3c, 0x70, 0x3e, 0xb0, 0xa1, 0xb3, 0xaa, 0x3c, 0x2f, 0x70, 0x3e]);
  writeFileSync(path.join(work, 'src/old.html'), korean);
  assert.equal(run(work, '--values', values, '--out', out, '--only', 'src/App.jsx,src/old.html').code, EXIT.ok);
  assert.deepEqual(readFileSync(path.join(out, 'src/old.html')), korean);
  writeFileSync(path.join(work, 'src/old.html'), Buffer.concat([korean, Buffer.from('<!-- live-controls:start -->x<!-- live-controls:end -->')]));
  const refused = run(work, '--values', values, '--out', `${out}-2`, '--only', 'src/App.jsx,src/old.html');
  assert.equal(refused.code, EXIT.refused);
  assert.match(refused.text, /old\.html.*UTF-8/u);
  assert.equal(existsSync(`${out}-2`), false);
});

test('freeze sees through a link that leads back into the work dir', () => {
  const { root, work, run, values } = repo();
  symlinkSync(work, path.join(root, 'alias'));
  assert.equal(run(work, '--values', values, '--out', path.join(root, 'alias/new/final'), '--only', 'src/App.jsx').code, EXIT.refused);
  assert.equal(existsSync(path.join(work, 'new')), false);
});

test('freeze --only names the other files that still use the panel', () => {
  const { work, run, values, out } = repo();
  writeFileSync(path.join(work, 'src/Side.jsx'), "import { createControls } from './live-controls';\n");
  mkdirSync(path.join(work, 'src/build'));
  writeFileSync(path.join(work, 'src/build/Panel.jsx'), 'createControls(');
  writeFileSync(path.join(work, 'NOTES.md'), 'we use live-controls.js');
  mkdirSync(path.join(work, 'locked'));
  chmodSync(path.join(work, 'locked'), 0o000);
  mkdirSync(path.join(work, 'dist'));
  writeFileSync(path.join(work, 'dist/app.js'), 'createControls(');
  const result = run(work, '--values', values, '--out', out, '--only', 'src/App.jsx,src/live-controls.js');
  chmodSync(path.join(work, 'locked'), 0o755);
  assert.equal(result.code, EXIT.ok, result.text);
  assert.match(result.text, /src\/Side\.jsx still uses the panel/u);
  assert.match(result.text, /src\/build\/Panel\.jsx still uses the panel/u);
  assert.match(result.text, /could not look into locked/u);
  assert.doesNotMatch(result.text, /NOTES/u);
  assert.doesNotMatch(result.text, /dist\/app\.js/u);
});

test('the final check finds an import without an extension, reads large files and says what it could not read', () => {
  const { work, run } = repo();
  for (const line of ["import './live-controls';", 'import "../kit/live-panel";', '<script src="live-controls.min.js"></script>', 'import "./live-panel.mjs";']) {
    writeFileSync(path.join(work, 'src/other.js'), line);
    assert.equal(run('check', work, '--only', 'src/other.js').code, EXIT.leftover, line);
  }
  writeFileSync(path.join(work, 'src/other.js'), `${'a'.repeat(6 * 1024 * 1024)}\ncreateControls(`);
  assert.equal(run('check', work, '--only', 'src/other.js').code, EXIT.leftover);
  const skipped = [];
  assert.deepEqual(scanFinal([path.join(work, 'src/gone.js')], work, skipped), []);
  assert.deepEqual(skipped, [path.join('src', 'gone.js')]);
  const decision = decideFinalControls({ source: [], rendered: { present: false, rootFound: false }, skipped });
  assert.equal(decision.status, 'not-verified');
  assert.match(decision.reason, /gone\.js/u);
});

test('SKILL.md: every file, script and flag it names exists, and it stays short enough to be read', () => {
  const text = readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8');
  assert.ok(Buffer.byteLength(text) <= 19872, `${Buffer.byteLength(text)} bytes`);
  const description = /^description: "(.*)"$/mu.exec(text)[1];
  assert.ok(description.length <= 1024, `${description.length} characters`);
  assert.doesNotMatch(description, /[<>]/u);
  const files = new Set([...text.matchAll(/(?:references|scripts|schemas|data|kit)\/[\w./-]+\.(?:md|mjs|json|js)/gu)].map((match) => match[0]));
  assert.ok(files.size > 25);
  assert.deepEqual([...files].filter((file) => !existsSync(path.join(SKILL, file))), []);
  for (const line of text.split('\n')) {
    const script = /scripts\/([\w-]+\.mjs)/u.exec(line)?.[1];
    if (!script) continue;
    const source = readFileSync(path.join(SKILL, 'scripts', script), 'utf8');
    for (const [flag] of line.slice(line.indexOf(script)).matchAll(/--[a-z][a-z-]+/gu)) assert.ok(source.includes(flag), `${script} ${flag}`);
  }
  for (const scope of ['fix', 'improve', 'overhaul', 'new']) assert.match(text, new RegExp(`\\| \`${scope}\` \\|`, 'u'));
});

test('no text of the skill asks for a panel on a fix', () => {
  const panel = readFileSync(path.join(SKILL, 'references/live-controls.md'), 'utf8');
  assert.match(panel, /Does not ship on a `fix`/u);
  assert.doesNotMatch(panel, /- Ships: new-build, brownfield/u);
  assert.match(readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8'), /a `fix`\s+never does/u);
});
