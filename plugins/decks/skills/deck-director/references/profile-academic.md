# Profile: academic

For a talk that rests on papers, data and figures: a job talk, a thesis defence, a conference or project talk. Name it
in `brief.md` under Profile, where `deck.mjs check` reads it, and put `profile: academic` in the
frontmatter when `lit-pptx` draws the deck. A pitch, a launch or a short report does not need it.

What the user says wins over every line here. Write the user's exception into `brief.md`.

| Topic | Default | Why | Exception |
| --- | --- | --- | --- |
| Pictures | Show a picture whole. Use the user's own and published figures first; a drawing skill makes what is missing or too poor (`pictures.md`). A box may hold several, and a study page shows 4 to 12. Icons do not count as pictures. | The audience judges the evidence, and a cut axis or label is lost evidence. | A detail cut on purpose, with the whole picture on the same or the previous page. |
| Titles | A topic label, never a sentence: a noun phrase naming the subject and the measure, on one line. Pages that belong together share a group name with a Roman number and a colon ("Study II: Phosphorus uptake by firing temperature", "수행 연구 II: 소성 온도별 인 흡착량"); the part before the colon is bold. A number that means nothing to the listener stays out. Headings of cards and plots follow the same rule. | A title tells where the talk is; a sentence up there reads as a slogan and says the result before the evidence. | The user wrote the sentence and wants it. |
| Lead | One line under the title carries the result, with two or three words in bold. Korean leads end in a noun ("…에서 최대, 그 이상에서 감소"). | A label alone hides the point; the lead says it at the same place on every page. | Cover, contents, divider and closing pages. |
| Plots | All four spines, ticks inward, a pale grid behind the data. Every plot of the deck looks alike. | A closed frame is how the field prints its figures. | A paper's own plot stays as printed. |
| Paper figures | Labels inside a paper's figure stay as they are, even when small. | Redrawing them can change the source. | Enlarge the one panel the page speaks about. Redraw a plot that carries a page, from written numbers or from the coordinates of a vector plot (`pictures.md`), as "redrawn from" with the source. |
| Empty space | Fill it with evidence: a larger or a second picture, the conditions, key values. No repeated or decorative text. | People of the field judge the evidence on the page; an airy page looks unfinished to them. | A title, a divider or one statement that should stand alone. |
| Order of size | Body text is larger than its source. A role has one size on all pages. Text stands in the middle of its shape. | Size tells the eye what to read first; a changing size reads as a mistake. | Cover and divider pages have their own sizes. |
| Emphasis | One key phrase per card, bold and highlighted together, on every content page. Mark the idea or the conclusion, not the number of an example. | Two marks in one card cancel each other. | A card of one short line needs none. |
| Sources | One short line directly under its box: first author, journal, year. No explanation. | The audience only needs to find it again. | Several boxes from one paper share one line below them. |
| Logos | Use the official mark unaltered, never redrawn or recoloured, and record its source in `assets.json`. Show a mark once per page. | A drawn imitation looks careless and may break the owner's rules. | No official file found: write the name in text. |
| Tone | The terms of the field, each explained once: "흡착", "측정 항목", "비교구", in titles, leads, cards and headings alike, not everyday paraphrases ("붙잡는다", "잰 것", "아직 모르는 것") or the voice of a manual ("how to read this figure"). Card text in short noun phrases; full sentences belong to the spoken text. No boasting. | Specialists hear a paraphrase as uncertainty. | An audience from outside the field. |
| Words | Nothing on the page about how the deck was made: no production method, internal numbers, author sorting, approval or record words. Explain an abbreviation or place at first use, with a few words or a small map. Do not call a drawing a photo, or equipment the user's own unless the user said so. | The audience did not see the preparation, and a wrong label is a false claim. | A method that is itself the topic of the talk. |
| Colour and line | A box colour or a dashed line needs a legend or a meaning seen at once. | People look for a meaning in every difference. | One neutral colour used for all boxes. |
| Scope | One example must not make the whole topic look that narrow: say what it is an example of. Give the date with every recent development. | Listeners take the example for the field, and "recent" ages. | A talk about that one case. |
| Teaching scenes | Show one scene of the thing being done before any table about it. Put an isometric drawing and a 3D picture of it side by side. | A table is understood only after the thing itself; the drawing explains and the picture convinces. | An audience that does this work daily. |
| Motion | Every element may enter, and the page is complete within 0.35 s. No page transitions. | A speaker who jumps back must not wait. | A film or a step that the speaker starts with a key. |
| Files | Deliver one file, with the pictures in their original quality. No version number in the file name. | Two files lead to the wrong one being shown. | The user asks for a second format. |

## What the tools do with it

- `check` fails a page of which under 70 % holds anything, with under 300 letters (THIN) or under three pictures (NOPIC). Everything else is as
  in `default.json`; the other lines above are for the writer and the reader checks.
- `lit-pptx` with `profile: academic` keeps one title treatment through the deck, accepts repeated layouts as
  advisories, and takes colours from `tokens: deck-tokens.json`. Overflow, contrast, sentence titles, empty pages and
  missing sources still fail.
- Sizes for `deck-tokens.json`: title 38, lead 20, body 15, label 13, source 12; body 18 only on a teaching page with few words. In a large hall with a distant screen use
  body 22, label 18, source 13 and fewer words.
