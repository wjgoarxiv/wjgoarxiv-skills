# One owner for colour and tone

The image is converted from linear light to display colour once, at the very end. Everything before that stays linear.

## Inputs

- Colour textures (base colour, emissive) are sRGB: `texture.colorSpace = THREE.SRGBColorSpace`. GLTFLoader does this
  for you; textures you load yourself need it.
- Data maps (normal, roughness, metalness, AO, displacement) stay `NoColorSpace`. Tagging one sRGB bends the values and
  shows as wrong roughness or bumpy normals.
- HDR and EXR environments load linear (`HDRLoader`, `EXRLoader`). Never tag them sRGB.

## The one conversion

- `renderer.toneMapping` picks the curve: `AgXToneMapping` for photoreal scenes (soft highlight roll-off, keeps
  saturated lights from turning to flat white), `NeutralToneMapping` for product colour that must stay close to the
  swatch, `ACESFilmicToneMapping` only when matching an existing ACES look. Choose it, never inherit it.
- `renderer.toneMappingExposure` sets exposure. Set it from a calibration capture (`environment.md`), not by eye.
- `renderer.outputColorSpace` stays `SRGBColorSpace` for the web.
- With a post chain the last step owns the conversion: `RenderPipeline` does it unless `outputColorTransform` is false;
  `EffectComposer` needs exactly one `OutputPass`. A `renderOutput()` node plus the pipeline's own transform, or two
  output passes, converts twice: washed-out, flat images.

## What the capture checks

`capture.mjs` logs `tonemap: <curve> · exposure <n> · output <space> · output passes <n>` and refuses any capture where
output passes is not 1. Pages built from the kit report this through `window.__3d.state().colour`.
