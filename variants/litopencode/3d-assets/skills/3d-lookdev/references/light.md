# Light

Build the light in this order and render a draft after each step, so every light earns its place:

1. **Environment.** An HDRI (from 3d-assets) or a sky. It gives the ambient level, colour and reflections. Rotate it
   until the brightest part of the sky sits where the key should come from.
2. **Key.** One light that sets the direction of shadows and the mood. Usually 30-60 degrees off the camera axis.
3. **Fill or bounce,** only if shadows are too deep for the key the brief asked for.
4. **Rim or kicker,** only to separate the subject from the background.
5. **Practicals.** Lamps, screens and windows in the frame, emitting light they would emit.

## Every light is a real source

- **Size.** A zero-size light makes razor shadows and pin highlights no real source makes. Give point and spot lights
  a radius (a bulb is 3-6 cm, a softbox 0.6-1.5 m as an area light), and the sun an angle (0.5 degrees on a clear
  day, several degrees through haze). Bigger and closer is softer.
- **Colour temperature.** Use `use_temperature` and kelvin, named by what the light is: candle 1500-2000 K, tungsten
  bulb 2400-3200 K, sunset 2000-3500 K, noon sun 5000-6000 K, overcast sky 6500-8000 K, blue shade 8000-11000 K.
  `lib/checks/lights.mjs` reads the light's name and fails a mismatch (a "candle" at 6500 K).
- **Position.** A light on the camera axis is a flash: flat, no modelling. The check fails anything within 10 degrees
  of the axis.

## Metal needs something to reflect

Polished or brushed metal shows its surroundings, not its own colour. In a plain wall-and-key-light scene a steel tumbler
reflects a grey wall and one small highlight and reads as grey plastic or white paper. Give it a studio to mirror:

1. Fetch a softbox studio HDRI (3d-assets, Poly Haven `studio_small_08`, `studio_small_09`: umbrellas and softboxes on a
   dark room, CC0), 2k is enough since it is only seen in reflections.
2. `node P/lib/scene-run.mjs run P/skills/3d-lookdev/scripts/studio_env.py --in scene_vN.blend --out scene_vN+1.blend --args '{"file": ".../studio_small_09_2k.hdr", "strength": 1.2, "rotation_deg": 90}'`
   adds it for glossy rays only (a Light Path "Is Glossy Ray" mix on the world). The sky, the wall and the light they
   cast stay as they were; the metal gains long, soft rectangular highlights with dark bands between them, which is what
   a product photographer builds with flags and strip boxes.
3. Rotate until a broad highlight sits down the middle third of the part and dark edges frame it. Try four rotations at
   draft size on one sheet and keep the one that shapes the part; do not judge from one angle.
4. Brushed metal (roughness 0.3-0.5) smears the bands softly, which is right; a fully glossy surface shows the softbox
   edges crisp, so keep strength at 1.0 or below there.

5. Look at neighbouring faces of the metal in the draft. On a faceted or curved body each face should have its own
   brightness, and at least one should carry a gradient or a reflected shape. When all faces share one pale tone the light
   is too even: take a front card away before adding anything. When a face is plain black, it needs something to reflect.

The same mix serves chrome trim, glass edges, car paint and wet floors. A scene that is *about* a room (an interior with
a window) uses the room HDRI for everything instead.

## Mood

Decide which source sets the mood (the warm window, the cold sky, the practical lamp) and keep it the strongest. The
light check prints the mood light's energy beside the world strength; when the world wins, the mood is lost to a grey
ambient. Contrast ratio follows the key: high-key product work is soft and open; low-key drama keeps fill low or
absent. There is no fixed ratio; judge on the draft.

## Darkness

Night and low-key scenes still need a readable subject: a rim or a practical, not a lifted world. Black is part of the
image only when the brief says so.
