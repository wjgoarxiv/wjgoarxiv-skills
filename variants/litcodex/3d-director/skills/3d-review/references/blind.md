# Blind mode: hosts that cannot show images

Some harnesses run without image input. The review then rests on numbers alone, and says so.

1. Run the scene checks as usual: `inspect_scene.py`, `scale.mjs`, `prop_scale.mjs`, `layout.mjs`, `contact.mjs`, `camera.mjs`,
   `lights.mjs`, `material_audit.py`, and for moves `path_check.py`; for renders `frame.mjs`, `exposure.mjs` and
   `fireflies.mjs`, which measure pixels without anyone looking.
2. Flatten the measured values into `measured.json`, keyed by the brief path they answer
   (`{"objects.tumbler.size_m.z": 0.201, "output.width": 1024}`; list items are keyed by their `id`), and run
   `node P/lib/checks/blind.mjs --brief brief.json --measured measured.json`. It prints one check line per number in
   the brief (target, built, pass or fix) and fails when a number has no line.
3. Write the critique with check lines as evidence. Rows that need eyes (whether a material reads as wood, whether the
   mood lands) get `fix` with the evidence `unverified: blind`, and the reply says which ones a person must look at.

Never describe how a render looks when you have not seen it. "The image is warm and inviting" from a blind run is
made up; "exposure: pass, median 0.42; lights: mood Key 220 W beside world 0.15" is measured.
