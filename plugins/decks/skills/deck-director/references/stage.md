# The slide stage

A deck is a folder. You write `slides/` and `css/`; the build only reads them.

```
my-deck/
  slides/01-title.html   one <section class="slide"> per file, played in file-name order
  css/base.css           looks shared by every page; init writes a start look for the layouts of `page-layouts.md`
  css/<lane>.css         looks of one lane, when several people or agents work at once
  assets/                pictures and films, linked as ../assets/name.png
  out/                   made by the build, safe to delete
  .history/<n>/          made by snapshot
```

| Command | What it does |
| --- | --- |
| `deck.mjs init my-deck` | Makes the folder. Refuses a folder that already holds a deck. |
| `deck.mjs build my-deck` | Joins the slides into `out/index.html`. |
| `deck.mjs build my-deck --lane intro` | Joins only slides with `data-lane="intro"` into `out/preview-intro.html`, with `base.css` and `intro.css`. Lanes can build at the same time. |
| `deck.mjs pdf my-deck` | Prints `out/deck.pdf`, one page per slide, in the finished state. |
| `deck.mjs check my-deck` | Measures every page and lists what is wrong; see `check-codes.md`. |
| `deck.mjs snapshot my-deck` | Copies slides, css and ledgers to `.history/<n>/` before a large change. |

Exit code 0 is done, 1 means the deck needs work, 2 means Chrome is missing or the command was wrong.

## What a slide may carry

The page is 1280 by 720. Keep text above y 680. `#5` in the address opens page 5.

| Mark | Meaning |
| --- | --- |
| `data-kind="cover｜content｜divider｜closing"` | Kind of page. Only `content` pages must carry a picture. |
| `data-role="title｜lead｜heading｜body｜label｜source｜card"` | What a text or box is, so sizes can be compared between pages. |
| `data-scene` | The picture of a `lecture` that shows the thing being done. |
| `data-decision` | The box of a `briefing` that says what is asked. |
| `var(--accent)` and the other colours | The build sets them from `deck-tokens.json`. |
| `<mark class="key">` | The key phrase of a card, one per card. |
| `data-fact="id"` | This number comes from that row of `facts.json`. |
| `data-count` | The number runs up to its written value in 0.3 s. |
| `data-in`, with `data-step="1｜2｜3"` | The element enters, 0.05 to 0.15 s after the first ones. |
| `data-at="2.5"` | A highlight that comes up 2.5 s into the film of its page. |
| `data-nopic="reason"` | This content page has no picture on purpose. |
| `data-ok="CODE: reason"` | A finding of the checker is accepted here. The report prints it. |

## Motion

Entrances take 0.2 s and start at most 0.15 s late, so a page is complete within 0.35 s. There is no
page transition. With reduced motion, in print and on a second visit a page shows the same finished text.
Write the final value in the file; never write a half-way state.

A film starts by itself. Give it a `poster`, an `alt` and an `.mp4` file; one film per page. A highlight
with `data-at` marks something that is already on the page, so a speaker who moves on early loses no text.
