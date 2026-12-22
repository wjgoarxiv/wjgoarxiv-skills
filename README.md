<p align="right"><b>English</b> · <a href="README_ko-KR.md">한국어</a></p>

<p align="center">
  <a href="docs/assets/cover/cover-dark.mp4">
    <picture>
      <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/assets/cover/poster-dark.webp">
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/cover/poster-light.webp">
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/cover/cover-dark.webp">
      <source media="(prefers-color-scheme: light)" srcset="docs/assets/cover/cover-light.webp">
      <img src="docs/assets/cover/cover-dark.webp" width="960" alt="A shelf of fifteen skills in six families (decks, documents, figures, design, video covers, sheets) sends one skill at a time along a wire to one of seven coding agents: Claude Code, Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity and Hermes Agent. Five dashed skills are Claude Code only.">
    </picture>
  </a>
</p>

<p align="center">
  <b>LitFamily extensions for seven coding agents.</b><br>
  Decks, documents, figures, interfaces, films and READMEs, installed one family or one folder at a time.<br>
  <sub>Silent cover film: <a href="docs/assets/cover/cover-dark.mp4">dark MP4</a> · <a href="docs/assets/cover/cover-light.mp4">light MP4</a></sub>
</p>

# LitFamily Extensions

The repository is named `wjgoarxiv-skills`. It serves Claude Code, the Claude app and six other harnesses, and its
Claude marketplace carries the same name, so the install lines below use it.

This repository holds ten content skills for LitFamily, my set of add-ons that brings one way of working (plans,
loops, goals, reviews) to seven coding agents. They make decks, documents, Excel workbooks, figures, interfaces, films
and READMEs, and you install only the ones you need. Each one also works without any LitFamily product. Claude also
gets six skills the other agents lack: `ui-direction` and `design-critique` for interfaces (Claude Code and the Claude
app), and `video`, `lit-strobe-reel`, `agentvfx` and `video-review` for films (Claude Code only).

> [!TIP]
> **In short**
> - **You ask** for a deck, a Word report, a plot, a P&ID, a web page, a short film or an Excel workbook.
> - **A skill makes the real file** (`.pptx`, `.docx`, PNG/SVG/PDF, HTML, WebP/MP4, `.xlsx`) and checks it before
>   handing it over. See [Examples](#examples).
> - **Claude Code:** [Quick start](#quick-start) installs one family. **Claude app:** [Claude app](#claude-app) installs
>   one plugin. **Other agents:** your LitFamily product installs any skill with one command, see
>   [Already using a LitFamily product?](#already-using-a-litfamily-product); without a product, clone once and copy
>   one folder, see [Pick one skill for one harness](#pick-one-skill-for-one-harness).

## Pick your path

| I want to… | Do this | Go to |
| --- | --- | --- |
| See what each skill makes | Read the skill table and family pictures | [What you can make](#what-you-can-make) |
| See real results first | A P&ID, an equipment cutaway and a plot, each with the request that made it | [Examples](#examples) |
| Install with a LitFamily product I already use | Run its `extensions install` command | [Already using a LitFamily product?](#already-using-a-litfamily-product) |
| Install on Claude Code | Add the marketplace, install one family | [Quick start](#quick-start) |
| Install in the Claude app (claude.ai, desktop) | Add the marketplace in Customize, install one plugin | [Claude app](#claude-app) |
| Install on another harness without a product | Clone once, copy one folder | [Pick one skill for one harness](#pick-one-skill-for-one-harness) |
| Update or remove a copy | Run the product's `update` or `remove`, or rerun the lines | [Update and remove](#update-and-remove) |
| Know where the editions came from | Read the source commits and changes | [How it works](#how-it-works) |
| Maintain this repository | Layout, edited files, rules, checks | [Reference](#reference) |

## Already using a LitFamily product?

Every LitFamily product has an `extensions` command that installs these skills for its own agent. It keeps its own
clone of this repository, looks for same-name skills first, moves an old copy aside instead of overwriting it, and
records the install, so you clone and copy nothing yourself. Run one command, read the plan it prints, and answer
`y`. Enter means no, and nothing changes.

You often need no command at all. When you install or update the product in a terminal, it offers the whole pack with
one y/N question, and it remembers a no. When you ask your agent for a file whose skill is missing, it asks once,
and on a yes it runs the install for you.

| Product | Agent | Command | What it installs |
| --- | --- | --- | --- |
| LitClaude | Claude Code | `npx @litfamily/litclaude extensions` | The family plugin that holds the skill, through `claude plugin install` |
| LitCodex | Codex CLI | `npx @litfamily/litcodex extensions` | `variants/litcodex/<id>/` into Codex's skills folder |
| LitOpenCode | OpenCode | `npx @litfamily/litopencode extensions` | `variants/litopencode/<id>/` in place of the pointer folder |
| LitGrok | Grok Build | `npx @litfamily/litgrok extensions` | `variants/litgrok/<id>/` as a Grok plugin |
| LitMuse | Muse Code | `npx @litfamily/litmuse extensions` | `variants/litmuse/<id>/` through `muse skills install` |
| LitGravity | Antigravity CLI | `npx @litfamily/litgravity extensions` | `variants/litgravity/<id>/` into agy's user skills (`--project`: this workspace) |
| LitHermes | Hermes Agent | `npx @litfamily/lithermes extensions` | `variants/lithermes/<id>/` into the Hermes profile's skills |

Put your product's name where `litcodex` stands:

```bash
npx @litfamily/litcodex extensions install --all
npx @litfamily/litcodex extensions install --family figures
npx @litfamily/litcodex extensions install lit-pptx
npx @litfamily/litcodex extensions list
```

Pick one of the first three: all ten skills, one family or one skill. The last line lists what is installed. In a
script, add `--yes` to skip the question. If the command prints its plan and stops without asking, your product is an
older version: update it, or add `--yes`. One `y` installed `lit-pptx` through each of the seven products in a
throwaway home folder on 2026-12-19. Add `--from <path to your wjgoarxiv-skills clone>` to install from your own clone
instead of the product's.
The six Claude-only skills (`ui-direction`, `design-critique`, `video`, `lit-strobe-reel`, `agentvfx`, `video-review`) are not among
the ten; on Claude Code they come with their family plugin. Updating and removing are under
[Update and remove](#update-and-remove).

## Quick start

These steps are for Claude Code in a terminal. In the Claude app (claude.ai or the desktop app), follow
[Claude app](#claude-app) instead. Claude Code installs a family straight from GitHub, which makes it the shortest
path. Any other harness follows its own lines under [Per-harness notes](#per-harness-notes).

1. Find your skill and its family in the [pick-one table](#pick-one-skill-for-one-harness).
2. Run the check lines. Line 1 lists a same-name skill of your own; lines 2 and 3 move a personal or project copy aside.
3. Run the install lines: one line installs every family, or keep the line for each family you want.
4. Ask for what the skill makes: a deck, a document, a figure, an interface, a film, a README or a workbook.

Run from your project folder before installing:

```bash
ls -d ~/.claude/skills/lit-pptx .claude/skills/lit-pptx 2>/dev/null
d="$HOME/.claude/extension-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$d" && mv ~/.claude/skills/lit-pptx "$d"/
d=".claude/extension-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$d" && mv .claude/skills/lit-pptx "$d"/
```

Then run from any folder. The `wjgoarxiv-skills-code` plugin installs every family at once:

```bash
claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills
claude plugin install wjgoarxiv-skills-code@wjgoarxiv-skills
```

Or install only the families you want, keeping their lines:

```bash
claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills
claude plugin install decks@wjgoarxiv-skills
claude plugin install documents@wjgoarxiv-skills
claude plugin install figures@wjgoarxiv-skills
claude plugin install design@wjgoarxiv-skills
claude plugin install video-covers@wjgoarxiv-skills
claude plugin install sheets@wjgoarxiv-skills
claude plugin install 3dscenes@wjgoarxiv-skills
```

You are set when the skill answers as `decks:lit-pptx` (or `<family>:<id>` for yours).

## What you can make

Each skill makes one kind of file, and some hand their output on to another skill. The map draws an arrow only where a
skill's own `SKILL.md` names the handoff; the dashed one is just a pairing that happens to suit a README.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/skill-map.en.dark.png">
    <img src="docs/assets/diagrams/skill-map.en.light.png" width="900" alt="Map of fifteen skills in six families and what each produces. lit-scientific-visualization hands chart PNGs to lit-docx and lit-pptx, lit-diagram-drawer hands diagram PNGs to lit-pptx, and a lit-typographic-motion cover loop pairs with readme-studio. In design, ui-direction hands a locked world to frontend-ui-ux, whose built interface goes to visual-qa and design-critique. lit-xlsx in the sheets family builds workbooks with live formulas. Five skills are marked Claude Code only: ui-direction, design-critique, video (picks the right video skill), lit-strobe-reel (strobe reels with sound) and agentvfx (music-reactive shader clips).">
  </picture>
</p>

| Ask for | Skill (family) | You get |
| --- | --- | --- |
| A slide deck | `lit-pptx` (`decks`) | An editable `.pptx` deck |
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
to `lit-pptx`, and a built interface from `frontend-ui-ux` to `visual-qa`. A `lit-typographic-motion` cover loop pairs
with `readme-studio`.

</details>

The pictures on this page are samples too. The cover at the top is a silent, seamless README cover loop, exactly the
kind of thing `video-covers` makes; the big picture, the skill map and the install paths come from
`lit-diagram-drawer`, and the plant and the manifold from `lit-schematic`.

### Examples

Three requests, typed in Korean as a user would, and the files that came back. The same three requests also ran in the
Claude app on 2026-12-13 and reached the same skills.

**1. A P&ID** with `lit-schematic`

> P&ID 그려 줘: 원료 탱크 → 원심 펌프 → 쉘앤튜브 열교환기 → 반응기. 반응기 레벨 제어 루프와 열교환기 출구 온도 제어 루프
> 포함, ISA-5.1 태그 사용

<p align="center">
  <img src="docs/assets/examples/pid.png" width="900" alt="A3 P&ID of a reactor feed train: feed tank TK-101, centrifugal pump P-101, shell-and-tube heater E-101 and stirred reactor R-101, with level loop LT-101, LIC-101, LV-101 and temperature loop TT-201, TIC-201, TV-201, a legend, notes and a title block.">
</p>

You get an A3 sheet as SVG, PDF and PNG with ISA-5.1 tags, both control loops, a legend and a title block. Sizes and
set points the request did not give are marked as placeholders in the drawing notes.

**2. Equipment during a factory acceptance test (FAT)** with `lit-schematic`

> FAT(공장 인수 시험) 중인 스키드형 펌프·열교환기 설비를 아이소메트릭 컷어웨이로 그려 줘. 스테인리스 배관, 계기, 밸브, 시험용
> 임시 배관까지 실사처럼

<p align="center">
  <img src="docs/assets/examples/fat-skid.en.png" width="900" alt="Isometric cutaway of a skid-mounted pump and heat exchanger under factory acceptance test: motor and end-suction pump, a shell-and-tube exchanger with a window showing the tube bundle and baffles, stainless piping, valves, gauges, a flowmeter, and temporary test piping with a red recirculation hose and a temporary utility tank, labelled in side columns.">
</p>

You get a labelled isometric cutaway as SVG, PDF and PNG: the pump set, the exchanger opened to show its tubes and
baffles, the valves and instruments, and the temporary test spool, hoses and tank. It is a shaded illustration in
material colours, not a photographic render, even when the request says "실사처럼" (lifelike).

**3. A publication plot** with `lit-scientific-visualization`

> 이 데이터로 논문용 그래프 그려 줘. 온도(°C) 10, 20, 30, 40, 50 / 용해도(g/L) 1.2, 2.0, 2.9, 4.1, 5.6, 오차 ±0.2

<p align="center">
  <img src="docs/assets/examples/plot.png" width="560" alt="Two-panel plot of solubility against temperature: five points with ±0.2 g/L error bars, a weighted exponential fit with a shaded ±1σ band and its parameters, and a residual panel below.">
</p>

You get PNG, PDF and SVG with error bars, a fit whose parameters are printed on the plot and a residual panel. The fit
model is the skill's choice when the request names none, so check it before you publish.

### Quality gates

The same shelf, drawn as a process plant, shows how a request becomes a file. A request comes in on the left and goes to
the family that makes that kind of file; a draft that passes its gate leaves as the deliverable, and one that fails
goes back for another pass.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/schematic/skill-plant.en.dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/schematic/skill-plant.en.png">
    <img src="docs/assets/schematic/skill-plant.en.png" width="900" alt="Process flow diagram of wjgoarxiv-skills as a plant: a request is split to six family units. Each draft passes a QA analyser whose diverter valve sends it to the deliverable or back for rework. A stream table below lists each family's skills and outputs.">
  </picture>
</p>

Each gate is built from the checks the family's skills already run. The stream table under the drawing is the whole
repository in one grid: which plugin, which skills, and what comes out.

| Family | Its gate checks |
| --- | --- |
| `decks` | Overflow and contrast |
| `documents` | Integrity and prose lint |
| `figures` | The schematic QA gate and a look at the render |
| `design` | A viewport matrix |
| `video-covers` | A flash audit and a seam check |
| `sheets` | Recalculation, a formula audit and a PNG of every sheet |
| `3dscenes` | A frame gate, numeric audits (size, layout, contact, exposure, camera, light) and a critique that must be all pass; for a plant model, a round-trip gate that diffs the 3D model against the drawing |

### `decks`

`lit-pptx` builds a finished PowerPoint deck from a request, notes or source files, with native, editable charts and
embedded Pretendard fonts. Charts can come in from `lit-scientific-visualization`, and diagrams from
`lit-diagram-drawer`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/decks.en.dark.png">
    <img src="docs/assets/families/decks.en.light.png" width="640" alt="Slice of the skill map: lit-diagram-drawer sends a diagram PNG and lit-scientific-visualization a chart PNG into lit-pptx, which makes a .pptx deck.">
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

### `documents`

`lit-docx` makes a finished Word document: a report, brief, manual, proposal, memo or journal manuscript. It can also
turn DOCX or PDF into clean Markdown, edit an existing .docx in place and render a PDF.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/documents.en.dark.png">
    <img src="docs/assets/families/documents.en.light.png" width="640" alt="Slice of the skill map: lit-scientific-visualization sends a chart PNG into lit-docx, which makes a .docx document.">
  </picture>
</p>

<details>
<summary>How lit-docx styles and checks a document</summary>

- **Styling:** it picks a tonality for the content, or follows a publisher profile you name (Elsevier, ACS, IEEE,
  Nature, or a Korean generic style).
- **Checks:** at the end it gates the result with integrity, prose and design checks on the rendered pages.

</details>

### `figures`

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
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/figures.en.dark.png">
    <img src="docs/assets/families/figures.en.light.png" width="640" alt="Slice of the skill map: the figures family with lit-scientific-visualization, lit-diagram-drawer and lit-schematic, and the chart and diagram PNGs they hand to lit-docx and lit-pptx.">
  </picture>
</p>

### `design`

`frontend-ui-ux` builds and inspects interfaces. Once a page exists, `visual-qa` takes over and verifies it. Two
skills written here sit on either side of the build: `ui-direction` settles the concept first, and `design-critique`
judges the result.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/design.en.dark.png">
    <img src="docs/assets/families/design.en.light.png" width="640" alt="Slice of the skill map: ui-direction, marked Claude Code only, hands a locked world to frontend-ui-ux. Its built interface goes to visual-qa, which writes a visual QA report, and to design-critique, also Claude Code only, which returns five notes and a verdict.">
  </picture>
</p>

<details>
<summary>What sits behind each design skill</summary>

- **`frontend-ui-ux`** works from one locked house style, layout family and design kit. Behind it sit a design
  contract, a design-intelligence database and an interface probe that runs across the responsive matrix.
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

### `video-covers`

`lit-typographic-motion` directs a finished short film from a one-line request, and its cover mode makes a silent,
seamless README cover loop like the one at the top of this page. `readme-studio` writes factual READMEs from the
repository itself. `lit-strobe-reel` turns three words and one settings file into a 16:9 reel with sound, cut from
type, marks and Blender-photographed objects, in one of five looks that set the palette, faces, tempo, strobe, texture
and frame of the whole film. `agentvfx` writes an FX score and renders it with the agentvfx npm
engine: music-reactive shader clips, festival loops and live effects for a web page, each with a flash audit. Both are
Claude Code only: the other harnesses have no edition of them. `video` is the front door: it reads a video request that
names no skill, picks one of the four and loads it. It is Claude Code only too, since two of the four are. `video-review`
checks a video that already exists, from this skill or anywhere else, and never changes it: colour tags in the stream and
the container, frame cadence, one-frame glitches and flat runs, sheets of exact frames, a listening page at matched
loudness, two clips on one clock, and a frame-by-frame study of a reference. It is Claude Code only.

> **Strobe warning.** `lit-strobe-reel` films with the strobe on invert the whole frame up to 30 times a second and are
> outside the WCAG 2.3.1 flash limit; no film from it gets a flash check. Put a warning in front of any you publish; for a film with a flash audit, use
> `lit-typographic-motion`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/video-covers.en.dark.png">
    <img src="docs/assets/families/video-covers.en.light.png" width="640" alt="Slice of the skill map: lit-typographic-motion makes films and cover loops, and a cover loop pairs with readme-studio, which makes a README. video, agentvfx and lit-strobe-reel are marked Claude Code only.">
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
  LitClaude 1.0.49 or earlier needs nothing new. See [Edited after the move](#edited-after-the-move).
- `recipes/painted-light/expected.json` names a test fixture from the LitClaude repository. That fixture did not come
  along, so the recipe's reference image is only a description.

</details>

### `sheets`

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
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/sheets.en.dark.png">
    <img src="docs/assets/families/sheets.en.light.png" width="340" alt="Slice of the skill map: the sheets family, with lit-xlsx, which makes a workbook with live formulas as an .xlsx file.">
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

### `3dscenes`

Seven skills for 3D work that is not tied to one engine. `3d-director` turns a request into a scene brief with sizes in
metres and object relations, then picks the engine and the skill: Blender for photoreal stills and clips, three.js for
web and interactive pages, and an external solid modeller for exact parts when you have one installed. `3d-build`
models and edits headless, always into a new versioned copy; `3d-lookdev` sets camera, light, materials and post and
renders; `3d-assets` fetches models, textures and HDRIs from public APIs and writes `credits.md`; `3d-web` builds and
captures three.js scenes, browser path tracing included; `3d-review` measures and critiques and changes nothing.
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

## Pick one skill for one harness

Your agent decides which of the two ways in you take, and the drawing shows both.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/install-paths.en.dark.png">
    <img src="docs/assets/diagrams/install-paths.en.light.png" width="900" alt="Flowchart: pick a skill, then Claude Code adds the marketplace and installs the family plugin, while on the six other harnesses your LitFamily product installs one skill with npx @litfamily/&lt;product&gt; extensions install &lt;id&gt; --yes; without a product, clone once and copy one folder by hand. Below, the product command for Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI and Hermes Agent and where each skill goes.">
  </picture>
</p>

Find the extension in the left column. Claude Code installs the family plugin named next to it, straight from GitHub;
the other six harnesses copy that skill's own edition for their harness from a local clone.

| Skill | Family | Claude Code installs | The other six install |
| --- | --- | --- | --- |
| `lit-pptx` | `decks` | `decks@wjgoarxiv-skills` | `variants/<product>/lit-pptx/` |
| `lit-docx` | `documents` | `documents@wjgoarxiv-skills` | `variants/<product>/lit-docx/` |
| `lit-xlsx` | `sheets` | `sheets@wjgoarxiv-skills` | `variants/<product>/lit-xlsx/` |
| `lit-diagram-drawer` | `figures` | `figures@wjgoarxiv-skills` | `variants/<product>/lit-diagram-drawer/` |
| `lit-schematic` | `figures` | `figures@wjgoarxiv-skills` | `variants/<product>/lit-schematic/` |
| `lit-scientific-visualization` | `figures` | `figures@wjgoarxiv-skills` | `variants/<product>/lit-scientific-visualization/` |
| `frontend-ui-ux` | `design` | `design@wjgoarxiv-skills` | `variants/<product>/frontend-ui-ux/` |
| `visual-qa` | `design` | `design@wjgoarxiv-skills` | `variants/<product>/visual-qa/` |
| `lit-typographic-motion` | `video-covers` | `video-covers@wjgoarxiv-skills` | `variants/<product>/lit-typographic-motion/` |
| `readme-studio` | `video-covers` | `video-covers@wjgoarxiv-skills` | `variants/<product>/readme-studio/` |
| `3d-director` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-director/` |
| `3d-build` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-build/` |
| `3d-lookdev` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-lookdev/` |
| `3d-assets` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-assets/` |
| `3d-web` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-web/` |
| `3d-review` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-review/` |
| `3d-plant` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-plant/` |

For the other six, run `git clone https://github.com/wjgoarxiv/wjgoarxiv-skills` once, then replace
`<path to your wjgoarxiv-skills clone>` with that folder.

### One family or one folder

Claude Code installs the whole family plugin because LitClaude's copies reach into shared files next to them (`lib/`,
`vendor/`, support folders); still, only that one family gets installed. Every other harness installs one folder: its
product's own edition of the skill, which carries everything it reads inside the folder.

On OpenCode the copy takes the place of the LitOpenCode pointer folder of the same name. On the other harnesses it sits
next to its product's stub under a different name, and each product's installer leaves it alone on upgrade. Grok Build
needs the folder path itself: given a `#` subfolder of the repository instead, it copies the whole repository, `.git`
included, for each skill.

### How the lines keep your files safe

An install should never mix a new copy into an old one, or lose files you kept next to a skill, so every harness's
lines begin by looking. Where the lines copy a folder themselves, they run these four steps.

| Step | What it does | Why |
| --- | --- | --- |
| Check | Only reads, and names each same-name folder the harness would also load | Two same-name skills compete, and the harness quietly keeps one |
| Move aside | Moves an existing copy whole into a dated `extension-backups/` folder in the harness's own home | That folder sits outside every skills folder, so your files survive and never load as a second skill |
| Copy | Copies the edition into the now empty place | A new copy never lands on an old one |
| Receipt | Writes `.litfamily-extension.json` inside the copy: id, source, edition and install time | The copy records where it came from |

> [!NOTE]
> Grok Build and Muse Code keep their own install records and refuse to install over a name they already hold, so
> their lines look, move a competing copy aside and install.

No line deletes a folder, so nothing you kept is lost. Updating and removing reuse these same lines; see
[Update and remove](#update-and-remove).

### Lines for other skills

Every line on this page is shown for `lit-pptx`. They are the lines that harness's LitFamily stub gives, copied as they
are, so the stub and this page always say the same thing. For another skill, put its id where `lit-pptx` stands (and, on
Claude Code, its family where `decks` stands); the stub of that skill prints the same lines with its name filled in.

<details>
<summary>Extra notes for lit-scientific-visualization, Antigravity CLI and the OpenCode film stub</summary>

- **`lit-scientific-visualization`:** an adapter for the scientific-visualization source. The family plugin keeps that
  source in `plugins/figures/vendor/scientific-visualization/`; every edition under `variants/` carries its own copy
  inside the skill folder, so one install brings both.
- **Antigravity CLI:** the stubs also give a workspace-only form of the same copy into `.agents/skills/` (see
  [Antigravity CLI](#antigravity-cli)).
- **OpenCode film stub:** adds one runtime step after the copy:
  `node ~/.config/opencode/skills/lit-typographic-motion/runtime.mjs install`. The other editions install their engines
  on first use.

</details>

## Per-harness notes

Each harness reads skills from its own folders and settles same-name clashes its own way, so each one gets its own
lines.

| Harness | What goes in | Lines |
| --- | --- | --- |
| [Claude Code](#claude-code) | One family plugin | Check, move aside, install |
| [Claude app](#claude-app) | The `wjgoarxiv-skills-app` plugin | Add marketplace, install |
| [Codex CLI](#codex-cli) | `variants/litcodex/<id>/` | Check, move aside, copy, receipt |
| [OpenCode](#opencode) | `variants/litopencode/<id>/` | Check, move aside, copy, receipt |
| [Grok Build](#grok-build) | `variants/litgrok/<id>/` as a plugin | Two checks, install |
| [Muse Code](#muse-code) | `variants/litmuse/<id>/` | Check, move aside, install |
| [Antigravity CLI](#antigravity-cli) | `variants/litgravity/<id>/` | Check, move aside, copy, receipt |
| [Hermes Agent](#hermes-agent) | `variants/lithermes/<id>/` | Names, check, move aside, copy, receipt |

### Claude Code

Claude Code takes each family as a plugin from this marketplace, so you only install the families you actually use. The
check and install lines are in [Quick start](#quick-start). With LitClaude,
`npx @litfamily/litclaude extensions install lit-pptx` asks y/N, then adds the marketplace if needed and installs the
family plugin that holds the skill (`decks` here) through `claude plugin install`.

<details>
<summary>What each step does, and what it changes</summary>

| Step | What it does | Why | Changes anything? |
| --- | --- | --- | --- |
| Check | Lists a `lit-pptx` folder in `~/.claude/skills` or a project's `.claude/skills` | Such a folder loads beside `decks:lit-pptx` and competes with it | No |
| Move aside | Moves a personal (line 2) or project (line 3) copy whole into a dated `extension-backups/` beside its `.claude` folder | Claude Code does not read that folder | Moves one folder |
| Add marketplace | Registers `wjgoarxiv/wjgoarxiv-skills` | The family plugins come from it | Yes |
| Install | Installs `wjgoarxiv-skills-code` (every family, pulled in as dependencies) or each family you list | One line for everything, or only the families you use | Yes |

</details>

- **Inside a session:** `/plugin marketplace add wjgoarxiv/wjgoarxiv-skills`, then
  `/plugin install decks@wjgoarxiv-skills`.
- **Offline:** point the marketplace line at a local clone with
  `claude plugin marketplace add <path to your wjgoarxiv-skills clone>`.

**After install:** the skills answer as `decks:lit-pptx`, `documents:lit-docx`, `figures:lit-diagram-drawer`,
`figures:lit-schematic`, `design:frontend-ui-ux`, `design:visual-qa`, `video-covers:lit-typographic-motion`,
`video-covers:readme-studio` and `sheets:lit-xlsx`, and so on for the rest. Run `/reload-plugins` or start a new
session first. LitClaude's own `lit` routing for decks, documents, workbooks, figures, interfaces, films and READMEs
keeps working: when the skill is installed, the stub it loads points there.

> [!NOTE]
> `lit-scientific-visualization` loads like the other skills: Claude can pick it for a plot of measured data,
> and LitClaude offers it for such a request even without `lit`. Typing
> `/figures:lit-scientific-visualization <request>` still works.

### Claude app

The Claude app (claude.ai and the desktop app) takes plugins from the same marketplace, but it installs them in a
different way from Claude Code, so it has its own steps. The three steps below need no terminal.

1. Open Customize, Plugins, Add, Add marketplace, and enter `https://github.com/wjgoarxiv/wjgoarxiv-skills`.
2. From that list, install `wjgoarxiv-skills-app`. It is one plugin with every family's skills inside.
3. Start a new chat and ask for what a skill makes. The skills answer as `wjgoarxiv-skills-app:lit-xlsx`,
   `wjgoarxiv-skills-app:lit-pptx` and so on.

<p align="center">
  <img src="docs/assets/app/app-desk.en.webp" width="900" alt="A rendered desk scene with a widescreen monitor. On its screen is an unedited capture of the Claude app: the chat asks lit-xlsx for a monthly budget workbook, the steps list shows the skill lit-xlsx loaded from wjgoarxiv-skills-app, and the panel on the right shows the finished budget sheet.">
</p>
<p align="center"><sub>The desk and monitor are a 3D render. The screen is a real Claude app capture from 2026-12-13, not
redrawn.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="docs/assets/app/claude-app-lit-xlsx.jpg" alt="Claude app capture: a request for a monthly budget .xlsx with five items, budget, actual and difference columns, and formula totals. The steps show the skill lit-xlsx loaded from wjgoarxiv-skills-app, a build script, a recalculation and audit, and a render of the sheet; the right panel shows the workbook with the totals row."></td>
    <td width="50%"><img src="docs/assets/app/claude-app-lit-schematic.jpg" alt="Claude app capture: a request for a cooling-water loop P&ID with one centrifugal pump, a heat exchanger, ISA tags and a flow control loop. The steps show the skill lit-schematic loaded from wjgoarxiv-skills-app and a sheet-size question answered A3; the right panel shows the drawn P&ID with a legend and title block."></td>
  </tr>
  <tr>
    <td><sub>lit-xlsx in the Claude app, 2026-12-13 capture</sub></td>
    <td><sub>lit-schematic in the Claude app, 2026-12-13 capture</sub></td>
  </tr>
</table>

| | Claude Code | Claude app |
| --- | --- | --- |
| Add the marketplace | `claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills` | Customize, Plugins, Add, Add marketplace, the GitHub URL |
| Everything at once | `wjgoarxiv-skills-code` (pulls the families in as dependencies) | `wjgoarxiv-skills-app` (the skills are inside it) |
| Only some families | Install each family | Install each family, and leave out `wjgoarxiv-skills-app` |
| Skill names | `<family>:<id>`, for example `sheets:lit-xlsx` | `wjgoarxiv-skills-app:<id>`, or `<family>:<id>` for a family install |
| New versions | `claude plugin marketplace update`, then `claude plugin update <plugin>@wjgoarxiv-skills` | Check for updates in the marketplace menu, or turn on sync |
| Without the marketplace | `claude plugin marketplace add <path to your wjgoarxiv-skills clone>` | Download [`wjgoarxiv-skills-app.zip`](https://github.com/wjgoarxiv/wjgoarxiv-skills/releases/latest/download/wjgoarxiv-skills-app.zip), then Customize, Plugins, Upload plugin |

- **Do not install `wjgoarxiv-skills-code` in the app.** The app does not follow `dependencies`, so it adds no skills
  there.
- **Pick one way.** The bundle, the families and the zips each load the same skills; installing two of them loads every
  skill twice.
- **The zip does not update itself.** The marketplace is the better way when you can add it. With the zip, download the
  latest release and upload it again for a new version.
- **Updates:** sync asks for the Claude GitHub app's access to the repository; without it, use Check for updates.
- **Each chat has a fresh sandbox.** The first film in a chat installs the film runtime there first.
- **`wjgoarxiv-skills-app` leaves out `video`, `lit-strobe-reel`, `agentvfx` and `video-review`.** The first three need Blender or the agentvfx
  npm engine, which the chat sandbox does not have, and `video-review` was written for Claude Code and has not been tried there. Films in the app come from `lit-typographic-motion`. A
  `video-covers` family install still carries the four, and they were not tested in the app.
- In the app, lit-xlsx, lit-docx, lit-pptx, lit-scientific-visualization, lit-schematic (a P&ID and a cutaway),
  frontend-ui-ux and lit-typographic-motion made their files and passed their own checks.
- **Name the skill or the file type.** The app has its own tools for slides (Claude Slides), Word files (a built-in
  `docx` skill) and pages (Claude Design), and a plain request for slides, a Word document or a landing page goes to
  them. Ask for the file type or name the skill, for example "발표 슬라이드 5장을 .pptx로 만들어 줘",
  "lit-docx 스킬로 회의록 양식 만들어 줘" or "frontend-ui-ux 스킬로 카페 랜딩 페이지 만들어 줘". In a 2026-12-13 test,
  spreadsheet and film requests reached lit-xlsx and lit-typographic-motion without a name.
- **A plot request can pause on a suggestion to set up Claude Science.** Dismiss it (나중에 in the Korean app) and the
  skill carries on; naming the skill avoided the pause in the same test.
- **Claude Duet:** install `wjgoarxiv-skills-app` in the Claude app as above and Duet picks it up; there is no separate
  Duet install. Anthropic's [Duet help article](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet)
  says the skills you set up in Claude carry over, and a test on 2026-12-13 confirmed it for this marketplace: Duet
  listed the skills and lit-xlsx built a working budget workbook on Duet's cloud computer. Only lit-xlsx has been run
  there so far; the other families should work the same way but are untested in Duet.

<table>
  <tr>
    <td width="62%"><img src="docs/assets/app/claude-duet-lit-xlsx-chat.jpg" alt="A Claude Duet chat: the request names lit-xlsx and asks for a monthly budget workbook with formulas; Duet starts a lit-xlsx task and returns 월_예산표.xlsx with live formulas and no errors"></td>
    <td width="38%"><img src="docs/assets/app/claude-duet-lit-xlsx-workbook.jpg" alt="Preview of the 월_예산표.xlsx workbook from Duet: summary, income, fixed costs, variable costs and savings blocks with totals; blue cells are inputs"></td>
  </tr>
  <tr>
    <td><sub>lit-xlsx in Claude Duet, 2026-12-14 capture</sub></td>
    <td><sub>The workbook Duet returned, 2026-12-14 capture</sub></td>
  </tr>
</table>

### Codex CLI

Codex reads skills from its own `skills` folder, from `~/.agents/skills`, and from a project's `.agents/skills` and
`.codex/skills`. It lists a same-name skill once for every folder that holds it, and it also lists a `SKILL.md` nested
inside another skill folder, which is why the copy never goes into an occupied folder.

With LitCodex, run this line from any folder. It prints its plan and asks `Install now? [y/N]`. On `y` it
looks in the four places above, moves an old copy aside into `extension-backups/`, copies the edition and writes the
receipt. Start a new Codex session afterwards.

```bash
npx @litfamily/litcodex extensions install lit-pptx
```

<details>
<summary>Without the product: copy the folder by hand</summary>

<details>
<summary>What each step does, and what it changes</summary>

| Step | What it does | Why | Changes anything? |
| --- | --- | --- | --- |
| Check | Prints `found:` for each same-name folder in those four places | Codex would list every one of them | No |
| Move aside | Moves the copy in `${CODEX_HOME:-$HOME/.codex}/skills` to `extension-backups/<date-time>/lit-pptx` there | Codex does not read that folder | Only when a copy exists |
| Copy | Copies `variants/litcodex/lit-pptx` into the skills folder | Stops on an occupied folder | Yes |
| Receipt | Writes `.litfamily-extension.json` into the copy | Records id, source, edition and time | One file |

</details>

Run the four lines from your project folder. Each line sets its own paths, so one pasted on its own still works:

```bash
cx="${CODEX_HOME:-$HOME/.codex}"; p="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"; for d in "$cx/skills" "$HOME/.agents/skills" "$p/.agents/skills" "$p/.codex/skills"; do [ -e "$d/lit-pptx" ] && echo "found: $d/lit-pptx"; done; echo "check done"
cx="${CODEX_HOME:-$HOME/.codex}"; if [ -e "$cx/skills/lit-pptx" ]; then b="$cx/extension-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$b" && [ ! -e "$b/lit-pptx" ] && mv "$cx/skills/lit-pptx" "$b/lit-pptx" && echo "moved aside: $b/lit-pptx"; fi
cx="${CODEX_HOME:-$HOME/.codex}"; if [ -e "$cx/skills/lit-pptx" ]; then echo "stopped: $cx/skills/lit-pptx still exists"; else mkdir -p "$cx/skills" && cp -R "<path to your wjgoarxiv-skills clone>/variants/litcodex/lit-pptx" "$cx/skills/lit-pptx"; fi
cx="${CODEX_HOME:-$HOME/.codex}"; [ -f "$cx/skills/lit-pptx/SKILL.md" ] && printf '{"id":"lit-pptx","source":"%s","variant":"litcodex","installed_at":"%s"}\n' "<path to your wjgoarxiv-skills clone>/variants/litcodex/lit-pptx" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$cx/skills/lit-pptx/.litfamily-extension.json"
```

**After install:** start a new Codex session.

<details>
<summary>Reading the <code>found:</code> lines</summary>

- **Under `${CODEX_HOME:-$HOME/.codex}/skills`:** that is the old copy, and the second line moves it whole to
  `${CODEX_HOME:-$HOME/.codex}/extension-backups/<date-time>/lit-pptx`.
- **Anywhere else:** a second same-name skill that Codex would also list, so move that folder out yourself.

</details>

</details>

### OpenCode

OpenCode reads `~/.config/opencode/skills`, `~/.agents/skills` and `~/.claude/skills`, plus a project's `.opencode/`,
`.agents/` and `.claude/` skills, and keeps one skill per name. The extension therefore takes the place of
LitOpenCode's pointer folder of the same name.

With LitOpenCode, run this line from any folder. It prints its plan and asks `Install now? [y/N]`. On `y` it
moves the pointer folder aside into `extension-backups/`, copies the edition and writes the receipt. Start a
new session afterwards.

```bash
npx @litfamily/litopencode extensions install lit-pptx
```

<details>
<summary>Without the product: copy the folder by hand</summary>

<details>
<summary>What each step does, and what it changes</summary>

| Step | What it does | Why | Changes anything? |
| --- | --- | --- | --- |
| Check | Lists the same-name folders OpenCode reads | Move any outside `~/.config/opencode/skills` out of the way yourself | No |
| Move aside | Moves the pointer folder whole into a dated backup | No skill loads from `extension-backups/` | Only when it exists |
| Copy | Copies `variants/litopencode/lit-pptx` in | The extension takes the pointer's place | Yes |
| Receipt | Writes `.litfamily-extension.json` into the copy | Records id, source, edition and time | One file |

</details>

Run from any folder:

```bash
ls -d ~/.config/opencode/skills/lit-pptx ~/.agents/skills/lit-pptx ~/.claude/skills/lit-pptx 2>/dev/null
d=~/.config/opencode/extension-backups/$(date +%Y%m%d-%H%M%S); [ ! -e ~/.config/opencode/skills/lit-pptx ] || { mkdir -p "$d" && mv ~/.config/opencode/skills/lit-pptx "$d/"; }
mkdir -p ~/.config/opencode/skills && cp -R "<path to your wjgoarxiv-skills clone>/variants/litopencode/lit-pptx" ~/.config/opencode/skills/lit-pptx
printf '{"id":"%s","source":"%s","variant":"litopencode","installed_at":"%s"}\n' lit-pptx "<path to your wjgoarxiv-skills clone>/variants/litopencode/lit-pptx" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > ~/.config/opencode/skills/lit-pptx/.litfamily-extension.json
```

**After install:** start a new session.

> [!NOTE]
> With `XDG_CONFIG_HOME` set, use `$XDG_CONFIG_HOME/opencode/` in place of `~/.config/opencode/`.

</details>

### Grok Build

Grok Build installs each edition as a one-skill plugin into its own plugin store and records there where it came from,
so these lines write no receipt.

With LitGrok, run this line. It prints its plan and asks `Install now? [y/N]`. On `y` it installs the
edition folder with `grok plugin install --trust` from LitGrok's own clone of this repository.
`--trust` means Grok Build trusts the skill's code. Start a new session, or press r in the Plugins tab.

```bash
npx @litfamily/litgrok extensions install lit-pptx
```

<details>
<summary>Without the product: copy the folder by hand</summary>

<details>
<summary>What each step does, and what it changes</summary>

| Step | What it does | Why | Changes anything? |
| --- | --- | --- | --- |
| Clone | Clones this repository once | The install reads a local folder | New folder |
| Count | Counts installed `lit-pptx` copies | Above 0, skip the install: a second one stops with `already installed` | No |
| Find | Prints any personal copy in a skills folder Grok reads | It would take the bare `/lit-pptx` name ahead of LitGrok's note | No |
| Install | Installs the edition folder with `--trust` | Grok copies only that folder | Yes |

</details>

Run the two read-only checks from the project root, then the install line:

```bash
git clone https://github.com/wjgoarxiv/wjgoarxiv-skills
grok plugin list --json | grep -cF '"name": "lit-pptx"'
grep -L '^description: "Moved: lit-pptx ' {.grok,.agents,.claude,.cursor,~/.grok,~/.agents,~/.claude,~/.cursor}/skills/lit-pptx/SKILL.md 2>/dev/null
grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/lit-pptx" --trust
```

If the second check printed a path, move that folder out whole first, dropping `/SKILL.md` from the printed path (the
check itself skips LitGrok's note):

```bash
mkdir -p ~/.grok/extension-backups && mv "<that folder>" "$(mktemp -d ~/.grok/extension-backups/$(date +%Y%m%d-%H%M%S)-XXXXXX)/"
```

**After install:** Grok's plugin store holds the copy, and `grok plugin update` does not copy a local folder again; see
[Update and remove](#update-and-remove).

</details>

### Muse Code

Muse can load `lit-pptx` from your Muse user skills, from `~/.claude/skills` and `~/.codex/skills` (Muse loads those
too), and from a project's `.agents/skills` and `.claude/skills`. It refuses to install over a folder that is already
there, and its `--force` merges new files into the old ones, so the lines move an occupied folder aside first.

With LitMuse, run this line. It prints its plan and asks `Install now? [y/N]`. On `y` it moves an occupied
folder aside and runs `muse skills install`, whose lock is the receipt. A new Muse session picks it up.

```bash
npx @litfamily/litmuse extensions install lit-pptx
```

<details>
<summary>Without the product: copy the folder by hand</summary>

<details>
<summary>What each step does, and what it changes</summary>

| Step | What it does | Why | Changes anything? |
| --- | --- | --- | --- |
| Check | Prints each folder Muse could load as `lit-pptx` | Same-name copies rank against the extension | No |
| Move aside | Moves your Muse copy into `extension-backups/` beside Muse's skills | Muse refuses an occupied folder | Only when it exists |
| Install | Runs `muse skills install … --scope user` | Muse's own lock records the copy | Yes |

</details>

Run from your project folder:

```bash
command ls -d "${XDG_CONFIG_HOME:-$HOME/.config}/muse/skills/lit-pptx" "$HOME/.claude/skills/lit-pptx" "$HOME/.codex/skills/lit-pptx" .agents/skills/lit-pptx .claude/skills/lit-pptx 2>/dev/null
D="${XDG_CONFIG_HOME:-$HOME/.config}/muse/skills/lit-pptx"; B="${XDG_CONFIG_HOME:-$HOME/.config}/muse/extension-backups/$(date +%Y%m%d-%H%M%S)"; [ -e "$D" ] && mkdir -p "$B" && mv "$D" "$B/" && echo "moved to $B/lit-pptx"
muse skills install <path to your wjgoarxiv-skills clone>/variants/litmuse/lit-pptx --scope user
```

**After install:** Muse records the source, the time and each file's hash in its own lock,
`$CONFIG_DIR/skills/.muse/lock.json`, so it needs no other receipt. A personal copy in `~/.claude/skills` or
`~/.codex/skills` ranks below the installed extension and shows as shadowed.

> [!WARNING]
> A project copy in `.agents/skills` or `.claude/skills` ranks above the extension inside that project, so move or
> rename that one to use the extension there.

</details>

### Antigravity CLI

agy loads skills from the workspace's `.agents/skills` and `_agents/skills`, then `~/.gemini/config/skills` and
`~/.gemini/skills`, and keeps one same-name skill without a word. A backup left inside a skills folder can even win over
the real copy, so backups go to `~/.gemini/extension-backups/`, which agy never loads.

With LitGravity, run this line. It prints its plan and asks `Install now? [y/N]`. On `y` it checks the
folders agy loads, moves an old copy into `~/.gemini/extension-backups/`, copies the edition into
`~/.gemini/config/skills` and writes the receipt. Add `--project` to install into this workspace's `.agents/skills`
instead. Start a new conversation, or type `/skills reload`.

```bash
npx @litfamily/litgravity extensions install lit-pptx
```

<details>
<summary>Without the product: copy the folder by hand</summary>

<details>
<summary>What each step does, and what it changes</summary>

| Step | What it does | Why | Changes anything? |
| --- | --- | --- | --- |
| Check | Finds every `SKILL.md` named `lit-pptx` in those four places | agy would silently keep only one | No |
| Move aside | Moves the user copy into a dated `~/.gemini/extension-backups/` folder | agy never loads that folder | Only when it exists |
| Copy | Copies `variants/litgravity/lit-pptx` into agy's user skills | Every workspace sees them | Yes |
| Receipt | Writes `.litfamily-extension.json` into the copy | Records id, source, edition and time | One file |

</details>

Paste the four lines one at a time, in the workspace you use agy in:

```bash
find .agents/skills _agents/skills ~/.gemini/config/skills ~/.gemini/skills -maxdepth 2 -name SKILL.md -exec grep -l -E '^name: *"?lit-pptx"? *$' {} + 2>/dev/null
if [ -e ~/.gemini/config/skills/lit-pptx ] || [ -L ~/.gemini/config/skills/lit-pptx ]; then b=~/.gemini/extension-backups/$(date +%Y%m%d-%H%M%S); mkdir -p "$b" && mv ~/.gemini/config/skills/lit-pptx "$b/" && echo "moved to $b/lit-pptx"; fi
mkdir -p ~/.gemini/config/skills && [ ! -e ~/.gemini/config/skills/lit-pptx ] && cp -R "<path to your wjgoarxiv-skills clone>/variants/litgravity/lit-pptx" ~/.gemini/config/skills/lit-pptx
printf '{"id":"%s","source":"%s","variant":"litgravity","installed_at":"%s"}\n' lit-pptx "<path to your wjgoarxiv-skills clone>/variants/litgravity/lit-pptx" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > ~/.gemini/config/skills/lit-pptx/.litfamily-extension.json
```

**After install:** start a new conversation, or type `/skills reload`.

<details>
<summary>Install for one workspace only</summary>

Run line one above, then these three in the workspace root:

```bash
if [ -e .agents/skills/lit-pptx ] || [ -L .agents/skills/lit-pptx ]; then b=~/.gemini/extension-backups/$(date +%Y%m%d-%H%M%S)-project; mkdir -p "$b" && mv .agents/skills/lit-pptx "$b/" && echo "moved to $b/lit-pptx"; fi
mkdir -p .agents/skills && [ ! -e .agents/skills/lit-pptx ] && cp -R "<path to your wjgoarxiv-skills clone>/variants/litgravity/lit-pptx" .agents/skills/lit-pptx
printf '{"id":"%s","source":"%s","variant":"litgravity","installed_at":"%s"}\n' lit-pptx "<path to your wjgoarxiv-skills clone>/variants/litgravity/lit-pptx" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > .agents/skills/lit-pptx/.litfamily-extension.json
```

</details>

</details>

### Hermes Agent

Hermes reads skills from the profile's `skills/` folder (category folders inside it included), from a trusted project's
`.hermes/skills` and `.agents/skills`, and from any `external_dirs` you set.

With LitHermes, run this line. It prints its plan and asks `Install now? [y/N]`. On `y` it moves an old
copy into the profile's `extension-backups/`, copies the edition into `skills/` and writes the receipt. It needs
Hermes installed (`~/.hermes`, or name the profile with `--hermes-home`). Start a new Hermes session afterwards.

```bash
npx @litfamily/lithermes extensions install lit-pptx
```

<details>
<summary>Without the product: copy the folder by hand</summary>

<details>
<summary>What each step does, and what it changes</summary>

| Step | What it does | Why | Changes anything? |
| --- | --- | --- | --- |
| Names | Sets `H`, `ID` and `SRC` | The other lines use them, so paste all lines together | No |
| Check | Prints `taken:` or `free:`, same-name skills, and your `external_dirs` settings | Shows what would clash | No |
| Move aside | Moves the folder into the profile's `extension-backups/<date-time>/` | Acts only when the folder exists | Only then |
| Copy | Copies the edition into an empty `skills/lit-pptx/` | Stops if the folder is still there | Yes |
| Receipt | Writes `.litfamily-extension.json` into the copy | Records id, source, edition and time | One file |

</details>

Paste the lines together from the project's top folder, in bash or zsh:

```bash
H="${HERMES_HOME:-$HOME/.hermes}"; ID=lit-pptx; SRC="<path to your wjgoarxiv-skills clone>/variants/lithermes/lit-pptx"
[ -e "$H/skills/${ID:?}" ] && echo "taken: $H/skills/$ID" || echo "free: $H/skills/$ID"; grep -rlE --include=SKILL.md "^name: *[\"']?${ID}[\"']? *\$" "$H/skills" .hermes/skills .agents/skills 2>/dev/null; grep -A3 -E '^ *(external_dirs|create_dir):' "$H/config.yaml" 2>/dev/null
if [ -e "$H/skills/${ID:?}" ]; then mkdir -p "$H/extension-backups" && B=$(mktemp -d "$H/extension-backups/$(date +%Y%m%d-%H%M%S)-XXXX") && mv "$H/skills/$ID" "$B/" && echo "moved aside: $B/$ID"; fi
if [ -e "$H/skills/${ID:?}" ]; then echo "stopped: $H/skills/$ID is still there"; else mkdir -p "$H/skills" && cp -R "$SRC" "$H/skills/$ID" && echo "copied: $H/skills/$ID"; fi
printf '{"id":"%s","source":"%s","variant":"lithermes","installed_at":"%s"}\n' "${ID:?}" "$SRC" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$H/skills/$ID/.litfamily-extension.json"
```

**After install:** the copy's `.litfamily-extension.json` records where it came from.

> [!WARNING]
> Two different copies of one name under `skills/` tie, and Hermes then loads neither.

</details>

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/big-picture.en.dark.png">
    <img src="docs/assets/diagrams/big-picture.en.light.png" width="900" alt="Seven LitFamily products, each keeping its core and its stubs (ten in every product), point into the wjgoarxiv-skills repository: LitClaude to six family plugins, the six others to their own edition folder under variants.">
  </picture>
</p>

Every LitFamily product kept its core, plus ten stubs: one for each of the nine skills that moved out and one for
`lit-xlsx`, which was written here. Every stub points to one place in this repository. LitClaude's stubs point to the
six family plugins; the six other products' stubs point to their own edition under `variants/<product>/<id>/`, one
self-contained folder per skill.

### Why the skills moved here

These skills grew into the heaviest part of every LitFamily product: a deck builder with its own office runtime, a
document studio, three kinds of figure, an interface kit and a film engine. Most people did not need all of that on
every install, so the core stayed light and complete on its own, and these skills moved here unchanged. Install one
beside your LitFamily product for the full LitFamily experience: the same-name stub finds it by name and hands it the
work.

The repository is public at https://github.com/wjgoarxiv/wjgoarxiv-skills.

### Family plugins and their sources

The family plugins hold LitClaude's copies, which were written for Claude Code and moved unchanged. Skills written
here, and edits made after the move, are listed under [Edited after the move](#edited-after-the-move).

<details>
<summary>The LitClaude commit each family plugin came from</summary>

| Plugin | Moved from LitClaude |
| --- | --- |
| `decks` | `fc0fe5d` (1.0.48) |
| `documents` | `8c736ce` (1.0.49 plus the decks move) |
| `figures` | `2381bfe` (files identical to 1.0.49) |
| `design` | `aaea364` (files identical to 1.0.49) |
| `video-covers` | `4d03ca8` (files identical to 1.0.49) |
| `sheets` | Nothing: written here, so the plugin has no receipts; each `variants/<product>/lit-xlsx` edition has its own, `receipts/variants-<product>-lit-xlsx.sha256`; LitClaude's same-name `lit-xlsx` stub points here |
| `3dscenes` | Nothing: written here, so the plugin has no receipts; each `variants/<product>/<id>` edition has its own, `receipts/variants-<product>-<id>.sha256` |

</details>

### Editions under `variants/`

Before the move, the six other products each shipped their own edition of the same nine skills, written for their own
harness. It is easiest to picture the repository as a tank and each harness as a branch off one header: Claude Code
draws the whole family, and every other branch draws one folder from its own edition.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/assets/schematic/editions-manifold.en.dark.png">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/schematic/editions-manifold.en.png">
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/schematic/editions-manifold-loop.en.dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/schematic/editions-manifold-loop.en.webp">
    <img src="docs/assets/schematic/editions-manifold-loop.en.webp" width="900" alt="Isometric cutaway of a manifold: a tank labelled wjgoarxiv-skills repo, holding six family layers, feeds a vertical header with seven valved branches. The large red top branch is Claude Code (whole family plugin). The six smaller branches are Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI and Hermes Agent, each fed from its variants folder.">
  </picture>
</p>

Each edition first came in unchanged under `variants/<product>/<id>/`, copied byte for byte from the product commit that
last shipped it, with one receipt per product in `receipts/variants-<product>.sha256`. One more commit per product then
made its folders work on their own, and `variants/<product>/CHANGES.md` lists each change and the reason for it.
lit-xlsx came later and from this repository: each product's copy has its own receipt,
`receipts/variants-<product>-lit-xlsx.sha256`, and its own fix commit.

<details>
<summary>The product commit each edition was copied from</summary>

| Folder | Harness | Copied from |
| --- | --- | --- |
| `variants/litcodex/` | Codex CLI | LitCodex `b82ad1c` (1.0.38 plus the skills lock), `plugins/litcodex/skills/<id>/` |
| `variants/litopencode/` | OpenCode | LitOpenCode `dc56845` (1.0.43 plus the skills lock), `skills/<id>/` |
| `variants/litgrok/` | Grok Build | LitGrok `8fd2c96` (1.0.34 plus the skills lock), `.grok/skills/<id>/` |
| `variants/litgravity/` | Antigravity CLI | LitGravity `9f2533c` (0.1.8 plus the skills lock), `plugin/skills/<id>/` |
| `variants/litmuse/` | Muse Code | LitMuse `e966b07` (0.1.11 plus the skills lock), `plugin/skills/<id>/` |
| `variants/lithermes/` | Hermes Agent | LitHermes `a2466f2` (1.0.39 plus the skills lock), `packages/lithermes-installer/assets/lithermes-plugin/skills/<id>/` |

</details>

<details>
<summary>What that commit changed, and what stayed</summary>

- **What the editions leaned on:** inside its product, each edition leaned on things a one-folder install does not
  bring along: runtime commands, environment variables, hooks and done gates, doctor lines, agent definitions, and
  files in sibling skills or in the product's shared `lib/` and `vendor/` folders.
- **What changed:** the commit copies the files a skill reads into its folder, swaps product commands for scripts inside
  the folder, and drops every path that leads outside the folder.
- **What stayed:** the procedures, references, engines and QA gates. The Codex edition dropped the tests that drove
  LitCodex's plugin internals.
- **Internal names kept on purpose:** measured expectations or saved files depend on them. These are schema ids such as
  `litfamily.*` and the product-prefixed ones, the brand word in sample cover recipes, and (in the Codex edition) the
  `LITCODEX_*` knobs and error codes of its own scripts.
- **Third-party corpora pinned by hash** (such as frontend-ui-ux's `references/_canonical-corpus/`) are left as they
  came and may name other coding agents.

</details>

## Update and remove

With a LitFamily product, its own command updates and removes (put your product's name where `litcodex` stands):

```bash
npx @litfamily/litcodex extensions update --all
npx @litfamily/litcodex extensions remove lit-pptx
```

Each prints its plan and asks y/N before it changes anything.
`update` reinstalls each installed skill whose files changed; on LitOpenCode and LitGravity leave out `--all`, since
LitOpenCode's `--all` stops on a skill that is not installed. `remove` moves the copy into the harness's
`extension-backups/` and deletes nothing; on LitClaude it runs `claude plugin uninstall` for the family plugin.

Without a product, updating means running the same lines again, and removing a copy usually means moving it aside, so a removed copy
waits in its backups folder. Claude Code and Grok Build update through their own commands, and Hermes Agent removes
with one more line; all three sit under the table.

| Harness | Update | Remove |
| --- | --- | --- |
| Claude Code | Refresh the marketplace, then update the family | `claude plugin uninstall decks@wjgoarxiv-skills` |
| Codex CLI | Pull the clone, run the four lines again | Run only the move-aside line |
| OpenCode | Run the four lines again | Run the second line; `litopencode install` then brings the pointer back |
| Grok Build | Pull, uninstall once per counted copy, install again | `grok plugin uninstall lit-pptx`; the clone keeps the source |
| Muse Code | Run the three lines again | Run the second line, then `muse skills uninstall lit-pptx` |
| Antigravity CLI | Run the same lines again | Run the second line alone |
| Hermes Agent | Pull the clone, paste the same lines again | Paste the first line, then the remove line below |

Afterwards, restart as the harness's **After install** line says (Claude Code: `/reload-plugins`); Grok Build, Muse Code
and Hermes Agent need no restart.

<details>
<summary>The update lines for Claude Code and Grok Build, and the Hermes Agent remove line</summary>

**Claude Code.** Run the two lines in this order. The first refreshes the marketplace, and the second compares the
plugin's version against what it fetched. Claude Code installs a new copy only when that version has changed, and
the new copy loads after `/reload-plugins`.

```bash
claude plugin marketplace update wjgoarxiv-skills
claude plugin update decks@wjgoarxiv-skills
```

**Grok Build.** A second install of the same folder stops with `already installed`, so uninstall once for each copy the
first check counted. Run from any folder:

```bash
git -C "<path to your wjgoarxiv-skills clone>" pull
grok plugin uninstall lit-pptx
grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/lit-pptx" --trust
```

**Hermes Agent.** To remove the copy, paste the first Hermes line, then this one. It moves the folder into the backups
and deletes nothing:

```bash
[ -e "$H/skills/${ID:?}" ] && mkdir -p "$H/extension-backups" && B=$(mktemp -d "$H/extension-backups/$(date +%Y%m%d-%H%M%S)-XXXX") && mv "$H/skills/$ID" "$B/" && echo "moved aside: $B/$ID"
```

</details>

- **Antigravity CLI:** an update moves the old copy to a new dated backup and rewrites the receipt. Clear old backups
  out of `~/.gemini/extension-backups/` when you no longer need them.

> [!WARNING]
> On Muse Code, leave out `--force` and `muse skills update lit-pptx` when updating: both keep files a newer edition
> dropped.

## Troubleshooting and FAQ

**Do I need a LitFamily product?** No. Each family plugin works with no LitFamily product installed; with one, its
routing finds the moved skill by name.

**Why do the skills keep their `lit-` names?** The prefix is just a name tag that records where a skill came from, and
you need nothing called lit to use it. Each product's stub carries the same id so its routing finds the moved skill, and
renaming here would break that link, and the receipts that prove each copy is unchanged would stop matching.

**My harness loads a different copy.** Two same-name skills compete and the harness quietly keeps one. Run your
harness's check line and move the other folder aside.

**The film skill mentions a Stop hook I do not have.** video-covers 0.1.1 and later carry it. Update the plugin
(`claude plugin marketplace update`, then `claude plugin update video-covers@wjgoarxiv-skills`) and see
[Running the film skill outside LitClaude](#video-covers).

## Reference

This part is for maintaining the repository, and a first-time user can skip it. The longer inventories live in
[docs/reference.md](docs/reference.md).

| Topic | Where |
| --- | --- |
| Repository layout | [docs/reference.md › Repository layout](docs/reference.md#repository-layout) |
| What each family plugin carries beyond its skills | [docs/reference.md › What each family carries](docs/reference.md#what-each-family-carries) |
| Rules for this repository | [docs/reference.md › Rules for this repository](docs/reference.md#rules-for-this-repository) |
| Files edited after the move | [Edited after the move](#edited-after-the-move) |
| What `npm test` checks | [Check](#check) |

### Edited after the move

A moved file stays as it came, apart from the three kinds of edit listed below. The first is a line that tells you (or the model) to run a
LitFamily product command the product has since removed: such a line is changed to a command the installed plugin runs
by itself, and nothing else in the file changes. The second is a bug fix LitClaude made to the same file after the
move: the fix is carried over byte for byte, so both copies stay alike. The third is a change made in this repository:
lit-typographic-motion and readme-studio left LitClaude in 1.0.50, so this is now where they and the other family
skills change. Each edit is listed with the version that carries it.

<details>
<summary>The edited files, family by family</summary>

The edited files keep their receipt row, which then carries the current sha256 first and
`edited-from:<sha256 of the unchanged copy>` as a fourth field; `npm test` checks both and checks that this list names
every edited file. The cache paths stay the same, so a runtime an older product release installed is reused.

`video-covers` (LitClaude 1.0.50 removed `litclaude-ai motion-runtime` and the motion doctor lines):
- `skills/lit-typographic-motion/engine/node/runtime.mjs`: `INSTALL_COMMAND`, which every BLOCKED 14 and 15 message,
  the status and the doctor print, is `node "<absolute skill dir>/scripts/motion-runtime.mjs" install`.
- `skills/lit-typographic-motion/engine/node/stage-serve.mjs`: its two stage-font BLOCKED messages print that command.
- `skills/lit-typographic-motion/scripts/motion-runtime.mjs`: the usage text names the script itself.
- `skills/lit-typographic-motion/SKILL.md`: the exit 14 row.
- `skills/lit-typographic-motion/references/runtime.md`: the install table, the pre-warm section (pre-warm, doctor and
  status by script), the exit 14 row and the audio warning.
- `skills/lit-typographic-motion/engine/audio/beat_grid.py`, `skills/lit-typographic-motion/fonts/manifest.json`,
  `skills/lit-typographic-motion/engine/models/word-timing.json` and
  `skills/lit-typographic-motion/engine/THIRD_PARTY_NOTICES`: the line that names the installer.

Two files still name the old command on purpose: `engine/package.json` and `engine/audio/requirements.lock`. Their
bytes are hashed into the cache folder names (`node-<lockdigest>-...` and `audio-<digest>`), so editing them would
throw away every cache already on disk.

`video-covers` 0.1.2 (changes made here; LitClaude no longer carries the film skill):
- `skills/lit-typographic-motion/engine/node/pipeline.mjs` and `skills/lit-typographic-motion/engine/node/stage.mjs`:
  both render paths also run `engine/node/film-qa.mjs` (written here, no receipt row) on the encoded film and add its
  WARN-only rules (FILM-CUTS, FILM-FREEZE, FILM-BLACK, SOUND-TRUEPEAK, SOUND-SHORTTERM, SOUND-DC) to the gate report.
- `skills/lit-typographic-motion/references/craft-loop.md`: two gate-table rows for those rules.

`video-covers` 0.1.3 (changes made here):
- `skills/lit-typographic-motion/engine/node/stage.mjs`,
  `skills/lit-typographic-motion/engine/node/stage-capture.mjs` and
  `skills/lit-typographic-motion/engine/node/frame-worker.mjs`: the stage path renders each master frame as the linear-light average of
  sub-frame captures (motion blur; `engine/node/blend.mjs`, written here, no receipt row), and the determinism replay
  takes the same sub-frames. The shutter never straddles a cut: sub-frames stay inside their own shot, so a hard cut
  is not smeared into an extra half-and-half frame.
- `skills/lit-typographic-motion/engine/node/styles.mjs`: `Style: paper`, the form the design question writes into the
  request, now names the paper style, so a house style left by an earlier film no longer overrides the user's pick.
- `skills/lit-typographic-motion/engine/core/constants.mjs`: `STAGE_BLUR` (16 samples, 0.45 shutter, at most 32). It
  is on by default in a cinematic film only; any other film asks for it with `motionBlur`.
- `skills/lit-typographic-motion/engine/node/treatment.mjs`: the optional `motionBlur` field and its ranges, and
  the `cinematic` register with its numeric shot sheet (`shots[]`, at most two copy lines a shot).
- `skills/lit-typographic-motion/engine/node/stage-qa.mjs`: `TEXT-LABELS` and `RICH-FILL` are N/A on a cinematic
  film; every other rule, the flash audit included, runs as before.
- `skills/lit-typographic-motion/engine/node/scaffold.mjs` and `skills/lit-typographic-motion/engine/node/stage-serve.mjs`:
  the 3D scaffold imports the depth kit (`engine/stage/depth-kit.js` and `engine/stage/depth-math.js`, written
  here, no receipt row: depth of field, lens and kelvin helpers, a character rig, closed-form springs and hops),
  served at `/lit/depth-kit.js`, and sets the camera and lights from the shot sheet.
- `skills/lit-typographic-motion/engine/node/look.mjs` and `skills/lit-typographic-motion/engine/node/done.mjs`: a
  look round may carry a blind critic's notes, each answered; a cinematic film needs three such rounds.
- `skills/lit-typographic-motion/SKILL.md`, `skills/lit-typographic-motion/references/treatment.md`,
  `skills/lit-typographic-motion/references/studio.md`, `skills/lit-typographic-motion/references/look.md` and
  `skills/lit-typographic-motion/references/depth.md`: the register, the fields, the critic and the depth kit.

`sheets` 0.1.0:
- the whole plugin (new, written here, no receipt file; Claude Code only): `skills/lit-xlsx/` and its own Python
  runtime under `lib/`. `skills/lit-xlsx/NOTICE` names the Apache-2.0 skills whose techniques it rewrote.

`3dscenes` 0.1.0:
- the whole plugin (new, written here, no receipt file): seven skills under `skills/3d-*/` and the shared runtime under
  `lib/`. `ATTRIBUTION.md` names the permissively licensed projects whose methods it re-expressed.

`video-covers` 0.1.12:
- `skills/lit-typographic-motion/engine/node/look.mjs`, `engine/node/done.mjs` and `references/look.md`: a blind
  critic round may carry a `verdict` (recapture, rebuild, fix, ship) and, from round 2, a `pair` that records which of
  two unlabelled renders the critic preferred. Both are optional and apply to any film. A round the critic did not
  prefer, and a last verdict of rebuild or recapture, are open items in the reply; neither holds a finished film.

`video-covers` 0.1.23 (techniques credited in `skills/video-review/NOTICE` and
`skills/lit-typographic-motion/NOTICE-methods`, both written here):
- `skills/lit-typographic-motion/engine/node/film-qa.mjs` (written here): `FILM-STREAM`, `SOUND-INTEGRATED`,
  `FILM-PACE` and `SOUND-SYNC` read the muxed film back. All four only warn.
- `engine/node/pipeline.mjs` and `engine/node/stage.mjs` (edited after the move): pass ffprobe, the sound mode, the cue
  file and the events stem to the film checks. `references/look.md` and `skills/lit-typographic-motion/references/sound.md` (edited after the move):
  questions 6 and 8 and the sound notes point at those lines.
- `skills/lit-typographic-motion/engine/node/rehearse.mjs` (written here) and `skills/lit-typographic-motion/scripts/motion.mjs`
  (edited after the move): `motion.mjs rehearse` lays the copy on its planned clock before the board, flags lines under
  their reading floor and writes a words-only page. `engine/node/look.mjs` and `SKILL.md` (edited after the move):
  round 1 of the look needs that rehearsal.
- `skills/lit-typographic-motion/engine/node/stills.mjs` (edited after the move): the board and final renders also write
  `stills/first-look.png`, 16 frames from the opening only. `engine/node/look.mjs`, `references/look.md`,
  `references/studio.md` and `SKILL.md` (edited after the move): round 1 of the look records `firstLook`, the sentence a
  blind reader gives from that sheet alone.
- `skills/lit-typographic-motion/engine/node/score.mjs`, `skills/lit-typographic-motion/engine/node/sound.mjs`,
  `engine/node/treatment.mjs`, `references/sound.md` and `references/treatment.md` (edited after the move): an event may
  carry `pan: [[t, x], ...]` and its sound then follows the object across the frame; `sound-cues.json` records `panPath`.
- `skills/lit-typographic-motion/engine/stage/stage-kit.js`, `skills/lit-typographic-motion/engine/node/gallery.mjs`,
  `engine/node/styles.mjs`, `scripts/motion.mjs` and `references/stage.md` (edited after the move): three hand-offs
  between two layers, `orderReveal`, `blockCut` and `seamSplit`, and a `motion.mjs styles --transitions` board.
  `engine/node/stage-lint.mjs` (written here) lists each one a page calls; `stage-recipes/pixel-handoff/` uses `blockCut`.

`video-covers` 0.1.22:
- `skills/lit-typographic-motion/fonts/licences/Apache-2.0.txt` (new, written here): the Apache-2.0 text for the Meslo
  font, byte for byte the pinned `cfc7749b…` file. `fonts/manifest.json` and `engine/node/runtime.mjs` (edited after
  the move) copy it from the skill instead of downloading it, because some sandboxes, the Claude app's among them,
  get a 403 from www.apache.org.
- `scripts/motion-runtime.mjs` (edited after the move): when `HTTPS_PROXY` is set, `install` re-runs itself with
  `NODE_USE_ENV_PROXY=1` so Node's downloads go through the proxy.
- `SKILL.md` (edited after the move): on exit 14 in the Claude app, the chat's own sandbox is the only shell, so the
  skill runs the install there instead of asking for a terminal outside the session.

`video-covers` 0.1.21:
- `lib/motion-render-gate.mjs` (edited after the move): only a `node <path>/motion.mjs <subcommand>` call counts as a
  render, so an echo, heredoc or grep that merely mentions the CLI no longer arms the done-check and holds the turn.
  With no session transcript on disk (the Claude app keeps none), the done-check no longer claims that no still was
  opened; it skips that one check, so a finished film in the app is no longer blocked.

`video-covers` 0.1.20:
- `skills/lit-strobe-reel/SKILL.md` (written here, no receipt rows): the description is under 1024 characters, the
  limit the Claude app enforces; it names the 720p default and drops three craft words. The skill is unchanged.

`video-covers` 0.1.19:
- `skills/lit-strobe-reel/SKILL.md` (written here, no receipt rows): "A quiet film" gains a sixth step, learned from
  two approved films. With no record of the user's, write one as a script from the shot's beat list. Keep a night room
  dark. Aim the camera along the subject's rows and check draft stills first. Use real Blender plates, because a drawn
  2D page did not reach the look in blind tests.

`video-covers` 0.1.18:
- `skills/lit-strobe-reel/` (written here, no receipt rows): a `track` longer than the film now ramps down over its
  last 50 ms instead of ending on a click. It may be mono or stereo, and 16-bit wav files written with the extensible
  header (as some audio programs do) are read. A broken header or more than two channels is refused by name.
  `soften()` now draws at full opacity whatever the scene left set, `phase()` gives no figure for a negative lag, and a
  pack whose scenes declare a name the engine also puts on the page (`soften`, `phase` and the other helpers) is
  refused by name.

`video-covers` 0.1.17:
- `skills/lit-typographic-motion/references/look.md`: question 3 compares the contact sheet against the user's
  reference frames when there are any, opened with Read, and says so when it falls back to an imagined launch film.
  The questions link the banned list of generated-film tells that lit-strobe-reel keeps.
- `skills/lit-strobe-reel/` (written here, no receipt rows): the camera shake now drifts like a hand-held camera
  by default (it won a blind test 6 of 6; `shake: "white"` brings back the old shake). `nightglass` is now lit by
  sodium-vapour practicals: a blue-black ink, a pale cold green, one amber light, thinner haze and worn surfaces (it
  won a blind test 6 of 6 against the old nightglass). Quiet films: `soften()` keeps the picture soft under sharp
  type, `phase()` draws a scope figure from the film's sound, and `track` in `film.json` plays your own record in
  place of the engine's sound. Also optional `finish: "cause"`, version-2 films with `motif` and `rule`, a `refs`
  slot with `--refs`, a sheet that shows three moments of every block, and `references/banned.md`.

`video-covers` 0.1.16:
- `skills/lit-strobe-reel/` (written here, no receipt rows): every look now frames its film with `grain` (the
  picture fills the frame, with one small mark). `rack`, `corners` and `hud` stay for a film that names one. The stage
  pack's word tag and level bar under a photographed shot show only when `film.json` sets `captions` to true.

`video-covers` 0.1.15:
- `skills/lit-strobe-reel/` (written here, no receipt rows): `env(name, strength, turn)` in `engine/hw.py` lights a
  shot with one of the HDRIs Blender ships, so metal and glass have a place to reflect while the camera still sees the
  look's sky.

`video-covers` 0.1.14:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `skills/lit-typographic-motion/engine/node/stage-qa.mjs`
  and `skills/lit-typographic-motion/engine/stage/qa.js`: a stage film may declare `typeLane: "expressive"`. The fixed
  text rules (title-safe, overlap, zone, contrast, reading time and the type-scale size) then read N/A, and
  `TEXT-LEGIBLE` runs in their place: every line in `copy.lines` needs one stretch where it is whole, at least 2.4% of
  the short side tall, at 4.5:1 or more, for the engine's own reading time. The flash audit, every other gate number
  and a film without the field are unchanged.
- `skills/lit-typographic-motion/references/treatment.md`, `skills/lit-typographic-motion/references/studio.md` and
  `skills/lit-typographic-motion/references/stage.md`: the type lane, and a pointer to the stage recipes.
- `skills/lit-typographic-motion/stage-recipes/` and `engine/node/stage-lint.mjs` (written here, no receipt rows):
  four worked stage pages (line that writes on, cut paper with a true cross-dissolve, a depth scene whose blur grows
  with distance, type inside a scene) and a lint that reports uniform stagger, a cross-fade that sums above 1 and one
  blur on every layer. It gates nothing.
- `skills/lit-strobe-reel/` (written here, no receipt rows): `references/film-grammar.md` gives the measured ranges
  per film kind, `references/plate-composition.md` the composition rules read off 19 plates, and
  `engine/plate-check.mjs` reports a plate's subject fill, edges touched and near-black share.

`video-covers` 0.1.13:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `skills/lit-typographic-motion/engine/node/stage.mjs`,
  `skills/lit-typographic-motion/engine/node/stage-capture.mjs` and
  `skills/lit-typographic-motion/engine/node/frame-worker.mjs`: a stage film may carry an optional `post` field
  (halation, ca, grain; off when absent). The kit runs in `engine/node/film-post.mjs` (written here, no receipt row)
  after the sub-frames are blended, so grain keeps its amount, and it is seeded from the frame index. Only `film.mp4`
  carries it. `engine/node/film-qa.mjs` gains the WARN-only `FILM-GRAIN` line.
- `skills/lit-typographic-motion/references/treatment.md`, `skills/lit-typographic-motion/references/stage.md`,
  `skills/lit-typographic-motion/references/engine-contract.md` and
  `skills/lit-typographic-motion/references/craft-loop.md`: the `post` field, where it runs and what it costs in
  file size.
- `skills/lit-strobe-reel/` (written here, no receipt rows): a film may set `size` (16:9, 640 to 3840 wide, 1280x720
  when left out), and `engine/motion.mjs` measures any mp4: holds, cuts, cut rhythm and brightness steps against the
  film's beat map. `references/motion-baseline.md` holds the numbers of the films made so far.
- `skills/agentvfx/web-bindings/` (written here, no receipt rows; the copied agentvfx files are unchanged): pointer,
  scroll and section inputs for an effect exported with `export-web`.
- `skills/readme-studio/compositions/` (written here, no receipt rows; the moved readme-studio files are unchanged):
  five cover compositions that take their palette from a world file, one of them an animated SVG.

`video-covers` 0.1.11:
- `skills/lit-strobe-reel/engine/frame.mjs`, `engine/reel.html` and `engine/check.mjs`: three full-bleed frames
  (`grain`, `rule`, `plate`) with at most two lines of type and no meters. The looks keep their current frames for
  now; a film takes a new one through `frame`.
- `skills/lit-strobe-reel/engine/stage.py` and `engine/hw.py`: camera paths default to a 50 mm lens kept within
  40-85 mm, hold their first and last moments and move slower; four light rigs (`lights`) and a worn-surface
  material (`worn`). The stage pack's platter shot uses them.
- `skills/lit-strobe-reel/SKILL.md`: a hero-still step before the full render and a "Shot craft" section.

`video-covers` 0.1.10:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `references/treatment.md` and `SKILL.md`: every treatment
  names a `motif`, the one image that stands for the subject. Outside explainer films the validator refuses an
  invented copy line that repeats a word of the request or names what its own shot shows, and a world label that
  repeats a word of the request.
- `skills/lit-strobe-reel/engine/check.mjs`, `engine/copy.mjs` and `SKILL.md`: `film.json` takes `request` and
  `motif`; with a request, no drawn text may repeat one of its words (quoted words excepted). The four look example
  films name a motif and leave out the countdown block.

`video-covers` 0.1.9:
- `skills/lit-strobe-reel/looks/` and `engine/check.mjs`: five looks (`poster`, `dawn`, `nightglass`, `blueprint`,
  `acidscan`) and the film settings `look`, `type`, `grid`, `bpm`, `strobe`, `post`, `frame`, `labels` and `layout`.
  The tempo sets the frame rate; bundled faces load from `lit-typographic-motion/fonts/`. Existing films read as
  `poster` at 150 bpm and keep their length.
- `skills/lit-strobe-reel/engine/post.mjs`, `frame.mjs`, `blocks.mjs` and `reel.html`: film-wide texture with a
  one-colour tint, four layouts per core block picked by the seed, and a frame layer (rack, corners, HUD) fed by the
  film's sound.
- `skills/lit-strobe-reel/engine/stage.py` and `engine/hw.py`: camera paths (orbit, push, crane, fly) with motion blur,
  look worlds with haze, glow, wireframe and point clouds for Blender shots.
- `skills/lit-strobe-reel/packs/stage/` and four example films (`tune-wait-open`, `patch-gate-loop`,
  `wake-cross-arrive`, `set-read-keep`), one per new look.
- `skills/video/SKILL.md`: the pick table is grouped by what the film is for, and names the five looks.

`video-covers` 0.1.8:
- `skills/lit-strobe-reel/SKILL.md`: a new section, "A scene that makes its own strobe": find a cause for the flashing
  inside the picture, write its schedule once for the light, the cut and the sound, and check a few frames before the
  render.
- `skills/lit-strobe-reel/packs/train/` and `skills/lit-strobe-reel/films/wait-pass-gone/`: the worked example, a
  train whose passing windows make the strobe.

`video-covers` 0.1.7:
- `skills/video/` (new, written here, no receipt rows; Claude Code only): the front door for video requests. It picks
  lit-typographic-motion, lit-strobe-reel, agentvfx or readme-studio from the request and loads it.

`video-covers` 0.1.6:
- `skills/agentvfx/` (`SKILL.md`, `LICENSE`, `NOTICE`): copied unchanged from agentvfx-plugin commit `9377e19` (agentvfx
  0.3.6), with receipt rows. Claude Code only; the skill runs the agentvfx engine from npm.

`video-covers` 0.1.5 (changes made here):
- `skills/lit-strobe-reel/engine/check.mjs` and `skills/lit-strobe-reel/make.mjs`: `footage` in `film.json` copies a
  shot's frames from a folder already rendered (an earlier film's `out/plates`) instead of rendering them in Blender
  again, and a shot that no block is named after is footage that every film of its pack needs.
- `skills/lit-strobe-reel/packs/glasses/` and `skills/lit-strobe-reel/films/two-glasses/`: a pack that cuts one long
  photoreal shot as a reel, and its example film; `skills/lit-strobe-reel/SKILL.md` describes the method.

`video-covers` 0.1.4 (changes made here):
- `skills/lit-strobe-reel/` (new, written here, no receipt rows; Claude Code only): a brutalist typographic strobe
  reel made from one `film.json`, a scene-block table, a check mode and packs of Blender shots (`keys`, `transit`,
  `tape`, `stones`, `pads`), with six example films. It replaces `kits/strobe-reel/`, which is removed.

`figures` 0.1.4 (changes made here):
- `skills/lit-schematic/examples/pid-dosing-skid/build.mjs`: P-101B sits lower and line 105 joins the header lower
  down, so lines 104 and 105 have a straight run long enough for their numbers; FIC-101 moves down so its signal clears
  the 105 tee, and the injection-point connector moves 2 mm left to stay inside the drawing area.
- `skills/lit-schematic/examples/iso-heat-exchanger/scene.mjs`: the Shell callout is on the left, so its leader no
  longer crosses the shell-inlet nozzle and flange.

`figures` 0.1.3 (changes made here):
- `skills/lit-schematic/scripts/lib/qa-core.mjs`: four checks on what a drawing means. `LOOP.FINAL` fails a controller
  whose output reaches no valve, pump or drive; `LOOP.SPARE` fails a loop that drives one machine of a duty/standby
  pair and not the other; `NOZZLE.PAIRS` fails a fluid with an inlet and no outlet; `FLOW.PANELS` fails a unit fed
  from the top in one panel and from the bottom in another.
- `skills/lit-schematic/scripts/lib/sheet.mjs`: a stream records the unit it enters and leaves, for `FLOW.PANELS`, and
  `zone(..., { fill })` draws an enclosure as a tinted area behind the lines instead of a dashed box.
- `skills/lit-schematic/examples/pid-dosing-skid/build.mjs`: FIC-101 drives both pumps; each pump has suction and
  discharge isolation valves; a Coriolis meter replaces the orifice at 0-40 L/h; a calibration column, a
  back-pressure valve and more line numbers are added (revision B).
- `skills/lit-schematic/examples/journal-adsorption-rig/build.mjs`: both panels show the column in down-flow; the oven
  is a tinted area, the MS vent line is a sample stream, so dashes mean one thing; the transmitter is PT-101.
- `skills/lit-schematic/examples/iso-heat-exchanger/scene.mjs`: shell-side and tube-side outlet nozzles; callouts on
  both sides so no leader crosses the exchanger; the shell dot sits on closed skin.
- `skills/lit-schematic/SKILL.md`, `skills/lit-schematic/references/verification.md` and
  `skills/lit-schematic/references/kit-api.md`: the four checks and the `zone` fill.
- `skills/lit-diagram-drawer/scripts/visual-quality.mjs`: `SEQUENCE_UNANSWERED` fails a sequence request with no later
  reply (`data-async="true"` exempts one), and a label must clear a boundary stroke by 4 px.
- `skills/lit-diagram-drawer/examples/01-service-architecture/after.html`: the HTTPS label no longer touches the trust
  boundary.
- `skills/lit-diagram-drawer/examples/04-oauth-sequence/after.html` and
  `skills/lit-diagram-drawer/examples/04-oauth-sequence/brief.md`: the full PKCE exchange, eight messages, each
  request answered.
- `skills/lit-diagram-drawer/SKILL.md`: the two rules above.

`figures` 0.1.2 (changes made here, so the plugin uploads to the Claude app):
- `lib/litclaude-scientific-visualization-doctor.js`: moved unchanged from `bin/`. The app refuses a plugin with a
  top-level `bin/` folder, and the file reaches its root as `..` from either folder.
- `skills/lit-scientific-visualization/SKILL.md`: step 4 links the doctor at its new place.

`figures` 0.1.1:
- `skills/lit-scientific-visualization/SKILL.md`: the `disable-model-invocation` line is gone from the frontmatter, so
  Claude can load the skill for a plot of measured data; the typed command still works.

`figures` (LitClaude 1.0.50 removed the scientific-visualization doctor from `litclaude doctor`):
- `skills/lit-scientific-visualization/SKILL.md`: step 4 runs only the bundled doctor and no longer offers
  `litclaude doctor`.

`design` (bug fixes from LitClaude 1.0.54, LitClaude pull request #8 and a WSL report):
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`: the ~100 KB page script goes to the driver on stdin
  (`eval --stdin`); as one base64 argument it failed with `E2BIG` on Linux and `ENAMETOOLONG` on Windows.
- `skills/frontend-ui-ux/scripts/interface-probe-page.mjs`: translucent colours are read as `getImageData` returns them;
  dividing by alpha again inflated them and raised false contrast findings.
- `skills/browser-drive/scripts/capability-probe.mjs`: a driver call that passes input gets a stdin pipe; on Windows
  agent-browser is found through `PATH` and `PATHEXT`, an npm `.cmd` shim is followed to the native executable, and
  output goes through temporary files so a call that starts the daemon no longer waits for its timeout.

`design` 0.2.1 (changes made here, so a world from `ui-direction` can set poster type):
- `skills/frontend-ui-ux/scripts/design-lock.mjs`: the lock records the style's display leading as
  `type.moment_leading`.
- `skills/frontend-ui-ux/scripts/interface-probe.mjs` and `skills/frontend-ui-ux/scripts/interface-probe-page.mjs`:
  inside the element marked `data-ui-moment`, CF-102 accepts a heading line height down to that recorded value.
  Everywhere else the band is unchanged, and a lock written before 0.2.1 behaves as before.

`design` 0.3.3 (changes made here, so the skill is picked in the Claude app):
- `skills/frontend-ui-ux/SKILL.md`: the description names what the skill makes and the words people use for it
  (landing page, website, HTML page, dashboard, 랜딩 페이지, 웹사이트) and which sibling skill takes the rest. With the old
  one-line description the app chose its own built-in design skill for a landing page.

`design` 0.3.2 (changes made here: compare a page against real references):
- `skills/frontend-ui-ux/SKILL.md`: step 4 runs `scripts/ref-compare.mjs` (written here, no receipt row) when the user
  has collected reference screens, and points to `references/reference-compare.md` (written here).

`decks` 0.2.0 (changes made here: two poster layouts, `poster-field` and `poster-image`, with their own gate checks):
- `skills/lit-pptx/scripts/compile-deck.js`, `skills/lit-pptx/scripts/lib/layout-resolver.js`,
  `skills/lit-pptx/scripts/lib/grid-resolver.js` and `skills/lit-pptx/scripts/lib/render-pack.js`: the two layouts,
  the statement sized to 20-35% of the slide height, and a scrim measured on the picture by
  `scripts/lib/poster-scrim.js` (written here, no receipt row).
- `skills/lit-pptx/scripts/qa_deck.py`, `skills/lit-pptx/scripts/deck_craft.py` and
  `skills/lit-pptx/scripts/craft_extras.py`: a poster slide is checked by `scripts/poster_checks.py` (written here,
  no receipt row; OF-121 to OF-124) in place of the sparse-slide rules. Every other slide keeps every rule.
- `skills/lit-pptx/SKILL.md`, `skills/lit-pptx/references/layout-families.md`,
  `skills/lit-pptx/references/authoring-guide.md` and `skills/lit-pptx/references/anti-slop-checklist.md`: the
  layouts, their source syntax and the four checks.

`documents` needs no edit, and `decks` needed none for its runtime: the office runtime installs itself on first use from `lib/office-runtime.mjs`,
and its `status` runs from the plugin. The editions under `variants/` were already made to run on their own (see each
`CHANGES.md`); none of them names a command its product removed.

`design` 0.3.5 (changes made here: a live control panel while the work is tuned, never in the delivered page):
- `skills/frontend-ui-ux/SKILL.md`: the work copy of a page or dashboard carries a live control panel (main tokens as
  grouped sliders, presets, a before/after toggle) unless the brief opts out or the deliverable is static; a change
  inside a shipped product gets it too. Before delivery `scripts/freeze-controls.mjs` writes the chosen values into the page
  and removes the panel. Detail in `references/live-controls.md` and the module `kit/live-controls.js` (all three
  written here, no receipt row).
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`: opens every page with `?controls=0`, so the panel is in no
  screenshot. On the work copy it runs LC-001 (a page with no panel fails unless run with `--no-live-controls` or
  marked off); with `--final` it runs LC-002 instead, which fails a delivered page that still carries any trace of the
  panel (`scripts/interface-probe-live.mjs`, written here, no receipt row).
- `skills/visual-qa/references/capture-playbook.md`: a live control panel in frame voids a web capture.

`video-covers` 0.1.25 (changes made here: a live control panel while the work is tuned, never in the deliverable):
- `skills/agentvfx/SKILL.md`: the work copy of a live page gets the shared control panel, grouped by function
  (`web-bindings/live-panel.js`, written here, no receipt row); `web-bindings/freeze.mjs` writes the chosen values in
  and removes it before delivery, and `web-bindings/check-panel.mjs --final` fails a delivered folder with any trace
  left. Rendered clips never show it.
- `skills/lit-typographic-motion/SKILL.md`, `skills/lit-typographic-motion/references/stage.md` and
  `skills/lit-typographic-motion/engine/node/scaffold.mjs`: the stage path tunes live. The scaffold writes a `TUNE`
  block, and `scripts/tune.mjs` (written here, no receipt row) serves the page with the panel; the renderer never
  loads it, so the film carries none of it. `engine/node/stage-lint.mjs` (written here) reports the TUNE groups.

`figures` 0.1.6 (changes made here: a live control panel for tuning, never in the delivered page):
- `skills/lit-schematic/SKILL.md`, `skills/lit-schematic/references/cutaway-outputs.md`,
  `skills/lit-schematic/references/kit-api.md` and `skills/lit-schematic/scripts/lib/interactive.mjs`: the interactive
  cutaway page is written without a panel; `tune: true` writes a tuning copy that carries the shared control panel
  (`scripts/lib/live-controls.js`, written here, no receipt row), and `tuned` sets the chosen values in either.
- `skills/lit-schematic/scripts/qa.mjs`: `--page` checks the page (`scripts/lib/page-check.mjs`, written here, no
  receipt row), and `--page --final` fails a delivered page with any trace of the panel.

</details>

### Check

`npm test` guards what this page promises, so run it with the plugin validators after any change.

<details>
<summary>What <code>npm test</code> checks, and the validator lines</summary>

| `npm test` checks | Against |
| --- | --- |
| One pick-one row for every skill a family plugin ships | The marketplace |
| The per-harness lines, word for word | `test/stub-install-lines.json`, the lines each stub gives |
| Every folder those lines name, for every skill | This repository |
| Every receipt, including `edited-from:` rows | The copied bytes |
| lit-xlsx templates, recalculation of a planted `#REF!`, one PNG per sheet, the throwaway LibreOffice profile | The sheets plugin (skipped without its runtime, LibreOffice or Poppler) |

Run from the repository root:

```bash
npm test
claude plugin validate .
claude plugin validate plugins/decks
claude plugin validate plugins/documents
claude plugin validate plugins/figures
claude plugin validate plugins/design
claude plugin validate plugins/video-covers
claude plugin validate plugins/sheets
claude plugin validate plugins/3dscenes
claude plugin validate plugins/wjgoarxiv-skills-code
```

</details>

## Licences

The root `LICENSE` (MIT) covers the repository's own files: its scripts, tests and docs. Each family plugin carries
the licence its files came under, in `plugins/<family>/LICENSE`, and declares it in its `plugin.json`. Every plugin is MIT; `design` adds Apache-2.0 and
`video-covers` adds OFL-1.1 and Apache-2.0.

<details>
<summary>Each plugin's licence and where it comes from</summary>

| Plugin | Declared licence | Where it comes from |
| --- | --- | --- |
| `decks` | MIT | LitClaude's own files |
| `documents` | MIT | LitClaude's own files |
| `figures` | MIT | LitClaude's own files; the copies under `vendor/` keep their own provenance and licence files |
| `design` | MIT AND Apache-2.0 | frontend-ui-ux's `LICENSE` (MIT) and `THIRD-PARTY-NOTICE.txt` cover its design data, and its `references/_canonical-corpus/legal/` holds the Apache-2.0 licence of the reference corpus |
| `video-covers` | MIT AND OFL-1.1 AND Apache-2.0 | LitClaude's own files, the Pretendard fonts under their OFL licence, and `skills/agentvfx/` under Apache-2.0 (its `LICENSE` and `NOTICE` sit beside it); techniques re-expressed from Cinetic v3 (MIT) are credited in `skills/video-review/NOTICE` and `skills/lit-typographic-motion/NOTICE-methods` |
| `sheets` | MIT | Written here; `skills/lit-xlsx/NOTICE` credits the Apache-2.0 skills whose techniques it borrows, without copying their text or code |
| `3dscenes` | MIT | Written here; `ATTRIBUTION.md` credits the projects whose methods it re-expressed, without copying their text or code; fetched assets keep their own licences, listed in each scene's `credits.md` |

</details>

The Pretendard and JetBrains Mono fonts travel unmodified, each with its OFL licence file. The editions under
`variants/` keep the licence and font-licence files their products shipped inside each skill folder. The images in
`docs/assets/` were made for this page, and the fonts in them appear only as rendered pixels.
