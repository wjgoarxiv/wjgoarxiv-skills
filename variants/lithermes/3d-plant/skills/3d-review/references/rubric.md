# The critique rubric

`critique_vN.md` belongs to one scene version (`scene_vN.blend`). It starts with a `Scene:` line naming that file and
holds one table with these seven rows, each `pass` or `fix` (Motion may be `n/a` on a still) and one line of evidence:
a view file, a check line or a receipt field. A row without evidence counts as `fix`, whatever it says.

```markdown
# critique_v3

Scene: scene_v3.blend
Brief: brief.json
Sheet: review.png, review_mirror.png, review_small.png

| Row | Verdict | Evidence |
| --- | --- | --- |
| Shape and proportion | pass | scale: pass tumbler z 0.2 m; three_quarter.png reads as a tumbler, rim even |
| Completeness against the brief | pass | both brief objects present; relations 1/1 pass |
| Materials | fix | materials: flat-roughness on desk; front.png desk reads as plastic |
| Light and mood | pass | lights: mood Key softbox 220 W beside world 0.15; shadow falls left as briefed |
| Composition and camera | pass | camera: 4/4 pass; shot.png subject on the vertical third |
| Motion | n/a | still |
| Technical warnings | pass | frame: pass; exposure: pass normal; fireflies: pass |
```

## What each row asks

| Row | Pass when |
| --- | --- |
| Shape and proportion | Sizes match the brief by the numbers, and every view reads as the object it should be (mirrored too) |
| Completeness against the brief | Every brief object exists and is visible where it must be; every relation and contact passes |
| Materials | The audit passes and each surface reads as its material at the final size |
| Light and mood | The light check passes and the mood source leads; shadows fall where the brief's light would cast them |
| Composition and camera | The camera check passes; the subject sits where the shot type puts it and reads in the small sheet |
| Motion | The path check passes over every frame; movement eases in and out; loops have no seam |
| Technical warnings | Frame gate, exposure and fireflies pass; no lint drift warnings left unexplained |

## Usual misses, checked every time

- Objects floating a few millimetres above what they stand on, or sunk into it.
- Perfectly sharp edges; a single roughness value on a hero.
- A repeat pattern visible in a ground or wall texture.
- Light from nowhere: a highlight or shadow no light in the scene explains.
- A subject that reads only at full size and turns into a blur in the small sheet.
- A shape that looks right only because the eye got used to it: check the mirrored sheet.
- A hero detail from the brief's `seen` list that is blurred, black or burnt out in a full-size crop.
- A library prop whose printed pattern or colour reads as something else at picture size (a flame pattern on a pot looks
  like a fire under it). Swap the prop or its material.
- Text, labels or logos the brief did not ask for (and none that impersonate a real brand).

## The reviewer reads only the sheet and the brief

Write the critique from the three sheets, the brief and the check lines; leave the build history aside so the review
judges the picture, not the intent. When subagents are available, hand exactly those files to a fresh helper and copy
its rows back.
