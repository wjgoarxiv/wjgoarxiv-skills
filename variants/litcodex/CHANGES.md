# Codex editions: what changed and why

Each folder here is one skill rewritten for Codex CLI so it works on its own. A user installs it with the four
lines the LitCodex stub gives, run from the project folder: a read-only check for same-name skills Codex would also
list, a move of an old copy whole into `${CODEX_HOME:-$HOME/.codex}/extension-backups/<date-time>/`, the copy into
the now-empty folder, and a receipt, `.litfamily-extension.json`, inside the copy:

```bash
cx="${CODEX_HOME:-$HOME/.codex}"; p="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"; for d in "$cx/skills" "$HOME/.agents/skills" "$p/.agents/skills" "$p/.codex/skills"; do [ -e "$d/<id>" ] && echo "found: $d/<id>"; done; echo "check done"
cx="${CODEX_HOME:-$HOME/.codex}"; if [ -e "$cx/skills/<id>" ]; then b="$cx/extension-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$b" && [ ! -e "$b/<id>" ] && mv "$cx/skills/<id>" "$b/<id>" && echo "moved aside: $b/<id>"; fi
cx="${CODEX_HOME:-$HOME/.codex}"; if [ -e "$cx/skills/<id>" ]; then echo "stopped: $cx/skills/<id> still exists"; else mkdir -p "$cx/skills" && cp -R "<path to your wjgoarxiv-skills clone>/variants/litcodex/<id>" "$cx/skills/<id>"; fi
cx="${CODEX_HOME:-$HOME/.codex}"; [ -f "$cx/skills/<id>/SKILL.md" ] && printf '{"id":"<id>","source":"%s","variant":"litcodex","installed_at":"%s"}\n' "<path to your wjgoarxiv-skills clone>/variants/litcodex/<id>" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$cx/skills/<id>/.litfamily-extension.json"
```

Updating means running the four lines again; removing means running the move-aside line alone.

Codex then lists it by its bare id (`lit-pptx`, not `litcodex:lit-pptx`), and nothing else has to be
installed for it to work. The originals were written to run inside the LitCodex plugin. They relied on its
hooks and its runtime commands, its doctor, the plugin's vendor folder and fonts, and paths that climbed out
of the skill folder with `../`. This file records, per skill, what had to change to remove those ties, and
why. The skill's own procedures, references, engines and quality gates are kept. Nothing was cut to make a
folder smaller.

## Rules applied to every folder

- **Registration.** `registration_surface` now names `${CODEX_HOME:-$HOME/.codex}/skills/<id>/SKILL.md`.
  Invocation is `$<id>` or the skill picker. The `$litcodex:<id>` form belongs to the plugin stub, so it is
  not used here. `agents/openai.yaml` default prompts use the same bare `$<id>`.
- **No plugin-only surfaces.** These were removed or rewritten wherever they appeared: the
  `UserPromptSubmit` hook routes and hook-mode markers, the bare-`lit` routing rows, Stop-hook completion
  checks, `litcodex office-runtime` and `litcodex motion-runtime`, the pre-warm after install, doctor lines,
  and the managed marketplace. Each folder now prepares its own pinned runtime with a script it ships, and the
  model is told that no hook does this on its behalf.
- **No path out of the folder.** Every `../` that left the skill folder now points to a file copied into it,
  so a folder copied alone still works. Fixtures that deliberately test rejection of `../` paths are kept.
- **No other products.** Where a passage pointed to a sibling skill, it now names that skill by bare id and
  adds "when installed". It never assumes the sibling is present. No other harness or product is named, and
  no machine-specific path appears.
- **Kept on purpose.** The `litfamily.*` and `litcodex.*` schema ids in receipts, and the `LITCODEX_*` knobs
  the skill's own code reads (`LITCODEX_BLENDER`, `LITCODEX_MOTION_*`), are left as they were. They are data
  formats and settings that belong to this edition, not removed product commands. Renaming them would break
  existing receipts and saved settings for no gain.
- **Tests.** Tests that import plugin internals were deleted: the hook driver, the catalog, the route
  tables, the installer, and the marketplace scenario driver. They tested how the plugin wires the skill in,
  and that wiring no longer exists. Tests that need only the skill folder are kept, and their imports now
  point inside it.

## lit-pptx

- `scripts/office-run.mjs` now serves only the deck runtime. `install` builds the pinned Python venv and Node
  helpers from `runtime/` into `${XDG_CACHE_HOME:-~/.cache}/lit-office/pptx/<lock hash>`, and `doctor`
  reports it. `pptx <compile|qa|render|...>` runs inside it. If the runtime is missing, the script names the
  exact install command and exits 78. Before, the same file served both office skills and lived under a
  plugin-managed cache, and the plugin's `office-runtime` command filled that cache.
- SKILL.md: the "Host and runtime" and "Codex enrollment" passages are rewritten around
  `OFFICE=<this skill>/scripts/office-run.mjs`. The `$litcodex:lit-pptx` route is now `$lit-pptx`. The Word
  report hand-off to `lit-docx` is now conditional on that skill being installed.
- `runtime/package.json` and the lockfile are renamed to `lit-pptx-runtime`, which keeps the plugin
  command's name out of the folder. NOTICE says this is the Codex edition.

## lit-docx

- New `scripts/office-run.mjs`: the document half of the office runner. It needs Python only, hashes
  `runtime/requirements.lock`, and uses the same cache root and the same `install | doctor | docx ...` shape.
- SKILL.md, NOTICE and `agents/openai.yaml` are updated the same way as lit-pptx. The deck hand-off is
  conditional.

## lit-diagram-drawer

- SKILL.md: the registration, invocation (`$lit-diagram-drawer`, the picker or an implicit diagram request) and package-claims
  bullet now describe a copied skill, not a plugin payload. The bundled fonts were already inside the
  folder (`assets/fonts`).
- `scripts/diagram-metrics.mjs` and `scripts/doctor.mjs` ran the visible-text detector from
  `../lit-humanizer/scripts/detect.mjs`, a sibling skill that a one-folder copy does not bring, so the
  verifiers threw and the doctor reported the detector missing. The detector is now bundled in `humanizer/`,
  copied unchanged from LitCodex `b82ad1c` `plugins/litcodex/skills/lit-humanizer/`: `scripts/detect.mjs`,
  `scripts/core.mjs`, `scripts/extract_office_text.py`, `rules.json` and `NOTICE`. Both scripts point
  there, and the doctor line now reads `bundled visible-text detector`.

## lit-schematic

- The Pretendard variable font, its OFL and a provenance file are bundled in `assets/fonts/`.
  `scripts/lib/fonts.mjs` loads them from there and reports the source as `bundled`. Before, the font came
  from the plugin's shared font folder, outside the skill.
- `scripts/scaffold.mjs` resolves the skill root through `realpathSync`, so it works from
  `$CODEX_HOME/skills/lit-schematic` or from a symlink to it. It no longer looks for the plugin tree.
- SKILL.md: the hook surface, the hook-route row and paragraph, and the organic-enrollment evidence bullet
  are rewritten for a copied skill. `doctor.mjs` passes on the bundled font.

## lit-scientific-visualization

- The authored scientific-visualization source, which the adapter reads, is copied into
  `vendor/scientific-visualization/` (16 files), with its license, provenance and a NOTICE. Before, the
  adapter reached it through `../../vendor/`, which only resolved inside the plugin and needed a second copy
  command. One copy now installs everything.
- `scripts/dependency-preflight.py` reads the source from `vendor/scientific-visualization` and reports
  `sourcePayloadComplete: true` against the manifest. The provenance note no longer names a personal folder
  path.
- SKILL.md: the hook route and hook-mode lines are gone. Invocation is `$lit-scientific-visualization` or the
  picker, with implicit invocation off. Install and marketplace wording now describe a copied skill. Diagram
  and schematic hand-offs are conditional.
- The two tests that drove the plugin's hook route and runtime command were deleted.

## frontend-ui-ux

- `scripts/capability-probe.mjs` is copied from the plugin's browser-drive skill, and `probe.mjs` and
  `design-lock` import it locally. Before, they reached into a sibling skill folder.
- The kit fonts (Pretendard variable, JetBrains Mono latin, with both OFLs) are bundled in `kit/fonts/`, and
  `kit/fonts.json` points to them.
- SKILL.md and `references/complete-contract.md`, `canonical-library.md` and `house-styles.md` now describe
  a copied skill. `scripts/verify-canonical-corpus.mjs` resolves `references/_canonical-corpus` inside the
  folder.
- `references/_canonical-corpus` is a pinned, digest-checked third-party design corpus. Some of its file
  names are brand names, which are subjects of design study. It is left byte-for-byte as it was, because
  changing it would break the digest check.
- Four tests that loaded the plugin catalog, hook driver or runtime command contract were deleted.
- `scripts/probe.mjs` on Windows: Node will not start the npm `.cmd` shim without a shell, so `run` now unwraps
  it with the probe's `shellFreeInvocation`. The first call starts the driver's daemon, which inherits stdout and
  stderr; with pipes `spawnSync` waited for it until the viewport budget ran out, so Windows output goes to owned
  temporary files. The socket folder is made under the OS temp folder there, because Windows has no `/tmp`.

## visual-qa

- The skill root is `VISUAL_QA_ROOT="${CODEX_HOME:-$HOME/.codex}/skills/visual-qa"` everywhere, replacing
  the plugin-relative root.
- The reviewer passage now asks the session for a reviewer role. LitCodex provides
  `litcodex-litwork-reviewer`; when none exists, the check returns BLOCKED and does not invent one. The
  managed-marketplace and package-verification passages are rewritten for a copied skill.
- The design-contract validator is copied into `test/uiux-design-contract.mjs`, and the adversarial test
  imports it from there. The fixture no longer exports the plugin's reviewer TOML, and `visual-qa.test.ts`
  no longer asserts on it.
- The marketplace scenario driver and the entrypoint-symlink test were deleted, because both drove the
  plugin install.

## lit-typographic-motion

- Pretendard Regular and Bold (official, unmodified OTFs) and their license are bundled in
  `fonts/pretendard/`. `engine/fonts.mjs` reads them there and tags them `copied`, so the font budget test
  still holds.
- `engine/constants.mjs` builds `INSTALL_COMMAND` from the skill's own `scripts/runtime.mjs`.
  `engine/runtime.mjs` and `scripts/runtime.mjs` cache under `~/.cache/lit-typographic-motion/runtime`. Usage
  text, log prefix and lock message no longer name the plugin's `motion-runtime` command.
- New `scripts/qa-cover-recipes.mjs` is ported from the plugin's cover QA tool and resolves the skill from
  its own location. The credit and cover tests use it instead of a repository root.
- SKILL.md: procedure step 1 sets `SKILL_DIR` and runs `runtime.mjs status`. The hard stop runs
  `node "$SKILL_DIR/scripts/runtime.mjs" install`. The evidence section says no hook runs the film check for
  you. The references `runtime.md` (commands, cache path, no pre-warm), `cover.md`, `quality-gate.md`,
  `stage.md` and `type-and-timing.md` follow the same change.
- The notices, comments, fixture font path and recipe notes are updated to match. The runtime package is
  renamed `lit-typographic-motion-runtime`. The motion-3d guard regex now rejects `../`, `plugins/` and
  `marketplaces/` paths.
- Five tests deleted: enrollment, runtime command, launch, routing and Stop guard. They tested the plugin's
  wiring.

## readme-studio

- SKILL.md: registration and selection lines describe a copied skill. `references/facts-and-assembly.md`
  wording follows. Its own pinned Remotion or HyperFrames renderer path is unchanged, so it needs no other
  skill.

## How this was checked

- A static grep over all nine folders checks five things: `../` escapes, removed plugin commands and
  hooks, other harness or product names, machine paths and cross-skill paths. The digest-pinned corpus is
  excluded only from the product-name check. That grep looked for literal `../` text and missed the
  diagram detector path, which climbed from a variable holding the skill root. `npm test` now follows the
  paths each script builds from its own location (`path.resolve`/`join`, `new URL`, relative imports,
  `Path(__file__)`) in every edition, and runs the diagram detector and doctor from a folder copied alone.
- The kept tests run green from a copy outside any repository. The office and motion runtimes install from
  the folders' own scripts. A deck compiled and passed `qa`, a document converted and passed `qa`, the
  schematic doctor passed on the bundled font, and the visualization preflight reported its source complete.

## lit-xlsx

- This one did not come from a product. lit-xlsx was written in this repository, and no product ever shipped it, so its
  unchanged copy is this repository's `plugins/sheets/skills/lit-xlsx` at commit `0671380`, plus the plugin's
  `lib/` runtime files and `LICENSE`. The hashes are in `receipts/variants-litcodex-lit-xlsx.sha256`, a receipt of its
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
- SKILL.md has an "In Codex CLI" section: the folder under `${CODEX_HOME:-$HOME/.codex}/skills`, `$lit-xlsx`, the picker
  and implicit requests, and `node <skill>/lib/sheets-runtime.mjs ensure` once outside the sandbox, because the first
  install needs network. A new `agents/openai.yaml` has the bare `$lit-xlsx` default prompt.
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

- Install lines: both READMEs now open this harness's section with LitCodex's own command,
  `npx @litfamily/litcodex extensions install <id>` (the plan, nothing changed), then the same with `--yes`. It was
  run at 1.1.0 in a throwaway home folder: install of one skill and of `--family figures`, a second install without
  `--yes`, update and remove. The hand lines stay word for word, folded under "Without the product: copy the folder
  by hand", and `test/stub-install-lines.json` pins the new lines as a `cli` block. No file in this edition changed.

## 2026-12-19: one command and a y/N answer

The README now gives one line, `npx @litfamily/litcodex extensions install <id>`. In a terminal it prints its plan, asks
`Install now? [y/N]` and installs on `y`. `--yes` still skips the question for scripts. The hand lines stay, folded, for
use without the product. No file in the skill folders changed.

## 3dscenes: 3d-director, 3d-build, 3d-lookdev, 3d-assets, 3d-web, 3d-review and 3d-plant

- These seven did not come from a product. They were written in this repository, so the unchanged copies are this
  repository's `plugins/3dscenes`, with one receipt per skill, `receipts/variants-litcodex-<id>.sha256`.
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
- `agents/openai.yaml` in each folder has the bare `$<id>` default prompt, and the "In Codex CLI" section says which steps may need to run outside the sandbox.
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
- Without `--out`, the probe now writes its report to `probe.json` in the evidence root, so there is a file to compare with.
  The console shows at most 30 findings a rule and leaves out the page inventory; the file has everything.
- Left out: the live control panel, its freeze step and the reference comparison. This edition never had them.
- The shared files are generated. Change `plugins/design/skills/frontend-ui-ux` or `scripts/design-editions/`, then run
  `node scripts/design-editions.mjs`.
- Checked from a folder copied alone, in a real browser, on a page with 40 old contrast problems: a good edit passed, an edit
  that removed a button and added unreadable text failed and named both, and no edit passed. Not run inside the harness itself.
