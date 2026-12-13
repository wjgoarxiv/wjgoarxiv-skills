# Banned: tells that make a film read as generated

A list that grows. Each entry is something a viewer reads as "a machine made this", found in this kit's own films or
in published craft writing, with what to do instead. When a review finds a new one, add it here in the same form.
`make.mjs --check` catches the last entry by itself; the rest are for the person or critic reading the sheet.

| Tell | Why it reads as generated | Instead |
| --- | --- | --- |
| White-noise shake: the camera jumps to a new random place every frame | No hand or mount moves like that; real shake is slow sway with a little wobble, and it decays after a hit | `"shake": "drift"` (the default since it won its blind test); never `"white"` without a reason |
| Lens effects on every frame (colour fringe, dust, blue-white halation) | An effect with no cause in the frame is decoration; film halation is warm and only on bright highlights | `"finish": "cause"`: fringe only on a hit, warm halation from highlights, no dust |
| Grain that jumps in strength from block to block | Film stock does not change between cuts | Keep grain within a quarter of the film's own (`finish: "cause"` holds it) |
| One curve, one clock: every element eases the same way and lands on the same frame | Hand-animated motion overlaps; things arrive early or late and settle differently | Offset arrivals within a beat; give a landing a reason to overshoot or none |
| Dry mono sound, the same oscillator for every object | Sound in a room has width and reflections; different things sound different | Give the hits space (two sides, short reflections) and a sound per object |
| A film with no motif and no rule | Taste enters through a decision the film makes; without one the block library shows through | `"version": 2` with `motif` and `rule`, one sentence each |
| Judging one frame per beat | Motion defects live between beats and stay invisible | `make.mjs --sheet` shows early, middle and late frames of every block |
| No outside reference | A film measured against nothing drifts toward the generator's defaults | Put one to four of your own frames in `refs` and run `make.mjs --refs` |
| The same kind of block three times in a row (three type blocks, or three object shots) | A run of one kind reads as a template paging through its slides | Break the run with the other kind; `--check` warns on version-2 films |
