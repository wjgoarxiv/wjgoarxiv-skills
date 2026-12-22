# Exposure and view transform

## View transform

Choose it on purpose and record it in the post config (`tonemap.view_transform`):

- **AgX** (default): handles bright, saturated light gracefully; highlights desaturate the way film does.
- **Khronos PBR Neutral**: catalogue and e-commerce colour, where the product's base colour must read true.
- **Filmic**: older scenes made for it.
- **Standard**: only for flat graphics or when matching an sRGB reference exactly; it clips bright light harshly.

Looks (contrast variants) belong to the transform; pick one look, not several stacked grades.

## Judge by numbers

After every render run `node P/lib/checks/exposure.mjs <frame.png> --key normal` (or `high`, `low`, from the brief's
`shot.key`). It reports luma percentiles and the share of clipped highlights and crushed shadows, excluding light
sources seen in frame. Fix exposure in this order: light energy, then world strength, then `exposure.stops` in post.
Never fix a dark scene by lifting gamma.

## Grey card

When colour or level must be exact, drop an 18 % grey plane into a calibration render, measure it with
`exposure.mjs --card x,y,w,h`, and set exposure so the card lands at middle grey. Remove the card afterwards.
