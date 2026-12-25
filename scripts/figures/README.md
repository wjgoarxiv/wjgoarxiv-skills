# README figures

The scripts that drew the front-page cover, the skill map, the family slices and the skill-plant table.
The front pages (`README*.md`) and `docs/skills*.md` show the pictures. Run the scripts when the skill count or a
family changes, then copy the results into `docs/assets/`.

They need `playwright-core` and a Chromium it can drive, plus the Pretendard and JetBrainsMono NFM fonts.
Install `playwright-core` outside the repository (`npm i --no-save playwright-core` in a scratch folder works);
set `CHROME` to a Chromium executable if playwright's own browser is not installed.

| Script | Makes | Goes to |
| --- | --- | --- |
| `node map.mjs [outdir]` | `skill-map.{en,ko}.{light,dark}.png` and the family slices `{decks,design,video-covers,sheets,3dscenes}.{en,ko}.{light,dark}.png` | `docs/assets/diagrams/`, `docs/assets/families/` |
| `node cover.mjs stills` | four still frames per theme in `stills/`, for checking | not committed |
| `node cover.mjs frames`, then `sh encode.sh` | 252 frames per theme (8.4 s at 30 fps), then `cover-{dark,light}.{mp4,webp}` | `docs/assets/cover/` |
| `node plant.mjs [outdir]` | `skill-plant.{en,ko}{,.dark}.png` | `docs/assets/schematic/` |

Text and layout live in the scripts: the skill names, counts and both languages are in the `T` table of
`map.mjs` and in `cover.html`.

The posters are frame t=0.42 of the cover: render it with `window.render(0.42)`, then `cwebp -q 88` it to
`poster-{dark,light}.webp`.

`plant.mjs` has no source drawing behind it. It paints the design label and the two new table cells over the
committed `skill-plant` PNGs, so it only fits the current layout; a new row in that table needs new coordinates.

`skill-plant` and the `editions-manifold` drawings (`docs/assets/schematic/`) still show the shelf before 3dscenes
(six families); they are not redrawn by these scripts. The family slices now include 3dscenes.
