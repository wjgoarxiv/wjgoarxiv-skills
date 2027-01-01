<p align="right"><b>English</b> · <a href="skills_ko-KR.md">한국어</a></p>

# What each skill makes

Every family, what its skills make, how they check it, and requests with the files that came back. Back to the [README](../README.md).

Each skill makes one kind of file, and some hand their output on to another skill. The map draws an arrow only where a
skill's own `SKILL.md` names the handoff; the dashed one is just a pairing that happens to suit a README.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/skill-map.en.dark.png">
    <img src="assets/diagrams/skill-map.en.light.png" width="900" alt="Map of 24 skills in seven families and what each produces. lit-scientific-visualization hands chart PNGs to lit-docx and lit-pptx, lit-diagram-drawer hands diagram PNGs to lit-pptx, charts and diagrams also go to deck-director, lit-schematic hands a P&ID SVG to 3d-plant, and a lit-typographic-motion cover loop pairs with readme-studio. In design, ui-direction hands a locked world to frontend-ui-ux, whose built interface goes to visual-qa and design-critique. In 3dscenes, 3d-director hands a scene brief to 3d-build, 3d-assets adds models and HDRIs, 3d-lookdev renders the scene and 3d-review checks the result. Seven skills are marked Claude Code only: deck-director, ui-direction, design-critique, video, lit-strobe-reel, agentvfx and video-review.">
  </picture>
</p>

| Ask for | Skill (family) | You get |
| --- | --- | --- |
| A slide deck | `lit-pptx` (`decks`) | An editable `.pptx` deck |
| A talk you will give, built on figures you already have | `deck-director` (`decks`, Claude Code only) | An editable `.pptx` and a PDF, with the spoken text of every page and a source for every number |
| A report, memo or manuscript | `lit-docx` (`documents`) | A `.docx`, clean Markdown or a PDF |
| A spreadsheet, model or Excel dashboard | `lit-xlsx` (`sheets`) | An `.xlsx` with live formulas, recalculated, audited and looked at sheet by sheet |
| A plot of measured data | `lit-scientific-visualization` (`figures`) | A publication plot |
| A diagram of an idea or system | `lit-diagram-drawer` (`figures`) | HTML/SVG, PNG and Office-safe SVG |
| A drawing of real equipment | `lit-schematic` (`figures`) | Millimetre-sized SVG and a 600 dpi render |
| A concept for a page before it is built | `ui-direction` (`design`, Claude Code and the Claude app) | Three direction contracts to pick from, and the pick as a locked world |
| An interface | `frontend-ui-ux` (`design`) | A built interface |
| A check of a built page | `visual-qa` (`design`) | Screenshots, an evidence manifest, a QA report |
| A verdict on whether a built page is good | `design-critique` (`design`, Claude Code and the Claude app) | At most five notes with evidence, and a blind comparison with the round before |
| Any video, when you are not sure which skill | `video` (`video-covers`, Claude Code only) | The right one of the five below, picked and loaded |
| A short film or cover loop | `lit-typographic-motion` (`video-covers`) | A film or a silent cover loop |
| A mood, music or strobe reel | `lit-strobe-reel` (`video-covers`, Claude Code only) | A 16:9 reel with sound in one of five looks (poster, dawn, nightglass, blueprint, acidscan) |
| A music-reactive VFX clip | `agentvfx` (`video-covers`, Claude Code only) | A 3-5 s shader clip, a loop or a live web effect |
| A README | `readme-studio` (`video-covers`) | A factual README with its cover |
| A 3D scene, a photoreal render or a three.js page | `3d-director` (`3dscenes`), which picks `3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review` or `3d-plant` | A `.blend` chain, checked stills or clips, a three.js page or capture, with a receipt, a critique file and asset credits |
| A P&ID, PFD or lab apparatus drawing as a 3D model, or a STEP file of a skid or rig | `3d-plant` (`3dscenes`) | A STEP AP242 assembly named by tag, STL and glTF, an assumptions ledger, an engineer's README and renders, with a round-trip check that every line, valve and tag on the drawing is in the model |
| A check of a video you already have | `video-review` (`video-covers`, Claude Code only) | Timecoded findings on colour tags, cadence and one-frame glitches, frame sheets, a level-matched listening page, two clips on one clock |

<details>
<summary>Which skill hands what to which</summary>

Chart PNGs go from `lit-scientific-visualization` to `lit-docx` and `lit-pptx`, diagram PNGs from `lit-diagram-drawer`
to `lit-pptx`. `deck-director` has the `figures` and `3dscenes` skills draw what a talk is missing. A built interface
goes from `frontend-ui-ux` to `visual-qa`. A `lit-typographic-motion` cover loop pairs with `readme-studio`. A P&ID SVG from `lit-schematic` goes to `3d-plant`; inside `3dscenes`, work runs from
`3d-director` to `3d-build`, `3d-lookdev` and `3d-review`, and `3d-assets` feeds the build.

For a talk, the three `figures` skills read the colours and the font of the deck from its `deck-tokens.json`, and
`3d-lookdev` renders objects on a clear ground, so one page can hold all four kinds of picture in one look.

</details>

The pictures in these docs are samples too. The cover at the top of the [README](../README.md) is a silent, seamless README cover loop, exactly the
kind of thing `video-covers` makes; the big picture, the skill map and the install paths come from
`lit-diagram-drawer`, and the plant and the manifold from `lit-schematic`.

## Examples

Three requests, typed in Korean as a user would, and the files that came back. The same three requests also ran in the
Claude app on 2026-12-13 and reached the same skills.

**1. A P&ID** with `lit-schematic`, and `3d-plant` for the part shapes

> P&ID 그려 줘: 원료 탱크 → 원심 펌프 → 쉘앤튜브 열교환기 → 반응기. 반응기 레벨 제어 루프와 열교환기 출구 온도 제어 루프
> 포함, ISA-5.1 태그 사용

<p align="center">
  <img src="assets/examples/pid.png" width="900" alt="A2 P&ID of a reactor feed train in black line work, parts drawn as their real shapes in front view: feed tank TK-101, centrifugal pump P-101, shell-and-tube heater E-101 and stirred reactor R-101, with level loop LT-101, LIC-101, LV-101 and temperature loop TT-201, TIC-201, TV-201, a legend, notes and a title block.">
</p>

You get an A2 sheet as SVG, PDF and PNG with ISA-5.1 tags, both control loops, a legend and a title block. The skill asks
which style you want. Real shapes draws each part as the front projection of the 3D model that `3d-plant` builds from the same
drawing, which needs Claude Code or another terminal agent. ISA symbols gives the same sheet with standard symbols, and it is
what you get where no model can be built. The sheet above was redrawn on 2026-12-23 with real shapes. Sizes and set points the request did not give are marked as placeholders in the notes.

**2. Equipment during a factory acceptance test (FAT)** with `lit-schematic`

> FAT(공장 인수 시험) 중인 스키드형 펌프·열교환기 설비를 아이소메트릭 컷어웨이로 그려 줘. 스테인리스 배관, 계기, 밸브, 시험용
> 임시 배관까지 실사처럼

<p align="center">
  <img src="assets/examples/fat-skid.en.png" width="900" alt="Isometric cutaway of a skid-mounted pump and heat exchanger under factory acceptance test: motor and end-suction pump, a shell-and-tube exchanger with a window showing the tube bundle and baffles, stainless piping, valves, gauges, a flowmeter, and temporary test piping with a red recirculation hose and a temporary utility tank, labelled in side columns.">
</p>

You get a labelled isometric cutaway as SVG, PDF and PNG: the pump set, the exchanger opened to show its tubes and
baffles, the valves and instruments, and the temporary test spool, hoses and tank. It is a shaded illustration in
material colours, not a photographic render, even when the request says "실사처럼" (lifelike).

**3. A publication plot** with `lit-scientific-visualization`

> 이 데이터로 논문용 그래프 그려 줘. 온도(°C) 10, 20, 30, 40, 50 / 용해도(g/L) 1.2, 2.0, 2.9, 4.1, 5.6, 오차 ±0.2

<p align="center">
  <img src="assets/examples/plot.png" width="560" alt="Two-panel plot of solubility against temperature: five points with ±0.2 g/L error bars, a weighted exponential fit with a shaded ±1σ band and its parameters, and a residual panel below.">
</p>

You get PNG, PDF and SVG with error bars, a fit whose parameters are printed on the plot and a residual panel. The fit
model is the skill's choice when the request names none, so check it before you publish.

## Quality gates

The same shelf, drawn as a process plant before `3dscenes` and `video-review` joined it, shows how a request becomes a file. A request comes in on the left and goes to
the family that makes that kind of file; a draft that passes its gate leaves as the deliverable, and one that fails
goes back for another pass.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/schematic/skill-plant.en.dark.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/schematic/skill-plant.en.png">
    <img src="assets/schematic/skill-plant.en.png" width="900" alt="Process flow diagram of wjgoarxiv-skills as a plant: a request is split to six family units. Each draft passes a QA analyser whose diverter valve sends it to the deliverable or back for rework. A stream table below lists each family's skills and outputs.">
  </picture>
</p>

Each gate is built from the checks the family's skills already run. The stream table under the drawing lists the
plugin, its skills and what comes out; the table below covers all seven families.

| Family | Its gate checks |
| --- | --- |
| `decks` | Overflow and contrast |
| `documents` | Integrity and prose lint |
| `figures` | The schematic QA gate and a look at the render |
| `design` | A viewport matrix |
| `video-covers` | A flash audit and a seam check |
| `sheets` | Recalculation, a formula audit and a PNG of every sheet |
| `3dscenes` | A frame gate, numeric audits (size, layout, contact, exposure, camera, light) and a critique that must be all pass; for a plant model, a round-trip gate that diffs the 3D model against the drawing |

## `decks`

`lit-pptx` builds a finished PowerPoint deck from a request, notes or source files, with native, editable charts and
embedded Pretendard fonts. Charts can come in from `lit-scientific-visualization`, and diagrams from
`lit-diagram-drawer`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/decks.en.dark.png">
    <img src="assets/families/decks.en.light.png" width="640" alt="Slice of the skill map: charts from lit-scientific-visualization and diagrams from lit-diagram-drawer go to lit-pptx, which makes a .pptx deck, and to deck-director (Claude Code only), which makes a talk as .pptx and PDF.">
  </picture>
</p>

<details>
<summary>How lit-pptx builds a deck</summary>

1. It picks a design direction for the audience and the content first.
2. It writes the slides in Markdown and compiles them with native, editable charts and embedded Pretendard fonts.
3. A QA gate looks for overflow, weak contrast and sparse or blank slides. A slide declared `poster-field` or
   `poster-image` (one statement at poster size on a colour field or a full-bleed picture) has its own four checks,
   and a deck may hold at most two in a row and one in four.
4. The rendered pages get a review before the deck counts as done.

</details>

`deck-director` (Claude Code only) is for a talk someone will stand up and give: a conference or project talk, a thesis
defence, a job talk, a lecture made from old slides, papers and photos. A plain deck, or one whose
charts you want to edit in PowerPoint, goes to `lit-pptx`. `deck-director` works in HTML and delivers an editable
`.pptx` and a PDF; its charts and drawings arrive in PowerPoint as pictures.

<details>
<summary>How deck-director builds a talk</summary>

1. It takes the brief and says which kind of talk it builds: `academic` for people who judge the evidence, `lecture` for
   people who learn (larger type, a scene before any table) or `briefing` for people who decide (the decision first). A
   plain briefing goes to `lit-pptx`. With a deadline it says how many samples and review rounds fit. Then it collects the pictures you already have from old slides, papers and photo folders.
2. It writes the talk page by page before any slide: one message, the spoken text and the bridge to the next page. Every
   number goes into a list with its source. New drawings are made by the `figures` and `3dscenes` skills, so install those
   families too.
3. It finishes three or four different pages and shows them to you, and builds the rest after you choose.
4. A check opens each page in a browser and reports cut pictures, small or overlapping text, weak contrast, large empty
   areas, thin pages, pages without a picture and numbers without a source.
5. Fresh readers go through the draft in two or three rounds, and a second one checks every finding. Then you open the deck in
   a browser, click what you want changed and write it down. Your remarks stay on this computer.
6. It delivers the PowerPoint file, the PDF and the fonts. Text and boxes stay editable, the spoken text goes into the
   speaker notes, and with PowerPoint for Mac installed it opens the file there and measures where the text stands.
   A test deck also opened correctly in PowerPoint for Windows. On request it also prints a speaker's pack: each slide with its minutes, the spoken text,
   the bridge to the next page and a likely question with its answer. The check finds faults, not a dull page, so look at the pages yourself.

It needs Node.js and Google Chrome or Chromium, and for the PowerPoint file the same office runtime as `lit-pptx`.

</details>

## `documents`

`lit-docx` makes a finished Word document: a report, brief, manual, proposal, memo or journal manuscript. It can also
turn DOCX or PDF into clean Markdown, edit an existing .docx in place and render a PDF.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/documents.en.dark.png">
    <img src="assets/families/documents.en.light.png" width="640" alt="Slice of the skill map: lit-scientific-visualization sends a chart PNG into lit-docx, which makes a .docx document.">
  </picture>
</p>

<details>
<summary>How lit-docx styles and checks a document</summary>

- **Styling:** it picks a tonality for the content, or follows a publisher profile you name (Elsevier, ACS, IEEE,
  Nature, or a Korean generic style).
- **Checks:** at the end it gates the result with integrity, prose and design checks on the rendered pages.

</details>

## `figures`

Every figure starts with the same question: what is the reader actually looking at? Measured data becomes a plot, an
idea or a system becomes a diagram, and real hardware becomes a schematic.

| Skill | The reader looks at | What it makes |
| --- | --- | --- |
| `lit-scientific-visualization` | Measured data | Publication plots, built on the scientific-visualization source it adapts |
| `lit-diagram-drawer` | An idea or a system | Conceptual and technical diagrams as HTML/SVG, exported as PNG and Office-safe SVG |
| `lit-schematic` | Physical equipment | Millimetre-sized SVG, with a QA gate and a 600 dpi render |

`lit-diagram-drawer` exports for slides and documents. `lit-schematic` covers P&ID, PFD, BFD, equipment layouts,
apparatus figures and isometric cutaways.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/figures.en.dark.png">
    <img src="assets/families/figures.en.light.png" width="640" alt="Slice of the skill map: the figures family with lit-scientific-visualization, lit-diagram-drawer and lit-schematic, and the chart and diagram PNGs they hand to lit-docx and lit-pptx.">
  </picture>
</p>

## `design`

`frontend-ui-ux` builds interfaces and works on ones that already exist: a small fix, an improvement or a full overhaul. Once a page exists, `visual-qa` takes over and verifies it. Two
skills written here sit on either side of the build: `ui-direction` settles the concept first, and `design-critique`
judges the result.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/design.en.dark.png">
    <img src="assets/families/design.en.light.png" width="640" alt="Slice of the skill map: ui-direction, marked Claude Code only, hands a locked world to frontend-ui-ux. Its built interface goes to visual-qa, which writes a visual QA report, and to design-critique, also Claude Code only, which returns five notes and a verdict.">
  </picture>
</p>

<details>
<summary>What sits behind each design skill</summary>

- **`frontend-ui-ux`** works from one locked house style, layout family and design kit. Behind it sit a design
  contract, a design-intelligence database and an interface probe that runs across the responsive matrix. On an existing
  page it measures before the first edit, so old problems do not block a small fix, and it reports a link, button, field
  or text that went missing. A search over 425 web libraries returns at most five that fit, with size and licence; 40 of
  them have a tested recipe, and a script puts the pinned, hash-checked files into the page.
- **`visual-qa`** exercises the page's states at several viewport sizes, captures screenshots and writes an evidence
  manifest. When something blocks a check, it names exactly what.
- **`ui-direction`** writes three direction contracts for a read-once page (subject, image source, type scale, the
  default page it avoids), checks that they differ, and turns the one you pick into a world: a full style file with
  every colour role derived from a short seed and moved until its text reaches a 4.5:1 contrast ratio in light and dark.
  `frontend-ui-ux` locks that file with `design-lock.mjs init --from` and builds in it. An `experience` world that
  declares `shader` may use the bundled WebGL2 hero, which falls back to a poster image.
- **`design-critique`** hands the screenshots and the contract to a reader with no build context. It returns at most
  five notes, each with where it is visible and the change to make, and from the second round it compares the new
  render with the previous one without knowing which is which. A round counts only when the new one wins.

</details>

## `video-covers`

`lit-typographic-motion` directs a finished short film from a one-line request, and its cover mode makes a silent,
seamless README cover loop like the one at the top of the README. `readme-studio` writes factual READMEs from the
repository itself. `lit-strobe-reel` turns three words and one settings file into a 16:9 reel with sound, cut from
type, marks and Blender-photographed objects, in one of five looks that set the palette, faces, tempo, strobe, texture
and frame of the whole film. `agentvfx` writes an FX score and renders it with the agentvfx npm
engine: music-reactive shader clips, festival loops and live effects for a web page, each with a flash audit. Both are
Claude Code only: the other harnesses have no edition of them. `video` is the front door: it reads a video request that
names no skill, picks one of the other five and loads it. It is Claude Code only too, since three of the five are. `video-review`
checks a video that already exists, from this skill or anywhere else, and never changes it: colour tags in the stream and
the container, frame cadence, one-frame glitches and flat runs, sheets of exact frames, a listening page at matched
loudness, two clips on one clock, and a frame-by-frame study of a reference. It is Claude Code only.

> **Strobe warning.** `lit-strobe-reel` films with the strobe on invert the whole frame up to 30 times a second and are
> outside the WCAG 2.3.1 flash limit; no film from it gets a flash check. Put a warning in front of any you publish; for a film with a flash audit, use
> `lit-typographic-motion`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/video-covers.en.dark.png">
    <img src="assets/families/video-covers.en.light.png" width="640" alt="Slice of the skill map: lit-typographic-motion makes films and cover loops, and a cover loop pairs with readme-studio, which makes a README. video, agentvfx, lit-strobe-reel and video-review are marked Claude Code only.">
  </picture>
</p>

<details>
<summary>How a film and a README get made</summary>

- **Film steps:** `lit-typographic-motion` writes a treatment first, then runs a storyboard round you can see before
  the full render. Then come an original score, look rounds and a QA gate (flash audit, legibility, determinism, sound).
- **Film kinds:** kinetic type, lyric or quote videos, title sequences and stage films.
- **Strobe reel:** `lit-strobe-reel` picks a look (`poster`, `dawn`, `nightglass`, `blueprint`, `acidscan`) and copies
  an example settings file for one of six object packs (keys, transit, tape, stones, pads, stage) or for `glasses` and
  `train`, which cut one long photoreal Blender shot as a reel (in `train` a passing train's
  windows make the strobe). It checks the file, renders a
  sheet with one frame per beat for you to look at, then the film.
- **README extras:** `readme-studio` adds an inspected cover, outlined title type and, if you want one, a motion cover.
  Its `compositions/` folder draws five covers from a world file's palette, one of them an animated SVG of about 39 KB.
- **Live effects:** `agentvfx/web-bindings/` lets a page drive an exported effect from the pointer, a section's scroll
  progress and the section in view.
- **Post kit:** a stage film in `lit-typographic-motion` may ask for grain, halation and chromatic aberration with a
  `post` field. It is off unless asked for, and grain raises the file size sharply.

</details>

<details>
<summary>Running the film skill outside LitClaude</summary>

The moved lit-typographic-motion text was written for LitClaude, so a few of its lines describe LitClaude parts that do
not come with this plugin:
- `SKILL.md`, `references/look.md` and `references/cover.md` say a Stop hook checks the done list and holds the turn.
  That hook was LitClaude's until 1.0.49. From video-covers 0.1.1 the plugin runs it by itself
  (`hooks/hooks.json`, which calls LitClaude's `lib/motion-render-gate.mjs`, copied unchanged). LitClaude armed it from
  its prompt router; the plugin arms it when the model loads lit-typographic-motion or runs its `motion.mjs`, and every
  new prompt clears it. It keeps its state in `.litclaude/motion/turn.json`, the file LitClaude used, and that folder
  ignores itself in Git.
- The pre-warm used to be `litclaude-ai motion-runtime install`, which LitClaude 1.0.50 removed. The plugin now runs
  it by itself: `node <plugin>/skills/lit-typographic-motion/scripts/motion-runtime.mjs install` (or `status`), and
  `scripts/motion-doctor.mjs` prints the probes that `litclaude doctor` used to print. Every BLOCKED 14 and 15 message
  gives that line with the absolute path of the installed script. It installs into
  `${XDG_CACHE_HOME:-~/.cache}/litclaude/motion-runtime`, the cache LitClaude used, so a machine that pre-warmed it with
  LitClaude 1.0.49 or earlier needs nothing new. See [Edited after the move](edited-files.md#edited-after-the-move).
- `recipes/painted-light/expected.json` names a test fixture from the LitClaude repository. That fixture did not come
  along, so the recipe's reference image is only a description.

</details>

## `sheets`

`lit-xlsx` makes Excel workbooks that keep working after someone changes a number: financial models with cases,
budgets against actuals, report tables and KPI dashboards, plus CSV imports and edits to a workbook you already have.
Every total and ratio is a formula, inputs are blue, formulas black and cross-sheet links green. Before it hands a file
over, LibreOffice computes every formula, an audit looks for `#REF!`, `#NAME?`, hardcoded numbers and failed checks, and
each sheet is rendered to a PNG that the model looks at. The default look is calm (a charcoal title band and
header rows, light grey section bands, a left gutter, plain body rows); ask for a dashboard and the same frame gets dark KPI
boxes and charts. Korean labels use Malgun Gothic.
It was written in this repository, and its editions for the six other harnesses, under
`variants/<product>/lit-xlsx/`, were copied from this plugin.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/sheets.en.dark.png">
    <img src="assets/families/sheets.en.light.png" width="340" alt="Slice of the skill map: the sheets family, with lit-xlsx, which makes a workbook with live formulas as an .xlsx file.">
  </picture>
</p>

<details>
<summary>What the sheets plugin carries and needs</summary>

- **Templates:** one generator script builds an operating model (cases, a five-year model, a sensitivity grid, checks),
  a Korean budget against actuals with a scenario switch, a Korean report table and a Korean KPI dashboard.
- **Recalculation:** LibreOffice runs with a new profile folder under the temp directory every time, so your own
  LibreOffice settings are never touched, and only the computed values are written back into the file.
- **Runtime:** openpyxl, XlsxWriter, defusedxml, lxml and Pillow install on first use into
  `${XDG_CACHE_HOME:-~/.cache}/litfamily/sheets-runtime`, separate from the documents and decks cache. LibreOffice and
  Poppler (`pdftoppm`) are needed for the recalculation and the render; without them the skill says the check did not run.

</details>

## `3dscenes`

Seven skills for 3D work that is not tied to one engine. `3d-director` turns a request into a scene brief with sizes in
metres and object relations, then picks the engine and the skill: Blender for photoreal stills and clips, three.js for
web and interactive pages, and an external solid modeller for exact parts when you have one installed. `3d-build`
models and edits headless, always into a new versioned copy; `3d-lookdev` sets camera, light, materials and post and
renders; `3d-assets` fetches models, textures and HDRIs from public APIs and writes `credits.md`; `3d-web` builds and
captures three.js scenes, browser path tracing included; `3d-review` measures and critiques and changes nothing.


<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/3dscenes.en.dark.png">
    <img src="assets/families/3dscenes.en.light.png" width="900" alt="Slice of the skill map: 3d-director hands a scene brief to 3d-build, 3d-assets adds models and HDRIs, 3d-lookdev renders the scene and 3d-review checks the result. 3d-plant turns a drawing into a model and 3d-web makes three.js pages.">
  </picture>
</p>

`3d-plant` turns a P&ID, PFD or lab apparatus drawing (a lit-schematic SVG, or a picture you confirm on an overlay)
into exact solids: it sizes every part from piping standards and lists each assumption, lays out and pipes the plant
by plausibility rules, and proves with a round-trip gate that every line, valve, tag and connection on the drawing is
in the model. It delivers STEP AP242 named by tag (which opens in NX, Creo, SolidWorks and FreeCAD, with no native
`.prt` file), STL, glTF, an engineer's README and photoreal renders. It is not a hydraulic, stress or code-compliance
design.
Every run leaves a `receipt.json` that keeps what ran apart from what was checked, and a final comes only from a
version whose critique is all pass. It was written in this repository from methods studied in published projects,
credited in `plugins/3dscenes/ATTRIBUTION.md`.

<details>
<summary>What the 3dscenes plugin carries and needs</summary>

- **Shared runtime:** `lib/scene-run.mjs` runs every Blender job headless with a timeout and fixed exit codes;
  `lib/checks/` reads frames through ffmpeg and scene reports as JSON, so the checks run without Blender.
- **Engines:** Blender 5.1 or later (set `THREEDSCENES_BLENDER` when it is not in the usual place), ffmpeg, and a
  headless Chromium for three.js captures, installed on first use into `${XDG_CACHE_HOME:-~/.cache}/3dscenes/`.
  Sculta is optional and never bundled.
- **CAD kernel:** `3d-plant` runs on build123d (OpenCascade) in its own Python 3.12, fetched on first use with `uv`
  into `${XDG_CACHE_HOME:-~/.cache}/3dscenes/cad` and never shipped in the repository.
- **Assets:** documented APIs only, with the plugin's own User-Agent; licence mode `noncommercial` by default; a
  Sketchfab token is read from your environment and never stored. The Claude app bundle leaves these skills out.

</details>
