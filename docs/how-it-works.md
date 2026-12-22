<p align="right"><b>English</b> · <a href="how-it-works_ko-KR.md">한국어</a></p>

# How it works

Where the skills came from and how one repository serves seven agents. You do not need this to use a skill. Back to the [README](../README.md).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/big-picture.en.dark.png">
    <img src="assets/diagrams/big-picture.en.light.png" width="900" alt="Seven LitFamily products, each keeping its core and its stubs (ten in every product), point into the wjgoarxiv-skills repository: LitClaude to six family plugins, the six others to their own edition folder under variants.">
  </picture>
</p>

Every LitFamily product kept its core, plus ten stubs: one for each of the nine skills that moved out and one for
`lit-xlsx`, which was written here. Every stub points to one place in this repository. LitClaude's stubs point to the
six family plugins; the six other products' stubs point to their own edition under `variants/<product>/<id>/`, one
self-contained folder per skill. The seven `3dscenes` skills were written here later and have no stubs yet, so the
products and the two drawings on this page do not show them.

## Why the skills moved here

These skills grew into the heaviest part of every LitFamily product: a deck builder with its own office runtime, a
document studio, three kinds of figure, an interface kit and a film engine. Most people did not need all of that on
every install, so the core stayed light and complete on its own, and these skills moved here unchanged. Install one
beside your LitFamily product for the full LitFamily experience: the same-name stub finds it by name and hands it the
work.

The repository is public at https://github.com/wjgoarxiv/wjgoarxiv-skills.

## Family plugins and their sources

The family plugins hold LitClaude's copies, which were written for Claude Code and moved unchanged. Skills written
here, and edits made after the move, are listed under [Edited after the move](edited-files.md#edited-after-the-move).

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

## Editions under `variants/`

Before the move, the six other products each shipped their own edition of the same nine skills, written for their own
harness. It is easiest to picture the repository as a tank and each harness as a branch off one header: Claude Code
draws the whole family, and every other branch draws one folder from its own edition.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="assets/schematic/editions-manifold.en.dark.png">
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/schematic/editions-manifold.en.png">
    <source media="(prefers-color-scheme: dark)" srcset="assets/schematic/editions-manifold-loop.en.dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="assets/schematic/editions-manifold-loop.en.webp">
    <img src="assets/schematic/editions-manifold-loop.en.webp" width="900" alt="Isometric cutaway of a manifold: a tank labelled wjgoarxiv-skills repo, holding six family layers, feeds a vertical header with seven valved branches. The large red top branch is Claude Code (whole family plugin). The six smaller branches are Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI and Hermes Agent, each fed from its variants folder.">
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
