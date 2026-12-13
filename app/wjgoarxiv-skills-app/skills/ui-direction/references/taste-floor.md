# Taste floor

Short on purpose. The brief wins over everything here except the hard limits at the end.

## Effects by mode

An effect is on only when the world declares it and the mode allows it.

| Effect | persuade | experience | read | operate |
| --- | --- | --- | --- | --- |
| grain as dither on a gradient or image | yes | yes | no | no |
| depth: blurred far and near layers | yes | yes | no | no |
| pointer-reactive light or parallax | one per page | one per page | no | no |
| glass (backdrop blur) | over imagery only | over imagery only | no | no |
| shader or canvas hero | no | one per page | no | no |
| scroll-driven scene | one per page | yes | no | no |

Each one turns into noise in a known way:

- **Grain** over flat colour is a dirty screen. It earns its place only where it hides banding.
- **Depth** with nothing in focus is fog. One layer is sharp and is the subject.
- **Pointer light** that follows the cursor everywhere is a toy. It lights one object.
- **Glass** over a flat ground is a grey box. It needs a picture behind it.
- **A shader hero** that would not hold as a still is a screensaver.

The removal test settles each: take the effect away. If the page loses nothing, leave it out.

## Timid tells

Signs a page played safe. Any two together mean the direction was not followed.

- The largest type is under a tenth of the viewport height on a persuade page.
- Every section has the same width, padding and heading size.
- The first viewport could belong to any other company in the category.
- The image is a gradient, a blob or an abstract mesh.
- Three equal cards with an icon, a heading and two lines.
- Nothing overlaps anything.
- The accent colour appears only on buttons.

## Hard limits

These hold whatever the brief says.

- Text contrast 4.5 on every ground it can sit on, in both themes; measured on the worst frame when
  the ground is an image or moves.
- `prefers-reduced-motion` gets a still version of every moving thing.
- `prefers-reduced-transparency` and browsers without `backdrop-filter` get a solid surface.
- No flashing above three times a second.
- Imagery is sourced with a licence that allows the use, and credited, or it is drawn for the page.
