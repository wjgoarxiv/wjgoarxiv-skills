# Imagery

The image is the part of a direction a style file cannot supply. A contract that names a photograph
or a render commits the page to having one. This file says where the image comes from, how large it
must be, and how it meets the type.

## Where it comes from

| Source | When it fits | What to record |
| --- | --- | --- |
| The person's own photograph or render | They have the product, place or object | File, who made it, permission to publish |
| A render made for the page | The subject is an object that can be modelled; Blender is installed | Scene file, camera, the one light |
| A drawn illustration | The subject is an idea, a process or a person | Drawn as SVG in the world's own line and colour |
| Composition as image | No picture exists and none should be invented | Type, rule and colour arranged as the picture; say so in the contract |
| Licensed stock | Only when the person supplies or approves it | Source, licence, credit line |

A gradient, a blurred blob or a glow is never the image. When the contract names a source and no
image is available, stop and say so.

A render made with `lit-strobe-reel` or `lit-typographic-motion` in `video-covers` can be reused as a
page image: render the still at the size below, and keep the matte the engine writes beside it.

## Size

The source carries twice the widest CSS width it is shown at. A full-bleed image on a 1440 px
layout needs 2880 px; a 1280 px frame stretched over that width reads soft beside sharp type.

```bash
node "$UI_DIRECTION_ROOT/scripts/check-imagery.mjs" <image> --shown 1440
node "$UI_DIRECTION_ROOT/scripts/check-imagery.mjs" <image> --shown 1440 --matte <matte.png>
```

The check exits 1 with the size it needs. Render or export again at that size; do not upscale.

## Meeting the type

Type that sits on top of an image is a caption. Type that the subject passes in front of belongs to
the picture. To get the second:

1. Place the image, then the type above it.
2. Place a second copy of the image above the type, masked by a matte that keeps only the part of
   the subject that should cross the letters.
3. Take the matte from the render (an object or cryptomatte pass) or cut it from the photograph. It
   has the same pixel size as the image, so it follows the image at every viewport.

```css
.hero__plate, .hero__front { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 60% 50%; }
.hero__words { position: relative; z-index: 2; }
.hero__front { z-index: 3; pointer-events: none; mask-image: url("img/subject-matte.png"); mask-mode: luminance;
  mask-size: cover; mask-position: 60% 50%; mask-repeat: no-repeat; }
```

`mask-size` and `mask-position` repeat the image's `object-fit` and `object-position`, so the matte
stays on the subject at every viewport, phone included. In Blender the matte is a second render of
the same frame: the crossing objects get a white emission material, every other mesh a holdout, the
world goes black, and depth of field stays on so the edge is as soft as the picture's.

A hand-drawn `clip-path` polygon holds for one aspect ratio and breaks at the next. Use it for a
first look only.

On a phone, keep the crossing: crop the image to the subject and let one word cross it, in place of
stacking the words under a small picture.

## One image is not a page

Write the IMAGE PLAN block of the contract: for each section, the image it carries or the reason it is
type only. A page whose first screen has the only picture loses its world after one scroll. Two or
three views of the same subject under the same light (wide, close, detail) carry a page further than
five unrelated pictures.

## Text over the image

Measure contrast on the pixels under the text, at the viewport sizes the page ships. A scrim earns
its place only where a measurement fails, and it takes the world's canvas colour.
