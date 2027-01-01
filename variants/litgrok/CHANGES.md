# variants/litgrok: changes from the unchanged copies

The nine folders here started as unchanged copies of LitGrok's own skill folders at LitGrok commit
`8fd2c96` (the hashes are in `receipts/variants-litgrok.sha256`). Those copies leaned on things that
left LitGrok in the diet or that lived outside the folder: sibling skills' helpers and fonts, the
`.grok/vendor` tree, the `litgrok motion-runtime` command, the project rule, LitGrok's hooks and
installer receipt, and `npm run` scripts of the LitGrok repository. Each folder below now works on
its own in Grok Build with no LitFamily product installed. The references, scripts, engines and QA
gates are all still there; this is adaptation, not slimming.

## How a Grok Build user installs one of them

Each folder carries a one-skill plugin manifest, `.grok-plugin/plugin.json`
(`"skills": ["./"]`), so Grok Build installs exactly that folder:

```bash
grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/<id>" --trust
grok plugin uninstall <id>
```

The line names the folder path. An earlier version of these folders gave the clone with a
`#variants/litgrok/<id>` subfolder suffix; Grok Build 1.0.13 resolves a `#`
subfolder source by copying the whole repository, `.git` included, into its plugin store for every
skill, while a folder path copies only that folder. Every SKILL.md and both `complete-contract.md`
references now give the folder path, the same line LitGrok's moved-skill notes give.

Why this idiom and not a copy into a skills folder:

- LitGrok's installer owns `.grok/skills/<id>/` and `~/.grok/skills/<id>/` for these nine ids (it
  ships a same-name note there) and refuses its next update when a file in an owned folder
  changed. A copy into either path would break the next `litgrok install`.
- `~/.agents/skills/` is also read by Grok Build 1.0.13, but a skill there has the same bare name as
  the note and nothing tells the two apart.
- `grok plugin install` copies into Grok Build's own store (`~/.grok/installed-plugins/`), which no
  LitFamily installer touches, and lists the skill with `source.type: plugin` beside the note, so
  the note can tell the model to load the plugin copy. `grok plugin validate` accepts every manifest
  (1 skill dir, no hooks, commands, agents or MCP servers).

`<skill dir>` in the text means the folder that holds the skill's SKILL.md, the path Grok Build
lists for it. Caches moved from `~/.cache/litgrok/...` to `${XDG_CACHE_HOME:-~/.cache}/lit-skills/...`
with skill-neutral overrides (`LIT_OFFICE_CACHE`, `LIT_MOTION_CACHE`, `LIT_MOTION_FONT_MIRROR`,
`LIT_BLENDER`), because the `LITGROK_*` variables no longer exist in the product.

Common to all nine: `.grok/skills/<id>/` paths became `<skill dir>/`; links to sibling skills
(`../<other>/SKILL.md`) became plain names ("the `lit-schematic` skill"), since each skill is
downloaded on its own; text that leaned on LitGrok's project rule, hooks, `litgrok` skill or
installer now says the skill ships no hook or rule and that its description is the route; and
"Outside Grok Build (Grok Bot, Cursor)" became "Outside the Grok Build CLI (for example Grok Bot)".
Schema ids such as `litgrok.schematic/v1` and `litfamily.design-contract/v1beta2` are kept as
stable identifiers, and worked examples that name LitGrok or LitFamily as their subject are kept.

## frontend-ui-ux

- Added `.grok-plugin/plugin.json` and the one-skill install line in SKILL.md.
- `kit/fonts.json` pointed at `../../lit-diagram-drawer/assets/fonts/` and
  `../../lit-typographic-motion/fonts/`. The four files (Pretendard variable WOFF2, JetBrains Mono
  variable latin WOFF2 and both OFL texts, unmodified) now live in `kit/fonts/`; the recorded
  sha256 values are unchanged and `design-lock.mjs init` copies them from there.
- `scripts/interface-probe-driver.mjs` imported `../../browser-drive/scripts/capability-probe.mjs`.
  That probe is now `scripts/browser-capability-probe.mjs`, with its process helper as
  `scripts/proc.cjs` (copied from LitGrok's own helper); `references/craft-floor.md` names it.
- `references/complete-contract.md`: the prompt and PostToolUse hooks and the hedge guard were
  LitGrok's, so the activation block and prose now say the skill ships no hooks; the install check
  runs the skill's own two verifiers and `grok inspect --json` instead of `npm test` of a checkout.
- `references/craft-floor.md`, `implementation-platforms.md`, `system-foundations.md`,
  `motion-guide.md`: dropped the mode-detecting hook, the `.grok/skills/` path and `npm test`.
- Canonical corpus. The designpowers lane docs (`README`, `routing`, `orchestration`, `lane-a` to
  `lane-d`, `UPSTREAM`) were written for another agent harness: a planner named by command, an
  execution and review command, an `.omo/` state folder. They now speak of the planning pass, the
  execution pass and the final review pass, with design state at `.grok/frontend-design/state.md`,
  and `README.md` defines the three passes for Grok Build. `design/image-to-code-skill.md` was
  written for another coding agent and now says Grok Build; `clone-from-url.md`, `_INDEX.md`,
  `aside.md`, `README.md` (an `open-design` skill is now "when one is installed"),
  `react-dev-tooling-skill.md`, `stitch-skill.md`, `stitch-design-example.md` and
  `ui-ux-db/scripts/search.py` lost their other-harness names. The manifest was re-pinned
  (`references/_canonical-corpus/manifest.json`: 18 file rows, `byte_count` 2,597,205,
  `aggregate_sha256` 5a88d043…, schema `litgrok.canonical-frontend-corpus/v1`) and the verifier's
  EXPECTED block now holds the same values. The legal files, the dataset and `designpowers/vendor/`
  stay byte-identical to upstream; `designpowers/EVIDENCE.md` stays as the original build receipt.
  Brand design-system pages (`claude.md`, `cursor.md`, `opencode.ai.md`, `ollama.md` and the like)
  describe those websites and are kept as written.
- `scripts/interface-probe-page.mjs`: `parseColor` divided the canvas channels by alpha a second
  time. `getImageData` already returns them un-premultiplied, so every translucent colour was
  inflated (`rgba(255,255,255,.18)` read as r = 1414) and a dark glass panel was measured as white.
  It now uses r, g and b as returned.
- `scripts/interface-probe-driver.mjs`: on Windows the agent-browser daemon a call starts inherited that
  call's stdout and stderr pipes, so the call waited for the daemon and ended in `ETIMEDOUT`. On Windows
  the output now goes to owned temp files, read back once the direct child exits.

## visual-qa

- Added `.grok-plugin/plugin.json`, the install line and the `<skill dir>` meaning in SKILL.md.
- `references/complete-contract.md` called a `scripts/cli.mjs` (validate-evidence, validate-review,
  image-diff, tui-check) and a bundled JSON schema that this copy never had, and its install check
  ran `bin/litgrok.mjs install` and `npm test` from a LitGrok checkout. It now says plainly that
  there is no `cli.mjs` or schema here: `scripts/verify-evidence-manifest.mjs` checks structure and
  containment, and the schema-level, receipt, image-diff and TUI checks are applied by hand in the
  documented shape. The install check is `grok plugin install` plus `grok inspect --json`.

## lit-typographic-motion

- The pre-warm was `npm exec --package @litfamily/litgrok@<version> -- litgrok motion-runtime install`,
  which LitGrok no longer ships. The same code was always this skill's `scripts/prewarm.mjs`, so
  SKILL.md, `references/runtime.md`, `complete-contract.md`, `scene-contract.md`,
  `THIRD_PARTY_NOTICES`, `requirements-audio.txt`, `package.json` and the CLI usage now say
  `node scripts/prewarm.mjs install|status [--audio] [--word-timing]`. `scripts/lib/cache.mjs` no
  longer reads LitGrok's installer receipt to find a release; `PREWARM_COMMAND` is the absolute
  `node "<skill dir>/scripts/prewarm.mjs" install`, so every BLOCKED message prints a command that
  works.
- The Hangul pair was "reused" from `../lit-pptx/pretendard-font/`. Pretendard Regular and Bold and
  their OFL text (unmodified official files, same sha256) now ship in `fonts/pretendard/`, and
  `fonts/pins.json` marks them bundled.
- `../../../lit-pptx/scripts/proc.cjs` and `../../../lit-hijack/scripts/lib/safe-fetch.mjs` are now
  `scripts/proc.cjs` and `scripts/lib/safe-fetch.mjs`.
- Cache `~/.cache/lit-skills/motion-runtime/<lock digest>/`; `LITGROK_MOTION_CACHE`,
  `LITGROK_MOTION_FONT_MIRROR` and `LITGROK_BLENDER` became `LIT_MOTION_CACHE`,
  `LIT_MOTION_FONT_MIRROR` and `LIT_BLENDER`; temp-dir prefixes and the asset fetcher's user agent
  no longer carry the product name; the runtime package is `lit-typographic-motion-runtime`.
- The recipe rows referred to `npm run qa:cover-recipes`, a LitGrok repository script that left with
  the diet; `references/cover.md` and the four `expected.json` notes now say the re-check is a
  manual `motion.mjs cover` render compared with the row. The painted-light recipe's base art was a
  LitGrok test fixture that is not shipped; it now says the user supplies it.
- The project-rule routing in SKILL.md and `complete-contract.md` is gone; the description and
  `/lit-typographic-motion` are the routes. `verify --out <dir>` stays the done gate (it is in the
  folder); there is no Stop hook.

## readme-studio

- Added `.grok-plugin/plugin.json` and the install line; "project or user installed" now reads
  "wherever Grok Build installed it".
- The three template `package.json`/`package-lock.json` names no longer carry the product name.

## lit-diagram-drawer

- `scripts/diagram-metrics.mjs` ran `../lit-humanizer/scripts/detect.mjs`. The detector it needs
  (`detect.mjs`, `core.mjs`, `extract.mjs`, `extract_office_text.py`, `rules.json`, NOTICE) is now
  bundled under `prose-detector/`, and SKILL.md step 7 names that copy.
- `scripts/export.mjs` and `renderer-status.mjs` imported `../../lit-pptx/scripts/proc.cjs`; the
  helper is now `scripts/proc.cjs`.
- Activation block: `resource_root` is `<skill dir>`, the install line is in `discovery`, and the
  "rules without trusted hooks" sentence is replaced by "ships no hook or rule".

## lit-schematic

- `scripts/lib/fonts.mjs` read Pretendard from `../lit-diagram-drawer/assets/fonts/` or
  `../lit-pptx/pretendard-font/`. The variable WOFF2 and its OFL text are now in `assets/fonts/`;
  the system Pretendard search stays as the fallback, and SKILL.md no longer tells the user to
  install the whole tree.
- `scripts/scaffold.mjs` refused to write inside `../../` (the `.grok` tree). It now refuses to write
  inside the installed skill folder itself, which is what the guard protects in a plugin store.
- The rule route (`.grok/rules/00-litgrok.md`) and `.grok/skills/...` resolution are replaced by
  "the folder that holds this SKILL.md".

## lit-scientific-visualization

- SKILL.md and `scripts/verify-canonical-corpus.mjs` reached `../../vendor/scientific-visualization`
  (LitGrok's `.grok/vendor`). That tree (15 corpus files, NOTICE, MIT licence, provenance record)
  is now `vendor/` inside the skill, byte-identical; the verifier passes with the same manifest.
  NOTICE and provenance name the new location.
- Skill-root resolution no longer walks a project `.grok/skills` path; "LitGrok makes that request"
  now reads "this skill makes that request".

## lit-docx

- `scripts/run.mjs` required `../../lit-pptx/scripts/deps.cjs` and `proc.cjs`. Both are now in
  `scripts/`; the docx copy of `deps.cjs` hashes only `requirements.lock` (lit-docx has no Node
  lock), so its office cache is its own.
- Office cache `~/.cache/lit-skills/office/<lock digest>/` with `LIT_OFFICE_CACHE` instead of
  `~/.cache/litgrok/office-docs` and `LITGROK_OFFICE_CACHE`; messages say "office runtime".
- SKILL.md, `references/direction-step.md` and the `docx_gate.py` usage text run
  `node <skill dir>/scripts/run.mjs ...`; the project-rule and hook sentences are replaced; the
  temp prefix and the missing-font marker no longer carry the product name.

## lit-pptx

- Same cache and message changes as lit-docx in `scripts/deps.cjs`; the runtime package is
  `lit-pptx-office-runtime`.
- SKILL.md: install line and `<skill dir>`, no project rule or `/hooks-trust` grant, "This skill
  bundles Pretendard", and the cache path. The eight tonality `pack.yaml` comments and
  `references/direction-step.md`/`layout-families.md` use `<skill dir>`.

## Checked

- Each folder was copied alone into an empty directory and run there: both corpus verifiers PASS,
  `import-design-intelligence.mjs --check` PASS, `design-lock.mjs init` writes the four kit fonts,
  the browser probe answers, `lit-schematic` doctor PASS and a scaffolded P&ID builds,
  `lit-diagram-drawer` `verify-all.mjs` passes with the bundled detector, a DOCX converts and passes
  `docx_gate.py`, a bundled example deck compiles with embedded fonts and passes `qa_deck.py`, and the
  motion pre-warm installs and reports ready.
- Every relative `import`, `require` and `new URL` in the nine folders resolves inside its own folder
  (323 specifiers, 0 problems).

## lit-xlsx

- This one did not come from a product. lit-xlsx was written in this repository, and no product ever shipped it, so its
  unchanged copy is this repository's `plugins/sheets/skills/lit-xlsx` at commit `0671380`, plus the plugin's
  `lib/` runtime files and `LICENSE`. The hashes are in `receipts/variants-litgrok-lit-xlsx.sha256`, a receipt of its
  own (see `variants/AGENTS.md`).
- `lib/` now sits inside the folder: `sheets-runtime.mjs`, `sheets_bootstrap.py` and
  `sheets-runtime-lock/requirements.lock`, unchanged apart from comments that said "plugin". The lock file keeps its "sheets plugin" comment byte for byte,
  because its bytes are the cache key. The four scripts that
  climbed to the plugin's `lib/` with `"..", "..", "..", "lib"` now read `"..", "lib"`. `NOTICE` points at the
  `LICENSE` in this folder, whose copyright line names wjgoarxiv like the other editions here.
- The runtime cache stays `${XDG_CACHE_HOME:-~/.cache}/litfamily/sheets-runtime`, with the `LIT_XLSX_RUNTIME`,
  `LIT_XLSX_PYTHON` and `LIT_XLSX_NODE` overrides. None of them names a product, so there was nothing to rename. It also
  differs from the cache folder this product's other editions use, on purpose: the cache key is a hash of the lock file,
  so every lit-xlsx edition and the Claude plugin share one Python runtime instead of installing it again.
- SKILL.md: `<plugin>` is gone. The runtime is `<skill>/lib/sheets-runtime.mjs`.
- New `.grok-plugin/plugin.json` (`"skills": ["./"]`), so `grok plugin install` takes this folder alone. The frontmatter
  adds `user-invocable` and `argument-hint`, as the other folders here have. SKILL.md has an "In Grok Build" section:
  the install line with the folder path, and no hook or rule, so the description is the route.
- Checked from a folder copied alone, with a fresh runtime in a temporary folder: `make_templates.py --kind all` built
  the four templates, and `recalc.py` and `audit_xlsx.py` both exited 0 on each one (0 critical, 0 warning).
  `render_sheets.py` wrote one PNG per sheet. With `lib/` removed, the scripts stop with `No module named
  'sheets_bootstrap'` and reach nothing outside the folder.

## 2026-12-15: figures 0.1.3 checks and examples

- lit-schematic: took the `figures` 0.1.3 changes from this repository's plugin. `scripts/lib/qa-core.mjs` adds
  LOOP.FINAL (a controller with no final element), LOOP.SPARE (a loop that drives one pump of a duty/standby pair),
  NOZZLE.PAIRS (a fluid with an inlet and no outlet) and FLOW.PANELS (two panels that show one unit with opposite flow).
  `scripts/lib/sheet.mjs` marks where each process line enters and leaves a unit, and `zone()` takes `fill`. The three
  examples, `references/verification.md`, `references/kit-api.md` and the anti-pattern line of `SKILL.md` follow the
  plugin; this edition's own edits to those files stay.
- lit-diagram-drawer: a sequence request with no later reply on the same pair of lifelines fails as
  SEQUENCE_UNANSWERED unless the message carries `data-async="true"`, and a label must keep 4 px from a boundary
  stroke (OUTLINE_TEXT_COLLISION). The change is in `scripts/visual-quality.mjs`. Examples 01 and 04 and the 04 brief are the corrected
  ones from the plugin.
- Checked: `node scripts/verify-all.mjs` reports no failures. With the previous examples 01 and 04 put back, it reports one
  OUTLINE_TEXT_COLLISION and two SEQUENCE_UNANSWERED.
- Checked: the three schematic examples build and print `QA PASS`. The previous pid and journal examples, built
  against the new QA, fail with LOOP.SPARE and NOZZLE.PAIRS, as they do in the plugin.

## 2026-12-17: figures 0.1.4 examples and sequence rule

- lit-schematic: took the `figures` 0.1.4 example fixes from this repository's plugin. In
  `examples/pid-dosing-skid/build.mjs`, P-101B sits lower and line 105 joins the header lower down, so lines 104 and
  105 have a straight run long enough for their numbers; FIC-101 moves down to clear the 105 tee, and the
  injection-point connector stays inside the drawing area. In `examples/iso-heat-exchanger/scene.mjs`, the Shell
  callout is on the left, so its leader no longer crosses the shell-inlet nozzle and flange.
- lit-diagram-drawer: `SKILL.md` now states the rules this edition's checker already applies: every sequence request
  gets a later reply on the same pair of lifelines (SEQUENCE_UNANSWERED) unless marked `data-async="true"`, and text
  keeps 4 px from a boundary stroke (OUTLINE_TEXT_COLLISION).
- Checked: both examples build from this folder and print `QA PASS` with no warnings. The previous P&ID example
  printed two `no straight run long enough for its number` warnings; the Shell leader now crosses no shell-inlet part.

## 2026-12-17: README leads with the product command

- Install lines: both READMEs now open this harness's section with LitGrok's own command,
  `npx @litfamily/litgrok extensions install <id>` (the plan, nothing changed), then the same with `--yes`. It was
  run at 1.1.0 in a throwaway home folder: install of one skill and of `--family figures`, a second install without
  `--yes`, update and remove. The hand lines stay word for word, folded under "Without the product: copy the folder
  by hand", and `test/stub-install-lines.json` pins the new lines as a `cli` block. No file in this edition changed.

## 2026-12-19: one command and a y/N answer

The README now gives one line, `npx @litfamily/litgrok extensions install <id>`. In a terminal it prints its plan, asks
`Install now? [y/N]` and installs on `y`. `--yes` still skips the question for scripts. The hand lines stay, folded, for
use without the product. No file in the skill folders changed.

## 3dscenes: 3d-director, 3d-build, 3d-lookdev, 3d-assets, 3d-web, 3d-review and 3d-plant

- These seven did not come from a product. They were written in this repository, so the unchanged copies are this
  repository's `plugins/3dscenes`, with one receipt per skill, `receipts/variants-litgrok-<id>.sha256`.
- `node scripts/3dscenes-editions.mjs` writes all of them from the plugin; do not edit them by hand. `npm test` fails
  when an edition differs from what the script would write.
- Each folder keeps the plugin's own tree (`lib/` and `skills/<id>/`), so the scripts run from the same relative paths
  and are unchanged. The one code edit is in `skills/3d-assets/scripts/client.mjs`, which reads the version for its
  User-Agent from `lib/edition.json` and not from the plugin manifest.
- `SKILL.md` moved to the top of the folder, and its links follow. The other skills' files come along, their `SKILL.md`
  renamed `GUIDE.md`: a hand-off works with nothing else installed, and the harness lists each skill once.
- `3d-plant` (5 MB of parts and example drawings) is only in its own folder. Its `build.mjs` and `scene.mjs` example
  programs are left out, because they need the lit-schematic drawing kit; the drawings they made are included.
- Hand-offs name a skill by its bare id. Requests for films, flat diagrams and plain web pages point to
  `lit-typographic-motion`, `lit-schematic` or `lit-diagram-drawer`, and `frontend-ui-ux`, when installed.
- A host that cannot show images is sent to `skills/3d-review/references/blind.md`: numbers are still checked, and
  what needs eyes is handed to the user as unverified.
- Each folder has a one-skill manifest, `.grok-plugin/plugin.json`, and SKILL.md carries `user-invocable` and `argument-hint` and an "In Grok Build" section.
- Checked from a folder copied alone: `3d-plant` read the dosing-skid drawing, sized it, built the assembly and passed
  its round-trip gate. Not run inside the harness itself, and no render was made from an edition.

## 2026-12-23: a P&ID shows the hardware (lit-schematic)

- Synced from the figures plugin 0.1.8. For a P&ID the skill asks how to draw the equipment and valves: real shapes or ISA
  symbols. With real shapes `scripts/outlines.mjs` draws each part on its line as a flat front or top projection in black line
  work; tags, signals and line numbers stay, and the QA gate reads both sheets.
- `unit({ kind })` marks a box as a piece of equipment and `pipe({ hose: true })` marks a rubber hose (`scripts/lib/pid.mjs`,
  `scripts/lib/sheet.mjs`). `SKILL.md`, `references/pid-drafting.md` section 11, `references/verification.md` and
  `references/kit-api.md` describe the loop.
- The shapes come from the `3d-plant` skill and its CAD kernel. Without them the skill delivers the symbol sheet and says so.

## 2027-01-01: work on existing pages and a library catalogue (frontend-ui-ux)

- Brought over from the design plugin 0.3.8. `SKILL.md` has a "Scope first" section: `fix`, `improve`, `overhaul` or `new`.
  The full rules are in the new `references/scopes-and-libraries.md`. The house-style question and the design lock no longer
  come up for a page that already has a look of its own.
- `scripts/interface-probe.mjs` takes `--baseline <evidence>/before/findings.json`. What the earlier run already found is listed apart and does not
  count towards exit 1. KEEP-001 reports a link, button or field that went missing, KEEP-002 missing text. The limit on
  findings per rule moved from the page to the printed table, because a cut list cannot be compared.
- New: `data/web-libraries.json` (425 web libraries), `recipes/` (40 tested ones), `scripts/find-library.mjs`, which works
  offline, and `scripts/add-library.mjs`. Its `add` command fetches one pinned package from the npm registry, checks the
  hash and runs no package script. It is the only command of this skill that uses the network.
- `.grok-plugin/plugin.json` moves from 0.1.1 to 0.1.2.
- Left out: the live control panel, its freeze step and the reference comparison. This edition never had them.
- The shared files are generated. Change `plugins/design/skills/frontend-ui-ux` or `scripts/design-editions/`, then run
  `node scripts/design-editions.mjs`.
- Checked from a folder copied alone, in a real browser, on a page with 40 old contrast problems: a good edit passed, an edit
  that removed a button and added unreadable text failed and named both, and no edit passed. Not run inside the harness itself.
