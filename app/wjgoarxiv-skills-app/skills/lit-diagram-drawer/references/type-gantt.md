# Gantt Chart

**Catalog ID:** gantt

## Purpose and selection

Use Gantt when tasks have explicit start and finish points and the reader needs to compare overlap, parallel work, and milestones. Use a timeline for a small event sequence without task duration, or a roadmap when work is only ordered by phase and no calendar scale is trustworthy.

## Content schema

Provide a date range, time unit, and 3–12 tasks. Each task has a stable ID, name, start, end, state, and optional phase or track. The state is `confirmed` (agreed dates), `expected` (planned, may move), or `undecided` (not settled). Only an `undecided` task may lack an end date. Dates must fall within the stated range and end must not precede start. Declare at most one focal deliverable or critical task. A milestone is a point event, not a zero-width bar. State the “today” date only when it is relevant and current.

Write the data into the SVG so it can be checked against the drawing:

- `<svg>`: `data-range-start` and `data-range-end` (`YYYY-MM-DD`).
- One `<line data-time-axis="true">` whose `x1` is the range start and `x2` the range end.
- Each bar is a `<rect>` with `data-task`, `data-start`, `data-end`, `data-state`, and `data-focal="true"` on the focal bar. `data-end` is the date at which the bar stops, so width is the mapped end minus the mapped start.
- A bar without an end date has no `data-end`, has `stroke-dasharray`, and has a `<text data-for="<task id>">미정</text>`.
- A milestone is a mark such as a diamond with `data-milestone` and `data-date`.
- Each legend label is a `<text data-legend="<state>">`.

## Deterministic layout recipe

Use a 1080 × 640 canvas, as the shipped examples do. Reserve x=232..988 for the time scale, with the task-label rail to its left. Allocate at least 40px per task row; bars are 24px high and vertically centered in that row. Derive bar x and width from the same linear time range, rounding edges only after computing the date-to-pixel mapping. Place 4–8 equal-interval time ticks above the rows. Group tasks by phase with a subtle background rule and a text label. Add an optional dashed “today” marker at its derived x-position.

Keep dependencies out of the basic Gantt; if essential, add only a few explicit orthogonal annotations and route them behind no task bar. Use stable row order from the content schema. Grow canvas height to fit tasks and labels rather than compressing row height.

## Encoding rules

Horizontal length represents duration on a shared calendar scale; row position identifies the task. The three states differ by fill pattern and line style, so they read without colour: `confirmed` is a solid neutral fill, `expected` is diagonal hatching inside a solid outline, and `undecided` is an empty bar with a dashed outline. When more than one state is used, the legend names each one. A single accent bar marks the focal deliverable; accent changes its colour and outline weight, not its state pattern. Use shape or line style for milestones and today markers, each with a legend entry. Put start/end dates on the axis or in data, not inside the bar.

## Korean behavior

Use Korean task and phase names with Pretendard. Use the project's locale and calendar convention consistently; state timezone if dates are tied to system events. Format month/week labels compactly and use mono for exact dates. Avoid crowding Korean task names by widening the label rail or wrapping to two lines. Never reduce bar length to fit translated text.

## Light, dark, and full variants

Light uses subtle phase bands, neutral bars, and one accent bar. Dark recalculates band and bar fills to preserve visible boundaries. Full adds title, date range, and a short milestone/source note. The axis range, task dates, and bar widths remain the same in every variant.

## Accessibility

List each task's state, start date, end date (or that none is set), and phase in the SVG description or in a table beside the figure. Describe overlaps and key milestone in the accessible summary. Ensure that phase grouping and milestone identity are stated in text, not only by fill. See [Accessibility](accessibility.md).

## Verifier gates

Run scripts/verify-diagram.mjs for bar bounds, clipping, contrast, and accessibility. Run scripts/verify-type.mjs --type=gantt, which reads the data attributes above and reports the codes below. Check milestone positions, tick labels, and phase grouping by eye.

| Code | What it catches |
| --- | --- |
| `GANTT_RANGE_INVALID` | range dates absent, malformed, or out of order |
| `GANTT_AXIS_MISSING` | the `data-time-axis` line is absent or runs backwards |
| `GANTT_TASK_COUNT` | fewer than 3 or more than 12 bars |
| `GANTT_STATE_INVALID` | a state outside the three |
| `GANTT_DATE_INVALID` | an absent or impossible calendar date |
| `GANTT_END_BEFORE_START` | a bar that ends before it starts |
| `GANTT_ZERO_WIDTH_BAR` | a bar with zero duration or zero width |
| `GANTT_OUT_OF_RANGE` | dates outside the range |
| `GANTT_BAR_MISPLACED` | x or width more than 1px from the date mapping |
| `GANTT_OPEN_BAR_UNMARKED` | an open-ended bar lacking the dashed outline or the 미정 label |
| `GANTT_FOCAL_COUNT` | two or more focal bars |
| `GANTT_LEGEND_MISSING` | a state in use lacks its legend label while other states are also in use |

See [Verifier guide](verifier-guide.md).

## Anti-patterns

- Showing more than twelve detailed tasks without splitting into plans.
- Using bars without a known start date, or without a finish date on a task that is not marked `undecided`.
- Giving every bar the same emphasis.
- Putting dates inside bars where they collide with names.
- Adding dependency arrows everywhere until the schedule becomes a network diagram.

## Shared references

[Style guide](style-guide.md) · [Output specification](output-spec.md) · [Korean typography](korean-typography.md) · [Accessibility](accessibility.md) · [Verifier guide](verifier-guide.md) · [PPTX and DOCX](office-pptx-docx.md)
