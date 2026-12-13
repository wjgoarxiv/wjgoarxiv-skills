# Direction contract

One file per candidate. The fields come first, one per line; the blocks follow. Write for the
person who will build the page without having talked to you.

```markdown
mode: persuade | operate | read | experience
rut: the default page for this brief, in one line, which this direction avoids
subject: the one thing the first viewport is about
imagery: photograph | render | drawn illustration | composition as image | <other, named>
colour: two or three words from the colour vocabulary
light: one sentence: where the light comes from and what it does
display_vh: height of the largest type as a percent of the viewport height
style: two or three words from the style vocabulary
interaction: the one authored interaction, or "none"

## THESIS
One sentence a stranger could repeat. It names the subject and the angle.

## OWN-WORLD
The objects, materials, printed matter and places this page borrows from. Nouns, not adjectives.

## STORY
What the reader sees first, second, third. A page is a sequence.

## FIRST VIEWPORT
What fills the frame at 1440 and at 390: the subject's share, where type sits, what overlaps what.

## IMAGE PLAN
Persuade and experience pages only. One line per section: the image it carries (which view of the
subject, under the same light), or the reason it is type only.

## FORM
Columns, rhythm, what breaks the grid and where. How captions, numbers and labels are set.

## FINISH
Selection, focus, cursor, scrollbar, hover; the one thing that moves; what is left out on purpose.
```

## Modes

| Mode | The page is for | Ambition |
| --- | --- | --- |
| persuade | deciding in one visit: landing, launch, portfolio | high; one subject, poster scale |
| experience | being looked at: showcase, campaign, title page | highest; the concept is the page |
| read | reading at length: docs, article, report | type and rhythm; quiet |
| operate | working in it daily: dashboard, settings, admin | low; content first, nothing ornamental |

## Vocabulary

Pick axis words from these lists so candidates can be compared. A new word is allowed when none fits.

- **style**: minimal, clean, typographic, large type, editorial, textured, 3d, big background image,
  long scrolling, geometric, retro, interactive, illustrated, collage, brutalist
- **colour**: light, dark, muted, earthy, vibrant, monochrome, high contrast, gradient, duotone
- **imagery**: photograph, render, drawn illustration, composition, collage, data
- **interaction**: scroll-driven, transitions, pointer-reactive, draggable, none

## What the first viewport should settle

- One subject, and its share of the frame. In strong read-once pages it takes most of it.
- The largest type as a share of viewport height. A fifth to a third on persuade and experience
  pages; the check refuses less than 18.
- The smallest type. Body and captions at 11 to 14 px beside the display line; little in between.
- Overlap. What sits in front of what: object over type, type over image, tile across wordmark.
- What is absent. Name two things the default page would have that this one does not.

## Using the blocks while building

- THESIS is the test for every section: one that does not serve it goes.
- FIRST VIEWPORT becomes the lock's moment note and is checked on the 1440 and 390 screenshots.
- FINISH is a checklist at the end of the build, after the probe is clean.

## Korean display type

Hangul fills its square, so the numbers that work for Latin capitals are wrong for it.

- **Leading.** Latin display lines hold at 0.86 to 0.98. Hangul needs 1.1 to 1.2, or stacked lines touch.
  A seed sets them apart: `display_leading` for Latin, `display_leading_korean` (default 1.16).
- **Tracking.** Tighten Hangul display lines by 0.02 to 0.04 em at most. Latin poster tracking
  (-0.05 em and beyond) makes syllables collide.
- **Size.** A Hangul line reads heavier than a Latin line at the same size. Declare `display_vh`
  for the Hangul line and set a Latin line beside it 10 to 15 percent larger.
- **Breaks.** Set `word-break: keep-all` on display lines and break by hand at a phrase boundary;
  a line never ends on a particle left alone.
- **Mixing.** One Latin word inside a Hangul headline is a figure, not a font change: keep the
  weight, drop the capitals.
- **Faces.** The kit carries Pretendard. Its 800 and 900 weights hold poster scale; a serif or
  display Hangul face needs the project to supply the file and its licence.
