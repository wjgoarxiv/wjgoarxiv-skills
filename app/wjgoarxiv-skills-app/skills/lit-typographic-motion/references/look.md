# Look rounds and Done

A gate PASS says the film is safe and legible. It does not say the film is good. The look rounds are
where you judge the pixels against the treatment, and the done-check will not accept a film nobody
looked at. A cover loop has its own nine questions, its own stills (the decoded contact sheet with
its frame-difference plot, the poster and the seam pair) and its own done; see `cover.md`.

## Viewing pixels

Only files you open with the Read tool count as viewed. OCR, pixel statistics and file listings may
be written down as `aids`, but they never count as looking. Every render (stills-only or full)
writes the stills set into `<dir>/stills/`, listed in `stills/index.json`:

- `board.png`: the storyboard, one keyframe per shot with its time, layout, hand-off and hero move
  (`studio.md`); on the stage path it carries the board check's verdict;
- `beat-NN.png`: the frame at each beat's midpoint, full size;
- `strip-NN.png`: one transition strip per cut, the frames 6 before, at and 6 after the cut;
- `sheet.png`: a 12-frame contact sheet across the film;
- after a full render, the delivered `poster.png` is listed too.

If no image tool can be reached, record the round with `look --round N --blocked no-vision-tool`.
The done-check then ends as `DONE_UNVIEWED`, and the reply must say in plain words that nobody
viewed the frames.

## Questions

Answer all ten every round. Each answer names the frame it is about and what you saw there.

1. A stranger would say this film is for: `<…>`. Ask a fresh subagent (the Agent tool) with only the
   contact sheet and the beat stills, never the request or the treatment, and record its sentence
   verbatim with `by: blind`. If no subagent can run, answer it yourself with `by: self`.
   In round 1 ask it first with `stills/first-look.png` alone (16 frames from the opening, no labels),
   before it sees the sheet, and record that sentence as `firstLook: { sentence, by }`; `look` refuses
   round 1 without it. In round 2 compare it with the whole-film sentence and name a mismatch in subject
   in `observed`.
2. Does every beat show its `onScreen` plan?
3. Is it rich enough? When the user gave reference frames, open them with Read and put the contact
   sheet beside them: the comparison is against those frames, never against a film you imagine. With
   none given, compare against a studio launch film of a product and say so in `observed`. Does each
   shot carry as much labelled detail, layered depth, camera movement and accent colour as they do,
   with one hero move leading it and the style's hand-offs? A minimal film answers for its restraint
   instead.
4. Is any request text, meta label, placeholder, file name or internal term on screen?
5. Does the ending land?
6. Does the sound follow the cuts and the events? Answer it from `sound-cues.json` and the stills:
   each event cue's frame should show what its `on` says.
   The measured `delta` on each event cue, and the gate's `SOUND-SYNC` line, say where its sound really lands:
   a `match` more than a frame off is a no, and a `weak` or `ambiguous` cue is judged by ear.
7. Name one thing a skilled motion designer, given only the request, would have shown that this film
   does not: a part, a label, a layer, a camera move, a sound. If you can name one, add it and revise.
8. Is any element on screen without a job in its beat?
   The gate's `FILM-PACE` line lists the runs of 0.9 s or more where almost nothing changes and ranks the three
   quietest 1.4 s windows next to the busiest: look at the stills from those times first, and give what is there a job or cut it.
9. Could every copy line be pasted unchanged into a film about a different subject? If yes, rewrite
   the copy from `subject.specifics`.

Read the stills against the tells in `../../lit-strobe-reel/references/banned.md` (white-noise
shake, effects with no cause, one curve for every move, one frame per beat, no outside reference)
while answering 3, 7 and 8, and name any you see in `observed`.
10. Does the turn land? Answer it on the turn shot's still, `stills/beat-NN.png` for `story.beat`
   (`look` refuses any other frame): is `story.turn` visibly happening there, to the protagonist, as
   the film's largest change? A turn that only a caption announces is a `no`.

## Answers file

Write the answers to a JSON file and record them with
`node "$SKILL_ROOT/scripts/motion.mjs" look --out <dir> --round <N> --answers <file>`.
The values below are placeholders; `look` refuses them.

```json
{
  "viewed": ["stills/sheet.png", "stills/beat-01.png", "stills/strip-01.png"],
  "rehearsal": "<path to rehearsal.json from motion.mjs rehearse; round 1>",
  "firstLook": { "sentence": "<the stranger's sentence from first-look.png alone; round 1>", "by": "<blind or self>" },
  "weakestBeat": "<beat index; round 1>",
  "change": "<what you changed after round 1>",
  "aids": ["<optional notes that are not looking>"],
  "answers": [
    { "q": 1, "verdict": "<yes or no: does the stranger's sentence match the film's audience and subject>", "by": "<blind or self>", "sentence": "<the stranger's sentence, verbatim>", "frame": "stills/sheet.png", "observed": "<a concrete visible detail in that frame>" },
    { "q": 7, "verdict": "<none or named>", "frame": "<a listed still>", "observed": "<what a skilled designer would have shown, or the detail that shows nothing is missing>" }
  ]
}
```

- `viewed` lists every stills file you opened with Read this round, paths relative to `<dir>`.
- `verdict` is `yes` or `no` for questions 1–6 and 8–10, and `none` or `named` for question 7.
- `observed` is at least one sentence naming a concrete visible detail in `frame`; a bare yes or no
  is refused, and so is the same sentence used for two answers.
- `look` refuses a frame that is not in the latest stills set, and stamps the round with the SHA-256
  of `stills/index.json` and of every listed frame.
- `defects` (optional, at most three, worst first) name what the eye found:
  `{ "t": <seconds>, "region": [x, y, w, h], "frame": "<a still>", "observed": "...", "cause": "...", "fix": "..." }`,
  `t` inside the film and `region` inside the frame in pixels. Fix those seconds and render the board
  again before the full render.

## Critic

The model that built a film is the worst judge of it. Every look round of a cinematic film (and of any
film, when you can) carries a blind critic's notes:

1. Start a fresh subagent. Give it only the board or sheet, the beat stills and the strips of this
   round (their paths), never the treatment, the copy plan or what the film is meant to say.
2. Ask it for 1-5 numbered notes, worst first, each one sentence about something visible in a named
   still, and a score from 1 to 10 for subject, motion, light and story.
3. Answer every note before recording the round: `done` with what you changed, or `refused` with why.

```json
"critic": {
  "by": "blind",
  "notes": [{ "n": 1, "note": "<the critic's sentence, verbatim>", "frame": "stills/beat-02.png" }],
  "scores": { "subject": 6, "motion": 4, "light": 7, "story": 5 },
  "responses": [{ "n": 1, "status": "<done or refused>", "how": "<what changed, or why not>" }],
  "verdict": "<recapture, rebuild, fix or ship>",
  "pair": { "previous": "<a or b>", "better": "<a, b or same>" }
}
```

`verdict` and `pair` are optional and belong to any film, cinematic or not. The verdict is the
critic's one word: `recapture` when the stills are blank, cropped or mid-load, `rebuild` when the
first beat does not carry the idea, `fix` when the notes are the work, `ship` when a viewer would
notice nothing more. From round 2, show the critic this round's sheet and the last round's as A and
B without saying which is new, ask which is the better film before anything else, and record the side
the old one was on as `previous`. A round the critic did not prefer, and a last verdict of `rebuild`
or `recapture`, are open items the reply names.

`look` refuses a cinematic round without `critic`, a critic that is not `blind`, and a note with no
response. A cinematic film is done only after three critic rounds; a refused note in the last one is
an open item the reply names.

## Rounds

Rounds share one counter with the renders, 1 to 3.

- **Rehearse first.** Before the board, run `motion.mjs rehearse --out <dir> [--html]`: it lays every copy line on its planned
  clock and prints a `REHEARSE` line each, `short` when a line's planned window is under its reading floor. Fix the shorts, then
  record the file as `rehearsal` in the round 1 answers; `look` refuses round 1 without it.
- **Round 1** is always the board round: render with `--stills-only`, fix any board-check failure,
  look at the board and the stills, and record `weakestBeat` and `change`, then make that change before
  the full render. A preview (`preview: true`) is done here.
- A `no` on questions 1, 2, 3, 5, 6 or 10, a `yes` on 4, 8 or 9, or a `named` question 7 needs another
  round: fix it, render again, look again.
- There are at most 3 rounds. After round 3, deliver with the open items stated plainly.

## Done

Done needs all of:

- a valid treatment;
- gate PASS;
- at least 2 look rounds: round 1 on a stills-only render with a `change`, then a last round;
- the last round stamped with the stills manifest of the final full render (`look` after the render,
  never before);
- the last round's `viewed` covering the board, the poster, the contact sheet, every beat still and
  every transition strip, each of them opened with the Read tool in this session;
- the last round free of revise answers, or round 3 with its open items said in the reply;
- for a cinematic film, three rounds with the blind critic, every note answered.

The Stop hook checks every item and holds the turn with a named reason. A missing, unreadable or
outdated `treatment.json` or `look.json` is a named reason, never a pass.

## Never downgrade to pass

Do not answer a gate failure by shortening the film, removing a beat, removing the subject device,
switching `sound.mode` to `none`, switching `path` to `type`, or deleting effects. Fix the cause
instead: a scrim behind the text, a larger size, a placement inside the safe area, slower timing,
seeded randomness. The done-check compares the final treatment with the first valid one and records
`downgraded` when `durationSec` dropped by more than 20 %, the subject covers fewer beats, the sound
became `none` without a user request, or the path moved from stage to type. The reply must say so.

## Reply

Keep the activation line where it is; below it there is no second banner and no emoji. Plain words,
no internal names: one line on the defaults chosen; a label on every invention and on generated
sound; one plain line on what was checked (flash safety, legibility, the style, the frames looked at); where
the storyboard and the copy live and the one command that re-renders it; and any downgraded item or
open look item.
