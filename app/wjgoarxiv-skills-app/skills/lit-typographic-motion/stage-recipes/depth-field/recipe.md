# depth-field: a 2.5D scene whose blur grows with distance

Five flat paper ridges sit 7, 9.5, 12.5, 16 and 20 scene units from one camera (a 50 mm lens at f/5.6, sliding sideways), with lights of one size on their edges. `createDof` from the depth kit blurs each pixel by its own distance from the focal plane. The treatment is `depth: "3d"`, so it renders on the GPU rung.

- Blur per depth unit: at focus 7 the blur radius grows 5.1 px for each unit of distance from the focal plane, 1.5 px at focus 12.5 and 0.6 px at focus 20 (the thin-lens formula in `depth-math.js` with this page's numbers).
- The five layers at focus 7 blur 0, 9.3, 15.6, 20.0 and 23.1 px, under the kit's 24 px cap, so every layer is softer than the one before it.
- Focus: 7, then 12.5 from 3.2 to 4.4 s, then 20 from 6.4 to 7.6 s, each an inOutSine pull.

Use: put `treatment.json` in a run folder and `index.html` in its `stage/`, then render the board.
Change first: the `FOCUS` keys, then `FSTOP`. At f/2.8 the far layers reach the 24 px cap at focus 7 and stop growing.
