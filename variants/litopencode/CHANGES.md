# OpenCode editions: what changed from the unchanged copies

The nine folders here started as unchanged copies of the OpenCode product's own skill folders from before they moved
(their hashes are in `receipts/variants-litopencode.sha256`). Those copies leaned on things that are no longer there for
someone who installs one skill on its own: product commands removed with the move (`litopencode motion-runtime`, the
product's install-time pre-warm and its doctor lines), product environment variables, a hook that recorded image reads,
sibling skill folders reached through `../`, and a vendored source that lived outside the skill.

Each folder now works when it is the only thing copied into `~/.config/opencode/skills/<id>/` (or
`$XDG_CONFIG_HOME/opencode/skills/<id>/`), with no LitFamily product installed. The references, scripts, templates and
QA gates are all still there; nothing was cut to make a folder smaller.

Changes that apply to every folder:

- Contract labels `litopencode.skill_contract.v1` became `opencode.skill_contract.v1`, and the other product-prefixed
  schema ids became `opencode.*` (`frontend-style`, `frontend-kit-fonts`, `design-lock`, `motion-style`,
  `motion-house`, `motion-sound-cues`). Code and data were renamed together, so the readers and the files agree. A lock
  or house file written by the old product edition carries the old id and has to be written again.
- Text that said the product installs, verifies or routes the skill now says what is true for a copied folder: OpenCode
  discovers it through its skill tool, there is no chat route, slash command or doctor line, and integrity is checked
  with the skill's own tools or with `diff -r` against this source copy.
- No folder contains a nested `SKILL.md` (OpenCode would register it as a second skill), a `../` path out of the
  folder, a product command or env var, another harness's name, or a machine-specific path.

## lit-pptx

- `run.mjs`: cache moved from `XDG_CACHE_HOME/litopencode/office` to `XDG_CACHE_HOME/opencode-skills/lit-pptx`; the
  interpreter override `LITOPENCODE_OFFICE_PYTHON` became `LIT_PPTX_PYTHON`; notices name the skill. First use still
  installs the pinned Node lockfile and Python venv by itself, so the runtime the product used to provide is now the
  skill's own.
- `package.json` / `package-lock.json`: package name `lit-pptx-runtime` (no dependency changed).
- `SKILL.md`, `NOTICE.md`, two references and three QA scripts: product name replaced; the bare-`lit` chat route, which
  the product's hook provided, is described as an ordinary skill-tool load.

## lit-docx

- `run.py`: cache `XDG_CACHE_HOME/opencode-skills/lit-docx`, override `LIT_DOCX_PYTHON` (was
  `LITOPENCODE_OFFICE_PYTHON`), notice names the skill. `run.py doctor` stays: it is the skill's own readiness check.
- `scripts/craft_docx.py`: temp-folder prefix renamed.
- `SKILL.md`: runtime, cache and route text as for lit-pptx.

## lit-diagram-drawer

- The humanizer detector the visible-text check calls used to be read from `../lit-humanizer`. Its four files
  (`detect.mjs`, `core.mjs`, `extract_office_text.py`, `rules.json`) and its `NOTICE` now live in `scripts/humanizer/`.
  `detect.mjs` reads `rules.json` beside itself. Two edits from the source: the `code-ai-attribution` rule (commit
  trailers naming AI tools, which a diagram never carries) was left out, and `core.mjs` no longer names one other
  harness's state folder in its internal-path list.
- The browser-driver probe used to be imported from `../../browser-drive`. It is now `scripts/lib/browser-driver-probe.mjs`,
  and its run-as-script guard matches its own file name (the old guard also matched the diagram skill's
  `capability-probe.mjs` and printed a stray line before the JSON report).
- `SKILL.md` and `references/export.md`: product name and route text replaced.
- Checked: `scripts/capability-probe.mjs` reports `ready: true`, the seven `scripts/test-*.mjs` and `verify-coverage.mjs`
  exit 0, and `verify-diagram.mjs` passes an example.

## lit-schematic

- Pretendard used to be read from the sibling `lit-diagram-drawer`. `assets/fonts/` now holds the unmodified
  `PretendardVariable.woff2`, `OFL.txt` and `provenance.json`; `scripts/lib/fonts.mjs` reads it from there.
- `SKILL.md`: product name and route text replaced.
- Checked: `scripts/doctor.mjs` prints `DOCTOR PASS` with the font from the skill; a scaffolded P&ID builds, `qa.mjs`
  prints `QA PASS`, and `render.mjs` writes a 600 dpi PNG.

## lit-scientific-visualization

- The unchanged copy was `SKILL.md` alone; it pointed at `../../vendor/scientific-visualization`. The 16 source files now
  ship in `canonical/`, byte for byte, with `LICENSE-scientific-visualization.txt` and a `PROVENANCE.md` carrying the
  source commit and every hash. The source's `SKILL.md` is stored as `canonical/SOURCE-SKILL.md` so OpenCode does not
  list it as a second skill. `canonical/SHA256SUMS` makes `shasum -a 256 -c SHA256SUMS` the integrity check.
- `SKILL.md`: `exact_source_root` is `canonical`; every path points there; the product's installer rewrite, doctor
  READY/DEGRADED line, completion hook and banner are replaced by a manual `python3 -c "import matplotlib"` capability
  check; the description says when to use it instead of naming product routes.
- Checked: all 16 hashes match; the two upstream test files pass (11 tests).

## frontend-ui-ux

- `kit/fonts.json` used to copy fonts from `../../lit-diagram-drawer` and `../../lit-typographic-motion`. The four files
  now ship in `kit/fonts/` with the same SHA-256 values, and `design-lock.mjs` errors name that folder.
- `scripts/probe.mjs` spawned `../../browser-drive/scripts/capability-probe.mjs`; it now spawns
  `scripts/browser-driver-probe.mjs` (the same probe, run-as-script guard on its own name).
- `references/complete-contract.md`: the product's generated-marker metadata, product test commands, managed manifest,
  installer and doctor transcript are replaced by an install verification any user can run (corpus verifier, validator
  exits 0/1/2, `diff -r`, `opencode debug skill`).
- `SKILL.md`: product hook routes removed; one paragraph says the upstream design corpus is pinned byte for byte (its
  verifier fails on any edit), and where that text names another coding agent or its tools, read it as OpenCode.
- Not edited on purpose: the 171 files `scripts/verify-canonical-corpus.mjs` pins. They are upstream text under their
  own licence and still pass that verifier.
- Checked: the corpus verifier reports `ok: true`; `design-lock.mjs init --scaffold` writes the kit fonts; `probe.mjs`
  finds the browser driver and captures all seven viewports.
- `scripts/browser-driver-probe.mjs` on Windows resolved with `where.exe`, which lists npm's extensionless shell shim
  beside its `.cmd` (two lines, so the probe said "not on PATH") and garbles a non-ASCII profile path, and the `.cmd`
  itself was refused anyway. It now walks PATH and PATHEXT itself and follows the npm shim to the native
  `agent-browser-win32-*.exe`, the same change the product's own probe received.
- `scripts/probe.mjs` on Windows settled each browser call on `close`, which waits for the daemon's inherited copies
  of stdout and stderr until the timeout kills a call that already finished. There it now writes output to owned
  temporary files and settles on `exit`.

## visual-qa

- `references/complete-contract.md`: product test commands, managed manifest, installer and doctor transcript and the
  product config file name are replaced by an install verification any user can run. The three validator outputs shown
  there were run against this folder.
- `SKILL.md` and two script comments: product name and hook routes removed.

## lit-typographic-motion

- The runtime installer was a product command, `litopencode motion-runtime install|status`. `runtime.mjs` is now the
  skill's own: `node <skill>/runtime.mjs install|status [--audio] [--word-timing] [--json]`, caching under
  `XDG_CACHE_HOME/opencode-skills/lit-typographic-motion/`. Every BLOCKED message names that command with the
  installed path, so a first render without the runtime tells the user exactly what to run.
- `LITOPENCODE_MOTION_MIRROR` became `LIT_MOTION_FONT_MIRROR`, `LITOPENCODE_BLENDER` became `LIT_MOTION_BLENDER`
  (`MOTION_PYTHON` stays).
- The Hangul pair used to be read from `../lit-pptx/pretendard-font`. The unmodified Pretendard 1.3.9 Regular and Bold and
  their licence now ship in `fonts/pretendard/`; `fonts/pins.json` calls the pair `pretendardPair`, and the report says
  `Hangul body: bundled`.
- The done check required `.run/image-reads.jsonl`, which only the product's tool hook wrote, so a standalone copy could
  never reach DONE inside OpenCode. The read check now applies only when such a log exists; otherwise the done check
  relies on the look rounds `render.mjs look` stamps with each frame's SHA-256, and the reply names the stills opened.
- Recipe notes and `references/cover.md` named a product QA tool (`tools/qa-cover-recipes.mjs`); they now describe the
  rows as a reference for a re-render with `render.mjs cover`. The recipes keep their measured rows, so their brand
  words (the projects they were first made for) were left as rendered; `cover.md` says to replace them.
- `SKILL.md`, `references/runtime.md`, `THIRD_PARTY_NOTICES` and comments: commands, cache paths, font locations and
  route text updated to match.
- Checked: `runtime.mjs status`, then `runtime.mjs install` into a scratch cache (fonts verified against their pins,
  pinned packages installed), then `render.mjs styles` drew all four house-style boards with `board check PASS`.

## readme-studio

- `SKILL.md`: the product's managed install and doctor line, the `doctor-install` feature id and the banner line are
  replaced by the copy instruction (the whole folder, so the templates run). Everything else was already inside the
  folder.

## lit-xlsx

- This one did not come from a product. lit-xlsx was written in this repository, and no product ever shipped it, so its
  unchanged copy is this repository's `plugins/sheets/skills/lit-xlsx` at commit `0671380`, plus the plugin's
  `lib/` runtime files and `LICENSE`. The hashes are in `receipts/variants-litopencode-lit-xlsx.sha256`, a receipt of its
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
- SKILL.md has an "In OpenCode" section: the folder under `~/.config/opencode/skills`, loaded through OpenCode's skill
  tool, with no chat route, slash command or doctor line.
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

- Install lines: both READMEs now open this harness's section with LitOpenCode's own command,
  `npx @litfamily/litopencode extensions install <id>` (the plan, nothing changed), then the same with `--yes`. It was
  run at 1.1.0 in a throwaway home folder: install of one skill and of `--family figures`, a second install without
  `--yes`, update and remove. The hand lines stay word for word, folded under "Without the product: copy the folder
  by hand", and `test/stub-install-lines.json` pins the new lines as a `cli` block. No file in this edition changed.

## 2026-12-19: one command and a y/N answer

The README now gives one line, `npx @litfamily/litopencode extensions install <id>`. In a terminal it prints its plan, asks
`Install now? [y/N]` and installs on `y`. `--yes` still skips the question for scripts. The hand lines stay, folded, for
use without the product. No file in the skill folders changed.

## 3dscenes: 3d-director, 3d-build, 3d-lookdev, 3d-assets, 3d-web, 3d-review and 3d-plant

- These seven did not come from a product. They were written in this repository, so the unchanged copies are this
  repository's `plugins/3dscenes`, with one receipt per skill, `receipts/variants-litopencode-<id>.sha256`.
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
- SKILL.md has an "In OpenCode" section: the folder under `~/.config/opencode/skills`, loaded through OpenCode's skill tool, with no chat route or slash command.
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
- `scripts/probe.mjs` takes `--baseline <evidence>/before/probe.json`. What the earlier run already found is listed apart and does not
  count towards exit 1. KEEP-001 reports a link, button or field that went missing, KEEP-002 missing text. The limit on
  findings per rule moved from the page to the printed table, because a cut list cannot be compared.
- New: `data/web-libraries.json` (425 web libraries), `recipes/` (40 tested ones), `scripts/find-library.mjs`, which works
  offline, and `scripts/add-library.mjs`. Its `add` command fetches one pinned package from the npm registry, checks the
  hash and runs no package script. It is the only command of this skill that uses the network.
- `references/complete-contract.md` said the skill never installs or fetches anything. It now names the one exception,
  `scripts/add-library.mjs add`.
- Left out: the live control panel, its freeze step and the reference comparison. This edition never had them.
- The shared files are generated. Change `plugins/design/skills/frontend-ui-ux` or `scripts/design-editions/`, then run
  `node scripts/design-editions.mjs`.
- Checked from a folder copied alone, in a real browser, on a page with 40 old contrast problems: a good edit passed, an edit
  that removed a button and added unreadable text failed and named both, and no edit passed. Not run inside the harness itself.
