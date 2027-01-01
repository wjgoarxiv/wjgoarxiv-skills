<p align="right"><b>English</b> · <a href="edited-files_ko-KR.md">한국어</a></p>

# Edited after the move

A moved file stays as it came, apart from the three kinds of edit listed below. The first is a line that tells you (or the model) to run a
LitFamily product command the product has since removed: such a line is changed to a command the installed plugin runs
by itself, and nothing else in the file changes. The second is a bug fix LitClaude made to the same file after the
move: the fix is carried over byte for byte, so both copies stay alike. The third is a change made in this repository:
lit-typographic-motion and readme-studio left LitClaude in 1.0.50, so this is now where they and the other family
skills change. Each edit is listed with the version that carries it.

<details open>
<summary>The edited files, family by family</summary>

The edited files keep their receipt row, which then carries the current sha256 first and
`edited-from:<sha256 of the unchanged copy>` as a fourth field; `npm test` checks both and checks that this list names
every edited file. The cache paths stay the same, so a runtime an older product release installed is reused.

`video-covers` (LitClaude 1.0.50 removed `litclaude-ai motion-runtime` and the motion doctor lines):
- `skills/lit-typographic-motion/engine/node/runtime.mjs`: `INSTALL_COMMAND`, which every BLOCKED 14 and 15 message,
  the status and the doctor print, is `node "<absolute skill dir>/scripts/motion-runtime.mjs" install`.
- `skills/lit-typographic-motion/engine/node/stage-serve.mjs`: its two stage-font BLOCKED messages print that command.
- `skills/lit-typographic-motion/scripts/motion-runtime.mjs`: the usage text names the script itself.
- `skills/lit-typographic-motion/SKILL.md`: the exit 14 row.
- `skills/lit-typographic-motion/references/runtime.md`: the install table, the pre-warm section (pre-warm, doctor and
  status by script), the exit 14 row and the audio warning.
- `skills/lit-typographic-motion/engine/audio/beat_grid.py`, `skills/lit-typographic-motion/fonts/manifest.json`,
  `skills/lit-typographic-motion/engine/models/word-timing.json` and
  `skills/lit-typographic-motion/engine/THIRD_PARTY_NOTICES`: the line that names the installer.

Two files still name the old command on purpose: `engine/package.json` and `engine/audio/requirements.lock`. Their
bytes are hashed into the cache folder names (`node-<lockdigest>-...` and `audio-<digest>`), so editing them would
throw away every cache already on disk.

`video-covers` 0.1.2 (changes made here; LitClaude no longer carries the film skill):
- `skills/lit-typographic-motion/engine/node/pipeline.mjs` and `skills/lit-typographic-motion/engine/node/stage.mjs`:
  both render paths also run `engine/node/film-qa.mjs` (written here, no receipt row) on the encoded film and add its
  WARN-only rules (FILM-CUTS, FILM-FREEZE, FILM-BLACK, SOUND-TRUEPEAK, SOUND-SHORTTERM, SOUND-DC) to the gate report.
- `skills/lit-typographic-motion/references/craft-loop.md`: two gate-table rows for those rules.

`video-covers` 0.1.3 (changes made here):
- `skills/lit-typographic-motion/engine/node/stage.mjs`,
  `skills/lit-typographic-motion/engine/node/stage-capture.mjs` and
  `skills/lit-typographic-motion/engine/node/frame-worker.mjs`: the stage path renders each master frame as the linear-light average of
  sub-frame captures (motion blur; `engine/node/blend.mjs`, written here, no receipt row), and the determinism replay
  takes the same sub-frames. The shutter never straddles a cut: sub-frames stay inside their own shot, so a hard cut
  is not smeared into an extra half-and-half frame.
- `skills/lit-typographic-motion/engine/node/styles.mjs`: `Style: paper`, the form the design question writes into the
  request, now names the paper style, so a house style left by an earlier film no longer overrides the user's pick.
- `skills/lit-typographic-motion/engine/core/constants.mjs`: `STAGE_BLUR` (16 samples, 0.45 shutter, at most 32). It
  is on by default in a cinematic film only; any other film asks for it with `motionBlur`.
- `skills/lit-typographic-motion/engine/node/treatment.mjs`: the optional `motionBlur` field and its ranges, and
  the `cinematic` register with its numeric shot sheet (`shots[]`, at most two copy lines a shot).
- `skills/lit-typographic-motion/engine/node/stage-qa.mjs`: `TEXT-LABELS` and `RICH-FILL` are N/A on a cinematic
  film; every other rule, the flash audit included, runs as before.
- `skills/lit-typographic-motion/engine/node/scaffold.mjs` and `skills/lit-typographic-motion/engine/node/stage-serve.mjs`:
  the 3D scaffold imports the depth kit (`engine/stage/depth-kit.js` and `engine/stage/depth-math.js`, written
  here, no receipt row: depth of field, lens and kelvin helpers, a character rig, closed-form springs and hops),
  served at `/lit/depth-kit.js`, and sets the camera and lights from the shot sheet.
- `skills/lit-typographic-motion/engine/node/look.mjs` and `skills/lit-typographic-motion/engine/node/done.mjs`: a
  look round may carry a blind critic's notes, each answered; a cinematic film needs three such rounds.
- `skills/lit-typographic-motion/SKILL.md`, `skills/lit-typographic-motion/references/treatment.md`,
  `skills/lit-typographic-motion/references/studio.md`, `skills/lit-typographic-motion/references/look.md` and
  `skills/lit-typographic-motion/references/depth.md`: the register, the fields, the critic and the depth kit.

`sheets` 0.1.0:
- the whole plugin (new, written here, no receipt file): `skills/lit-xlsx/` and its own Python
  runtime under `lib/`. `skills/lit-xlsx/NOTICE` names the Apache-2.0 skills whose techniques it rewrote.

`3dscenes` 0.1.0:
- the whole plugin (new, written here, no receipt file): seven skills under `skills/3d-*/` and the shared runtime under
  `lib/`. `ATTRIBUTION.md` names the permissively licensed projects whose methods it re-expressed.

`video-covers` 0.1.12:
- `skills/lit-typographic-motion/engine/node/look.mjs`, `engine/node/done.mjs` and `references/look.md`: a blind
  critic round may carry a `verdict` (recapture, rebuild, fix, ship) and, from round 2, a `pair` that records which of
  two unlabelled renders the critic preferred. Both are optional and apply to any film. A round the critic did not
  prefer, and a last verdict of rebuild or recapture, are open items in the reply; neither holds a finished film.

`video-covers` 0.1.23 (techniques credited in `skills/video-review/NOTICE` and
`skills/lit-typographic-motion/NOTICE-methods`, both written here):
- `skills/lit-typographic-motion/engine/node/film-qa.mjs` (written here): `FILM-STREAM`, `SOUND-INTEGRATED`,
  `FILM-PACE` and `SOUND-SYNC` read the muxed film back. All four only warn.
- `engine/node/pipeline.mjs` and `engine/node/stage.mjs` (edited after the move): pass ffprobe, the sound mode, the cue
  file and the events stem to the film checks. `references/look.md` and `skills/lit-typographic-motion/references/sound.md` (edited after the move):
  questions 6 and 8 and the sound notes point at those lines.
- `skills/lit-typographic-motion/engine/node/rehearse.mjs` (written here) and `skills/lit-typographic-motion/scripts/motion.mjs`
  (edited after the move): `motion.mjs rehearse` lays the copy on its planned clock before the board, flags lines under
  their reading floor and writes a words-only page. `engine/node/look.mjs` and `SKILL.md` (edited after the move):
  round 1 of the look needs that rehearsal.
- `skills/lit-typographic-motion/engine/node/stills.mjs` (edited after the move): the board and final renders also write
  `stills/first-look.png`, 16 frames from the opening only. `engine/node/look.mjs`, `references/look.md`,
  `references/studio.md` and `SKILL.md` (edited after the move): round 1 of the look records `firstLook`, the sentence a
  blind reader gives from that sheet alone.
- `skills/lit-typographic-motion/engine/node/score.mjs`, `skills/lit-typographic-motion/engine/node/sound.mjs`,
  `engine/node/treatment.mjs`, `references/sound.md` and `references/treatment.md` (edited after the move): an event may
  carry `pan: [[t, x], ...]` and its sound then follows the object across the frame; `sound-cues.json` records `panPath`.
- `skills/lit-typographic-motion/engine/stage/stage-kit.js`, `skills/lit-typographic-motion/engine/node/gallery.mjs`,
  `engine/node/styles.mjs`, `scripts/motion.mjs` and `references/stage.md` (edited after the move): three hand-offs
  between two layers, `orderReveal`, `blockCut` and `seamSplit`, and a `motion.mjs styles --transitions` board.
  `engine/node/stage-lint.mjs` (written here) lists each one a page calls; `stage-recipes/pixel-handoff/` uses `blockCut`.

`video-covers` 0.1.22:
- `skills/lit-typographic-motion/fonts/licences/Apache-2.0.txt` (new, written here): the Apache-2.0 text for the Meslo
  font, byte for byte the pinned `cfc7749b…` file. `fonts/manifest.json` and `engine/node/runtime.mjs` (edited after
  the move) copy it from the skill instead of downloading it, because some sandboxes, the Claude app's among them,
  get a 403 from www.apache.org.
- `scripts/motion-runtime.mjs` (edited after the move): when `HTTPS_PROXY` is set, `install` re-runs itself with
  `NODE_USE_ENV_PROXY=1` so Node's downloads go through the proxy.
- `SKILL.md` (edited after the move): on exit 14 in the Claude app, the chat's own sandbox is the only shell, so the
  skill runs the install there instead of asking for a terminal outside the session.

`video-covers` 0.1.21:
- `lib/motion-render-gate.mjs` (edited after the move): only a `node <path>/motion.mjs <subcommand>` call counts as a
  render, so an echo, heredoc or grep that merely mentions the CLI no longer arms the done-check and holds the turn.
  With no session transcript on disk (the Claude app keeps none), the done-check no longer claims that no still was
  opened; it skips that one check, so a finished film in the app is no longer blocked.

`video-covers` 0.1.20:
- `skills/lit-strobe-reel/SKILL.md` (written here, no receipt rows): the description is under 1024 characters, the
  limit the Claude app enforces; it names the 720p default and drops three craft words. The skill is unchanged.

`video-covers` 0.1.19:
- `skills/lit-strobe-reel/SKILL.md` (written here, no receipt rows): "A quiet film" gains a sixth step, learned from
  two approved films. With no record of the user's, write one as a script from the shot's beat list. Keep a night room
  dark. Aim the camera along the subject's rows and check draft stills first. Use real Blender plates, because a drawn
  2D page did not reach the look in blind tests.

`video-covers` 0.1.18:
- `skills/lit-strobe-reel/` (written here, no receipt rows): a `track` longer than the film now ramps down over its
  last 50 ms instead of ending on a click. It may be mono or stereo, and 16-bit wav files written with the extensible
  header (as some audio programs do) are read. A broken header or more than two channels is refused by name.
  `soften()` now draws at full opacity whatever the scene left set, `phase()` gives no figure for a negative lag, and a
  pack whose scenes declare a name the engine also puts on the page (`soften`, `phase` and the other helpers) is
  refused by name.

`video-covers` 0.1.17:
- `skills/lit-typographic-motion/references/look.md`: question 3 compares the contact sheet against the user's
  reference frames when there are any, opened with Read, and says so when it falls back to an imagined launch film.
  The questions link the banned list of generated-film tells that lit-strobe-reel keeps.
- `skills/lit-strobe-reel/` (written here, no receipt rows): the camera shake now drifts like a hand-held camera
  by default (it won a blind test 6 of 6; `shake: "white"` brings back the old shake). `nightglass` is now lit by
  sodium-vapour practicals: a blue-black ink, a pale cold green, one amber light, thinner haze and worn surfaces (it
  won a blind test 6 of 6 against the old nightglass). Quiet films: `soften()` keeps the picture soft under sharp
  type, `phase()` draws a scope figure from the film's sound, and `track` in `film.json` plays your own record in
  place of the engine's sound. Also optional `finish: "cause"`, version-2 films with `motif` and `rule`, a `refs`
  slot with `--refs`, a sheet that shows three moments of every block, and `references/banned.md`.

`video-covers` 0.1.16:
- `skills/lit-strobe-reel/` (written here, no receipt rows): every look now frames its film with `grain` (the
  picture fills the frame, with one small mark). `rack`, `corners` and `hud` stay for a film that names one. The stage
  pack's word tag and level bar under a photographed shot show only when `film.json` sets `captions` to true.

`video-covers` 0.1.15:
- `skills/lit-strobe-reel/` (written here, no receipt rows): `env(name, strength, turn)` in `engine/hw.py` lights a
  shot with one of the HDRIs Blender ships, so metal and glass have a place to reflect while the camera still sees the
  look's sky.

`video-covers` 0.1.14:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `skills/lit-typographic-motion/engine/node/stage-qa.mjs`
  and `skills/lit-typographic-motion/engine/stage/qa.js`: a stage film may declare `typeLane: "expressive"`. The fixed
  text rules (title-safe, overlap, zone, contrast, reading time and the type-scale size) then read N/A, and
  `TEXT-LEGIBLE` runs in their place: every line in `copy.lines` needs one stretch where it is whole, at least 2.4% of
  the short side tall, at 4.5:1 or more, for the engine's own reading time. The flash audit, every other gate number
  and a film without the field are unchanged.
- `skills/lit-typographic-motion/references/treatment.md`, `skills/lit-typographic-motion/references/studio.md` and
  `skills/lit-typographic-motion/references/stage.md`: the type lane, and a pointer to the stage recipes.
- `skills/lit-typographic-motion/stage-recipes/` and `engine/node/stage-lint.mjs` (written here, no receipt rows):
  four worked stage pages (line that writes on, cut paper with a true cross-dissolve, a depth scene whose blur grows
  with distance, type inside a scene) and a lint that reports uniform stagger, a cross-fade that sums above 1 and one
  blur on every layer. It gates nothing.
- `skills/lit-strobe-reel/` (written here, no receipt rows): `references/film-grammar.md` gives the measured ranges
  per film kind, `references/plate-composition.md` the composition rules read off 19 plates, and
  `engine/plate-check.mjs` reports a plate's subject fill, edges touched and near-black share.

`video-covers` 0.1.13:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `skills/lit-typographic-motion/engine/node/stage.mjs`,
  `skills/lit-typographic-motion/engine/node/stage-capture.mjs` and
  `skills/lit-typographic-motion/engine/node/frame-worker.mjs`: a stage film may carry an optional `post` field
  (halation, ca, grain; off when absent). The kit runs in `engine/node/film-post.mjs` (written here, no receipt row)
  after the sub-frames are blended, so grain keeps its amount, and it is seeded from the frame index. Only `film.mp4`
  carries it. `engine/node/film-qa.mjs` gains the WARN-only `FILM-GRAIN` line.
- `skills/lit-typographic-motion/references/treatment.md`, `skills/lit-typographic-motion/references/stage.md`,
  `skills/lit-typographic-motion/references/engine-contract.md` and
  `skills/lit-typographic-motion/references/craft-loop.md`: the `post` field, where it runs and what it costs in
  file size.
- `skills/lit-strobe-reel/` (written here, no receipt rows): a film may set `size` (16:9, 640 to 3840 wide, 1280x720
  when left out), and `engine/motion.mjs` measures any mp4: holds, cuts, cut rhythm and brightness steps against the
  film's beat map. `references/motion-baseline.md` holds the numbers of the films made so far.
- `skills/agentvfx/web-bindings/` (written here, no receipt rows; the copied agentvfx files are unchanged): pointer,
  scroll and section inputs for an effect exported with `export-web`.
- `skills/readme-studio/compositions/` (written here, no receipt rows; the moved readme-studio files are unchanged):
  five cover compositions that take their palette from a world file, one of them an animated SVG.

`video-covers` 0.1.11:
- `skills/lit-strobe-reel/engine/frame.mjs`, `engine/reel.html` and `engine/check.mjs`: three full-bleed frames
  (`grain`, `rule`, `plate`) with at most two lines of type and no meters. The looks keep their current frames for
  now; a film takes a new one through `frame`.
- `skills/lit-strobe-reel/engine/stage.py` and `engine/hw.py`: camera paths default to a 50 mm lens kept within
  40-85 mm, hold their first and last moments and move slower; four light rigs (`lights`) and a worn-surface
  material (`worn`). The stage pack's platter shot uses them.
- `skills/lit-strobe-reel/SKILL.md`: a hero-still step before the full render and a "Shot craft" section.

`video-covers` 0.1.10:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `references/treatment.md` and `SKILL.md`: every treatment
  names a `motif`, the one image that stands for the subject. Outside explainer films the validator refuses an
  invented copy line that repeats a word of the request or names what its own shot shows, and a world label that
  repeats a word of the request.
- `skills/lit-strobe-reel/engine/check.mjs`, `engine/copy.mjs` and `SKILL.md`: `film.json` takes `request` and
  `motif`; with a request, no drawn text may repeat one of its words (quoted words excepted). The four look example
  films name a motif and leave out the countdown block.

`video-covers` 0.1.9:
- `skills/lit-strobe-reel/looks/` and `engine/check.mjs`: five looks (`poster`, `dawn`, `nightglass`, `blueprint`,
  `acidscan`) and the film settings `look`, `type`, `grid`, `bpm`, `strobe`, `post`, `frame`, `labels` and `layout`.
  The tempo sets the frame rate; bundled faces load from `lit-typographic-motion/fonts/`. Existing films read as
  `poster` at 150 bpm and keep their length.
- `skills/lit-strobe-reel/engine/post.mjs`, `frame.mjs`, `blocks.mjs` and `reel.html`: film-wide texture with a
  one-colour tint, four layouts per core block picked by the seed, and a frame layer (rack, corners, HUD) fed by the
  film's sound.
- `skills/lit-strobe-reel/engine/stage.py` and `engine/hw.py`: camera paths (orbit, push, crane, fly) with motion blur,
  look worlds with haze, glow, wireframe and point clouds for Blender shots.
- `skills/lit-strobe-reel/packs/stage/` and four example films (`tune-wait-open`, `patch-gate-loop`,
  `wake-cross-arrive`, `set-read-keep`), one per new look.
- `skills/video/SKILL.md`: the pick table is grouped by what the film is for, and names the five looks.

`video-covers` 0.1.8:
- `skills/lit-strobe-reel/SKILL.md`: a new section, "A scene that makes its own strobe": find a cause for the flashing
  inside the picture, write its schedule once for the light, the cut and the sound, and check a few frames before the
  render.
- `skills/lit-strobe-reel/packs/train/` and `skills/lit-strobe-reel/films/wait-pass-gone/`: the worked example, a
  train whose passing windows make the strobe.

`video-covers` 0.1.7:
- `skills/video/` (new, written here, no receipt rows; Claude Code only): the front door for video requests. It picks
  lit-typographic-motion, lit-strobe-reel, agentvfx or readme-studio from the request and loads it.

`video-covers` 0.1.6:
- `skills/agentvfx/` (`SKILL.md`, `LICENSE`, `NOTICE`): copied unchanged from agentvfx-plugin commit `9377e19` (agentvfx
  0.3.6), with receipt rows. Claude Code only; the skill runs the agentvfx engine from npm.

`video-covers` 0.1.5 (changes made here):
- `skills/lit-strobe-reel/engine/check.mjs` and `skills/lit-strobe-reel/make.mjs`: `footage` in `film.json` copies a
  shot's frames from a folder already rendered (an earlier film's `out/plates`) instead of rendering them in Blender
  again, and a shot that no block is named after is footage that every film of its pack needs.
- `skills/lit-strobe-reel/packs/glasses/` and `skills/lit-strobe-reel/films/two-glasses/`: a pack that cuts one long
  photoreal shot as a reel, and its example film; `skills/lit-strobe-reel/SKILL.md` describes the method.

`video-covers` 0.1.4 (changes made here):
- `skills/lit-strobe-reel/` (new, written here, no receipt rows; Claude Code only): a brutalist typographic strobe
  reel made from one `film.json`, a scene-block table, a check mode and packs of Blender shots (`keys`, `transit`,
  `tape`, `stones`, `pads`), with six example films. It replaces `kits/strobe-reel/`, which is removed.

`figures` 0.1.4 (changes made here):
- `skills/lit-schematic/examples/pid-dosing-skid/build.mjs`: P-101B sits lower and line 105 joins the header lower
  down, so lines 104 and 105 have a straight run long enough for their numbers; FIC-101 moves down so its signal clears
  the 105 tee, and the injection-point connector moves 2 mm left to stay inside the drawing area.
- `skills/lit-schematic/examples/iso-heat-exchanger/scene.mjs`: the Shell callout is on the left, so its leader no
  longer crosses the shell-inlet nozzle and flange.

`figures` 0.1.3 (changes made here):
- `skills/lit-schematic/scripts/lib/qa-core.mjs`: four checks on what a drawing means. `LOOP.FINAL` fails a controller
  whose output reaches no valve, pump or drive; `LOOP.SPARE` fails a loop that drives one machine of a duty/standby
  pair and not the other; `NOZZLE.PAIRS` fails a fluid with an inlet and no outlet; `FLOW.PANELS` fails a unit fed
  from the top in one panel and from the bottom in another.
- `skills/lit-schematic/scripts/lib/sheet.mjs`: a stream records the unit it enters and leaves, for `FLOW.PANELS`, and
  `zone(..., { fill })` draws an enclosure as a tinted area behind the lines instead of a dashed box.
- `skills/lit-schematic/examples/pid-dosing-skid/build.mjs`: FIC-101 drives both pumps; each pump has suction and
  discharge isolation valves; a Coriolis meter replaces the orifice at 0-40 L/h; a calibration column, a
  back-pressure valve and more line numbers are added (revision B).
- `skills/lit-schematic/examples/journal-adsorption-rig/build.mjs`: both panels show the column in down-flow; the oven
  is a tinted area, the MS vent line is a sample stream, so dashes mean one thing; the transmitter is PT-101.
- `skills/lit-schematic/examples/iso-heat-exchanger/scene.mjs`: shell-side and tube-side outlet nozzles; callouts on
  both sides so no leader crosses the exchanger; the shell dot sits on closed skin.
- `skills/lit-schematic/SKILL.md`, `skills/lit-schematic/references/verification.md` and
  `skills/lit-schematic/references/kit-api.md`: the four checks and the `zone` fill.
- `skills/lit-diagram-drawer/scripts/visual-quality.mjs`: `SEQUENCE_UNANSWERED` fails a sequence request with no later
  reply (`data-async="true"` exempts one), and a label must clear a boundary stroke by 4 px.
- `skills/lit-diagram-drawer/examples/01-service-architecture/after.html`: the HTTPS label no longer touches the trust
  boundary.
- `skills/lit-diagram-drawer/examples/04-oauth-sequence/after.html` and
  `skills/lit-diagram-drawer/examples/04-oauth-sequence/brief.md`: the full PKCE exchange, eight messages, each
  request answered.
- `skills/lit-diagram-drawer/SKILL.md`: the two rules above.

`figures` 0.1.2 (changes made here, so the plugin uploads to the Claude app):
- `lib/litclaude-scientific-visualization-doctor.js`: moved unchanged from `bin/`. The app refuses a plugin with a
  top-level `bin/` folder, and the file reaches its root as `..` from either folder.
- `skills/lit-scientific-visualization/SKILL.md`: step 4 links the doctor at its new place.

`figures` 0.1.1:
- `skills/lit-scientific-visualization/SKILL.md`: the `disable-model-invocation` line is gone from the frontmatter, so
  Claude can load the skill for a plot of measured data; the typed command still works.

`figures` (LitClaude 1.0.50 removed the scientific-visualization doctor from `litclaude doctor`):
- `skills/lit-scientific-visualization/SKILL.md`: step 4 runs only the bundled doctor and no longer offers
  `litclaude doctor`.

`design` (bug fixes from LitClaude 1.0.54, LitClaude pull request #8 and a WSL report):
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`: the ~100 KB page script goes to the driver on stdin
  (`eval --stdin`); as one base64 argument it failed with `E2BIG` on Linux and `ENAMETOOLONG` on Windows.
- `skills/frontend-ui-ux/scripts/interface-probe-page.mjs`: translucent colours are read as `getImageData` returns them;
  dividing by alpha again inflated them and raised false contrast findings.
- `skills/browser-drive/scripts/capability-probe.mjs`: a driver call that passes input gets a stdin pipe; on Windows
  agent-browser is found through `PATH` and `PATHEXT`, an npm `.cmd` shim is followed to the native executable, and
  output goes through temporary files so a call that starts the daemon no longer waits for its timeout.

`design` 0.2.1 (changes made here, so a world from `ui-direction` can set poster type):
- `skills/frontend-ui-ux/scripts/design-lock.mjs`: the lock records the style's display leading as
  `type.moment_leading`.
- `skills/frontend-ui-ux/scripts/interface-probe.mjs` and `skills/frontend-ui-ux/scripts/interface-probe-page.mjs`:
  inside the element marked `data-ui-moment`, CF-102 accepts a heading line height down to that recorded value.
  Everywhere else the band is unchanged, and a lock written before 0.2.1 behaves as before.

`design` 0.3.3 (changes made here, so the skill is picked in the Claude app):
- `skills/frontend-ui-ux/SKILL.md`: the description names what the skill makes and the words people use for it
  (landing page, website, HTML page, dashboard, 랜딩 페이지, 웹사이트) and which sibling skill takes the rest. With the old
  one-line description the app chose its own built-in design skill for a landing page.

`design` 0.3.2 (changes made here: compare a page against real references):
- `skills/frontend-ui-ux/SKILL.md`: step 4 runs `scripts/ref-compare.mjs` (written here, no receipt row) when the user
  has collected reference screens, and points to `references/reference-compare.md` (written here).

`decks` 0.2.0 (changes made here: two poster layouts, `poster-field` and `poster-image`, with their own gate checks):
- `skills/lit-pptx/scripts/compile-deck.js`, `skills/lit-pptx/scripts/lib/layout-resolver.js`,
  `skills/lit-pptx/scripts/lib/grid-resolver.js` and `skills/lit-pptx/scripts/lib/render-pack.js`: the two layouts,
  the statement sized to 20-35% of the slide height, and a scrim measured on the picture by
  `scripts/lib/poster-scrim.js` (written here, no receipt row).
- `skills/lit-pptx/scripts/qa_deck.py`, `skills/lit-pptx/scripts/deck_craft.py` and
  `skills/lit-pptx/scripts/craft_extras.py`: a poster slide is checked by `scripts/poster_checks.py` (written here,
  no receipt row; OF-121 to OF-124) in place of the sparse-slide rules. Every other slide keeps every rule.
- `skills/lit-pptx/SKILL.md`, `skills/lit-pptx/references/layout-families.md`,
  `skills/lit-pptx/references/authoring-guide.md` and `skills/lit-pptx/references/anti-slop-checklist.md`: the
  layouts, their source syntax and the four checks.

`documents` needs no edit, and `decks` needed none for its runtime: the office runtime installs itself on first use from `lib/office-runtime.mjs`,
and its `status` runs from the plugin. The editions under `variants/` were already made to run on their own (see each
`CHANGES.md`); none of them names a command its product removed.

`design` 0.3.5 (changes made here: a live control panel while the work is tuned, never in the delivered page):
- `skills/frontend-ui-ux/SKILL.md`: the work copy of a page or dashboard carries a live control panel (main tokens as
  grouped sliders, presets, a before/after toggle) unless the brief opts out or the deliverable is static; a change
  inside a shipped product gets it too. Before delivery `scripts/freeze-controls.mjs` writes the chosen values into the page
  and removes the panel. Detail in `references/live-controls.md` and the module `kit/live-controls.js` (all three
  written here, no receipt row).
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`: opens every page with `?controls=0`, so the panel is in no
  screenshot. On the work copy it runs LC-001 (a page with no panel fails unless run with `--no-live-controls` or
  marked off); with `--final` it runs LC-002 instead, which fails a delivered page that still carries any trace of the
  panel (`scripts/interface-probe-live.mjs`, written here, no receipt row).
- `skills/visual-qa/references/capture-playbook.md`: a live control panel in frame voids a web capture.

`video-covers` 0.1.25 (changes made here: a live control panel while the work is tuned, never in the deliverable):
- `skills/agentvfx/SKILL.md`: the work copy of a live page gets the shared control panel, grouped by function
  (`web-bindings/live-panel.js`, written here, no receipt row); `web-bindings/freeze.mjs` writes the chosen values in
  and removes it before delivery, and `web-bindings/check-panel.mjs --final` fails a delivered folder with any trace
  left. Rendered clips never show it.
- `skills/lit-typographic-motion/SKILL.md`, `skills/lit-typographic-motion/references/stage.md` and
  `skills/lit-typographic-motion/engine/node/scaffold.mjs`: the stage path tunes live. The scaffold writes a `TUNE`
  block, and `scripts/tune.mjs` (written here, no receipt row) serves the page with the panel; the renderer never
  loads it, so the film carries none of it. `engine/node/stage-lint.mjs` (written here) reports the TUNE groups.

`figures` 0.1.6 (changes made here: a live control panel for tuning, never in the delivered page):
- `skills/lit-schematic/SKILL.md`, `skills/lit-schematic/references/cutaway-outputs.md`,
  `skills/lit-schematic/references/kit-api.md` and `skills/lit-schematic/scripts/lib/interactive.mjs`: the interactive
  cutaway page is written without a panel; `tune: true` writes a tuning copy that carries the shared control panel
  (`scripts/lib/live-controls.js`, written here, no receipt row), and `tuned` sets the chosen values in either.
- `skills/lit-schematic/scripts/qa.mjs`: `--page` checks the page (`scripts/lib/page-check.mjs`, written here, no
  receipt row), and `--page --final` fails a delivered page with any trace of the panel.

`figures` 0.1.8 (changes made here: a P&ID can show the real shape of its parts; 0.1.7 was never published):
- `skills/lit-schematic/SKILL.md`, `skills/lit-schematic/references/pid-drafting.md`,
  `skills/lit-schematic/references/verification.md` and `skills/lit-schematic/references/kit-api.md`: the user picks real
  shapes or ISA symbols; real shapes are drawn as 2D projections by `scripts/outlines.mjs` (written here, no receipt row).
- `skills/lit-schematic/scripts/lib/pid.mjs`: `unit()` takes a `kind`, so a box can stand for a tank or a pump.
- `skills/lit-schematic/scripts/lib/sheet.mjs`: `pipe({ hose: true })` marks a rubber hose on the line.

`decks` 0.3.0 (changes made here: rules for talks full of figures; `skills/deck-director/` is new, written here, no receipt row):
- `skills/lit-pptx/scripts/compile-deck.js`, `skills/lit-pptx/scripts/lib/template-registry.js`,
  `skills/lit-pptx/scripts/lib/layout-resolver.js`, `skills/lit-pptx/scripts/lib/render-pack.js`,
  `skills/lit-pptx/scripts/craft_extras.py` and `skills/lit-pptx/references/title-treatments.md`: `profile: academic` keeps
  one title treatment and makes the variety rules advisory; `tokens:` reads the colours from a file.
- `skills/lit-pptx/scripts/lib/render-adapter-pptx.js` and `skills/lit-pptx/scripts/lib/render-pack.js`: WebP pictures become
  PNG, an unreadable picture and a layout that would drop one stop the compile, `photo-grid` holds six, and
  speaker notes reach the file.
- `skills/lit-pptx/scripts/qa_deck.py`: 온도 3도 is not a figure number.
- `skills/lit-pptx/SKILL.md`, `skills/lit-pptx/references/authoring-guide.md`,
  `skills/lit-pptx/references/layout-families.md`, `skills/lit-pptx/references/tonalities/atlas.md`,
  `skills/lit-pptx/references/stages/autopilot.md`, `skills/lit-pptx/references/stages/plan.md`,
  `skills/lit-pptx/references/agents/analyst.md`, `skills/lit-pptx/references/agents/antithesis.md`,
  `skills/lit-pptx/references/agents/architect.md` and `skills/lit-pptx/references/agents/thesis.md`: the same rules, and the
  layout families named in place of the old five layouts.

`figures` 0.1.9 (changes made here: a Gantt chart that can be checked):
- `skills/lit-diagram-drawer/scripts/verify-type.mjs`, `skills/lit-diagram-drawer/references/type-gantt.md`,
  `skills/lit-diagram-drawer/assets/examples/type-gantt-light.html`,
  `skills/lit-diagram-drawer/assets/examples/type-gantt-dark.html` and
  `skills/lit-diagram-drawer/assets/examples/type-gantt-full.html`: three task states, dates written on each bar, and a check
  that the bar sits where its dates say.
- `skills/lit-diagram-drawer/references/type-flowchart.md`: says which script checks what.
- `skills/lit-scientific-visualization/SKILL.md`: every plot keeps all four spines.

`design` 0.3.6 (changes made here):
- `skills/frontend-ui-ux/references/brand-and-imagery.md` and `skills/frontend-ui-ux/references/slop-register.md`: slides made
  with `deck-director` follow that skill's profile.

`decks` 0.3.1 (changes made here: fonts that PowerPoint accepts):
- `skills/lit-pptx/scripts/embed_fonts.py`: `embed()` also takes the font files of the deck itself, for the converter of
  `deck-director`. The fonts are now wrapped in an EOT header: on a computer without the font, PowerPoint for Mac warned
  about a bare .otf and drew a bare .ttf as Calibri.

`figures` 0.1.10 (changes made here: figures that follow a deck):
- `skills/lit-schematic/scripts/lib/iso.mjs`, `skills/lit-schematic/scripts/lib/figure.mjs`,
  `skills/lit-schematic/scripts/lib/theme.mjs`, `skills/lit-schematic/scripts/lib/qa-core.mjs`,
  `skills/lit-schematic/scripts/render.mjs`, `skills/lit-schematic/scripts/qa.mjs`,
  `skills/lit-schematic/scripts/scaffold.mjs`, `skills/lit-schematic/SKILL.md`,
  `skills/lit-schematic/references/isometric-craft.md`, `skills/lit-schematic/references/verification.md` and
  `skills/lit-schematic/references/kit-api.md`: a teaching figure with few parts and large labels, the colours of
  `deck-tokens.json`, and a drawing without its page.
- `skills/lit-diagram-drawer/scripts/visual-quality.mjs`, `skills/lit-diagram-drawer/scripts/verify-type.mjs`,
  `skills/lit-diagram-drawer/scripts/verify-all.mjs`, `skills/lit-diagram-drawer/SKILL.md`,
  `skills/lit-diagram-drawer/references/type-process.md`, `skills/lit-diagram-drawer/references/office-pptx-docx.md` and
  `skills/lit-diagram-drawer/references/verifier-guide.md`: a layout for a course or programme, an arrow in the gap between
  two boxes, and the pointers to the PowerPoint export and the deck colours.
- `skills/lit-scientific-visualization/SKILL.md`: points to the slide style and to plots redrawn from a table.

`design` 0.3.7 (changes made here: decks):
- `skills/visual-qa/scripts/cli.mjs` and `skills/visual-qa/SKILL.md`: `image-diff --max-diff`, and how to look at a deck.
- `skills/frontend-ui-ux/SKILL.md`: a talk goes to `deck-director`, and what a page that acts as slides needs.

`design` 0.3.8 (changes made here: work on pages that already exist, and a library catalogue):
- `skills/frontend-ui-ux/SKILL.md`: starts from one of four scopes (`fix`, `improve`, `overhaul`, `new`), takes a baseline
  before the first edit, and has a library step. The long part about new pages moved to the reference files.
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`: `--scope` and `--baseline`. Old findings are listed and do not block;
  a lost link, button, field or text is reported.
- `skills/frontend-ui-ux/references/operating-lanes.md`, `skills/frontend-ui-ux/references/redesign-playbook.md`,
  `skills/frontend-ui-ux/references/craft-floor.md`, `skills/frontend-ui-ux/references/house-styles.md`,
  `skills/frontend-ui-ux/references/motion-guide.md` and `skills/frontend-ui-ux/references/complete-contract.md`: follow the
  four scopes and point to the library search.
- `skills/frontend-ui-ux/scripts/interface-probe-page.mjs`, `skills/frontend-ui-ux/scripts/interface-probe-lock.mjs` and
  `skills/frontend-ui-ux/scripts/interface-probe-rules.mjs`: every finding is recorded. Only the printed table stops at twelve
  places for each rule, so a new problem can no longer hide behind old ones.
- `skills/frontend-ui-ux/ATTRIBUTION.md`: credits the list the catalogue started from.

</details>
