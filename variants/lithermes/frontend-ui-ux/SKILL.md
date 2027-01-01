---
name: frontend-ui-ux
description: Build, fix, improve or overhaul a UI, with rendered review.
---

## #contract.activation

```yaml
schema_version: hermes_skill_contract/v1
host: Hermes Agent
identity: {skill_id: frontmatter.name, invocation: 'skill_view("frontend-ui-ux")'}
install_path: ${HERMES_HOME:-~/.hermes}/skills/frontend-ui-ux
surfaces:
  skill_index: frontend-ui-ux in <available_skills>
  command: /frontend-ui-ux
  measured_probe: ${HERMES_SKILL_DIR}/scripts/probe.mjs
  visual_followup: visual-qa (separate skill folder)
```

Self-contained: probe, kit, fonts, schemas and references sit in `${HERMES_SKILL_DIR}`; no plugin needed.

```json
{"schema_version":"hermes_skill_contract/v1","skill_id":"frontend-ui-ux"}
```

## #contract.inputs

- Build only on request; plan/review are read-only. See `references/complete-contract.md` for scope and trust rules.

## #contract.mode_matrix

| Mode | Trigger | Contract |
|---|---|---|
| Build | Asked to implement | Build on the real stack. |
| Plan/review | Critique or review | Read only. |
| Direction | Choice open | Ask one key question. |
| Verification | A page can be served | Run the installed probe. |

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

- For the first three, run `scripts/probe.mjs` before the first edit, then again with `--baseline <evidence>/before/report.json`. Findings
  that were already there are listed as known and do not block; a new one, or a control that went missing, does.
- Only a `new` surface outside an existing product, or an `overhaul` without a brand, asks for a house style and uses a design lock.
- `scripts/find-library.mjs` searches 425 checked web libraries offline; 40 have a tested recipe in `recipes/`. `scripts/add-library.mjs add` is the one
  command here that reaches the network: run it only when the request covers a new dependency, otherwise ask first.

### Steps

1. Read `references/README.md`, `references/operating-lanes.md`, and `references/production.md`.
2. Preserve design and behavior; check access and responsiveness.
3. Use Design Contract `litfamily.design-contract/v1beta2`; valid `litfamily.design-contract/v1beta1` is evidence-eligible. `litfamily.evidence-manifest/v1beta1` is a separate schema.
4. Resolve material choices and inspect states; source is not rendered evidence.
5. For `new`, or an `overhaul` without a brand, ask the look first (Hermes clarify), recommended first; skip if named or "you choose". Non-interactive takes it and says so. For `build`, lock the look; probe enforces DS-001/002/003/006/008. Select `build`, `polish`, `audit`, or `harden` per `references/complete-contract.md` and its craft/slop rules. For a served page, set `UI_URL` and `UIUX_EVIDENCE_DIR` in `terminal` and run:

   `node "${HERMES_SKILL_DIR}/scripts/probe.mjs" --url "$UI_URL" --out "$UIUX_EVIDENCE_DIR" --static "$PWD"`

   Inspect its report and screenshots; report HIGH findings (with `--baseline`, new ones) or exit 2 BLOCKED.

Route conceptual diagrams to `lit-diagram-drawer`.

## #contract.outputs

```json
{"schema_version":"hermes_skill_contract/v1","skill_id":"frontend-ui-ux","response":{"summary":"requested UI or review","material_gaps":[]}}
```

Return the requested result and material gaps; keep routine evidence labels out of reader-facing UI.

## #contract.output_channels

```yaml
artifact_genre: client_deliverable
limitations_channel: reply
```

## #contract.evidence

- The probe verifies web UI; the `visual-qa` skill (if installed) judges afterward. Dials: variance, motion, density.

## #contract.hard_stops

- Follow the authorization and preservation stops in `references/complete-contract.md`.
- After editing this folder, run `node ${HERMES_SKILL_DIR}/scripts/verify-corpus.mjs` and check an isolated install.

## #contract.anti_patterns

- Follow the anti-pattern table in `references/complete-contract.md`.

## Read map

Read `references/complete-contract.md` and its router; `references/taste-direction.md` is optional, `default-editorial-pixel.json` the fallback.
