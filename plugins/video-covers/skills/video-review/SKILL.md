---
name: video-review
description: Checks a finished video the user already has, whether the film skill made it, another tool did, or it is a reference clip. `check` reads colour signalling (first coded picture and container against limited BT.709), cadence and timestamp regularity (lower-rate material carried at a higher rate), isolated change spikes, one-frame local flashes and near-flat frames, and reports the film skill's flash audit as information, all with mm:ss.ff timecodes. `sheets` writes contact sheets of exact frames, and `study` reads a reference at its own cadence. Use for "review / check / QA this video", "show me these frames" and "study this reference". Never renders, edits or re-encodes the file. Claude Code only.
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
| `sheets <file> [--at <t>...] [--words <plan.json>] [--detail x,y] [--out <dir>]` | PNG sheets of exact frames: `overview.png` (36 evenly spaced), `strip-<frame>.png` (7 either side of each `--at`, centre outlined), `words-<n>.png` (5 frames per plan line), and with `--detail` `crop-<frame>.png` and `scanline-<y>.png`. |
| `study <file> [--every 2] [--span a,b] [--out <dir>]` | Numbered sheets of every Nth frame, `study-checks.png`, `study.json` and `first-look.png`. |

`check`, `sheets` and `study` are the subcommands so far. A report entry is `{ id, status, detail, frames? }`, status `PASS`, `WARN` or `INFO`. A WARN is something to look at, not a verdict on the video. `frames` lists the frame numbers behind a finding; for `CADENCE` it is `[from, to]` pairs.

## #contract.procedure

`SKILL_ROOT` is this file's directory. Run from the user's working folder, by absolute path:

```bash
node "$SKILL_ROOT/scripts/review.mjs" check <file> [--out <dir>]
node "$SKILL_ROOT/scripts/review.mjs" sheets <file> [--at <t>...] [--words <plan.json>] [--detail x,y] [--out <dir>]
node "$SKILL_ROOT/scripts/review.mjs" study <file> [--every 2] [--span a,b] [--out <dir>]
```

1. Run the subcommand. It prints `report.txt` and the path of `report.json`; open the PNGs it names and look at them before describing the video.
2. Tell the user, in plain words, each WARN with its timecode and what it means; the INFO lines in one sentence. A WARN you did not look into is reported as a WARN, not as a defect.
3. When the working folder is the file's own folder, pass `--out`; the default refuses to write there.

What each entry measures:

- `COLOR-TAGS`: primaries, transfer, matrix and range, read from the first coded picture (ffmpeg `trace_headers`) and from the container (ffprobe), each against limited BT.709. WARN names the side that disagrees; INFO "partial" when a value could not be read.
- `CADENCE`: packet times that stray from one frame period by more than 0.15 frame, and runs where the picture follows a repeat pattern (1 new frame in 2, 3, 4 or 5; 2 in 5; 5 in 6; 5 in 12) on a faster clock. Frames inside such a run are not tested for spikes.
- `SPIKES`: isolated change spikes, one-frame local flashes (a block of at least 4 x 4 proxy pixels that changes and returns) and runs of near-flat frames, from a 96 x 54 grey proxy. Lists stop at 16 items.
- `FLASH-AUDIT`: the film skill's WCAG 2.3.1 flash detector, always INFO, with the worst 1 s window.

Sheets and study, in detail:

- `--at` takes seconds (`1.5`) or a frame (`f45`); several are allowed (`--at 1 --at 2.5` or `--at 1,2.5`). A time or frame past the end exits 22. A strip at the film's edge is shorter, not padded.
- `--detail x,y` (pixels, inside the picture) writes a 128 x 128 native-pixel `crop-<frame>.png` around the point for each `--at` frame, and `scanline-<y>.png`: row y of every frame the strips cover (every frame when there is no `--at`), each row 6 px high, so its height is frames x 6.
- `--words` takes a plan in seconds, `[{ "line": "text", "from": 1.2, "to": 2.8 }]`, the line visible from `from` up to `to`. A rehearsal file is read too: an array of objects, or an object holding one array (`lines`, `rows`, `items`, `words`, `plan` or `rehearsal`). Each item needs its text (`line`, `text`, `copy`, `words` or `label`) and a visible window (`from`/`to`, `start`/`end`, `in`/`out`, `appear`/`disappear`, `window`/`visible`/`span`/`range` as `[from, to]`, or `at` with `duration`). A line that cannot be read is a usage error naming its number. Each `words-<n>.png` holds up to 8 lines, five frames per line: just before, first, middle, last, just after.
- `study --every N` samples frames first, first + N, ...; `--span a,b` is seconds, a up to b. Tiles number `ceil(frames in span / N)`, 20 to a sheet, each stamped with frame number and time. `study-checks.png` (only when there is something to show) lists skipped frames whose change in and out both exceed 4 and 1.3 times their neighbours' change plus 0.5, each with its two neighbours. `first-look.png` is 16 mid-slot frames over the first 6 s (the first third of a film shorter than 18 s), 4 x 4, no labels; the selection is `lib/first-look.mjs`.

## #contract.outputs

| File | Meaning |
| --- | --- |
| `report.json` | `{ command, input, entries }` |
| `report.txt` | The same entries as readable lines, timecoded `mm:ss.ff` |
| `overview.png`, `strip-<frame>.png`, `words-<n>.png`, `crop-<frame>.png`, `scanline-<y>.png` | `sheets`; each has an INFO entry whose `frames` lists its frames in sheet order |
| `study-<n>.png`, `study-checks.png`, `first-look.png`, `study.json` | `study`; `study.json` holds every tile's frame, time and sheet, the checks and the first-look frames |

## #contract.hard_stops

| Exit | State | Say and do |
| --- | --- | --- |
| 0 | done | Report the findings. |
| 12 | BLOCKED_NO_FFMPEG | Install ffmpeg (it ships ffprobe), or set `FFMPEG_PATH` and `FFPROBE_PATH`. |
| 22 | BLOCKED_NO_INPUT | The file is missing, unreadable, or has no video stream; or a time, frame, words line, `--span` or `--detail` point lies outside the film. Ask for the right value. |
| 23 | BLOCKED_OUT_EXISTS | The output folder exists. It is never overwritten; give a new `--out` or remove it yourself. |
| 2 | usage | Fix the command line: a missing `--out` when the working folder is the file's folder, a bad `--every`, `--span`, `--detail` or words plan. |

Never write into the input file's folder unless the user's `--out` points there. Never run any other pipeline in place of this one.
