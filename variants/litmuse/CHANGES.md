# Muse Code editions: what changed and why

The nine folders here started as unchanged copies of LitMuse's own skill folders at LitMuse commit `e966b07`
(`plugin/skills/<id>/`; the hashes are in `receipts/variants-litmuse.sha256`). Inside the plugin they leaned on things
a one-skill install does not carry: the plugin's shared `plugin/lib/` helpers (the office runtime, process and fetch
helpers, strict JSON), fonts and probe scripts that lived in a sibling skill, the `npx @litfamily/litmuse runtime
install <engine>` command, `LITMUSE_*` environment variables, the motion done check in the Stop hook, the
`UserPromptSubmit` routes and `lit` modes, doctor lines, the `.litmuse/` state folder and the `litmuse/<agent>` agent
definitions that only run after `muse plugins approve`.

Each folder now works when it is the only thing installed, with no LitFamily product present. The references,
scripts, engines, templates, recipes and QA gates are all still there. This is adaptation, not slimming: nothing
was cut to make a folder smaller.

## How a Muse user installs one

The LitMuse stub gives three lines: a read-only look at every folder Muse could load as `<id>`, a move of an
occupied Muse copy whole into `$CONFIG_DIR/extension-backups/<date-time>/` (Muse does not read it), and the
install, which Muse refuses over an occupied folder:

```bash
command ls -d "${XDG_CONFIG_HOME:-$HOME/.config}/muse/skills/<id>" "$HOME/.claude/skills/<id>" "$HOME/.codex/skills/<id>" .agents/skills/<id> .claude/skills/<id> 2>/dev/null
D="${XDG_CONFIG_HOME:-$HOME/.config}/muse/skills/<id>"; B="${XDG_CONFIG_HOME:-$HOME/.config}/muse/extension-backups/$(date +%Y%m%d-%H%M%S)"; [ -e "$D" ] && mkdir -p "$B" && mv "$D" "$B/" && echo "moved to $B/<id>"
muse skills install <path to your wjgoarxiv-skills clone>/variants/litmuse/<id> --scope user
```

Muse copies the folder to `$XDG_CONFIG_HOME/muse/skills/<id>/` (else `~/.config/muse/skills/<id>/`). The next
session lists it as `<id>`, scope `user`, and `read_skill <id>` loads it. Muse records the source, time and file
hashes in `$CONFIG_DIR/skills/.muse/lock.json`. To take a newer edition, run the three lines again; `--force` and
`muse skills update <id>` merge into the old folder and keep files a newer edition dropped. To remove it, run the
move-aside line, then `muse skills uninstall <id>`. Every folder passes
`muse skills validate` with no diagnostics on Muse Code 1.4.15.

LitMuse keeps a same-name stub for each id. The stub is the plugin skill `plugin:litmuse:<id>` and the copy is the
user skill `<id>`, so they sit side by side in the catalog under different ids and in different folders. The stub
hands a `lit` route over to the copy. LitMuse's installer, updates and uninstaller never write or remove
`$CONFIG_DIR/skills/`, so a LitMuse upgrade keeps the copy, and LitMuse's doctor reports it as `INFO moved`.

## Rules applied to every folder

- **Self-contained.** Every relative path that climbed out of the folder (`../../../lib/...`,
  `$SKILL_ROOT/../../lib`, Python `"..", "..", "..", "lib"`, `path.resolve(root, '../<sibling>/...')`,
  `join(here, '..', '..', '<sibling>', ...)`) now points to a file copied into the folder. Shared helpers live in
  `<id>/lib/`. A folder copied alone resolves every relative import: 454 import specifiers were checked and none is
  unresolved. Fixtures that deliberately test the rejection of `../` paths are kept.
- **No removed surfaces.** The plugin runtime command, the `LITMUSE_*` variables, hook routes, the Stop gate, doctor
  lines, `muse plugins approve` steps and the `plugin:litmuse:` prefix are gone from every file. Each engine skill
  installs its own pinned runtime from a script it ships (listed per skill below). The runtime appears on first use
  or through `install`, into `${XDG_DATA_HOME:-~/.local/share}/wjgoarxiv-skills/runtime/<engine>/`, and it can be
  overridden with `LIT_<ENGINE>_RUNTIME`. A first-use install the sandbox blocks is `BLOCKED:` plus that exact
  command for the user to run in a terminal.
- **Muse's own tools.** The skills name `read_skill`, `read_file`, `search`, `bash`, `request_user_input` and
  `subagent_spawn`. Reviewers that used to be `litmuse/quality-reviewer`, `litmuse/lit-verifier` and similar are now
  `subagent_spawn` children started without `subagent_type`. The child's objective limits it to `read_file` and
  `search` with no writes, because a user skill ships no agent definitions. The motion done check that the Stop hook
  ran is now a command the skill runs itself (see lit-typographic-motion).
- **Modes without `lit`.** The "lit-default" / "bare `lit`" rows became a **no-questions** mode with the same
  behaviour. It triggers when the user asks for no questions ("you choose", "알아서 해 줘", "just make it") or the
  run is headless.
- **Evidence in the project, not in a product folder.** Ledger and evidence lines moved from `.litmuse/evidence/`
  to `.lit-evidence/<slug>/` in the user's workspace.
- **Renamed identifiers.** `LITMUSE_X` became `LIT_X`. Ready markers `.litmuse-ready` became `.lit-runtime-ready`.
  Product-prefixed schema ids `litmuse.*` became `lit.*` (motion brief, style, house, fonts, beat grid, word
  timing, cover recipe and negative, readme cover, canonical frontend corpus). Code and data were renamed together,
  so readers and files agree. A file written by the plugin edition carries the old id and has to be written again.
  The runtime and template packages `litmuse-*` became `lit-*`. `data-litmuse-probe-hover` became
  `data-lit-probe-hover`. The `litfamily.*` schema ids (design contract, evidence manifest and the like) stay as
  they are, because they are a family data format shared by every edition, not a product name.
- **No other products or hosts.** No file names another harness or LitFamily product, and no file holds a
  machine-specific path. One exception is documented under frontend-ui-ux: the verbatim, hash-pinned third-party
  corpus.
- **Descriptions** stay at or under 110 bytes (87 to 102 B), so Muse's 32 KB catalog keeps them in full.

## lit-pptx

- Bundled `lib/` from the plugin: `office-runtime.mjs`, `host-process.mjs`, `office_data.py`,
  `office_runtime_bootstrap.py`, `ooxml_integrity.py`, `pdf_fonts.py`, `render_pages.py` and `office-runtime-lock/`
  (`package.json`, `package-lock.json`, `requirements.lock`; the package is now `lit-office-runtime`). Messages
  read "Office runtime:".
- `scripts/compile-deck.js`, `scripts/lib/runtime-require.js` and every Python script import from `../lib` or
  `scripts/../lib`. `LITMUSE_OFFICE_PYTHON` became `LIT_OFFICE_PYTHON`. In `SKILL.md`, `LITMUSE_LIB` became
  `LIT_LIB="$SKILL_ROOT/lib"`. The pre-warm is `node "$LIT_LIB/office-runtime.mjs" install`.
- `lib/pdf_fonts.py` points its font hint at this skill's own `fonts/pretendard/`.
- `SKILL.md`, `references/` (authoring guide, consensus protocol, direction step, stages):
  - The hook route and the slash form became catalog activation.
  - The "lit-default" row became the no-questions mode.
  - The 정/반/합 and interview roles are `subagent_spawn` children without `subagent_type`.
  - The ledger lives under `.lit-evidence/lit-pptx/`.
  - `NOTICE` lists the bundled helpers in their new places.
- Checked from a folder installed alone: the sample deck `10-status-update-ledger-ko` compiled with embedded
  Pretendard, `qa_deck.py` exited 0, the OOXML integrity check passed, and two pages rendered through soffice.

## lit-docx

- The same bundled `lib/` as lit-pptx. Each skill carries its own copy so either installs alone. In `SKILL.md`,
  `LIB="$SKILL_ROOT/lib"`. The `office_data.py` reference row and `NOTICE` point there.
- The direction step's bare-`lit` rule became the no-questions mode. Reviewers became read-only `subagent_spawn`
  children. Ledger lines go to `.lit-evidence/lit-docx/`.
- Checked from a folder installed alone: `04-proposal-ko` built as a Proposal, `qa_docx.py` exited 0, the
  integrity check passed, and two pages rendered.

## lit-diagram-drawer

- Bundled `lib/host-process.mjs`. `scripts/diagram-runtime.mjs` and `scripts/export.mjs` import it from `../lib`.
- The visible-text detector used to be reached in the sibling `lit-humanizer` skill
  (`path.resolve(root, '../lit-humanizer/scripts/detect.mjs')`). Its engine is now bundled in
  `lib/humanizer-detector/` (`scripts/detect.mjs`, `core.mjs`, `artifact-text.mjs`, `extract_office_text.py`,
  `rules.json`). `diagram-metrics.mjs` and `doctor.mjs` resolve it there, and doctor labels the row "bundled
  visible-text detector". Without it, the method-metadata foil check could not run.
- Renderer messages print `node "<abs path>/scripts/diagram-runtime.mjs" install` instead of the plugin command. The
  lock package is `lit-diagram-runtime`. `SKILL.md` and `references/export.md` describe the skill-local runtime.
- The large-diagram reviewer is a `subagent_spawn` child limited to `read_file` and `search`.
- Checked from a folder installed alone: doctor passed every row, `verify-all.mjs` passed (183 templates, 8 examples,
  8 of 8 foils matched with the detector signal), and `export.mjs` wrote a 1080x640 PNG with Pretendard loaded.

## lit-schematic

- Bundled `lib/host-process.mjs` for `doctor.mjs`, `motion.mjs` and `render.mjs`.
- The font used to be read from the sibling `lit-diagram-drawer/assets/fonts/`. It is now
  `assets/fonts/PretendardVariable.woff2`, with `OFL.txt` and `provenance.json`. `doctor.mjs` and
  `references/journal-figures.md` name the bundled copy.
- The `lit` prompt routing rows became plain prompt rows. The "hook route table" sentence now says that routing comes
  from the catalog description and that the skill needs no Muse approval.
- Checked from a folder installed alone, and again from a real `muse skills install` in an isolated HOME: all three
  examples built, `qa.mjs` printed `QA PASS` for each, and `render.mjs` wrote PDF and PNG.

## lit-scientific-visualization

- Bundled `lib/host-process.mjs` for `scripts/sciviz-runtime.mjs`. The runtime installs into the per-user cache
  above, and the lockfile header names the skill-local install command. In `SKILL.md`, `node .../sciviz-runtime.mjs`
  became `node <skill-dir>/scripts/sciviz-runtime.mjs`.
- This folder installs under its own id, `lit-scientific-visualization`. The plugin stub used to send Muse users to
  a differently named source folder.
- Checked from a folder installed alone: the runtime installed (Python 3.14, 18 pinned lines), and the bundled
  unit tests passed inside it (`test_figure_export` 3, `test_style_presets` 8).

## frontend-ui-ux

- Bundled `lib/strict-json.mjs` for `scripts/json-boundary.mjs` and `scripts/source-replay.mjs`.
- The kit fonts used to be copied from two sibling skills. They are now in `kit/fonts/`:
  `PretendardVariable.woff2`, `Pretendard-OFL.txt`, `JetBrainsMono-wght-latin.woff2` and `JetBrainsMono-OFL.txt`.
  `kit/fonts.json` sources are `fonts/<file>`, and the hashes are unchanged.
- The probe and driver scripts use the renamed hover attribute. The corpus manifest schema is
  `lit.canonical-frontend-corpus/v1`, and `verify-corpus.mjs` still passes (170 files, 2,596,349 bytes).
- `SKILL.md`, `references/complete-contract.md`, `production-interview.md`, `motion-guide.md`:
  - Hook and PostToolUse guidance became the skill's own rules.
  - Reviewers became read-only `subagent_spawn` children.
  - Ledgers go to `.lit-evidence/frontend-ui-ux/`.
- **Exception:** `references/{design,designpowers,perfection,ui-ux-db,_canonical-corpus}/` stay byte for byte. They
  are third-party material pinned by `SOURCE-MANIFEST.json`, and editing them would break that manifest and the
  provenance. A few of those files name other coding agents. `SKILL.md` already treats the library as inert
  reference data, and it now also says to read those names as reference text and use Muse's own tools.
  `references/implementation-platforms.md` and `system-foundations.md` mention a Muse plugin as subject matter, not
  as this skill's host.
- Checked from a folder installed alone: the design-contract example validated, `chrome-driver.mjs status` found
  Chrome, and `design-lock.mjs init --scaffold` wrote the kit with the four bundled fonts at their pinned hashes.

## visual-qa

- The interface probe used to be borrowed from the sibling frontend-ui-ux (`FRONTEND_ROOT=.../../frontend-ui-ux`).
  It is now bundled in `scripts/probe/`: `interface-probe.mjs` plus its page, rules, server, static and lock
  modules, and `chrome-driver.mjs` launched with `--use-mock-keychain --password-store=basic`.
  `SKILL.md` uses `PROBE_ROOT="$VISUAL_QA_SKILL_ROOT/scripts/probe"`.
- Bundled `lib/strict-json.mjs` for `evidence.mjs`, `evidence-io.mjs` and `review-rules.mjs`.
- The two independent reviewers are `subagent_spawn` calls with the roles quality-reviewer and lit-verifier. They
  use a read-only `subagent_type` only when the session lists one; otherwise the result is
  `BLOCKED_INDEPENDENT_REVIEW_UNAVAILABLE`. `review-rules.mjs` no longer maps reviewer ids to `litmuse/<name>`.
- `references/complete-contract.md` checks the install with `muse skills list --source user` and
  `muse skills validate`.
- Checked from a folder installed alone: the bundled probe ran on a scaffolded page and produced seven viewport and
  mode screenshots and a findings file (its verdict judged the bare scaffold, as intended), `image-diff` ran, and the
  evidence and review validators rejected malformed input with their named errors.
- In both copies of `interface-probe-page.mjs` (frontend-ui-ux `scripts/`, visual-qa `scripts/probe/`), `parseColor`
  divided the canvas channels by alpha a second time. `getImageData` already returns them un-premultiplied, so every
  translucent colour was inflated (`rgba(255,255,255,.18)` read as r = 1414) and a dark glass panel was measured as
  white. It now uses r, g and b as returned.

## lit-typographic-motion

- Bundled `lib/host-process.mjs`, `lib/capped-fetch.mjs` and `lib/pinned-fetch.mjs` for the Node engine.
- The Pretendard faces used to be borrowed from lit-pptx. They are now `fonts/pretendard/` (Regular, Bold,
  `OFL.txt`). In `fonts/manifest.json` those entries are `source: bundled`, and the fallback is gone.
- `engine/node/runtime.mjs` exports
  `INSTALL_COMMAND = node "<abs>/scripts/motion-runtime.mjs" install`, and `stage-serve.mjs` uses it. `runtime.md`,
  `THIRD_PARTY_NOTICES` and the engine `package.json` (now `lit-*`) describe the skill-local runtime.
- **The done check moved from the Stop hook into the skill.** `scripts/motion.mjs done --out <dir> [--json]` runs the
  same `evaluateDone` check. It prints `done-check: STATUS`, the open items and the lines the reply must carry. It
  exits 0 for DONE or DONE_UNVIEWED and 13 otherwise. `SKILL.md`, `look.md`, `cover.md`, `treatment.md` and
  `craft-loop.md` tell the model to run it before the delivering reply, because no hook does it any more. The
  PostToolUse image-read record is replaced by the look round's own viewed-file list.
- The cover recipes and negatives used "LITMUSE" as the sample brand word. It is now "PROJECT". `expected.json`
  notes say the row was measured on the original word, that a different word moves it slightly, and how to re-check
  it by hand. `cover.md` says no automated recipe QA ships.
- The mode row "lit default" became the no-questions mode.
- Checked from a folder installed alone: the runtime installed (`MOTION_RUNTIME_INSTALL_PASS`) and the doctor found
  Chrome, ffmpeg, WebGL2 and img2webp. The `weight-tide` recipe rendered as a 1000x500, 128-frame cover, and
  `cover-gate --strict` passed every gate. `done --out` correctly answered `NOT_DONE` (exit 13) until a look round is
  recorded.

## readme-studio

- Bundled `lib/host-process.mjs` for `scripts/readme-runtime.mjs`. The runtime lock and the HyperFrames, Remotion
  and typography template packages are `lit-*`. The cover schema is `lit.readme-cover/v1`.
- `templates/typography/shape-text-to-svg.mjs` resolves fontkit from the skill's per-user runtime
  (`LIT_README_RUNTIME` overrides it). Its BLOCKED message names the skill-local install, or `npm ci` beside the
  template.
- **Bug fixed while checking:** that resolve goes through `require` conditions and lands on fontkit's CJS build,
  whose exports arrive on `default`. So `const { create } = await import(...)` failed with "create is not a
  function", and the plugin copy fails the same way. The template now takes `fontkit.create ?? fontkit.default?.create`.
- `SKILL.md` and `references/` (facts and assembly, production interview, type and background):
  - The pre-warm is `node <skill-dir>/scripts/readme-runtime.mjs install`.
  - The fact sheet and ledger live under `.lit-evidence/readme-studio/`.
  - The reviewer is a read-only `subagent_spawn` child.
- Checked from a folder installed alone: the runtime installed, and the typography template outlined
  "프로젝트 PROJECT" in Pretendard Bold to an SVG with no `<text>` left.

## How the folders were checked

- A static check over all nine folders came back empty for every class:
  - `../` paths that leave the folder: literal sibling paths, every `../` token resolved from its file, and
    `join`/`resolve` calls built from `'..'` segments.
  - Removed commands, variables, hooks, gates, doctor lines and agent ids.
  - Names of other products and hosts, with the verbatim corpus above excluded.
  - Machine-specific paths.
- A folder copied alone has no unresolved relative import.
- `node --check` passes on all 211 JavaScript files. All 40 Python files parse.
- `muse skills validate` passes for each folder with no diagnostics.
- The runtime and engine checks listed under each skill ran against folders copied alone, with every cache in a
  scratch `XDG_DATA_HOME`.

## lit-xlsx

- This one did not come from a product. lit-xlsx was written in this repository, and no product ever shipped it, so its
  unchanged copy is this repository's `plugins/sheets/skills/lit-xlsx` at commit `0671380`, plus the plugin's
  `lib/` runtime files and `LICENSE`. The hashes are in `receipts/variants-litmuse-lit-xlsx.sha256`, a receipt of its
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
- The description is 106 bytes, with the Korean trigger words 엑셀, 스프레드시트 and 예산표, inside the 110-byte limit. SKILL.md has an "In Muse Code" section: catalog activation
  with no approval, `read_skill` and `bash`, the no-questions mode, and `BLOCKED:` with the `ensure` line when the
  sandbox stops the first-use install.
- Checked from a folder copied alone, with a fresh runtime in a temporary folder: `make_templates.py --kind all` built
  the four templates, and `recalc.py` and `audit_xlsx.py` both exited 0 on each one (0 critical, 0 warning).
  `render_sheets.py` wrote one PNG per sheet. With `lib/` removed, the scripts stop with `No module named
  'sheets_bootstrap'` and reach nothing outside the folder.

## 2026-12-15: figures 0.1.3 checks and examples

- lit-diagram-drawer: a sequence request with no later reply on the same pair of lifelines fails as
  SEQUENCE_UNANSWERED unless the message carries `data-async="true"`, and a label must keep 4 px from a boundary
  stroke (OUTLINE_TEXT_COLLISION). The change is in `scripts/visual-quality.mjs` (the reply check) and `scripts/visual-quality-geometry.mjs` (route parsing and the clearance). Examples 01 and 04 and the 04 brief are the corrected
  ones from the plugin.
- Checked: `node scripts/verify-all.mjs` reports no failures. With the previous examples 01 and 04 put back, it reports one
  OUTLINE_TEXT_COLLISION and two SEQUENCE_UNANSWERED.
- lit-schematic is unchanged. This edition's kit is an earlier, smaller generation whose drawings carry no port or
  part markers, and the four new checks read those markers; porting them means porting the newer kit first.

## 2026-12-17: sequence rule in lit-diagram-drawer

- lit-diagram-drawer: `SKILL.md` now states the rules this edition's checker already applies: every sequence request
  gets a later reply on the same pair of lifelines (SEQUENCE_UNANSWERED) unless marked `data-async="true"`, and text
  keeps 4 px from a boundary stroke (OUTLINE_TEXT_COLLISION). Both codes are in the failure-code list with their fix.
- Checked: `grep` finds both codes in `scripts/visual-quality.mjs`, the checker this skill runs.

## 2026-12-17: lit-schematic kit to figures 0.1.4

- lit-schematic: the kit is now the `figures` 0.1.4 generation from this repository's plugin. This replaces the
  earlier, smaller kit that the 2026-12-15 entry left in place. It adds `scripts/lib/{fonts,geom,interactive,pid,png,route}.mjs`,
  port and part markers, and the four checks on what a drawing means: LOOP.FINAL, LOOP.SPARE, NOZZLE.PAIRS and
  FLOW.PANELS. The scripts, examples and references come from the plugin, with the same self-containment edits as the
  Codex edition. `fonts.mjs` reads the bundled `assets/fonts/`; `sheet.mjs`, `svg.mjs`, `motion.mjs` and `render.mjs`
  carry no product mark or file tag; `render.mjs` starts Chrome directly; `scaffold.mjs` refuses to write inside this
  skill folder.
- This edition keeps `lib/host-process.mjs`. `scripts/motion.mjs` looks programs up with `findOnPath`, which honours
  PATHEXT on Windows. `scripts/render.mjs` falls back to `findOnPath` for Chrome and Chromium and reads Chrome's error
  with `firstLine`. `scripts/doctor.mjs` reaches both through `findTool` and `findChrome`. `assets/fonts/` is
  unchanged.
- `SKILL.md` keeps this edition's wording and Muse tools section. It adds the four checks, `zone(box, name, { fill })`,
  `renderInteractive` and the bundled Pretendard.
- Checked from a folder copied alone: the doctor prints `DOCTOR PASS` (Chrome, bundled Pretendard, ffmpeg, img2webp).
  The three examples build and print `QA PASS`, and their PNG renders were opened and read. With FIC-101's two pump
  signals removed, the P&ID example fails with LOOP.FINAL. No file reaches outside the folder.

## 2026-12-17: README leads with the product command

- Install lines: both READMEs now open this harness's section with LitMuse's own command,
  `npx @litfamily/litmuse extensions install <id>` (the plan, nothing changed), then the same with `--yes`. It was
  run at 1.1.0 in a throwaway home folder: install of one skill and of `--family figures`, a second install without
  `--yes`, update and remove. The hand lines stay word for word, folded under "Without the product: copy the folder
  by hand", and `test/stub-install-lines.json` pins the new lines as a `cli` block. No file in this edition changed.

## 2026-12-19: one command and a y/N answer

The README now gives one line, `npx @litfamily/litmuse extensions install <id>`. In a terminal it prints its plan, asks
`Install now? [y/N]` and installs on `y`. `--yes` still skips the question for scripts. The hand lines stay, folded, for
use without the product. No file in the skill folders changed.

## 3dscenes: 3d-director, 3d-build, 3d-lookdev, 3d-assets, 3d-web, 3d-review and 3d-plant

- These seven did not come from a product. They were written in this repository, so the unchanged copies are this
  repository's `plugins/3dscenes`, with one receipt per skill, `receipts/variants-litmuse-<id>.sha256`.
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
- The descriptions are rewritten to 110 bytes or less, with Korean trigger words, so Muse's catalog keeps them in full. SKILL.md has an "In Muse Code" section: catalog activation, `read_skill`, and `BLOCKED:` with the command when the sandbox stops a first download.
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
