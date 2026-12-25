---
name: design-critique
description: "A blind design critic for a rendered page, cover or film still: a fresh reader with no build context looks at the screenshots beside the direction contract, returns at most five notes with evidence and a verdict (recapture, rebuild, fix, ship), and in later rounds compares the new render with the previous one without knowing which is which. Use after a page or still exists and the question is whether it is good, not whether it is broken: 'critique this design', 'is this actually good', 'why does it look generic'; 디자인 비평해줘, 왜 밋밋한지 봐줘, 미감 평가. Not for breakage at viewport sizes (visual-qa), for building (frontend-ui-ux) or for setting the direction (ui-direction)."
---

# Design critique

The probes in this pack find breakage. This skill asks the other question: does the render do what
its direction said, and would a designer keep it. The critic advises. The person decides.

## Why it is blind

The context that built a page cannot judge it: it reads its own intentions into the pixels. The
critic is therefore a fresh subagent that receives a packet and nothing else.

**The packet**

- Screenshots: 1440 and 390 first viewport, and one full-page capture. For a film, the named frames.
- The direction contract (`<project>/.design/direction.md`), when one exists.
- `references/rubric.md`.
- From round 2: the previous round's screenshots, shown as A and B in an order the orchestrator
  chooses and records. The critic is not told which is new.
- Reference images the person keeps locally, when they offered them.

It does not receive the source, the build log, the probe report or the builder's notes.

For text set over a photograph or a render, the orchestrator measures before the critic looks, and
puts the numbers in the packet:

```bash
node "$DESIGN_CRITIQUE_ROOT/scripts/sample-contrast.mjs" <screenshot.png> --box <x,y,w,h> --ink <#rrggbb>
```

It reads the pixels under the text and exits 1 when the worst tenth of the ground falls below 4.5.
Pass `--floor 3` for display type of 24 px and larger.

When no subagent can be started, run the critique in the current context and put this line first in
the result: `DEGRADED: same-context critique; treat every note as a suggestion.`

## A round

1. **Check the evidence.** Blank, cropped, loading-state or wrong-size screenshots give the verdict
   `recapture` and nothing else. A critique of bad evidence is worthless.
2. **Read the contract, then look.** For each rubric dimension, answer its question from what is
   visible. Describe before judging.
3. **Write at most five notes**, worst first. Each note carries three pieces of evidence:
   - `contract`: the block or field it concerns, or "no contract: <dimension>".
   - `runtime`: where it is visible (which screenshot, which region).
   - `correction`: the concrete change, small enough to do in one edit.
   A note that cannot name all three is dropped.
4. **Refute your own notes.** For each one, argue that the page is right as it is. Keep the note only
   when that argument fails. List the dropped ones under `rejected` with the reason.
5. **Verdict.**
   - `rebuild`: the first viewport does not carry the thesis; fixing details will not help.
   - `fix`: the direction holds; the notes are the work.
   - `ship`: nothing left that a reader would notice. No open notes.
6. **From round 2, compare first.** Before reading anything else, say which of A and B is the better
   page, or that they are the same. Then do steps 1 to 5 on the new one.

Write the round as JSON and run it through the scorer:

```bash
DESIGN_CRITIQUE_ROOT="<directory containing this SKILL.md>"
node "$DESIGN_CRITIQUE_ROOT/scripts/score.mjs" <project>/.design/critique/round-<n>.json
```

```json
{ "round": 2, "verdict": "fix",
  "pair": { "order": ["a", "b"], "previous": "a", "better": "b" },
  "notes": [{ "id": 1, "text": "…", "evidence": { "contract": "FIRST VIEWPORT", "runtime": "1440 still, top third", "correction": "…" } }],
  "rejected": ["considered: heading weight too heavy; kept, it matches FORM"] }
```

The orchestrator fills `pair.previous`; the critic fills `pair.better`.

## What the scorer decides

- A round after the first is **accepted** only when the blind pair preferred the new render. When it
  did not, the previous render stands and the loop stops: the change made the page no better.
- Two rounds at most. Open notes after that go to the person.
- `ship` ends the loop and starts the subtraction pass.

## A slide deck

A deck is too long for five notes, so it is judged in sections of eight to ten pages. The five notes and the two rounds
count for each section. A deck under eight pages is one section.

The packet changes:

- Every page of the section at 1280 x 720, and one sheet with all pages of the deck, for its rhythm. No 390 view.
- Who listens, for how long and where: the audience and minutes from `brief.md`, or from the person.
- The person's earlier remarks on this deck (`notes.json` or the chat), each with its page. A remark that is not met any
  more is the first note. These are the person's words; the builder's notes still stay out.
- The `Message` line of each page from `story.md`, in a second file. The critic first says what each page tells, then
  opens it and compares.

Use section 5 of the rubric too. The round file lists the sections, and each note names its page:

```json
{ "round": 1, "pages": 18, "sections": [
  { "pages": [1, 9], "verdict": "fix", "rejected": [],
    "notes": [{ "id": 1, "page": 4, "text": "…", "evidence": { "contract": "Message of page 4", "runtime": "page 4, right half", "correction": "…" } }] },
  { "pages": [10, 18], "verdict": "ship", "rejected": [], "notes": [] }] }
```

Round 2 holds only the sections that are still open, each with its own blind pair. In a `deck-director` deck folder its review
rounds check facts, order and speech; this critique adds the look, and its accepted notes go into the same `rounds.json`.

## Subtraction pass

After `ship`, and only then: change alignment, spacing, weight, contrast, or remove something. Add
nothing. Name one element to delete and delete it unless the thesis needs it.

## The builder's side

Answer every note in the round file's `responses`: done, with what changed, or declined, with why.
An unanswered note blocks the next round. Declining is allowed; ignoring is not.

## Limits

- The critic sees stills. It cannot judge how motion feels; it reports `feel: not judged`.
- Its taste is a model's taste. Where the person has ranked work before, their ranking wins.
- It does not replace `visual-qa` or the interface probe. A page ships only when those are clean too.
