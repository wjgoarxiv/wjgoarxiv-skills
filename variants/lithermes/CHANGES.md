# Hermes Agent editions: what changed and why

These nine folders are the Hermes Agent editions of the skills that left the LitHermes
plugin in the 2026-11 diet. Each one started as a byte copy of the plugin's own port at
LitHermes commit `a2466f2` (`packages/lithermes-installer/assets/lithermes-plugin/`), so
the body, the scripts and the measured expectations are the Hermes port the plugin
shipped, not the generic bodies under `plugins/`. `receipts/variants-lithermes.sha256`
records the SHA-256 of every file of that unchanged copy and its source path at that
commit; files edited, added or bundled from elsewhere in the plugin afterwards are
listed below.

## How a folder is installed and found

The LitHermes stub gives five lines, pasted together from the project's top folder: names, a
read-only check, a move of an old copy whole into `extension-backups/<date-time>-XXXX/` of the
profile (outside every folder Hermes reads skills from), the copy into the now-empty
`skills/<id>/`, and a receipt, `.litfamily-extension.json`, inside the copy:

```sh
H="${HERMES_HOME:-$HOME/.hermes}"; ID=<id>; SRC="<path to your wjgoarxiv-skills clone>/variants/lithermes/<id>"
[ -e "$H/skills/${ID:?}" ] && echo "taken: $H/skills/$ID" || echo "free: $H/skills/$ID"; grep -rlE --include=SKILL.md "^name: *[\"']?${ID}[\"']? *\$" "$H/skills" .hermes/skills .agents/skills 2>/dev/null; grep -A3 -E '^ *(external_dirs|create_dir):' "$H/config.yaml" 2>/dev/null
if [ -e "$H/skills/${ID:?}" ]; then mkdir -p "$H/extension-backups" && B=$(mktemp -d "$H/extension-backups/$(date +%Y%m%d-%H%M%S)-XXXX") && mv "$H/skills/$ID" "$B/" && echo "moved aside: $B/$ID"; fi
if [ -e "$H/skills/${ID:?}" ]; then echo "stopped: $H/skills/$ID is still there"; else mkdir -p "$H/skills" && cp -R "$SRC" "$H/skills/$ID" && echo "copied: $H/skills/$ID"; fi
printf '{"id":"%s","source":"%s","variant":"lithermes","installed_at":"%s"}\n' "${ID:?}" "$SRC" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$H/skills/$ID/.litfamily-extension.json"
```

Updating means pasting the same lines again. Removing means the first line, then:

```sh
[ -e "$H/skills/${ID:?}" ] && mkdir -p "$H/extension-backups" && B=$(mktemp -d "$H/extension-backups/$(date +%Y%m%d-%H%M%S)-XXXX") && mv "$H/skills/$ID" "$B/" && echo "moved aside: $B/$ID"
```

Hermes lists `<id>` in `<available_skills>`, loads it with `skill_view("<id>")`, and gives
it the slash command `/<id>`. Hermes replaces `${HERMES_SKILL_DIR}` inside `SKILL.md`
with the absolute folder path when it loads the skill, so every command in a `SKILL.md`
names its scripts through that token. Reference files are not substituted; they say
`<skill dir>` and mean the same folder.

## Decisions that apply to every folder

- **Self-contained.** In the plugin, several skills reached into each other or into the
  plugin root (`parents[3]`, `join(root, '..', 'lit-pptx', ...)`, `../../lit-diagram-drawer/...`).
  Each folder now carries its own copy of what it used, and no path climbs out of it.
  The bundled copies are listed per skill below.
- **No plugin surfaces.** The plugin's route context, route banners (`LIT IGNITED`,
  `▲ LIT · ...`), bare `lit` routes, `core_contract` blocks, the post-write prose hook,
  the motion receipt hooks, `payload-version.json`, `sync-plugin`, the installer's
  `doctor`/`check`/`status` lines and `hermes lithermes ...` commands are gone. Where the
  plugin enforced a step through one of them, the body now names the in-folder command
  or the manual step that replaces it, so no check silently disappeared.
- **Contract schema.** `lithermes_llm_contract/v1` became `hermes_skill_contract/v1`,
  and each activation block now describes a local skill (`skill_view`, install path,
  `<available_skills>`, `/<id>`).
- **Environment variables.** `LITHERMES_OFFICE_BOOTSTRAP_PYTHON` → `LIT_OFFICE_BOOTSTRAP_PYTHON`,
  `LITHERMES_OFFICE_PYTHON` → `LIT_OFFICE_PYTHON`, `LITHERMES_MOTION_*` → `LIT_MOTION_*`,
  `LITHERMES_BLENDER` → `LIT_MOTION_BLENDER`. The old names belonged to the plugin.
- **Caches and package names.** The office runtime caches under `<cache>/lit-office/<digest>`
  and the motion runtime under `<cache>/lit-typographic-motion/<digest>`. Runtime package
  names became `lit-office-runtime`, `lit-typographic-motion-runtime` and
  `readme-studio-{html-motion,motion,type}`; temp prefixes became `lit-docx-soffice-`,
  `lit-docx-pages-` and `lit-motion-webp-`.
- **Kept on purpose.** Internal machine identifiers that other files compare byte for byte
  keep their names: schema strings such as `lithermes.stills/v1`, `lithermes.cover-recipe/v1`,
  `lithermes.cover-negative/v1`, `lithermes.look/v1`, `lithermes.browser-drive-origin/v1`,
  `lithermes.frontend-ui-ux-ab/v1`, and the motion manifest key `manifest.lithermes`.
  Renaming them would break the recipes' measured expectations and existing evidence
  without changing behaviour. The sample cover recipes keep the word `LITHERMES` they were
  measured on.
- **Third-party text verbatim.** `frontend-ui-ux/references/_canonical-corpus/` and
  `lit-scientific-visualization/vendor/scientific-visualization/` are licensed upstream
  sources pinned by hash. They were not edited, even where they name other hosts.

## Per skill

### lit-pptx
- `SKILL.md`: new Hermes header and local-skill contract, mode matrix for `skill_view` and
  `/lit-pptx`, runtime and cache text with `LIT_OFFICE_BOOTSTRAP_PYTHON`, a disclaimer step
  in place of the prose hook, an examples-rebuild evidence line, and handoffs to lit-docx
  and lit-scientific-visualization only when those folders are installed.
- `bin/office.mjs` serves `doctor|pptx|qa|integrity|learn`. The `docx` targets left with
  the plugin; asking for one prints a pointer to the lit-docx skill.
- `NOTICE`, `references/direction-step.md`, `references/anti-slop-checklist.md`,
  `scripts/integrity.py`, `scripts/lib/render-adapter-pptx.js`, `scripts/lib/slide-ast.js`:
  plugin wording removed.

### lit-docx
- Bundles its own `bin/office.mjs`, `bin/hostexec.mjs` and `runtime/` locks (copied from
  lit-pptx) and the Pretendard Regular/Bold OTFs with their licence in `fonts/`.
- `bin/office.mjs` serves `doctor|docx|edit|pdf|audit|gate|lint` from `scripts/` and
  points deck commands at lit-pptx.
- `SKILL.md` header, contract and runtime text as for lit-pptx; `NOTICE`,
  `scripts/docx_gate.py`, `scripts/convert_md_to_pdf.py` and
  `references/direction-step.md` (the bare `lit` row) reworded.

### lit-diagram-drawer
- Bundles the visible-text detector (`scripts/humanizer_detector.py`) and its rules
  (`references/humanizer-rules.json`), which the plugin read from another skill.
- `scripts/diagram_checks.py` imports from its own `scripts/`; the detector's office
  branch, which needed the plugin, raises a clear error.
- `SKILL.md`, `scripts/diagram_cli.py` and `references/verifier-guide.md`: run-from-folder
  commands and evidence text. `python3 scripts/verify-all.py` checks 183 templates and 8
  examples from an installed copy.

### lit-schematic
- Bundles `assets/fonts/PretendardVariable.woff2` and its OFL, which it found in
  lit-diagram-drawer before.
- `scripts/lib/fonts.mjs` looks for the font in its own folder; `scripts/scaffold.mjs`
  guards writes against the skill root instead of the plugin root.
- `SKILL.md`: header, contract, `SKILL_ROOT="${HERMES_SKILL_DIR}"`, handoffs and hard stops.

### lit-scientific-visualization
- Bundles the vendored scientific-visualization source with its MIT licence, provenance
  and notice under `vendor/`; the per-file hashes in `ORIGIN.json` still match.
- The plugin module `scientific_visualization.py` became the standalone
  `scripts/preflight.py`: it imports each dependency for real and reports `READY` (exit 0),
  `DEGRADED` (exit 3) or missing source files (exit 2), with `--json`.
- `SKILL.md` rewritten for the local skill: no route banner or natural routes; the
  rich-figure guidance is kept in full.

### frontend-ui-ux
- Bundles `scripts/uiux_runtime_common.py`, the browser-drive probe
  (`scripts/browser-drive/`: `ORIGIN.json`, `capability_probe.py`, `redaction.py`) and
  the kit fonts (`kit/fonts/pretendard/`, `kit/fonts/jetbrains-mono/`).
- New `scripts/verify-corpus.mjs`: a dependency-free check of the canonical corpus
  manifest. It replaces the installer's doctor and package checks, which enforced the
  same bytes inside the plugin.
- `scripts/probe.mjs`, `capability_probe.py`, `design_intelligence.py`,
  `import_design_intelligence.py` and `design_contract_validation.py` resolve everything
  from their own folder; `kit/fonts.json` points at `kit/fonts/`; `kit/styles/field-notes.json`
  drops another product's name.
- `SKILL.md` and `references/complete-contract.md`: local-skill contract, the `/frontend-ui-ux`
  command (the plugin version said there was none), Hermes tools for implementation, and an
  install-verification section that copies the folder into an isolated `HERMES_HOME`
  instead of the installer transcript. The four references that told the reader to sync
  plugin payload hashes now say to rerun `verify-corpus.mjs`.
- `scripts/hostexec.mjs` gained `spawnBrowserTool`, and `scripts/probe.mjs` uses it for every
  agent-browser call: on Windows the daemon started by the first call inherits stdout and
  stderr, so with pipes each call ran into its 60 s timeout; output now goes to owned
  temporary files there. The hover check's script went from an `eval` argument to
  `eval --stdin`, because cmd.exe (which runs the npm `.cmd` shim) refuses an argument
  holding a double quote. The plugin's copy received the same change.

### visual-qa
- Bundles `scripts/uiux_runtime_common.py`; `scripts/visual_qa.py` imports from its own
  folder.
- `SKILL.md` and `references/complete-contract.md`: local-skill contract and
  `/visual-qa`, payload-sync steps replaced by a cleanup receipt, the delegation table
  written as Hermes needs rather than as translations of another host's tool names, and
  the same isolated-install verification as frontend-ui-ux.

### lit-typographic-motion
- Bundles the Pretendard OTFs in `fonts/pretendard/`; the `lit-pptx:` font token in the
  styles resolves there.
- `bin/runtime.mjs`: warm-up command, font path, cache marker and messages point at this
  folder; `bin/motion.mjs` usage header; comments in the engine.
- The plugin ran cover-recipe QA and wrote hook receipts; `references/cover.md` makes the
  recipe check a manual step and the receipts optional. `references/runtime.md`,
  `craft-loop.md`, `style-bibles.md`, `stage.md`, `type-craft.md` and `treatment.md`
  reworded; `recipes/painted-light/expected.json` no longer points at a file in the
  plugin repository.

### readme-studio
- `SKILL.md`: local-skill contract with `/readme-studio`; helpers resolve from
  `${HERMES_SKILL_DIR}` instead of a path the plugin registered. The `lit readme-studio`
  route and its banner line are gone.

## Checks run on this edition

- `node --check` on every JS/MJS file and `py_compile` on every Python file: clean.
- From copies in a temporary skills directory: both `office.mjs` usages and their
  refusals, `verify-all.py` (183 templates, 8 examples, no issues), `preflight.py`,
  `verify-corpus.mjs` (167 files, 3 legal), `probe.mjs` against a local page with a real
  browser, `visual_qa.py --help`, `runtime.mjs status`, `check_facts.py --help`.
- A static scan finds no `../` path or `parents[n]`/`'..'` climb that leaves its folder,
  and no removed plugin command, variable or product name outside the third-party trees.

## lit-xlsx

- This one did not come from a product. lit-xlsx was written in this repository, and no product ever shipped it, so its
  unchanged copy is this repository's `plugins/sheets/skills/lit-xlsx` at commit `0671380`, plus the plugin's
  `lib/` runtime files and `LICENSE`. The hashes are in `receipts/variants-lithermes-lit-xlsx.sha256`, a receipt of its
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
- SKILL.md has an "In Hermes Agent" section: `<available_skills>`, `skill_view("lit-xlsx")`, `/lit-xlsx`. Every
  command names its scripts through `${HERMES_SKILL_DIR}`. The reference files name scripts by their path inside the
  folder.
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
  stroke (OUTLINE_TEXT_COLLISION). The change is in `scripts/diagram_sequence.py` (the reply check), `scripts/diagram_quality.py` (the clearance), `scripts/diagram_records.py` and `scripts/diagram_geometry.py` (a route's `is_async`, read from `data-async`). Examples 01 and 04 and the 04 brief are the corrected
  ones from the plugin.
- Checked: `python3 scripts/verify-all.py` reports no failures. With the previous examples 01 and 04 put back, it reports one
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

- Install lines: both READMEs now open this harness's section with LitHermes's own command,
  `npx @litfamily/lithermes extensions install <id>` (the plan, nothing changed), then the same with `--yes`. It was
  run at 1.1.0 in a throwaway home folder: install of one skill and of `--family figures`, a second install without
  `--yes`, update and remove. The hand lines stay word for word, folded under "Without the product: copy the folder
  by hand", and `test/stub-install-lines.json` pins the new lines as a `cli` block. No file in this edition changed.

## 2026-12-19: one command and a y/N answer

The README now gives one line, `npx @litfamily/lithermes extensions install <id>`. In a terminal it prints its plan, asks
`Install now? [y/N]` and installs on `y`. `--yes` still skips the question for scripts. The hand lines stay, folded, for
use without the product. No file in the skill folders changed.

## 3dscenes: 3d-director, 3d-build, 3d-lookdev, 3d-assets, 3d-web, 3d-review and 3d-plant

- These seven did not come from a product. They were written in this repository, so the unchanged copies are this
  repository's `plugins/3dscenes`, with one receipt per skill, `receipts/variants-lithermes-<id>.sha256`.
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
- SKILL.md has an "In Hermes Agent" section, and `P`, the folder every command starts from, is `${HERMES_SKILL_DIR}`.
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
- `scripts/probe.mjs` takes `--baseline <evidence>/before/report.json`. What the earlier run already found is listed apart and does not
  count towards exit 1. KEEP-001 reports a link, button or field that went missing, KEEP-002 missing text. The limit on
  findings per rule moved from the page to the printed table, because a cut list cannot be compared.
- New: `data/web-libraries.json` (425 web libraries), `recipes/` (40 tested ones), `scripts/find-library.mjs`, which works
  offline, and `scripts/add-library.mjs`. Its `add` command fetches one pinned package from the npm registry, checks the
  hash and runs no package script. It is the only command of this skill that uses the network.
- `references/complete-contract.md` no longer forbids a dependency that the request covers, and `references/README.md` lists
  the new reference.
- Left out: the live control panel, its freeze step and the reference comparison. This edition never had them.
- The shared files are generated. Change `plugins/design/skills/frontend-ui-ux` or `scripts/design-editions/`, then run
  `node scripts/design-editions.mjs`.
- Checked from a folder copied alone, in a real browser, on a page with 40 old contrast problems: a good edit passed, an edit
  that removed a button and added unreadable text failed and named both, and no edit passed. Not run inside the harness itself.
