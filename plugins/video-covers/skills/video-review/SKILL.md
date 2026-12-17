---
name: video-review
description: Checks a finished video the user already has, whether the film skill made it, another tool did, or it is a reference clip. `check` reads colour signalling (first coded picture and container against limited BT.709), cadence and timestamp regularity (lower-rate material carried at a higher rate), isolated change spikes, one-frame local flashes and near-flat frames, and reports the film skill's flash audit as information, all with mm:ss.ff timecodes. Use for "review / check / QA this video". Never renders, edits or re-encodes the file. Claude Code only.
---

## #contract.activation

```yaml
contract_schema_version: litclaude.llm-contract.v1
artifact_type: skill
skill_id: video-review
surface: Claude Code plugin Skill-discovery entrypoint
command_route: none
entry_routes: ["/video-covers:video-review", "video-review", "Skill(video-covers:video-review)"]
host: Claude Code
verdicts: [PASS, WARN, INFO, BLOCKED]
```

This skill reviews a video file that already exists. It reads the file and writes a report; it never renders, edits, trims, captions or re-encodes anything. It is Claude Code only: it runs `ffmpeg` and `ffprobe` from a shell, and it was not tried in the Claude app, so the app bundle leaves it out.

| Request | Route |
| --- | --- |
| Review, check or QA a video file | this skill |
| Make a film or a cover loop | `lit-typographic-motion` |
| Edit, trim or caption footage | not this skill; say so |

## #contract.inputs

| Input | Handling |
| --- | --- |
| A video file | Read only. Exit 22 when it is missing or has no video stream. |
| `--out <dir>` | The report folder. Without it: a new `review-<slug>` folder in the working directory, `<slug>` from the file name. |

## #contract.mode_matrix

| Subcommand | What it does |
| --- | --- |
| `check <file> [--out <dir>]` | Reports `COLOR-TAGS`, `CADENCE`, `SPIKES` and `FLASH-AUDIT`. |

`check` is the only subcommand so far. A report entry is `{ id, status, detail, frames? }`, status `PASS`, `WARN` or `INFO`. A WARN is something to look at, not a verdict on the video. `frames` lists the frame numbers behind a finding; for `CADENCE` it is `[from, to]` pairs.

## #contract.procedure

`SKILL_ROOT` is this file's directory. Run from the user's working folder, by absolute path:

```bash
node "$SKILL_ROOT/scripts/review.mjs" check <file> [--out <dir>]
```

1. Run `check`. It prints `report.txt` and the path of `report.json`.
2. Tell the user, in plain words, each WARN with its timecode and what it means; the INFO lines in one sentence. A WARN you did not look into is reported as a WARN, not as a defect.
3. When the working folder is the file's own folder, pass `--out`; the default refuses to write there.

What each entry measures:

- `COLOR-TAGS`: primaries, transfer, matrix and range, read from the first coded picture (ffmpeg `trace_headers`) and from the container (ffprobe), each against limited BT.709. WARN names the side that disagrees; INFO "partial" when a value could not be read.
- `CADENCE`: packet times that stray from one frame period by more than 0.15 frame, and runs where the picture follows a repeat pattern (1 new frame in 2, 3, 4 or 5; 2 in 5; 5 in 6; 5 in 12) on a faster clock. Frames inside such a run are not tested for spikes.
- `SPIKES`: isolated change spikes, one-frame local flashes (a block of at least 4 x 4 proxy pixels that changes and returns) and runs of near-flat frames, from a 96 x 54 grey proxy. Lists stop at 16 items.
- `FLASH-AUDIT`: the film skill's WCAG 2.3.1 flash detector, always INFO, with the worst 1 s window.

## #contract.outputs

| File | Meaning |
| --- | --- |
| `report.json` | `{ command, input, entries }` |
| `report.txt` | The same entries as readable lines, timecoded `mm:ss.ff` |

## #contract.hard_stops

| Exit | State | Say and do |
| --- | --- | --- |
| 0 | done | Report the findings. |
| 12 | BLOCKED_NO_FFMPEG | Install ffmpeg (it ships ffprobe), or set `FFMPEG_PATH` and `FFPROBE_PATH`. |
| 22 | BLOCKED_NO_INPUT | The file is missing, unreadable, or has no video stream; ask for the right path. |
| 23 | BLOCKED_OUT_EXISTS | The output folder exists. It is never overwritten; give a new `--out` or remove it yourself. |
| 2 | usage | Fix the command line (a missing `--out` when the working folder is the file's folder). |

Never write into the input file's folder unless the user's `--out` points there. Never run any other pipeline in place of this one.
