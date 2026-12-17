---
name: video-review
description: Checks a finished video the user already has, whether the film skill made it, another tool did, or it is a reference clip. `check` reads colour signalling (first coded picture and container against limited BT.709), cadence and timestamp regularity (lower-rate material carried at a higher rate), isolated change spikes, one-frame local flashes and near-flat frames, and reports the film skill's flash audit as information, all with mm:ss.ff timecodes. `sheets` writes contact sheets of exact frames, and `study` reads a reference at its own cadence, `listen` builds a level-matched blind listening page, and `pair` puts two clips on one clock. Use for "review / check / QA this video", "show me these frames" and "study this reference". Never renders, edits or re-encodes the file. Claude Code only.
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
| `listen <a> <b> [...up to 8] [--picture <film>] [--out <dir>]` | Level-matched copies, small-speaker mono copies and `listen.html`. |
| `pair <a> <b> --at <ta> <tb> [--before 0.45] [--after 0.75] [--out <dir>]` | `pair.json`, paired sheets and `pair.html`. |

`check`, `sheets`, `study`, `listen` and `pair` are the subcommands so far. A report entry is `{ id, status, detail, frames? }`, status `PASS`, `WARN` or `INFO`. A WARN is something to look at, not a verdict on the video. `frames` lists the frame numbers behind a finding; for `CADENCE` it is `[from, to]` pairs.

## #contract.procedure

`SKILL_ROOT` is this file's directory. Run from the user's working folder, by absolute path:

```bash
node "$SKILL_ROOT/scripts/review.mjs" check <file> [--out <dir>]
node "$SKILL_ROOT/scripts/review.mjs" sheets <file> [--at <t>...] [--words <plan.json>] [--detail x,y] [--out <dir>]
node "$SKILL_ROOT/scripts/review.mjs" study <file> [--every 2] [--span a,b] [--out <dir>]
node "$SKILL_ROOT/scripts/review.mjs" listen <a> <b> [...up to 8] [--picture <film>] [--out <dir>]
node "$SKILL_ROOT/scripts/review.mjs" pair <a> <b> --at <ta> <tb> [--before 0.45] [--after 0.75] [--out <dir>]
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

Listen and pair, in detail:

- `listen` takes 2 to 8 audio or video files (their first audio stream). It measures each with ffmpeg `ebur128` (integrated loudness, true peak) and applies one plain gain per input so all land on one target: -18 LUFS, or lower so that none peaks above -1 dBTP (0.05 dB is kept back for rounding). Inputs whose lengths differ by more than 0.1 s are refused with exit 22 and nothing is written; fewer than 2 or more than 8 inputs is a usage error (2). Outputs: `matched-<n>.wav` (16-bit), `small-<n>.wav` (mono, stereo mixed 0.5/0.5, band-limited to 280 Hz-6.4 kHz) and `listen.html`.
- `listen.html` is one static file, opened from its folder (the audio and `--picture` are relative links, so keep the folder together): inputs are lettered A, B, ... and named only after "Reveal"; a switch keeps the playback time (keys 1-8); a window can be looped; "Small speaker" plays the mono copies. Per input it shows the worst 100 ms mono loss in dB: 10 log10 of the small-speaker mono power over the matched file's mean channel power, per 100 ms block, ignoring blocks whose power is under 0.1 % of the loudest block's, floored at -60 dB. An out-of-phase stereo file shows near -60.
- `pair` puts `--at` `ta` (in A) and `tb` (in B) at time zero (`--at ta tb` or `--at ta,tb`). Steps are the union of both clips' packet times from -before to +after (default 0.45 and 0.75; at most 6 s and 720 steps, else usage error 2; a time past a clip's end exits 22). Per step and clip: the frame shown, `hold` (the same frame as the step before; false on the first step), `share` (fraction of pixels where any channel moved by 22 or more since the frame the clip showed at the previous step, so 0 on a hold; the first step compares with the frame before it) and `changedTiles` of `tiles` (6 px tiles holding such a pixel, measured on the picture scaled down to at most 640 x 360). A held frame is outlined in the sheets; A is the top row.
- `pair.html` shows both frames, steps with Prev/Next, the slider or the arrow keys, and graphs the share of changed tiles inside and outside a box dragged over either frame. Both pages are single files with inline data, no network, and escape `<` in names and data.

## #contract.outputs

| File | Meaning |
| --- | --- |
| `report.json` | `{ command, input, entries }` |
| `report.txt` | The same entries as readable lines, timecoded `mm:ss.ff` |
| `overview.png`, `strip-<frame>.png`, `words-<n>.png`, `crop-<frame>.png`, `scanline-<y>.png` | `sheets`; each has an INFO entry whose `frames` lists its frames in sheet order |
| `matched-<n>.wav`, `small-<n>.wav`, `listen.html` | `listen` |
| `pair.json`, `pair-<n>.png`, `pair.html` | `pair`; `pair.json` holds every step's time, frames, holds, shares and tile counts |
| `study-<n>.png`, `study-checks.png`, `first-look.png`, `study.json` | `study`; `study.json` holds every tile's frame, time and sheet, the checks and the first-look frames |

## #contract.hard_stops

| Exit | State | Say and do |
| --- | --- | --- |
| 0 | done | Report the findings. |
| 12 | BLOCKED_NO_FFMPEG | Install ffmpeg (it ships ffprobe), or set `FFMPEG_PATH` and `FFPROBE_PATH`. |
| 22 | BLOCKED_NO_INPUT | The file is missing, unreadable, or has no video stream (no audio for `listen`); `listen` inputs differ in length; or a time, frame, words line, `--span` or `--detail` point lies outside the film. Ask for the right value. |
| 23 | BLOCKED_OUT_EXISTS | The output folder exists. It is never overwritten; give a new `--out` or remove it yourself. |
| 2 | usage | Fix the command line: a missing `--out` when the working folder is the file's folder, a bad `--every`, `--span`, `--detail` or words plan. |

Never write into the input file's folder unless the user's `--out` points there. Never run any other pipeline in place of this one.
