# The ledgers

A deck keeps its state in files and nowhere else. A new session, or one whose conversation was shortened, runs
`deck.mjs status my-deck` and reads the stage reached, what is open and the next step. `deck.mjs ledger my-deck`
prints one line per problem and exits 1 while there is any.

A page is always named by its file name without `.html`, such as `03-loss`. Renaming a slide file means renaming it in
the ledgers too; `ledger` names every place that was missed.

## brief.md

Seven lines: `Audience`, `Minutes`, `Place`, `Format`, `Profile` (`academic`, `lecture`, `briefing` or
`default`; `ledger` and `check` read it), `Deadline`, `Forbidden` (write `none` when nothing is forbidden).
Below them a table with every sentence of the request, word for word:

| Requirement | Slides | Reason |
| --- | --- | --- |
| Show where the water is lost. | 03-loss, 04-tank | |
| Cover the cost. | omitted | no cost data was supplied |

## story.md

One block per page, in speaking order, written before the slide:

```
## 03-loss
Kind: content
Title: Water balance of the house
Lead: One third of the water leaves through the drain
Message: One third of the water is lost.
Say: What is spoken on this page, in full sentences.
Bridge: The sentence that leads to the next page.
Question: A likely question, and its answer.
Minutes: 1
Figures: loss.svg
Draw: tank-cutaway.svg = figures:lit-schematic, the tank opened to show the filter
```

`Title` names the topic and is no sentence. `Lead` is the one line below it that carries the result. `Message` is what
the listener should keep, in a full sentence; it is not shown. `Profile: academic` asks for a `Lead` and for three pictures
on every content page, `lecture` and `briefing` for a `Lead` and one picture. A `lecture` needs a picture marked
`data-scene` before its first table, and the first content page of a `briefing` a box marked `data-decision`.

`Draw` is optional and plans new pictures (`pictures.md`): one line per page, several pictures separated by `;`. `Kind` is `cover`, `content`, `divider` or `closing`; content is the default. Every page but the last needs a `Bridge`.
A content page needs a `Question`, and either pictures or `Figures: none: reason`. The minutes may not add up to more
than the brief allows.

Close the file with `## Terms`, a table of words the audience may not know: `Term`, `Explanation`, `First page`.

## facts.json

A list. Every number on a slide sits in an element with `data-fact="id"`, and its text must equal value and unit.

| Field | Content |
| --- | --- |
| `id` | short name |
| `value`, `unit` | as shown; `unit` is `""` for a bare number |
| `pages` | every page that shows it |
| `source`, `quote`, `read` | where it stands, the words there, the date you read it |
| `state` | `current`, `planned` or `withdrawn`; a withdrawn fact may stand on no page |

Never fill in a source you did not open.

## assets.json

A list in the shape `3d-assets` writes (`source`, `id`, `name`, `url`, `author`, `licence`, `retrieved`), with seven more
fields: `made` (`harvest`, `user`, the skill that drew it, or `hand: why no skill`; harvested rows may leave it out), `file` (name in `assets/`), `figure` (number in the paper), `pixels` (`[width, height]`), `rights` (what allows
its use here), `pages`, `caption`. Pictures found by `harvest` also carry `places`, `near`, `note` and `sha256`, and may wait
with open fields until a page uses them.

## deck-tokens.json

The look, read by every skill that draws for the deck: `stage` (`width`, `height`), `color` (`ground`, `ink`, `muted`,
`line`, `accent`, `accent2`), `font` (`body`, `mono`), `size` (`title`, `lead`, `body`, `label`, `source`).

## rounds.json

What each review round found (`review.md`).

## notes.json

The user's remarks, written by `deck.mjs notes` (`notes.md`).

## private.json

`words` and `pictures` (SHA-256 of the file) that must not appear in the deck. It stays on this computer: `init` lists it in
`.gitignore`. Leave it out of messages and reports, and say how many hits there were, not which words.
