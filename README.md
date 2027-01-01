<p align="right"><b>English</b> · <a href="README_ko-KR.md">한국어</a></p>

<p align="center">
  <a href="docs/assets/cover/cover-dark.mp4">
    <picture>
      <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/assets/cover/poster-dark.webp">
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/cover/poster-light.webp">
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/cover/cover-dark.webp">
      <source media="(prefers-color-scheme: light)" srcset="docs/assets/cover/cover-light.webp">
      <img src="docs/assets/cover/cover-dark.webp" width="960" alt="A shelf of 24 skills in seven families (decks, documents, figures, design, video covers, sheets, 3dscenes) sends one skill at a time along a wire to one of seven coding agents: Claude Code, Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity and Hermes Agent. Seven dashed skills are Claude Code only.">
    </picture>
  </a>
</p>

<p align="center">
  <b>Ask your coding agent for a file. Get the file, already checked.</b><br>
  Slides, reports, workbooks, figures, interfaces, films and 3D scenes, for seven coding agents and the Claude app.<br>
  <sub><a href="#quick-start">Quick start</a> · <a href="#what-you-can-make">What you can make</a> · <a href="#claude-app">Claude app</a> · <a href="#other-coding-agents">Other agents</a> · <a href="CHANGELOG.md">What changed</a></sub>
</p>

# LitFamily Extensions

A coding agent can write a slide deck or draw a pipe diagram on its own, but the result often needs fixing by hand.
Each skill here teaches it one kind of file: how to make it, and what to check before handing it over. There are 24
skills in seven families, and you install only the ones you need.

LitFamily is my set of add-ons for coding agents. These skills go with it, and they work without it too.

## New: from a drawing to a 3D model

The new `3dscenes` family makes 3D scenes, renders and three.js pages. One of its skills, `3d-plant`, reads a P&ID or a
lab apparatus drawing and builds the equipment on it in 3D.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/examples/view-cell-1-drawing.webp" alt="P&ID of a gas hydrate rig in black line work, every part drawn as its real shape in front view: methane cylinder GC-101, syringe pump P-102, view cell R-101 inside water bath WB-101, chiller CH-101 on two rubber hoses, gas chromatograph AT-101 and data acquisition PK-101, with a legend and a title block."></td>
    <td width="50%"><img src="docs/assets/examples/view-cell-2-model.webp" alt="Isometric line drawing of the same rig with a tag on every item: the cylinder, a bench with the syringe pump, the gas chromatograph and the water bath, the chiller on the floor, and a parts table."></td>
  </tr>
  <tr>
    <td><sub><b>1. The P&ID.</b> Drawn by <code>lit-schematic</code>, part shapes projected from the 3D model</sub></td>
    <td><sub><b>2. The isometric.</b> Drawn from the same 3D model</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/examples/view-cell-3-render.webp" alt="Rendered picture of the same rig in a lab: a red gas cylinder, a bench with the syringe pump and gas chromatograph, the steel view cell standing in a clear water bath, and a chiller joined to the bath by two black rubber hoses."></td>
  </tr>
  <tr>
    <td colspan="2"><sub><b>3. The render.</b> Made in Blender from the same model</sub></td>
  </tr>
</table>

You get a STEP file that opens in NX, Creo, SolidWorks and FreeCAD, a list of every size the skill had to assume, and
the renders. A check compares the model with the drawing and fails if a line, valve or tag is missing. The rig above is
an invented example, and all three pictures are computer-made. Each part on the P&ID is the front
projection of the model, in plain line work; ask for symbols and you get the same sheet with ISA symbols. The files are in
[`hydrate-gc`](plugins/3dscenes/skills/3d-plant/examples/hydrate-gc/).

**See all nine:** [drawings and their 3D models](docs/drawings.md), from a dosing skid to a distillation column.

> [!IMPORTANT]
> A model from `3d-plant` shows what is on the drawing. It is not a hydraulic, stress or code-compliance design, so do
> not build from it.

## What you can make

| Family | Ask for | Skills | You get |
| --- | --- | --- | --- |
| [`decks`](docs/skills.md#decks) | A presentation, or a talk built on your own figures | `lit-pptx`, `deck-director`\* | `.pptx` with charts you can edit; from `deck-director` an editable `.pptx` and a PDF |
| [`documents`](docs/skills.md#documents) | A report, memo or manuscript | `lit-docx` | `.docx`, PDF or Markdown |
| [`sheets`](docs/skills.md#sheets) | A budget, model or dashboard | `lit-xlsx` | `.xlsx` with live formulas |
| [`figures`](docs/skills.md#figures) | A plot, a diagram, a P&ID or a cutaway | `lit-scientific-visualization`, `lit-diagram-drawer`, `lit-schematic` | SVG, PDF and PNG |
| [`design`](docs/skills.md#design) | A web page or app screen, new or existing, or a check of one | `ui-direction`\*, `frontend-ui-ux`, `visual-qa`, `design-critique`\* | A working page, screenshots, a verdict |
| [`video-covers`](docs/skills.md#video-covers) | A short film, a README cover, a music clip | `lit-typographic-motion`, `readme-studio`, `video`\*, `lit-strobe-reel`\*, `agentvfx`\*, `video-review`\* | MP4, WebP, a README |
| [`3dscenes`](docs/skills.md#3dscenes) | A 3D scene, a render, a drawing in 3D | `3d-director`, `3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review`, `3d-plant` | `.blend`, STEP, stills, clips, three.js pages |

<sub>\* Claude only. `ui-direction` and `design-critique` run in Claude Code and the Claude app, the other five in Claude
Code. The remaining 17 skills have an edition for every agent.</sub>

<table>
  <tr>
    <td width="50%"><img src="docs/assets/examples/fat-skid.en.png" alt="Isometric cutaway of a skid-mounted pump and heat exchanger under factory acceptance test, with labels in side columns."></td>
    <td width="50%"><img src="docs/assets/app/claude-app-lit-xlsx.jpg" alt="Claude app capture: a request for a monthly budget workbook, and the finished sheet with formula totals in the right panel."></td>
  </tr>
  <tr>
    <td><sub>An equipment cutaway from <code>lit-schematic</code></sub></td>
    <td><sub>A budget workbook from <code>lit-xlsx</code>, in the Claude app</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/examples/bakery.webp" alt="Rendered street corner seen from above: a small bakery with a red and white awning, a bicycle, a bench and potted trees."></td>
    <td><img src="docs/assets/examples/co2-skid.webp" alt="Rendered two-stage CO2 compression skid in a plant hall: two vertical drums, compressors with teal motors, two shell-and-tube coolers and piping."></td>
  </tr>
  <tr>
    <td><sub>A street scene from <code>3dscenes</code>, with CC0 models and textures from Poly Haven</sub></td>
    <td><sub>A CO2 compression skid from <code>3d-plant</code>, built from its P&ID</sub></td>
  </tr>
</table>

More requests and their results, and how each family checks its work: [What each skill makes](docs/skills.md).

<details>
<summary>Skill map: which skill hands its output to which</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/skill-map.en.dark.png">
    <img src="docs/assets/diagrams/skill-map.en.light.png" width="900" alt="Map of 24 skills in seven families. Charts and diagrams go from the figures skills to lit-docx, lit-pptx and deck-director, a direction goes from ui-direction to frontend-ui-ux and on to visual-qa and design-critique, a P&ID goes from lit-schematic to 3d-plant, and in 3dscenes work runs from 3d-director to 3d-build to 3d-lookdev to 3d-review.">
  </picture>
</p>

</details>

## Quick start

For Claude Code, in a terminal. For Codex CLI, OpenCode and the rest, go to [Other coding agents](#other-coding-agents).
Two lines install all seven families:

```bash
claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills
claude plugin install wjgoarxiv-skills-code@wjgoarxiv-skills
```

Then ask in your own words:

> Make a five-slide deck from notes.md

The skill answers as `decks:lit-pptx`, or `<family>:<id>` for the others.

<details>
<summary>Install only some families</summary>

Keep the lines you want:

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

</details>

If you already keep a skill with one of these names in `~/.claude/skills/`, move it aside first: see
[Quick start in the install guide](docs/install.md#quick-start). To update, run `claude plugin marketplace update` and
then `claude plugin update <family>@wjgoarxiv-skills`.

### Claude app

For claude.ai and the desktop app. No terminal needed:

1. Open Customize, Plugins, Add, Add marketplace, and enter `https://github.com/wjgoarxiv/wjgoarxiv-skills`.
2. Install `wjgoarxiv-skills-app`. It is one plugin with twelve skills inside.
3. Start a new chat and ask for a file by its type, for example "a budget as .xlsx".

The 3D skills, `deck-director` and the four Claude Code video skills are left out, because the app cannot run them or
they have not been tried there. If you cannot add a marketplace, upload
[`wjgoarxiv-skills-app.zip`](https://github.com/wjgoarxiv/wjgoarxiv-skills/releases/latest/download/wjgoarxiv-skills-app.zip)
instead. Captures and notes: [Claude app in the install guide](docs/install.md#claude-app).

### Other coding agents

17 of the skills, the seven 3D ones included, also run in other agents. Run the line for yours in a terminal:

| Agent | Product | Install one skill |
| --- | --- | --- |
| Codex CLI | LitCodex | `npx @litfamily/litcodex@latest extensions install lit-pptx` |
| OpenCode | LitOpenCode | `npx @litfamily/litopencode@latest extensions install lit-pptx` |
| Grok Build | LitGrok | `npx @litfamily/litgrok@latest extensions install lit-pptx` |
| Muse Code | LitMuse | `npx @litfamily/litmuse@latest extensions install lit-pptx` |
| Antigravity CLI | LitGravity | `npx @litfamily/litgravity@latest extensions install lit-pptx` |
| Hermes Agent | LitHermes | `npx @litfamily/lithermes@latest extensions install lit-pptx` |
| pi, oh-my-pi | LitPi | `npx @litfamily/litpi@latest extensions install lit-pptx` |

It shows its plan and asks y/N first. For all 17 skills, write `--all` in place of `lit-pptx`. For the names, run
`extensions list`. More on [each product's command](docs/install.md#already-using-a-litfamily-product).

- **Without a LitFamily product:** clone this repository and copy one folder. See
  [the lines for each agent](docs/install.md#per-harness-notes).
- **These editions can be older than the Claude Code ones.** Their `frontend-ui-ux` does not have the work on existing
  pages and the web library catalogue of `design` 0.3.8 yet.

## Good to know

- **Some skills need other programs.** 3D renders need Blender 5.1 or later and ffmpeg, and `lit-xlsx` needs
  LibreOffice. `deck-director` needs Node.js and Google Chrome or Chromium. Other runtimes are downloaded the first time a skill needs them.
- **Fonts in a PowerPoint file.** Decks carry their Pretendard fonts inside the file, checked in PowerPoint for Mac and
  for Windows. On a Windows computer without the font, save slides as a PDF: a slide saved as a PNG gets another font. Before `decks` 0.3.1 the fonts could be replaced on a computer without them, so make an older deck
  again. The `lit-pptx` editions for the other six agents do not have this fix yet.
- **Some films flash.** `lit-strobe-reel` makes strobe effects and runs no flash check. Do not use it where viewers may
  be sensitive to flashing light; `lit-typographic-motion` checks its films.
- **3D assets keep their own licences.** Each scene lists them in `credits.md`. The default setting assumes
  non-commercial use, so check that file before you sell anything made with them.

## Documentation

| Page | What is in it |
| --- | --- |
| [What each skill makes](docs/skills.md) | Every family, its checks, and example requests with results |
| [Drawings and 3D models](docs/drawings.md) | Nine P&IDs and apparatus drawings, each beside its model |
| [Install, update and remove](docs/install.md) | All seven agents, the Claude app, troubleshooting |
| [How it works](docs/how-it-works.md) | Where the skills came from and how the editions are built |
| [Changelog](CHANGELOG.md) | What changed, by date and version |
| [Reference](docs/reference.md) | Repository layout, rules and checks, for maintainers |
| [Edited after the move](docs/edited-files.md) | Every moved file that was changed here, for maintainers |

## Licences

The root `LICENSE` (MIT) covers the repository's own files: its scripts, tests and docs. Each family plugin carries
the licence its files came under, in `plugins/<family>/LICENSE`, and declares it in its `plugin.json`. Every plugin is MIT; `design` adds Apache-2.0 and
`video-covers` adds OFL-1.1 and Apache-2.0.

<details>
<summary>Each plugin's licence and where it comes from</summary>

| Plugin | Declared licence | Where it comes from |
| --- | --- | --- |
| `decks` | MIT | LitClaude's own files; `deck-director` is written here |
| `documents` | MIT | LitClaude's own files |
| `figures` | MIT | LitClaude's own files; the copies under `vendor/` keep their own provenance and licence files |
| `design` | MIT AND Apache-2.0 | frontend-ui-ux's `LICENSE` (MIT) and `THIRD-PARTY-NOTICE.txt` cover its design data, and its `references/_canonical-corpus/legal/` holds the Apache-2.0 licence of the reference corpus |
| `video-covers` | MIT AND OFL-1.1 AND Apache-2.0 | LitClaude's own files, the Pretendard fonts under their OFL licence, and `skills/agentvfx/` under Apache-2.0 (its `LICENSE` and `NOTICE` sit beside it); techniques re-expressed from Cinetic v3 (MIT) are credited in `skills/video-review/NOTICE` and `skills/lit-typographic-motion/NOTICE-methods` |
| `sheets` | MIT | Written here; `skills/lit-xlsx/NOTICE` credits the Apache-2.0 skills whose techniques it borrows, without copying their text or code |
| `3dscenes` | MIT | Written here; `ATTRIBUTION.md` credits the projects whose methods it re-expressed, without copying their text or code; fetched assets keep their own licences, listed in each scene's `credits.md` |

</details>

The Pretendard and JetBrains Mono fonts travel unmodified, each with its OFL licence file. The editions under
`variants/` keep the licence and font-licence files their products shipped inside each skill folder. The images in
`docs/assets/` were made for these pages, and the fonts in them appear only as rendered pixels.
