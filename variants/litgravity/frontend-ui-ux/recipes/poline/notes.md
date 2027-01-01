# poline recipe

Use when: you need an ordered run of colours between two or more fixed ones (series, stripes, steps).
Not when: the colours carry meaning on their own or must meet a contrast rule. Check each one before putting text on it.
Reduced motion: the library moves nothing. The only fade is a CSS transition, which the kit already stops.
Without script: the scarf shows the two accent tokens in turn and the week numbers stay. The button is hidden.
In an existing project: read the anchors from your own tokens, as here, and write `colorsCSS` into custom properties.

Settings, from poline 0.13.1:
- `anchorColors`: list of `[hue, saturation, lightness]`, hue 0-360, the rest 0-1. Default is a random pair.
- `numPoints`: points between each pair of anchors. Two anchors give `numPoints + 2` colours.
- `colorsCSS`, `colorsCSSlch`, `colorsCSSoklch`: the same colours as CSS strings.
- `shiftHue(degrees)` turns every anchor; call your paint function again afterwards.
