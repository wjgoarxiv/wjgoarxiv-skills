# Changelog

What changed in each family of skills, newest first. Every family plugin has its own version number, so a bullet starts
with the family and the version that carries the change. The Claude app bundle has its own number too. Small releases
are folded into one bullet, and the date is the day the change was committed. Only the Claude app bundle has been
published as releases so far (the latest is `app-v0.1.1155`, 2027-01-01).

## 2027-01-01 · Working on pages that already exist

- **design 0.3.8**. `frontend-ui-ux` now fixes, improves and overhauls existing pages and apps as well as building new ones.
  - It names one of four scopes first. A `fix` changes only the defect: no control panel, no library, no restyle.
  - The probe takes a picture of the page before the first edit (`--baseline`). Old problems are listed but do not block,
    and a link, button, field or text that went missing is reported.
  - `freeze-controls.mjs --only` takes the control panel out of single files, so it also works inside an app repository.
  - A catalogue of 425 web libraries. `find-library.mjs` returns at most five that fit, in English or Korean words, with
    size and licence. `add-library.mjs` copies pinned, hash-checked files and can put everything into one HTML file that
    works offline. 40 libraries have a tested recipe.
- **`frontend-ui-ux` for the other agents** (Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI, Hermes Agent and pi).
  The four scopes, the comparison with a baseline, the library catalogue and the 40 recipes are in these editions too. The
  live control panel is not.
- **App bundle 0.1.1155** (released as `app-v0.1.1155` on 2027-01-01). Carries design 0.3.8.

## 2026-12-28 · NVIDIA props for 3D scenes

- **3dscenes 0.1.4**. `3d-assets` now searches and fetches NVIDIA SimReady props: over 3,000 models at real size, CC-BY 4.0,
  no login.
  - The skill tells the agent to look there before it models a prop, without asking first. `credits.md` names NVIDIA.
  - `simready.mjs` shows each model's size before the download, checks every file and stops at a size cap.
  - `use_asset.py` imports USD files with their materials, as one named object that can be placed and measured.

## 2026-12-26 · Lectures and briefings

- **decks 0.3.4**. `deck-director` now makes three kinds of talk and says which one it picked.
  - `lecture` has larger type, one idea a page and fewer sources, and shows the thing being done before any table.
    `briefing` puts the decision on the first page, then the options, the evidence and the open risks; a plain briefing
    goes to `lit-pptx`. `academic` is unchanged and stays the default.
  - `deck.mjs presenter` prints a speaker's pack as a PDF: each slide with its minutes and the running clock, the spoken
    text, the bridge to the next page and a likely question with its answer.
  - `deck.mjs status --until TIME` says how many samples, review rounds and conversion checks fit before a deadline. The
    checks for facts and cut pictures stay in every plan.
- **decks 0.3.5**. Fixes from a review of `deck-director`.
  - The PowerPoint check no longer answers a dialog that may belong to another open presentation, and it fails when most
    of the text cannot be found. A shape without an entrance is refused, and `deliver` says that Windows was not checked.
  - `init` works in a folder that has its own `.gitignore` or `css/base.css` and keeps both. A picture linked from the web
    is refused with a plain message.
  - `harvest` writes no full path of the computer into `assets.json`, gives odd file names a harmless ending, and refuses
    pictures of more than 200 megapixels.
- **decks 0.3.6**. A test deck of `deck-director` was opened in PowerPoint for Windows: no repair message, the right fonts
  also when the computer does not have them, films that start by themselves and one key press a page. The guide says what
  to avoid: without the font, a slide saved as a PNG gets another font, and a PDF does not.
- **App bundle 0.1.1152** (released as `app-v0.1.1152` on 2026-12-26). Carries the figure and design changes of figures 0.1.10
  and design 0.3.7, without `deck-director`.

## 2026-12-25 · A director for talks

- **figures 0.1.10**, **3dscenes 0.1.3**, **design 0.3.7**, **decks 0.3.3**. The skills that draw for a talk now share its look.
  - `lit-schematic`, `lit-diagram-drawer` and `lit-scientific-visualization` read the colours and the font from the deck's
    `deck-tokens.json`. A schematic can be a teaching figure with few parts and large labels. A plot is drawn at the size
    of its place on the slide with text of 16 pt or more, and can name the table it was redrawn from.
  - `lit-diagram-drawer` exports a diagram as PowerPoint shapes whose text you can edit, and has a layout for a course.
  - `3d-lookdev` renders several objects in one run under one camera and light, on a clear ground, and measures a picture
    before it says how long the run takes.
  - `design-critique` judges a deck in sections of eight to ten pages. `visual-qa` can fail when two pictures of a page
    differ by more than a stated share. `frontend-ui-ux` sends talks to `deck-director`.
  - `deck-director` has a guide for Korean slide text and finds more words that only the maker of a deck needs.
    A check no longer stops with an error when Chrome's temporary folder cannot be removed on a busy computer.
- **decks 0.3.2**. `deck-director` takes your remarks on the page itself: open the deck in a browser, click
  a part and write what you want. A remark is closed with a picture of the page before and after. When one kind of
  remark comes up twice, the skill looks for the same fault on every other page, and it reports a repair that was undone.
  The finished draft is read in two or three review rounds with fixed questions; a second reader checks every finding,
  and the review stops when half of what it finds comes from its own repairs. Figures drawn on a PDF page with a coloured
  ground are now found, and the brief can be finished before the story exists.
- **decks 0.3.1**. `deck-director` now delivers an editable PowerPoint file next to the PDF, with the fonts in a folder.
  Text and boxes stay editable, the spoken text goes into the speaker notes, films start by themselves and one key press
  leaves a page. Charts and drawings arrive as pictures. Where PowerPoint for Mac is installed, the file is opened there
  and the place of every line is compared with the page. Windows has not been tried.
  - `lit-pptx`: embedded fonts now work on a computer that does not have them. PowerPoint for Mac showed a font warning
    or drew Calibri instead. Compile an older deck again to get the fix.
    The editions for the other six agents under `variants/` do not have it yet.
- **decks 0.3.0**. New skill `deck-director` for a talk built on figures you already have: conference and project talks,
  thesis defences, job talks, lectures. It collects pictures from old slides, papers and photos, writes the spoken text
  page by page, lays research pages out as boards, steps, columns or matrices under a topic title and a one-line result, has the `figures` and `3dscenes` skills draw what is missing, shows sample pages first, builds HTML and
  prints a PDF. Its check reports cut pictures, small or
  overlapping text, weak contrast, empty areas, thin pages, titles written as sentences, pages without a picture and numbers without a source. It makes no
  PowerPoint file; `lit-pptx` still does. Claude Code only; needs Node.js and Google Chrome or Chromium.
  - `lit-pptx`: `profile: academic` keeps one title treatment and turns the layout-variety rules into advice, and
    `tokens:` takes the deck's colours from a file. `photo-grid` holds up to six pictures. WebP pictures are converted.
    A layout that would drop a picture now stops the compile. Speaker notes now reach the PowerPoint file; they were
    left out before. A Korean phrase such as 온도 3도 is no longer read as a figure number.
- **figures 0.1.9**. A Gantt chart marks each task as confirmed, expected or undecided, and `verify-type.mjs` checks every
  bar against its dates. `lit-scientific-visualization` draws every plot in a closed frame of four spines.
- **design 0.3.6**. `frontend-ui-ux` says that slides made with `deck-director` follow that skill's own rules.
- **App bundle 0.1.1145** (released as `app-v0.1.1145` on 2026-12-25). Carries the changes above, without `deck-director`.

## 2026-12-21 to 2026-12-23 · 3D scenes, real shapes on a P&ID, and live controls

- **3dscenes 0.1.0** (new plugin, seven skills). Makes 3D scenes, renders and three.js pages, and with `3d-plant` turns
  a P&ID, PFD or lab apparatus drawing into a 3D model of the plant. The skills are `3d-director` (plans the scene and
  picks the tool), `3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review` and `3d-plant`. Every job writes a
  `receipt.json` that says what ran, what was checked and what was skipped.
  - `3d-plant` reads a `lit-schematic` SVG (or a picture you confirm on an overlay), sizes each part from piping
    standards and lists every size it had to assume. It exports STEP AP242 with the product tree named by tag, STL and
    glTF, plus a README for the engineer, re-reads the STEP before calling it delivered, and renders still pictures. A
    round-trip check fails the job if the model misses a line, valve, tag or connection of the drawing. Eight worked
    drawings ship as examples.
  - It is not a hydraulic, stress or code-compliance design, so do not build from it. It writes no native `.prt`.
  - It runs in Claude Code. Codex CLI, OpenCode, Grok Build, Antigravity CLI, Muse Code and Hermes Agent get their own
    editions of all seven skills under `variants/<product>/3d-*`, made by `scripts/3dscenes-editions.mjs`. Each folder
    runs with nothing else installed.
  - The Claude app bundle leaves all seven out, because they need Blender or a headless browser. The LitFamily
    products' `extensions` installers do not list the 3D skills yet, so install them from this repository.
  - Needs Blender 5.1 or later for modelling and renders, and `uv` plus a network connection once for the CAD kernel of
    `3d-plant`, which is fetched into `~/.cache/3dscenes/cad` on first use. `plugins/3dscenes/README.md` lists the rest.
- **figures 0.1.8, 3dscenes 0.1.2** (0.1.7 and 0.1.1 were never published). A P&ID can show the real shape of its parts.
  `lit-schematic` asks which style you want: real shapes or ISA symbols. With real shapes, each vessel, machine, valve and
  field instrument is drawn on the lines as its true 2D projection, front (x, z) or top (x, y), in black line work with no
  shading; tags, bubbles, signals and line numbers stay, and the same QA gate reads the finished sheet. The shapes come from
  the 3D model `3d-plant` builds from that drawing (`outlines.mjs`, hidden lines removed), so they need its CAD kernel but
  not Blender; without it you get the symbol sheet and the reply says so.
  - New lab parts: a view cell in a clear water bath, a low-temperature chiller, a gas chromatograph with the outside size
    of an Agilent 7890, and a dial pressure gauge. A line marked as a hose is rendered as a rubber hose; the STEP file keeps
    a rigid tube.
  - Two new worked drawings, `hydrate-gc` and `reactor-feed-train`, make ten.
  - Fixes: a symbol with an actuator is read with a valid box, a shell-and-tube exchanger has its shell nozzles on the
    sides the drawing shows, dial gauges have a readable dial, and room lights no longer hang in front of a tall plant.
- **design 0.3.5, video-covers 0.1.25, figures 0.1.6**. Skills whose output runs in a browser now put the main settings
  on a live control panel while you tune the work: grouped sliders, presets (save, load, export), a before and after
  toggle (`B`) and hide (`H`). Before delivery a freeze step writes the chosen values into the page and removes the
  panel, and a final check fails any delivered folder that still carries a trace of it. Screenshots and films never
  show the panel. One dependency-free module is copied byte for byte into every place that uses it.
  - `frontend-ui-ux` needs the panel in the work copy (probe LC-001); `scripts/freeze-controls.mjs` freezes, and
    `interface-probe.mjs --final` runs LC-002 on the delivered page. `visual-qa` voids a capture with the panel in frame.
  - `agentvfx` has the panel on live pages, `web-bindings/freeze.mjs` and `check-panel.mjs --final`.
    `lit-typographic-motion` tunes the stage live through `scripts/tune.mjs`; the renderer never loads the panel.
  - `lit-schematic`: the interactive cutaway page carries no panel; `tune: true` writes a tuning copy, and
    `qa.mjs --page --final` checks the delivered page.
- **App bundle 0.1.1043** (released as `app-v0.1.1043` on 2026-12-23). Carries the live control panel in `frontend-ui-ux`,
  `visual-qa`, `lit-schematic` and `lit-typographic-motion`. A fix keeps a family's shared files out of the bundle when
  none of its skills are in it, so the 3D skills' `lib/` and `ATTRIBUTION.md` stay out. The bundle has no 3D skill.
  `lit-schematic` in the bundle can draw part outlines on a P&ID, but making them needs `3d-plant`, so in the Claude app a
  P&ID keeps its symbols unless you bring the outlines.
- **Docs.** The README is now a short front page, and the details moved under `docs/`: `install.md`, `skills.md`,
  `how-it-works.md`, `edited-files.md` ("Edited after the move" used to sit in the README) and `reference.md`, each with
  a Korean twin. The cover and the skill map are redrawn for 23 skills in seven families. `docs/drawings.md` shows nine
  drawings, each beside its 3D model.

## 2026-12-18 to 2026-12-19 · The app bundle gets a name and a download

- **app bundle 0.1.936** (released as `app-v0.1.936` on 2026-12-19). The Claude app showed the bundle as "Wjgoarxiv
  skills app"; it now shows `wjgoarxiv-skills`, also for installs that already exist after a marketplace refresh.
  `wjgoarxiv-skills-app.zip` is a release download for people who cannot add the marketplace, and both READMEs link the
  latest one, so nobody has to build the zip from a clone.
- **Install text.** The README gives one command and a y/N answer for the LitFamily products' `extensions` installers.

## 2026-12-17 · video-review, and every family gets a README

- **video-covers 0.1.23 to 0.1.24**. New skill `video-review` (Claude Code only): reads a video you already have and
  never changes it. It reports colour tags, frame cadence, isolated spikes and flashes with `mm:ss.ff` timecodes, makes
  frame sheets and a reference study, makes level-matched copies for listening, and compares two clips at chosen moments.
- **video-covers** `lit-typographic-motion`: the finished film is read back for stream, loudness and pace (warnings only,
  nothing blocks delivery); the sound of each event is found in the final mix and compared with its planned time; the
  copy is rehearsed on its planned clock before the board; round 1 of the look starts from the film's first six seconds
  alone; an event sound can pan with its object; the stage kit gains three subject-shaped hand-offs (`orderReveal`,
  `blockCut`, `seamSplit`). A review pass hardened the new checks, and `NOTICE` credits Cinetic v3 by Leonxlnx (MIT) for
  the methods `video-review` re-expresses.
- **figures 0.1.4 to 0.1.5**. The P&ID example leaves room for line numbers, and the heat-exchanger cutaway's shell
  callout no longer crosses a nozzle. The six harness editions got the same examples.
- **decks 0.2.1, documents 0.1.1, figures 0.1.5, design 0.3.4, sheets 0.1.1, video-covers 0.1.24,
  wjgoarxiv-skills-code 0.1.1**. Each plugin has a README, a homepage and a repository link in its listing, and the
  repository has an issue form that asks for plugin, version, agent and what happened. Nothing else in these skills
  changed.
- **Claude app bundle.** Ready for Anthropic's plugin directory: it has a README, an icon and the listing fields. It no
  longer ships `video`, `lit-strobe-reel`, `agentvfx` and `video-review`, which need Blender or an npm engine the app's
  sandbox does not run. `ui-direction` and `design-critique` stay.
- **Docs.** Each agent's install section leads with its product's `extensions` command, and the install-paths diagram
  shows it.

## 2026-12-14 to 2026-12-15 · figures catches drawings that are wrong

- **figures 0.1.3**. `lit-schematic` QA now fails a controller with no final element, a loop that drives only one pump of
  a duty and standby pair, a fluid with an inlet and no outlet, and panels that show one unit with opposite flow.
  `lit-diagram-drawer` fails a sequence request that has no reply and a label within 4 px of a boundary line. Several
  examples had these faults and were corrected (the P&ID loop, the journal figure, the cutaway outlets, two diagram
  examples). The six harness editions got the same checks.
- **Docs.** The README cover, skill map, family pictures and plant table are redrawn for fifteen skills, with real captures from the Claude app and Claude Duet. The scripts that draw them are kept in `scripts/`.

## 2026-12-12 to 2026-12-13 · One install for everything, and the Claude app

- **wjgoarxiv-skills-code 0.1.0, app bundle 0.1.927**. `wjgoarxiv-skills-code` installs every family in Claude Code with
  one command. The Claude app does not follow plugin dependencies, so the app gets a bundle with all skills inside
  (`wjgoarxiv-skills-app`, built by `scripts/app-zips.mjs`) and is told to install it or the families, not both.
- **sheets** `lit-xlsx` now has an edition for every harness (Codex CLI, OpenCode, Grok Build, Antigravity CLI, Muse Code
  and Hermes Agent), each made to run on its own from one folder and checked against its own receipt. It is no longer Claude Code only.
- **video-covers 0.1.20 to 0.1.22**. Made to work in the Claude app: the `lit-strobe-reel` description fits the app's
  1024-character limit (0.1.20); the done-check counts only real `motion.mjs` calls, and a film can finish when the app
  keeps no transcript (0.1.21); the Apache-2.0 font licence ships, and the motion runtime install uses the sandbox
  proxy (0.1.22).
- **figures 0.1.2, design 0.3.3**. `figures` moved its doctor out of `bin/` so the plugin uploads to the Claude app.
  `frontend-ui-ux` is described by what it makes, so the app picks it for a landing page or dashboard.
- **Docs.** An examples gallery in the README (P&ID, factory acceptance test skid cutaway, plot), separate install steps
  for Claude Code and the Claude app, and a note that `lit-xlsx` was tested in Claude Duet.

## 2026-12-04 to 2026-12-05 · Quiet films, and pages checked against real references

- **video-covers 0.1.17 to 0.1.19**. `lit-strobe-reel` can make a quiet film: a soft picture under sharp, dense type, with
  no strobe, and a pulse only where the film has a cause for it. `make.mjs new` writes a film that must state its motif
  and one rule, `--refs` compares a film's colour and contrast with frames you give, and `track` plays your own record.
  Blind tests showed that a drawn 2D page did not reach this look, so a quiet film needs real Blender plates. `nightglass`
  is now a sodium-lit night. 0.1.18 hardens the track and soften steps.
- **design 0.3.2**. `frontend-ui-ux` has `scripts/ref-compare.mjs` to compare a page with real reference pages.

## 2026-12-01 · A direction step and a critic for design, more control for strobe reels, poster slides

- **design 0.2.0 to 0.3.1**. New skills `ui-direction` and `design-critique`. `ui-direction` settles a page's concept
  before the build: three directions that must differ, then a full style file for the chosen one, with every text pair
  checked at 4.5:1. `design-critique` has a reader with no build context return at most five notes with evidence.
  Later: a poster-size heading is accepted inside the moment it belongs to (0.2.1), the imagery reference gains the matte
  recipe (0.2.2), `ui-direction` can add one bounded WebGL hero (0.3.0), and the critique rubric is calibrated from the
  maintainer's ranking of eight outputs (0.3.1).
- **video-covers 0.1.11 to 0.1.16**. `lit-strobe-reel`: three full-bleed frames with at most two lines of type, camera
  and light defaults, an HDRI to reflect (`env`), grain as the default frame, and film grammar and plate rules written
  down from approved films. `lit-typographic-motion`: a post kit (halation, chromatic aberration, grain), an expressive
  type lane, four worked stage pages, and a blind critic that can give a verdict and compare rounds. Reels can set
  their size, and `agentvfx` can feed an exported effect the pointer and scroll position.
- **decks 0.2.0**. `lit-pptx` adds `poster-field` and `poster-image` layouts: one statement at poster size on a colour
  field or over a full-bleed picture, held by its own checks (one focal statement, 4.5:1 contrast, safe margins, at most
  two in a row and one slide in four).

## 2026-11-23 to 2026-11-30 · Strobe reels, spreadsheets and video

- **video-covers 0.1.1 to 0.1.10**. The `lit-typographic-motion` done-check runs from the plugin's own Stop hook (0.1.1),
  and the finished film is checked after every render for hard cuts, black runs, true peak and loud windows (0.1.2). Motion
  blur, a cinematic register with a shot sheet, a depth kit and blind critic rounds follow (0.1.3). New skills:
  `lit-strobe-reel`, a reel made from one settings file that cuts between type, marks and Blender shots on the beat
  (0.1.4; a shot reused as footage in 0.1.5; a scene that makes its own strobe in 0.1.8; five looks in 0.1.9); `agentvfx` (0.1.6); and `video`, one front door that
  picks the video skill by what the film is for (0.1.7). Films now imply their subject instead of captioning it (0.1.10).
  `lit-strobe-reel`, `agentvfx` and `video` are Claude Code only.
- **sheets 0.1.0** (new plugin). `lit-xlsx` builds Excel workbooks with live formulas (models with cases and a
  sensitivity grid, budgets against actuals, report tables, KPI dashboards) and a calm default look. `recalc.py` computes
  every formula in LibreOffice and writes only the values back, `audit_xlsx.py` reports error values, `#REF!`, hardcodes
  and failed checks, and `render_sheets.py` writes one PNG per sheet. Written clean-room, with a `NOTICE` that credits the
  Apache-2.0 skills whose techniques it borrows.
- **figures 0.1.1**. `lit-scientific-visualization` is model-invocable, so Claude can load it for a plot of measured data.
  The line was removed while the plugin still said 0.1.0, so installed copies kept the old file; the new version number
  is what delivers the change.

## 2026-11-11 to 2026-11-18 · The families move in

- **decks 0.1.0, documents 0.1.0, figures 0.1.0, design 0.1.0, video-covers 0.1.0**. The skills that left LitClaude arrive
  as one plugin per family, copied unchanged from LitClaude 1.0.48 and 1.0.49: `lit-pptx`, `lit-docx`, `lit-diagram-drawer`,
  `lit-schematic`, `lit-scientific-visualization`, `frontend-ui-ux`, `visual-qa`, `lit-typographic-motion` and
  `readme-studio`, each with the runtime files and fonts it reaches. Each copy has a receipt that `npm test` checks.
- **Runtimes run from the extension itself.** LitClaude 1.0.50 removed `litclaude-ai motion-runtime`, yet the moved
  `lit-typographic-motion` still told you to run it, so on a fresh machine a render stopped at BLOCKED 14 with a fix that no
  longer existed. The messages and skill text now give `node "<skill dir>/scripts/motion-runtime.mjs" install`, and
  `lit-scientific-visualization` runs only its bundled doctor. This is the one documented exception to "copied unchanged";
  `docs/edited-files.md` lists the edited files.
- **design 0.1.1**. The interface probe no longer fails with E2BIG on Linux and ENAMETOOLONG on Windows (the page script
  goes through stdin), reads translucent colours correctly instead of raising false contrast findings, and finds
  `agent-browser` on Windows. These are LitClaude 1.0.54 fixes carried over byte for byte.
- **Harness editions.** The nine moved skills also get an edition for Codex CLI, OpenCode, Grok Build, Antigravity CLI,
  Muse Code and Hermes Agent under `variants/<product>/`, each made to run on its own from one folder. Grok Build installs
  each edition from its folder path. `variants/<product>/CHANGES.md` lists what changed for each.
- **README.** A pick-one install table with a row per skill and a column per harness, install lines that match each
  product's safe-install stub (an existing copy is moved aside into a dated `extension-backups/` folder, never deleted),
  a cover loop, diagrams and a skill map for every family, and a Korean edition. The repository is public at
  https://github.com/wjgoarxiv/wjgoarxiv-skills.
