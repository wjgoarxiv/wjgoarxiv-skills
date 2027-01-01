# Antigravity CLI (agy) variants: what changed and why

Each folder here is one skill for agy, installed on its own. The source is the copy that shipped inside the
product's plugin before the diet. These folders are adaptations, not trimmed copies. Every reference,
script, engine lock, example and corpus file is still here. The changes do two things: make each folder run
with nothing outside it, and remove what only worked when the product plugin was installed.

## Install

The product's pointer stub gives these lines. Replace the placeholder with the path of your local clone
and paste them one at a time in the workspace. Line one only looks for same-name skills agy could load, line two
moves an existing copy whole into a dated folder under `~/.gemini/extension-backups/` (agy never loads it), line
three copies into the emptied place and line four writes the receipt `.litfamily-extension.json` inside the copy.
For every workspace (user scope):

```sh
find .agents/skills _agents/skills ~/.gemini/config/skills ~/.gemini/skills -maxdepth 2 -name SKILL.md -exec grep -l -E '^name: *"?<id>"? *$' {} + 2>/dev/null
if [ -e ~/.gemini/config/skills/<id> ] || [ -L ~/.gemini/config/skills/<id> ]; then b=~/.gemini/extension-backups/$(date +%Y%m%d-%H%M%S); mkdir -p "$b" && mv ~/.gemini/config/skills/<id> "$b/" && echo "moved to $b/<id>"; fi
mkdir -p ~/.gemini/config/skills && [ ! -e ~/.gemini/config/skills/<id> ] && cp -R "<path to your wjgoarxiv-skills clone>/variants/litgravity/<id>" ~/.gemini/config/skills/<id>
printf '{"id":"%s","source":"%s","variant":"litgravity","installed_at":"%s"}\n' <id> "<path to your wjgoarxiv-skills clone>/variants/litgravity/<id>" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > ~/.gemini/config/skills/<id>/.litfamily-extension.json
```

For this workspace only, line one and then, in the workspace root:

```sh
if [ -e .agents/skills/<id> ] || [ -L .agents/skills/<id> ]; then b=~/.gemini/extension-backups/$(date +%Y%m%d-%H%M%S)-project; mkdir -p "$b" && mv .agents/skills/<id> "$b/" && echo "moved to $b/<id>"; fi
mkdir -p .agents/skills && [ ! -e .agents/skills/<id> ] && cp -R "<path to your wjgoarxiv-skills clone>/variants/litgravity/<id>" .agents/skills/<id>
printf '{"id":"%s","source":"%s","variant":"litgravity","installed_at":"%s"}\n' <id> "<path to your wjgoarxiv-skills clone>/variants/litgravity/<id>" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > .agents/skills/<id>/.litfamily-extension.json
```

Start a new conversation or type `/skills reload`. The skill then answers as `/<id>`, with no namespace. To
update, run the same lines again; to remove, run the move-aside line alone. Nothing is deleted. The product installer owns only
`~/.gemini/config/plugins/<product>/` (or `.agents/plugins/<product>/`). It never reads or writes these skill
folders, so upgrading or uninstalling the product leaves the copied skill alone. The product's stub keeps its
namespaced name (`<product>:<id>`), so the two names never collide.

## Changes made in every folder

- **Activation.** The product hooks are gone: the router that named a route before the first model call, the
  session route table, the `lit` keyword forms and the activation note that gave the skill's path. Each
  SKILL.md now says how agy reaches it (`/<id>`, or agy matching the description) and finds its own folder
  from the path agy listed or `read_file` opened. The `lit` default mode is now a *delegated request*: the
  user says "알아서" / "you choose", or the run is headless (`agy -p`). The behaviour is the same: ask
  nothing and label each default.
- **Runtime engines.** The product command that installed engines (`runtime install <name>`) is gone. Each
  engine's own script installs it: `node "<skill>/scripts/<name>-runtime.mjs" install`, and the motion skill
  uses `scripts/motion-runtime.mjs`. Error messages, `status` output and the doctors now print that line.
  The cache moved from the product's data folder to `$XDG_DATA_HOME/lit-skills/runtime/<name>`. The ready
  marker is now `.lit-skills-ready`, and environment overrides lost the product prefix (`LIT_*`).
- **Shared helpers.** The plugin-level `host-exec.mjs` (Windows-safe spawn) and `python-pick.mjs` (Python
  3.10+ discovery) used to be imported through `../../../lib/`. Each skill that needs them now has its own
  copy under `scripts/lib/` (`engine/lib/` for motion, `scripts/probe/lib/` for visual-qa), and the imports
  are local. `host-exec.mjs` is byte-identical to the product file; `python-pick.mjs` differs only in its product name and variable prefix.
- **Ledger, goals, reviewers.** The product ledger, goal store and agent roster no longer exist. Evidence goes
  to `.lit-skills/evidence/<slug>/ledger.jsonl`. Success criteria come from the request or from
  `plans/<slug>.md`. A second look runs through `invoke_subagent` with a read-only `TypeName` that
  `agy agents` lists, or with a child briefed to read only. The product's named agents are not assumed.
- **Names.** Product names, `/<product>:<id>` slash forms, product-prefixed file names and schema ids were
  replaced (`lit.<name>/v1`, `lit-…`). The house style names (`litfamily.*` schema ids for the design
  contract, the brand style guide, recipe names) stay, because they name a design vocabulary and not the
  product.
- **Hand-offs to other skills.** A pointer such as `../lit-pptx/SKILL.md` used to reach a sibling inside the
  same plugin. It now names the skill and says "when it is installed beside this one". No path leaves the
  folder.
- **Tool names.** Every instruction uses agy's own tools: `read_file`, `write_file`, `run_command`,
  `ask_question`, `invoke_subagent`, `browser_subagent`, `generate_image`. The leftovers from other hosts
  (Read, Write, Bash, the Agent tool, AskUserQuestion) are gone.
- **Licence.** Folders that relied on the plugin's root licence now carry an MIT `LICENSE`.
- **Size.** agy loads only the first 24,000 B of a SKILL.md. All nine are under it, between 15,459 B and
  23,859 B. Detail that did not fit was already in `references/` and is still there.

## Per skill

### lit-pptx
- Python scripts put their own folder on `sys.path` instead of the plugin `lib/`. The Node scripts import
  `scripts/lib/host-exec.mjs` and `python-pick.mjs` locally.
- `references/stages/{interview,autopilot,plan}.md` and `consensus-protocol.md` use agy tool names.
- The theme-first gate keeps its question round, now only when a user is present. A delegated request skips
  it as before.
- `LICENSE` added; `NOTICE` points to it.

### lit-docx
- Used to borrow the office runtime, OOXML integrity check, page renderer and data helpers from the deck
  skill's folder. It now ships byte-identical copies in `scripts/office/`, with the engine lock and `lib/`.
  `OFFICE="$SKILL_ROOT/scripts/office"` replaces the old cross-folder path in SKILL.md, `build-loop.md` and
  `page-composition.md`.
- The Python scripts' `sys.path` points to `scripts/office`. `NOTICE` lists the copied files.
- SKILL.md was tightened to stay under 24,000 B after the route and install text changed. No rule was
  dropped.
- Smoke: a Korean Markdown report converts to `.docx` and passes `qa_docx.py`, with the office runtime
  installed by `scripts/office/office-runtime.mjs install`.

### lit-diagram-drawer
- The diagram doctor and `diagram-metrics.mjs` called the prose detector of the product's humanizer skill
  through a sibling path. The detector (`rules.json`, `detect.mjs`, `core.mjs`, `artifact-text.mjs`,
  `extract_office_text.py`) is now copied into `humanizer/`, so the copy-quality gate works without that
  skill.
- `export.mjs` and `doctor.mjs` print the in-folder runtime install line.
- `failure-codes`, `export` and the playbooks use the new install line and tool names. `LICENSE` added.
- Smoke: `scripts/verify-all.mjs` passes with no failures.

### lit-schematic
- The Pretendard font came from a sibling skill's folder. It now ships in `assets/fonts/` (the unmodified
  official variable font, its OFL and provenance), and `scripts/lib/fonts.mjs` looks there first.
- `scripts/scaffold.mjs` used to check that it ran inside the plugin. It now checks the skill root, and
  computes the example-relative import path instead of hard-coding the plugin layout.
- SKILL.md states the standalone surface: no automatic hook injection. `LICENSE` added.

### lit-scientific-visualization
- `sciviz-runtime.mjs` prints its own `install` line, and the comment about the read-only folder now
  describes the skill folder.
- Local `scripts/lib/` helpers. SKILL.md routes and ledger text updated as above.

### frontend-ui-ux
- The kit's Pretendard and JetBrains Mono fonts came from the plugin's shared font folder. They now ship in
  `kit/fonts/` with their OFL licences, and `kit/fonts.json` points there.
- `complete-contract`, `house-styles`, `craft-floor`, `implementation-platforms`, `production-interview`,
  `inclusive-interface` and `visual-reconstruction` lost product routes, product agents and sibling paths.
- The canonical design library is kept byte for byte (`verify-corpus.mjs` still passes: 170 files,
  2,596,349 bytes). Some vendored files in it were written for other agent hosts or name brands and tools
  as design subjects. They are left untouched. SKILL.md now says to read their browser and image tools as
  agy's `browser_subagent`, `generate_image` and `run_command`, and never to install another host's
  tooling for them.

### visual-qa
- The interface probe and Chrome driver lived in the plugin's shared `lib/`. They are now copied into
  `scripts/probe/` with their lock and helpers, and `PROBE_ROOT` points there.
- `scripts/review-rules.mjs` accepts a reviewer id with any one `<namespace>/` prefix, so a user-defined or
  plugin-provided agent type still matches the two charter roles (`quality-reviewer`, `lit-verifier`).
  Those role ids stay as written in the receipts.
- The breakage catalogue, reviewer charters and complete contract use agy tools and no product agents.
  `LICENSE` added.
- In both copies of `interface-probe-page.mjs` (frontend-ui-ux `scripts/`, visual-qa `scripts/probe/`),
  `parseColor` divided the canvas channels by alpha a second time. `getImageData` already returns them
  un-premultiplied, so every translucent colour was inflated (`rgba(255,255,255,.18)` read as r = 1414) and a
  dark glass panel was measured as white. It now uses r, g and b as returned.

### lit-typographic-motion
- **The done gate is now a command.** The product's tool-use hook recorded each render and each opened image,
  and its stop hook ran the done-check before the turn could end. With no hooks, the check runs as a new
  subcommand: `node "$SKILL_ROOT/scripts/motion.mjs" done <dir> [--json]`. It runs the same
  `engine/node/done.mjs`, exits 13 while the film is not done, and prints the reasons, downgrades, open look
  items and generated-asset labels. SKILL.md, `look.md` and `cover.md` say to run it before calling the
  work finished, to fix what it names at most twice, and then to say plainly what is left. The viewed list
  comes from `look.json`, so only frames that `read_file` opened belong there.
- The runtime install line is `scripts/motion-runtime.mjs install`. `engine/node/runtime.mjs` exports it, and
  `stage-serve.mjs` uses it in its blocked message.
- Pretendard Regular and Bold came from the plugin's font folder. They now ship in `fonts/pretendard/`
  (unmodified official OTFs and their OFL), marked `bundled` in `fonts/manifest.json`.
- `runtime.md`, `cover.md`, `craft-loop.md`, `engine-contract.md`, `type-craft.md`, `studio.md`, `sound.md`,
  `style-bibles.md`, `THIRD_PARTY_NOTICES`, `engine/package.json` and `beat_grid.py` were updated for the
  routes, install line and tool names. The sample recipes' brand word is now a neutral `TYPEMOTION`.
  `LICENSE` added.

### readme-studio
- `readme-runtime.mjs` and `shape-text-to-svg.mjs` print the in-folder install line. The npm pre-warm line is
  gone.
- `production-interview`, `facts-and-assembly` and `type-and-background` use agy tools and the delegated
  request in place of the `lit` routes. Local `scripts/lib/host-exec.mjs`. `LICENSE` added.

## Checked

- `node --check` passes for every `.mjs` and `.js` file, every `.py` file parses, and every `.json` file
  parses.
- Each runtime's `status`, the diagram and schematic doctors, `verify-all.mjs`, `verify-corpus.mjs` and the
  design lock list run from inside the folder. A deck compiles from a bundled example, embeds Pretendard and
  passes `qa_deck.py`.
- A path scan resolves every `../` against its own file. Only one stays outside its folder: the text
  `../../components` in the vendored design dataset (`frontend-ui-ux/data/design-intelligence.json`). It is
  an example of a bad import inside a guideline record, not a path the skill opens.
- A word scan finds no product name, no removed command, hook or variable, no other host's tool name and no
  machine path outside the vendored corpus. The corpus is exempt because it is published upstream byte for
  byte: `frontend-ui-ux/references/{design,designpowers,perfection,ui-ux-db,_canonical-corpus}/` and
  `frontend-ui-ux/data/`.
- agy 1.5.5 lists a copied folder under its bare id (`lit-pptx`) next to the product stub's namespaced name.

## Not changed here

The extras repository's install table test, and the receipts under `receipts/`, describe the earlier
plugin-per-family install and the files as they were. They are outside this folder and need their own
update.

## lit-xlsx

- This one did not come from a product. lit-xlsx was written in this repository, and no product ever shipped it, so its
  unchanged copy is this repository's `plugins/sheets/skills/lit-xlsx` at commit `0671380`, plus the plugin's
  `lib/` runtime files and `LICENSE`. The hashes are in `receipts/variants-litgravity-lit-xlsx.sha256`, a receipt of its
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
- SKILL.md has an "In Antigravity CLI" section: `/lit-xlsx`, or a request agy matches to the description, from
  `~/.gemini/config/skills/lit-xlsx/` or `.agents/skills/lit-xlsx/`. A delegated request ("알아서", or headless
  `agy -p`) asks nothing and labels each default.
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
  stroke (OUTLINE_TEXT_COLLISION). The change is in `scripts/visual-quality.mjs` (the reply check) and `scripts/visual-quality-geometry.mjs` (route parsing and the clearance). Examples 01 and 04 and the 04 brief are the corrected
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

- Install lines: both READMEs now open this harness's section with LitGravity's own command,
  `npx @litfamily/litgravity extensions install <id>` (the plan, nothing changed), then the same with `--yes`. It was
  run at 1.1.0 in a throwaway home folder: install of one skill and of `--family figures`, a second install without
  `--yes`, update and remove. The hand lines stay word for word, folded under "Without the product: copy the folder
  by hand", and `test/stub-install-lines.json` pins the new lines as a `cli` block. No file in this edition changed.

## 2026-12-19: one command and a y/N answer

The README now gives one line, `npx @litfamily/litgravity extensions install <id>`. In a terminal it prints its plan, asks
`Install now? [y/N]` and installs on `y`. `--yes` still skips the question for scripts. The hand lines stay, folded, for
use without the product. No file in the skill folders changed.

## 3dscenes: 3d-director, 3d-build, 3d-lookdev, 3d-assets, 3d-web, 3d-review and 3d-plant

- These seven did not come from a product. They were written in this repository, so the unchanged copies are this
  repository's `plugins/3dscenes`, with one receipt per skill, `receipts/variants-litgravity-<id>.sha256`.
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
- SKILL.md has an "In Antigravity CLI" section: where agy loads the folder from, `/<id>`, and no questions in a headless run.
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
- Left out: the live control panel, its freeze step and the reference comparison. This edition never had them.
- The shared files are generated. Change `plugins/design/skills/frontend-ui-ux` or `scripts/design-editions/`, then run
  `node scripts/design-editions.mjs`.
- Checked from a folder copied alone, in a real browser, on a page with 40 old contrast problems: a good edit passed, an edit
  that removed a button and added unreadable text failed and named both, and no edit passed. Not run inside the harness itself.
