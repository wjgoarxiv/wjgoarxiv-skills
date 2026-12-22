# Environment light on the web

## The HDR

`kit/env.js` `useEnvironment(scene, url, { intensity, rotationDeg, background, blur })` loads an equirect HDR and
assigns it to `scene.environment` (and `scene.background`) with `environmentIntensity` and `environmentRotation`. No
PMREM step is needed by hand: the renderer prefilters scene environments itself. Fetch HDRIs with 3d-assets
(1k for background light, 2k to 4k when the HDR is seen sharply behind the subject).

Rotate the environment to place its brightest area where the key light should come from; check it on a grey card
before building materials.

## Outdoor scenes: one sun

An outdoor HDR's sun is a tiny, extremely bright spot. Rasterised, it gives no shadows; path traced, it is a source of
fireflies. Replace it: `addSun(scene, { elevationDeg, azimuthDeg, intensity })` adds one shadowed directional light at
the sun's position, and the HDR keeps the sky. Read the sun's elevation and azimuth off the HDR (the brightest pixel's
row and column) so the shadows agree with the sky.

## Metals need something to reflect

A metal shows its environment, not its base colour. In a plain studio HDR it reads as grey plastic. Give metals a
studio HDR with bright softboxes, or add a few emissive cards out of frame, and judge them from the angle they will be
seen at.

## Calibrate exposure

Capture with `calib=1` in the page query (the starter page puts an 18 % grey card and a white sphere on the line of
sight, facing the camera):

    node P/lib/web/capture.mjs --page site/ --out calib.png --query "model=scene.glb&env=sky.hdr&calib=1"

The line `calib: pass grey card 0.42 (band 0.3-0.55), white sphere peak 0.59` means mid-grey lands mid-tone and white
keeps detail. Out of band: change `toneMappingExposure` or the environment intensity and capture again. Keep
`calib.png` with the delivery.
