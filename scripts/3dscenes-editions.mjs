#!/usr/bin/env node
// Builds the 3dscenes editions for the six other harnesses: variants/<product>/<id>/ for each of the seven skills.
//   node scripts/3dscenes-editions.mjs --copy    the unchanged copies and their receipts (first commit)
//   node scripts/3dscenes-editions.mjs           the finished editions (second commit); receipts stay as they are
//   node scripts/3dscenes-editions.mjs --check   exit 1 and a list when an edition differs from what this would write
//
// An edition keeps the plugin's own tree inside its folder (lib/, skills/<id>/...), so every script runs from the
// same relative paths as in the plugin and needs no edit. SKILL.md sits at the top. The other skills' files come along
// with their SKILL.md renamed GUIDE.md, so a hand-off works with nothing else installed and no harness lists them twice.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN = 'plugins/3dscenes';
export const PRODUCTS = ['litcodex', 'litopencode', 'litgrok', 'litgravity', 'litmuse', 'lithermes'];
export const IDS = ['3d-director', '3d-build', '3d-lookdev', '3d-assets', '3d-web', '3d-review', '3d-plant'];

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
  .flatMap((d) => (d.name === '__pycache__' || d.name === 'node_modules' || d.name === '.DS_Store' ? []
    : d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
// These programs redraw the example drawings with the lit-schematic kit, which lives outside this folder.
const REDRAWS = /^skills\/3d-plant\/examples\/[^/]+\/(build|scene)\.mjs$/u;
const source = walk(join(ROOT, PLUGIN)).map((f) => relative(join(ROOT, PLUGIN), f))
  .filter((f) => /^(lib|skills)\//u.test(f) && !REDRAWS.test(f)).concat('LICENSE', 'ATTRIBUTION.md');

/** [source path in the plugin, path in the edition] for one skill. The plant files (5 MB) go only into 3d-plant. */
function copyList(id) {
  return source.filter((f) => id === '3d-plant' || !f.startsWith('skills/3d-plant/')).map((f) => {
    const skill = f.match(/^skills\/([^/]+)\/SKILL\.md$/u)?.[1];
    return [f, !skill ? f : skill === id ? 'SKILL.md' : `skills/${skill}/GUIDE.md`];
  });
}

const HINTS = {
  '3d-director': { hint: 'what to show in 3D', muse: '3D pictures and scenes from a brief, start here. 3D 렌더, 제품 렌더, 실사 렌더.', short: 'Plan and build a 3D picture or scene from a brief', ask: 'make a photoreal 3D picture from my description' },
  '3d-build': { hint: 'what to model, or a .blend file', muse: 'Model and edit Blender geometry, checked glTF export. 모델링, 배치해줘.', short: 'Model, arrange and edit Blender scenes', ask: 'model an object at real size in Blender' },
  '3d-lookdev': { hint: 'the .blend and the look you want', muse: 'Camera, light, materials and renders of a 3D scene. 조명, 렌더해줘.', short: 'Light and render a 3D scene like a photograph', ask: 'light and render my Blender scene' },
  '3d-assets': { hint: 'the model, texture or HDRI to find', muse: 'Fetch licensed 3D models, textures, HDRIs with credits. 에셋, 텍스처.', short: 'Fetch licensed 3D models, textures and HDRIs', ask: 'find and fetch a licensed HDRI for my scene' },
  '3d-web': { hint: 'the 3D page or viewer to build', muse: 'three.js pages, 3D viewers and path-traced captures. 웹 3D.', short: 'Build three.js pages and 3D viewers', ask: 'build an interactive three.js product viewer' },
  '3d-review': { hint: 'the render or .blend to check', muse: 'Check a 3D render or scene, change nothing. 렌더 검수, 3D 리뷰.', short: 'Check a 3D render or scene without changing it', ask: 'review my 3D render against its brief' },
  '3d-plant': { hint: 'the drawing file', muse: 'P&ID, PFD or lab rig drawing to 3D CAD and STEP. 공정도를 3D로.', short: 'Turn a P&ID or apparatus drawing into 3D CAD and STEP', ask: 'turn my P&ID into a 3D plant model with a STEP file' },
};

const CLONE = '<path to your wjgoarxiv-skills clone>';
const ASK_NOTHING = 'When the user hands the decisions over ("알아서", "you choose") or the run is headless, ask nothing and state each default in the reply.';
const HOST = {
  litcodex: ['In Codex CLI', (id) => `This is the Codex edition, a user skill copied into \`\${CODEX_HOME:-$HOME/.codex}/skills/${id}\`. Codex lists it by its bare id; \`$${id}\`, the skill picker or a plain request selects it. Blender, a browser and the first downloads may need to run outside the sandbox: ask for escalation for that one command when Codex permits it.`],
  litopencode: ['In OpenCode', (id) => `This is the OpenCode edition, copied into \`~/.config/opencode/skills/${id}/\` (or \`$XDG_CONFIG_HOME/opencode/skills/${id}/\`). OpenCode loads it through its skill tool when a request fits; there is no chat route or slash command.`],
  litgrok: ['In Grok Build', (id) => `This is the Grok Build edition. \`grok plugin install "${CLONE}/variants/litgrok/${id}" --trust\` installs this folder alone through its one-skill manifest, \`.grok-plugin/plugin.json\`. It ships no hook or rule: its description is the route, and \`/${id}\` calls it directly.`],
  litgravity: ['In Antigravity CLI', (id) => `This is the Antigravity edition. agy loads it from \`~/.gemini/config/skills/${id}/\` or a workspace \`.agents/skills/${id}/\`; \`/${id} <request>\` calls it, and so does a request agy matches to the description. ${ASK_NOTHING}`],
  litmuse: ['In Muse Code', (id) => `This is the Muse edition, installed with \`muse skills install ${CLONE}/variants/litmuse/${id} --scope user\`. Muse activates it from its catalog description; read it with \`read_skill\` and run the commands with \`bash\`. ${ASK_NOTHING} If the sandbox blocks a first-use download, reply \`BLOCKED:\` with the command for the user to run in a terminal.`],
  lithermes: ['In Hermes Agent', (id) => `This is the Hermes edition, copied into \`\${HERMES_HOME:-~/.hermes}/skills/${id}\`. Hermes lists it in \`<available_skills>\`, loads it with \`skill_view("${id}")\` and gives it the slash command \`/${id}\`. Hermes replaces \`\${HERMES_SKILL_DIR}\` in this file with the folder that holds it.`],
};

const wrap = (text, width = 118) => {
  const rows = [''];
  for (const w of text.match(/(?:`[^`]*`|\S)+/gu)) {   // a command in backticks stays on one line
    const last = rows.length - 1;
    if (rows[last] && rows[last].length + 1 + w.length > width) rows.push(w); else rows[last] += (rows[last] ? ' ' : '') + w;
  }
  return rows.join('\n');
};
const must = (text, from, to) => {
  const out = text.replace(from, to);
  if (out === text) throw new Error(`3dscenes-editions: nothing matched ${from}`);
  return out;
};
// The Claude Code families that a request can go to have other names, or none, elsewhere: name the skill itself.
const neutral = (md) => md
  .replace(/`3dscenes:(3d-[a-z]+)`/gu, '`$1`')
  .replace('it with the Skill tool, handing over', 'it, handing over')
  .replace('| video-covers (its `video` skill picks) |', '| `lit-typographic-motion`, when installed |')
  .replace('| figures (`lit-schematic`, `lit-diagram-drawer`) |', '| `lit-schematic` or `lit-diagram-drawer`, when installed |')
  .replace('| design (`frontend-ui-ux`) |', '| `frontend-ui-ux`, when installed |')
  .replace('the figures `lit-schematic` skill, then', 'the `lit-schematic` skill, when installed, then')
  .replaceAll('(figures lit-schematic)', '(lit-schematic)').replaceAll('(video-covers)', '(lit-typographic-motion)')
  .replaceAll('(figures)', '(lit-schematic)').replaceAll('(design)', '(frontend-ui-ux)')
  .replace("made with the figures plugin's `lit-schematic` skill, each with its `build.mjs` (the program that drew\nit), the SVG", 'made with the `lit-schematic` skill, each with the SVG')
  .replace(/ Rebuild a\ndrawing with `node build\.mjs[^\n]*\n/u, '\n')
  .replace(/this plugin's folder/gu, "this skill's top folder").replace(/the plugin's folder/gu, "this skill's top folder")
  .replace(/No skill in this plugin/u, 'No skill here').replace(/this repository or the plugin/u, 'this folder')
  .replace(/\b(this|the) plugin\b/gu, '$1 skill').replace(/\bThe plugin\b/gu, 'The skill');

function skillMd(text, id, product) {
  let md = neutral(text);
  const h = HINTS[id];
  if (product === 'litmuse') md = must(md, /^description: .*$/mu, `description: "${h.muse}"`);
  if (product === 'litgrok') md = must(md, /^(description: .*)$/mu, `$1\nuser-invocable: true\nargument-hint: <${h.hint}>`);
  // Links that were relative to skills/<id>/SKILL.md now start at the top folder.
  md = md.replace(/(^|[\s`(])(references|scripts|assets|examples)\//gmu, `$1skills/${id}/$2/`).replace(/(^|[\s`(])\.\.\/(3d-[a-z]+)\//gmu, '$1skills/$2/');
  const here = product === 'lithermes' ? '`P` below is `${HERMES_SKILL_DIR}`, the folder that holds this `SKILL.md`.' : '`P` below is the folder that holds this `SKILL.md`.';
  md = md.replace(/`P` below is this skill's top folder \(two levels up from this file\)\./u, here)
    .replace(/ ?\(`?P`? is this skill's top folder(, two levels up from this file)?\)/gu, '');
  if (!md.includes(here)) md = must(md, `\n# ${id}\n`, `\n# ${id}\n\n${here}\n`);
  const [title, body] = HOST[product];
  const others = IDS.filter((x) => x !== id && x !== '3d-plant').map((x) => `\`${x}\``).join(', ');
  const alone = `Everything it needs is in this folder, and no other skill has to be installed. When the text names one of the other 3D skills (${others}), use that skill if it is installed; otherwise read \`P/skills/<its id>/GUIDE.md\` and follow it, and its commands run from here too.`
    + (id === '3d-plant' ? '' : ' `3d-plant` is not included: name it to the user when a drawing has to become a plant model.');
  const blind = 'If you cannot look at images here, say so and follow `P/skills/3d-review/references/blind.md`: the numbers are still checked, and what needs eyes is handed to the user as unverified.';
  const intro = `## ${title}\n\n${wrap(body(id))}\n\n${wrap(alone)}\n\n${wrap(blind)}\n`;
  const at = md.indexOf('\n## ');
  if (at < 0) throw new Error(`3dscenes-editions: ${id} has no section`);
  return `${md.slice(0, at)}\n${intro}${md.slice(at)}`;
}

function extras(id, product, version) {
  const h = HINTS[id];
  if (product === 'litgrok') {
    return { '.grok-plugin/plugin.json': `${JSON.stringify({ name: id, version, description: `${id} for Grok Build, one skill: ${h.short}.`, author: { name: 'wjgoarxiv' }, license: 'MIT', skills: ['./'] }, null, 2)}\n` };
  }
  if (product === 'litcodex') {
    return { 'agents/openai.yaml': `interface:\n  display_name: "${id}"\n  short_description: "${h.short}"\n  default_prompt: "Use $${id} to ${h.ask}."\npolicy:\n  allow_implicit_invocation: true\n` };
  }
  return {};
}

/** Map of edition path -> Buffer. stage 'copy' is byte for byte; stage 'adapt' runs on its own in that harness. */
export function edition(id, product, stage = 'adapt') {
  const out = new Map(copyList(id).map(([from, to]) => [to, readFileSync(join(ROOT, PLUGIN, from))]));
  if (stage === 'copy') return out;
  const { version } = JSON.parse(readFileSync(join(ROOT, PLUGIN, '.claude-plugin/plugin.json'), 'utf8'));
  for (const [to, bytes] of out) {
    if (to === 'SKILL.md') out.set(to, Buffer.from(skillMd(bytes.toString('utf8'), id, product)));
    else if (to.endsWith('.md') && to !== 'ATTRIBUTION.md') out.set(to, Buffer.from(neutral(bytes.toString('utf8'))));
  }
  out.set('LICENSE', Buffer.from(must(out.get('LICENSE').toString('utf8'), 'LitClaude contributors', 'wjgoarxiv')));
  const client = 'skills/3d-assets/scripts/client.mjs';
  out.set(client, Buffer.from(must(out.get(client).toString('utf8'), "'../../../.claude-plugin/plugin.json'", "'../../../lib/edition.json'")));
  out.set('lib/edition.json', Buffer.from(`${JSON.stringify({ name: '3dscenes', version }, null, 2)}\n`));
  for (const [to, text] of Object.entries(extras(id, product, version))) out.set(to, Buffer.from(text));
  return out;
}

export function drift() {
  const bad = [];
  for (const product of PRODUCTS) for (const id of IDS) {
    const dir = join(ROOT, 'variants', product, id);
    const want = edition(id, product);
    const have = existsSync(dir) ? walk(dir).map((f) => relative(dir, f)) : [];
    for (const f of have) if (!want.has(f)) bad.push(`${product}/${id}/${f}: not expected`);
    for (const [f, bytes] of want) if (!have.includes(f) || !readFileSync(join(dir, f)).equals(bytes)) bad.push(`${product}/${id}/${f}: missing or different`);
  }
  return bad;
}

function write(stage) {
  let files = 0;
  for (const product of PRODUCTS) for (const id of IDS) {
    const dir = join(ROOT, 'variants', product, id);
    rmSync(dir, { recursive: true, force: true });   // generated only by this script
    for (const [to, bytes] of edition(id, product, stage)) {
      mkdirSync(dirname(join(dir, to)), { recursive: true });
      writeFileSync(join(dir, to), bytes);
      files += 1;
    }
    if (stage !== 'copy') continue;
    const rows = copyList(id).map(([from, to]) => `${createHash('sha256').update(readFileSync(join(ROOT, PLUGIN, from))).digest('hex')}  ${PLUGIN}/${from}  variants/${product}/${id}/${to}`);
    writeFileSync(join(ROOT, 'receipts', `variants-${product}-${id}.sha256`), `${rows.join('\n')}\n`);
  }
  console.log(`3dscenes-editions: ${stage}: ${PRODUCTS.length * IDS.length} editions, ${files} files`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (arg === '--check') {
    const bad = drift();
    console.log(bad.length ? bad.slice(0, 40).join('\n') : '3dscenes-editions: up to date');
    process.exit(bad.length ? 1 : 0);
  } else if (arg === '--copy' || arg === undefined) write(arg ? 'copy' : 'adapt');
  else { console.error('usage: 3dscenes-editions.mjs [--copy | --check]'); process.exit(2); }
}
