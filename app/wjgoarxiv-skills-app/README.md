# wjgoarxiv-skills

Skills that turn a plain request into a finished file you can open: a PowerPoint deck, a Word report, an Excel
workbook, a diagram, an engineering schematic, a plot of measured data, a web page, a short film or a README cover.
Each skill builds the file with its own scripts, checks it, and looks at a rendered picture of it before handing it
over.

## What it makes

| Ask for | Skill |
| --- | --- |
| Slides as a `.pptx` file, from notes or sources | `lit-pptx` |
| A report, proposal or manuscript as a `.docx` file | `lit-docx` |
| A spreadsheet, budget or financial model as an `.xlsx` file with live formulas | `lit-xlsx` |
| An architecture, workflow or timeline diagram (SVG and PNG) | `lit-diagram-drawer` |
| A P&ID, process flow diagram, apparatus figure or isometric cutaway | `lit-schematic` |
| A publication-quality plot of measured or computed data | `lit-scientific-visualization` |
| A landing page, dashboard or app screen in working HTML | `frontend-ui-ux` |
| A design direction before a page is built, or a verdict on one that exists | `ui-direction`, `design-critique` |
| A screenshot check of a built page at several screen sizes | `visual-qa` |
| A short kinetic-type or motion film, or a silent README cover loop | `lit-typographic-motion` |
| A README with an inspected cover image | `readme-studio` |

`lit-humanizer` and `browser-drive` support the others: one reads a draft for machine-written texture, the other
drives a local browser to render and check a page.

## Install

In the Claude app, open Customize, then Plugins, and install `wjgoarxiv-skills-app` from the directory, or add the
marketplace `wjgoarxiv/wjgoarxiv-skills` and install it from there. In Claude Code:

```text
/plugin install wjgoarxiv-skills-app --marketplace wjgoarxiv/wjgoarxiv-skills
```

## How to ask

Name the file type or the skill in the request, for example "make a 6-slide .pptx about our Q3 results" or "use
lit-xlsx to build a monthly budget". The Claude app has its own tools for slides, Word files and pages, so a request
that names neither may go to those instead.

## Data and network

The skills run in your session's sandbox or on your computer. They collect no personal data, keep no account, send
nothing to the maintainer, and have no analytics.

Some skills download what they need the first time they run, from pinned versions and with hashes checked where the
source publishes them:

- `registry.npmjs.org`: Node packages from a committed lockfile, installed with `npm ci --ignore-scripts`.
- `pypi.org` and `files.pythonhosted.org`: Python packages at pinned versions, as prebuilt wheels only, into a
  private virtual environment. The film skill's audio packages are also checked with `--require-hashes`.
- `cdn.jsdelivr.net`, `raw.githubusercontent.com` and `www.apache.org`: open-licence fonts and their licence texts
  for films, each checked against a SHA-256 hash.
- `huggingface.co`: optional speech-alignment models for word timing in films, pinned by commit, only when you ask
  for timed words.
- `api.github.com`, `raw.githubusercontent.com` and the page you name: when you ask a film to use images from a
  product page or a GitHub repository, it fetches that page and up to 8 images from it, within fixed size limits.

The film skill also installs three hooks. They run a local Node script that checks a film turn is finished before
the turn ends. The script reads the current session's transcript on your computer, writes its notes under
`.litclaude/` in your project, and sends nothing anywhere.

## Support and source

Source, documentation and installation for other tools: https://github.com/wjgoarxiv/wjgoarxiv-skills. Report a
problem at https://github.com/wjgoarxiv/wjgoarxiv-skills/issues.

The skills are under the MIT licence. Some bundled files carry Apache-2.0 or SIL Open Font License 1.1 terms; see
`LICENSE` and the notices beside those files.
