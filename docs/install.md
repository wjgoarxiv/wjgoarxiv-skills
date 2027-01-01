<p align="right"><b>English</b> · <a href="install_ko-KR.md">한국어</a></p>

# Install, update and remove

Every install path for all seven coding agents, pi and oh-my-pi, and the Claude app. The short version is in the [README](../README.md#quick-start).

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
| LitPi | pi, oh-my-pi | `npx @litfamily/litpi@latest extensions` | `variants/litopencode/<id>/` into `~/.agents/skills/` |

Put your product's name where `litcodex` stands:

```bash
npx @litfamily/litcodex extensions install --all
npx @litfamily/litcodex extensions install --family figures
npx @litfamily/litcodex extensions install lit-pptx
npx @litfamily/litcodex extensions list
```

Pick one of the first three: all 17 skills, one family or one skill. The last line lists what is installed. In a
script, add `--yes` to skip the question. If the command prints its plan and stops without asking, your product is an
older version: update it, or add `--yes`. One `y` installed `lit-pptx` through each of the seven products in a
throwaway home folder on 2026-12-19. Add `--from <path to your wjgoarxiv-skills clone>` to install from your own clone
instead of the product's.
The seven Claude-only skills (`deck-director`, `ui-direction`, `design-critique`, `video`, `lit-strobe-reel`, `agentvfx`, `video-review`) are not among
the 17; on Claude Code they come with their family plugin. The seven `3d-*` skills are among them since the product
releases of 2026-12-23; if your product does not list them, update it first, or write `@latest` after its name
(`npx @litfamily/litcodex@latest extensions list`). LitPi takes no `--family`, and it leaves a same-name skill of your
own as it is. Updating and removing are under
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

## Pick one skill for one harness

Your agent decides which of the two ways in you take, and the drawing shows both.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/install-paths.en.dark.png">
    <img src="assets/diagrams/install-paths.en.light.png" width="900" alt="Flowchart: pick a skill, then Claude Code adds the marketplace and installs the family plugin, while on the six other harnesses your LitFamily product installs one skill with npx @litfamily/&lt;product&gt; extensions install &lt;id&gt; --yes; without a product, clone once and copy one folder by hand. Below, the product command for Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI and Hermes Agent and where each skill goes.">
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
  <img src="assets/app/app-desk.en.webp" width="900" alt="A rendered desk scene with a widescreen monitor. On its screen is an unedited capture of the Claude app: the chat asks lit-xlsx for a monthly budget workbook, the steps list shows the skill lit-xlsx loaded from wjgoarxiv-skills-app, and the panel on the right shows the finished budget sheet.">
</p>
<p align="center"><sub>The desk and monitor are a 3D render. The screen is a real Claude app capture from 2026-12-13, not
redrawn.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="assets/app/claude-app-lit-xlsx.jpg" alt="Claude app capture: a request for a monthly budget .xlsx with five items, budget, actual and difference columns, and formula totals. The steps show the skill lit-xlsx loaded from wjgoarxiv-skills-app, a build script, a recalculation and audit, and a render of the sheet; the right panel shows the workbook with the totals row."></td>
    <td width="50%"><img src="assets/app/claude-app-lit-schematic.jpg" alt="Claude app capture: a request for a cooling-water loop P&ID with one centrifugal pump, a heat exchanger, ISA tags and a flow control loop. The steps show the skill lit-schematic loaded from wjgoarxiv-skills-app and a sheet-size question answered A3; the right panel shows the drawn P&ID with a legend and title block."></td>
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
- **`wjgoarxiv-skills-app` leaves out `video`, `lit-strobe-reel`, `agentvfx`, `video-review` and `deck-director`.** The first three need Blender or the agentvfx
  npm engine, which the chat sandbox does not have, and `video-review` was written for Claude Code and has not been tried there. `deck-director` drives a browser on your computer. Films in the app come from `lit-typographic-motion`. A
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
    <td width="62%"><img src="assets/app/claude-duet-lit-xlsx-chat.jpg" alt="A Claude Duet chat: the request names lit-xlsx and asks for a monthly budget workbook with formulas; Duet starts a lit-xlsx task and returns 월_예산표.xlsx with live formulas and no errors"></td>
    <td width="38%"><img src="assets/app/claude-duet-lit-xlsx-workbook.jpg" alt="Preview of the 월_예산표.xlsx workbook from Duet: summary, income, fixed costs, variable costs and savings blocks with totals; blue cells are inputs"></td>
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

## Update and remove

With a LitFamily product, its own command updates and removes (put your product's name where `litcodex` stands):

```bash
npx @litfamily/litcodex extensions update --all
npx @litfamily/litcodex extensions remove lit-pptx
```

Each prints its plan and asks y/N before it changes anything.
`update` reinstalls each installed skill whose files changed; on LitOpenCode, LitGravity and LitPi leave out `--all`, since
LitOpenCode's `--all` stops on a skill that is not installed and LitPi's `update` has no such option. `remove` moves the copy into the harness's
`extension-backups/` and deletes nothing; on LitClaude it runs `claude plugin uninstall` for the family plugin. LitPi
deletes a copy you never changed and keeps a changed one in `~/.litpi/put-aside/`.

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
[Running the film skill outside LitClaude](skills.md#video-covers).
