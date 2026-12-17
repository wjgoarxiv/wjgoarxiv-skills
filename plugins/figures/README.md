# figures: Diagrams, schematics and plots

A family of [wjgoarxiv-skills](https://github.com/wjgoarxiv/wjgoarxiv-skills). Draws what a reader understands faster as a picture: conceptual diagrams, physical schematics of real equipment, and publication plots of measured data. Each skill verifies its own output and inspects the rendered image.

| Skill | Makes |
| --- | --- |
| `lit-diagram-drawer` | Architecture, workflow, timeline and data-model diagrams (SVG, PNG) |
| `lit-schematic` | P&IDs, PFDs, apparatus figures and isometric cutaways |
| `lit-scientific-visualization` | Line, scatter, bar and heat-map plots of measured data (PNG, PDF, SVG) |
| `lit-humanizer` | Reads drafted labels and captions for machine-written texture |

## Install

In Claude Code:

```text
claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills
claude plugin install figures@wjgoarxiv-skills
```

In the Claude app, add the marketplace `wjgoarxiv/wjgoarxiv-skills` under Customize, then Plugins, and install `figures`, or install `wjgoarxiv-skills-app` for every family at once. Editions for Codex, OpenCode, Grok, Hermes, Antigravity and Muse are described in the repository README.

## Source and support

Source and documentation: https://github.com/wjgoarxiv/wjgoarxiv-skills. Report a problem at https://github.com/wjgoarxiv/wjgoarxiv-skills/issues.

Licence: MIT; see `LICENSE` and the notices beside the files they cover.
