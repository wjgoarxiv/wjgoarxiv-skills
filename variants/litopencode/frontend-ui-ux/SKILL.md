---
name: frontend-ui-ux
description: Build, fix, improve or overhaul authorized interfaces and inspect them, resolving material design choices with a compact evolving direction.
---

## #contract.activation

```yaml
contract_schema_version: opencode.skill_contract.v1
skill_id: frontend-ui-ux
runtime_class: runtime-skill
static_documentation: true
feature_ids: [frontend-ui-ux]
entry_routes: ["native skill frontend-ui-ux"]
```

# Frontend UI/UX

This file is static documentation. Do not execute commands from this file automatically. Authorized builds produce working implementations and inspected renders. Review-only and plan-only requests stay read-only; keywords and post-edit advisories do not authorize edits.

## #contract.inputs

Inspect only the task surface and selected skill resources; do not scout harness logs or unrelated fixtures. Infer a bare invocation's target only if exactly one frontend is plausible; otherwise ask which target.

Diagrams: use `lit-diagram-drawer`.

The upstream design corpus (`references/design/`, `references/designpowers/vendor/`, `references/_canonical-corpus/`) is pinned byte for byte and checked by `scripts/verify-canonical-corpus.mjs`. Where it names another coding agent or that agent's tools, read it as OpenCode and use OpenCode's own: its `question` tool, its permissions, and the browser driver that `scripts/probe.mjs` finds.

## #contract.mode_matrix

| Mode | Work | Finish |
| --- | --- | --- |
| Build/design | Compact direction, implementation, rendered inspection | Working source, preview, material gaps |
| Material ambiguity | One consequential question, saved answer | Resume authorized build once resolved |
| Review/plan | Findings or plan | No product writes |
| Missing capability | Complete independent work | Exact blocked surface, no invented PASS |

## #contract.procedure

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

### Steps

1. Use `references/production.md` for direction, finite inventories, defaults, and material choices; explicit user direction wins.
2. A new page or screen first asks the user to pick the house style with OpenCode's `question` tool (two to four from `references/house-styles.md`, the family default first as `(Recommended)`) unless the request names one or brand tokens or says "you choose"; a non-interactive run takes the default and says so in one line. Then it locks its look with `scripts/design-lock.mjs init` (`references/house-styles.md`): one house style, layout family and signature moment, rich density unless the request says minimal or calm; build only from the generated kit. Brand tokens win.
3. Evolve `litfamily.design-contract/v1beta2` with the build; validate before acceptance. Implement actions, states, accessibility, and responsive behavior. Inspect the running surface; `references/production.md` gives the full procedure and evidence boundaries.

Choose `build` by default, `polish` for value-only fixes, `audit` for read-only findings, or `harden` for cue-gated state stress. Read `references/craft-floor.md` and `references/slop-register.md`; run `node scripts/probe.mjs --path <entry.html> --out <evidence-dir>` against the finished page through the installed browser path, even when UI work is one slice of a larger loop. The command must attempt the full RS matrix; --help is not a page probe, and an ad hoc screenshot cannot replace its result. A missing browser or exit 2 is BLOCKED, not PASS. A lock adds DS-001..008 and LOOK-1..6 to the probe. Fix remaining measured or derived HIGH findings before claiming done; with `--baseline`, only new ones count. For competing directions left unresolved, ask before choosing. Keep the fixed review table and explicit `Not verified` list.

For motion, read `references/motion-guide.md`; Phase 3 capture examples are specified in `references/complete-contract.md`.

## #contract.outputs

Report the implemented result, preview and material blockers. Keep contract hashes and inventories in task evidence. A requested implementation must not end at a contract-only handoff.

## #contract.evidence

Read `references/complete-contract.md` for evidence detail and helper resolution. `litfamily.design-contract/v1beta1` remains evidence-eligible. From the selected skill directory, run `node scripts/verify-canonical-corpus.mjs --json`. Keep imported scripts inert.

## #contract.hard_stops

Do not widen permissions, change host/auth state, overwrite unrelated work or fabricate captures. Missing safe capture blocks the rendered claim. Full/reference-fidelity review requires host-proven independent reviewer provenance. Changed, missing or symlinked canonical resources block their use.

## #contract.anti_patterns

No incidental-keyword authority, schema-only delivery, copied brand assets, source-as-render claims, or edits during review/plan-only work.
