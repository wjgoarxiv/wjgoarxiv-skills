---
name: frontend-ui-ux
description: "Build, fix, improve or overhaul frontend interfaces from a compact direction; resolve material ambiguity, then inspect authorized implementation."
---

## #contract.activation

```yaml
contract_schema_version: 1
artifact_kind: codex_skill_entrypoint
skill_name: frontend-ui-ux
host: Codex CLI
reader_projection: shared_rule
selection_surface: "$frontend-ui-ux in the Codex skill picker"
automatic_route: false
registration_surface: ${CODEX_HOME:-$HOME/.codex}/skills/frontend-ui-ux/SKILL.md
```

On activation, emit exactly one first-line probe: `🔥 **LIT IGNITED · frontend-ui-ux** 🔥`.

Do not write because the user only mentioned a keyword or left the target ambiguous. Review-only and plan-only work is read-only. Clarify material intent; keep authorized implementation scoped.

## #contract.inputs

Outcome, constraints, and authorization define scope. See `references/complete-contract.md` for inputs and safeguards.

## #contract.mode_matrix

| Mode | Use when | Required result |
| --- | --- | --- |
| build | Default authorized interface work | Working source, probe, and review handoff. |
| polish | Styling values on an existing UI | Probe before/after; no restructure. |
| audit | Same-surface pivot after work in this session | Read-only findings; no fix. Cold review goes to `visual-qa`. |
| harden | Cue-gated stress of an existing UI | Repair observed breaks, at most three rounds. |

## #contract.procedure

Follow `references/complete-contract.md`, `references/production-interview.md`, `references/motion-guide.md`, and `references/probe-and-review.md`; default direction is `references/default-editorial-pixel.json`. Always load `references/craft-floor.md` and `references/slop-register.md` once selected. Use `litfamily.design-contract/v1beta2` with `schemas/design-contract.v1beta2.json`. Lead with the user's primary information and actions; implement the interactions needed for the user's task. Inspect real 390/1440 renders, navigation, links, and visible controls. Source/tests are not visual proof; `visual-qa` owns verdicts.

### Scope first

Take one scope and name it in one line before the first edit. `references/scopes-and-libraries.md` has the full rules; read it
for every request that changes an existing page, and it wins where another file here says otherwise.

| Scope | The request | What may change |
| --- | --- | --- |
| `fix` | One defect or small change | The defect only; no library, no restyle |
| `improve` | Better, same look ("다듬어줘", "개선해줘") | The three to five worst problems |
| `overhaul` | A new look for the same product | Everything visual; every route, text, control and number stays |
| `new` | Nothing exists for it yet | The new surface |

- For the first three, run `scripts/probe.mjs` before the first edit, then again with `--baseline <evidence>/before/probe.json`. Findings
  that were already there are listed as known and do not block; a new one, or a control that went missing, does.
- Only a `new` surface outside an existing product, or an `overhaul` without a brand, asks for a house style and uses a design lock.
- `scripts/find-library.mjs` searches 425 checked web libraries offline; 40 have a tested recipe in `recipes/`. `scripts/add-library.mjs add` is the one
  command here that reaches the network: run it only when the request covers a new dependency, otherwise ask first.

### Choose the design first

For a new page or screen the user has the right to choose the look. Before `design-lock.mjs` runs or markup is written, follow `references/design-choice.md`: style, family and density, recommended first, by `request_user_input` or a numbered list.

Then a new page or screen starts from a design lock: run `scripts/design-lock.mjs init` and follow `references/house-styles.md` (five house styles, the `kit/`, one signature moment). Density is rich unless the user asks for minimal or calm. The probe adds DS-001..008 beside `design.lock.json` and prints a LOOK rubric; judge the screenshots by eye.

Mode words apply only after picker selection or a bounded lit workflow delegation. `scripts/route-mode.mjs` checks English/Korean UI objects and excludes video, slides, prose, and server work; text alone never activates this skill. Use build by default, polish for value-only edits, audit only after same-surface session work, and harden for stress cues. 다듬어 about a whole screen is an `improve`, not a polish.

## #contract.outputs

Report result, preview and material gap. Keep full evidence in the work area.

## #contract.evidence

Load `references/complete-contract.md` and `references/canonical-library.md` for detail. Imported scripts stay inert. The exact host-selected SKILL.md path anchors every validator/resource lookup; never hardcode a cache path. Derive the validator path from that file:

```bash
FRONTEND_UIUX_SKILL_FILE="<absolute path of the SKILL.md selected for this turn>"
FRONTEND_UIUX_SKILL_ROOT="$(cd "$(dirname "$FRONTEND_UIUX_SKILL_FILE")" && pwd -P)"
node "$FRONTEND_UIUX_SKILL_ROOT/scripts/validate-design-contract.mjs" --input design-contract.json
```

See `references/evidence-review.md` for evidence-root and host-review limits.

## #contract.hard_stops

Never change host config/auth, widen authority, fabricate evidence, or overwrite work. Missing renderer means `BLOCKED`.

## #contract.anti_patterns

Avoid keyword-only authorization, schema-only stops, and source-as-render proof.
