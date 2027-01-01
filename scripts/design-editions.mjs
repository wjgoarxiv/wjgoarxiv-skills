#!/usr/bin/env node
// Brings what frontend-ui-ux shares between the harnesses from plugins/design into the six editions under variants/.
//   node scripts/design-editions.mjs           write the shared files
//   node scripts/design-editions.mjs --check   exit 1 and a list when an edition differs from what this would write
//
// Shared: the library catalogue, its two scripts, the recipes, the page baseline, and one reference that explains scopes and
// libraries. SKILL.md, the kit and the probe itself belong to each edition and are edited there.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = join(ROOT, 'plugins/design/skills/frontend-ui-ux');
const OWN = join(ROOT, 'scripts/design-editions');

const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
  .flatMap((d) => (d.name === '.DS_Store' ? [] : d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)])) : []);

const BOUND = 'Commands start from the folder of the selected `SKILL.md`, bound to an absolute path:';
const interfaceProbe = (root) => ({
  before: `node "${root}/scripts/interface-probe.mjs" "<page or address>" --out "<evidence>/before"`,
  after: `node "${root}/scripts/interface-probe.mjs" "<page or address>" --baseline "<evidence>/before/findings.json" --out "<evidence>/after"`,
});
export const EDITIONS = {
  litcodex: {
    root: '$FRONTEND_UIUX_SKILL_ROOT', ask: 'ask as `references/design-choice.md` says',
    before: 'node "$FRONTEND_UIUX_SKILL_ROOT/scripts/probe.mjs" --page "<page.html or http://127.0.0.1:PORT/ address>" --evidence-root "<evidence>/before"',
    after: 'node "$FRONTEND_UIUX_SKILL_ROOT/scripts/probe.mjs" --page "<page.html or http://127.0.0.1:PORT/ address>" --baseline "<evidence>/before/probe.json" --evidence-root "<evidence>/after"',
  },
  litopencode: {
    root: '$FRONTEND_SKILL_ROOT', ask: 'ask with the `question` tool for a house style',
    before: 'node "$FRONTEND_SKILL_ROOT/scripts/probe.mjs" --path "<page.html or folder>" --out "<evidence>/before"   # a running app: --url "http://127.0.0.1:PORT/"',
    after: 'node "$FRONTEND_SKILL_ROOT/scripts/probe.mjs" --path "<page.html or folder>" --baseline "<evidence>/before/probe.json" --out "<evidence>/after"',
  },
  litgrok: { root: '$FRONTEND_SKILL_ROOT', ask: 'ask the numbered choice of house style', ...interfaceProbe('$FRONTEND_SKILL_ROOT') },
  litmuse: { root: '$FRONTEND_UIUX_SKILL_ROOT', ask: 'ask for a house style with `request_user_input`', ...interfaceProbe('$FRONTEND_UIUX_SKILL_ROOT') },
  litgravity: { root: '$FRONTEND_UIUX_SKILL_ROOT', ask: 'ask for a house style with `ask_question`', ...interfaceProbe('$FRONTEND_UIUX_SKILL_ROOT') },
  lithermes: {
    root: '${HERMES_SKILL_DIR}', ask: 'ask for a look with Hermes clarify',
    before: 'node "${HERMES_SKILL_DIR}/scripts/probe.mjs" --url "$UI_URL" --out "<evidence>/before" --static "$PWD"',
    after: 'node "${HERMES_SKILL_DIR}/scripts/probe.mjs" --url "$UI_URL" --baseline "<evidence>/before/report.json" --out "<evidence>/after" --static "$PWD"',
  },
};

// The one helper the shared scripts take from the live-panel module, which the editions do not carry.
function realPlace() {
  const source = readFileSync(join(SKILL, 'scripts/interface-probe-live.mjs'), 'utf8');
  const code = /\/\/ Where a path really is[^\n]*\nexport function realPlace[\s\S]*?\n\}\n/u.exec(source)?.[0];
  if (!code) throw new Error('realPlace() is no longer in interface-probe-live.mjs');
  return `import { existsSync, realpathSync } from "node:fs";\nimport { basename, dirname, join, resolve } from "node:path";\n\n${code}`;
}

/** Path in the edition -> bytes, for one product. */
export function sharedFiles(product) {
  const edition = EDITIONS[product];
  const files = new Map();
  const moved = (name) => {
    const source = readFileSync(join(SKILL, name), 'utf8');
    if (!source.includes('"./interface-probe-live.mjs"')) throw new Error(`${name} no longer imports interface-probe-live.mjs`);
    return Buffer.from(source.replaceAll('"./interface-probe-live.mjs"', '"./real-place.mjs"'));
  };
  for (const file of walk(join(SKILL, 'recipes'))) files.set(relative(SKILL, file), readFileSync(file));
  for (const name of ['data/web-libraries.json', 'scripts/find-library.mjs']) files.set(name, readFileSync(join(SKILL, name)));
  for (const name of ['scripts/add-library.mjs', 'scripts/interface-probe-baseline.mjs']) files.set(name, moved(name));
  // Some editions measure objects, which a joined key would all read as "[object Object]", so a worse one would pass as known.
  const baseline = files.get('scripts/interface-probe-baseline.mjs').toString('utf8');
  const joined = '[finding.rule, finding.severity, finding.viewport, finding.value, selector].join("\\u0001")';
  if (!baseline.includes(joined)) throw new Error('keyOf() in interface-probe-baseline.mjs changed');
  files.set('scripts/interface-probe-baseline.mjs', Buffer.from(baseline.replace(joined, 'JSON.stringify([finding.rule, finding.severity, finding.viewport, finding.value, selector])')));
  files.set('scripts/real-place.mjs', Buffer.from(realPlace()));
  files.set('scripts/baseline-report.mjs', readFileSync(join(OWN, 'baseline-report.mjs')));
  const bind = edition.root.startsWith('${') ? `Commands start from \`${edition.root}\`, the folder of this skill.`
    : `${BOUND}\n\n\`\`\`bash\n${edition.root.slice(1)}="<directory containing the selected SKILL.md>"\n\`\`\``;
  const text = Object.entries({ ROOT_LINE: bind, ROOT: edition.root, BEFORE: edition.before, AFTER: edition.after, ASK: edition.ask })
    .reduce((all, [key, value]) => all.replaceAll(`{{${key}}}`, () => value), readFileSync(join(OWN, 'scopes-and-libraries.md'), 'utf8'));
  files.set('references/scopes-and-libraries.md', Buffer.from(text));
  return files;
}

const home = (product) => join(ROOT, 'variants', product, 'frontend-ui-ux');

/** What differs from the plugin, as readable lines. */
export function drift(products = Object.keys(EDITIONS)) {
  return products.flatMap((product) => {
    const want = sharedFiles(product);
    const stray = walk(join(home(product), 'recipes')).map((file) => relative(home(product), file)).filter((name) => !want.has(name));
    const wrong = [...want].filter(([name, bytes]) => !existsSync(join(home(product), name)) || !readFileSync(join(home(product), name)).equals(bytes)).map(([name]) => name);
    return [...wrong, ...stray].map((name) => `${product}/frontend-ui-ux/${name}`);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--check')) {
    const list = drift();
    if (list.length) { console.log(list.join('\n')); process.exitCode = 1; } else console.log('The six frontend-ui-ux editions carry the plugin\'s shared files.');
  } else {
    for (const product of Object.keys(EDITIONS)) {
      rmSync(join(home(product), 'recipes'), { recursive: true, force: true });
      for (const [name, bytes] of sharedFiles(product)) {
        mkdirSync(dirname(join(home(product), name)), { recursive: true });
        writeFileSync(join(home(product), name), bytes);
      }
    }
    console.log('Wrote the shared files of six editions.');
  }
}
