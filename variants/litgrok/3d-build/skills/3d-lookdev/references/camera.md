# Camera by shot type

Pick the shot type in the brief first; the camera follows from it. `lib/checks/camera.mjs` holds the same ranges and
fails a value outside them unless the brief sets it (`shot.focal_mm`, `shot.fstop`, `shot.dof`). Focal lengths are
full-frame (36 mm sensor) equivalents.

| Shot | Focal | f-stop | Depth of field | Why |
| --- | --- | --- | --- | --- |
| product | 70-200 mm | f/2.8-16 | on | Long lenses flatten perspective, so the product keeps its true shape; a soft background separates it |
| interior | 14-35 mm | f/4-11 | usually off | Wide enough to show the room; keep verticals straight (camera level, shift instead of tilt) |
| portrait | 70-135 mm | f/1.4-4 | on | Flattering proportions, shallow focus on the near eye |
| street | 24-50 mm | f/2-11 | either | A human field of view; the viewer feels present |
| landscape | 14-200 mm | f/5.6-16 | usually off | Sharp front to back; a long lens compresses layers of hills |
| macro | 60-200 mm | f/2.8-22 | on | Focus depth is millimetres; stop down or the subject goes soft |

## Focus

- Focus on an object (`dof.focus_object`), not a distance: it follows the subject through a move. For a product, an
  empty at the front edge of the label; for a face, the near eye.
- Real lenses give about 1/3 of the sharp zone in front of the focus point and 2/3 behind at normal distances.
- `lib/checks/dof.mjs` computes the near and far limits from the lens and output size. A large subject (a building, a
  room) with a sharp zone much thinner than itself reads as a toy model; it fails unless the brief asks for a miniature.
- Aperture blades: 6 to 9. Rounded bokeh comes from more blades; very few blades read as a cheap lens.

- Shallow is for what surrounds the subject. In a macro the plane of focus lies along the part people came to see: turn
  the camera towards that face or stop down until its engraving, edges and tip are all sharp, then let the page or the
  desk fall away. A nib sharp only at the tip, with its engraving a smear, reads as a missed shot.

## Motion blur

Film looks use a 180-degree shutter: `render.motion_blur_shutter = 0.5` (the fraction of a frame the shutter is open).
Fast, crisp sports looks use 0.25 or less; dreamy streaks 0.75 or more. Stills of moving things need blur too.

## Framing

- Leave room in the direction the subject faces or moves.
- Put the horizon off-centre unless the shot is about symmetry.
- A camera at the subject's own height reads as documentary; slightly below makes it heroic; high above, catalogue.

## Moves

`scripts/move.py` plans the two moves people ask for most and leaves keyed frames of one camera, `cam-move`.

- **Push** (`{"move":"push","target":["R-101.12 "]}`): from the scene's camera to a square, close view of one thing. Name
  the thing the shot is about (the window, the dial, the label), not the machine it sits on. A push that stops while the
  subject is still small has no point: the last frame should show something the first could not, filling about half the
  height or more (`fill`). For a window, focus on what is behind it (`behind`, metres) and stop down to about f/16.
- **Orbit** (`{"move":"orbit"}`): a walk round the subject at eye height, close enough that near things slide past far
  ones. A short arc from a distance reads as a slow pan. It needs a room or a landscape that holds up in every direction.

A target grows by the same share each frame in the middle of a push. Moving the camera by equal metres instead stands
still for the first half and rushes at the end. Check every move with `path_check.py`; for a walk add
`"near": [0.6, 0.25]`, which fails a frame where something within 0.6 m of the lens hides more than a quarter of it.

What the camera ends on has to be worth looking at: a vessel with a dark, empty window or a bare hall behind the subject
loses to a plainer model in a real room.
