# What deck-check finds

```
deck.mjs check my-deck                  every page
deck.mjs check my-deck 3,5-7            some pages
deck.mjs check my-deck --json           for a script
deck.mjs check my-deck --text talk.pptx the text of a PPTX: WORD and FACT only
deck.mjs check other.html               a built deck that shows page n at #n as .slide.on
```

Exit 0: no failure (warnings allowed). 1: at least one failure. 2: no Chrome, or a deck that cannot be read.

| Code | Fails when | Usual repair |
| --- | --- | --- |
| CROP | less than 98.5 % of a picture shows and the lost strip is 1 px or more; a warning on a cover, contents, section or closing page | give the box the shape of the picture |
| LOW | a picture is shown over 1.1 times its own pixels; a warning when only a 1920 screen does | find the larger original |
| BROKEN | a picture does not load | mend the path |
| DUP | one picture stands twice on a page | drop one |
| CLIP | over 2 px of a text is cut off | shorten the text or enlarge the box |
| SAFE | text ends below y 680 | move it up |
| SMALL | text under 12 px; body text under 20 px in a `lecture` and 18 px in a `briefing` | enlarge it |
| EMPTY | one empty rectangle takes over 15 % of the body; a warning over 8 % | enlarge the picture or add a second one |
| THIN | under `Profile: academic`, under 70 % of the body holds anything or under 300 letters stand outside the pictures; a warning under 74 % and 450 letters. In a `lecture` or a `briefing` under 40 %, a warning under 50 % | a second piece of evidence, the conditions, the key values; see `pictures.md` |
| NOPIC | the pictures of a content page cover under 6 % of it together; a picture under 48 px on a side does not count. Under `Profile: academic` also under three pictures | harvest one, or write `data-nopic="reason"` |
| OVERLAP | two texts cover each other | move one |
| CONTRAST | under 4.5 to 1, or 3 from 24 px (bold from 18.7 px) | darken the text or calm the ground |
| CENTER | the text of a label box stands over 3 px and 6 % of the height off its middle; a box with a picture in it is not judged | centre it |
| PAD | opposite inner margins of a card differ by over 8 px and 1.5 times; a warning when the only fault is more room at the bottom | even them out |
| RANK | source text as large as body text, or one role in two sizes on content pages | use the size in `deck-tokens.json` |
| EMPH | a long card (60 Hangul letters or 25 English words) has no key phrase, or several; a warning when over 25 % is marked | mark one phrase |
| TITLE | a title is a sentence or a claim: a Korean ending such as -다, -니다, -요, -음, -함 or -됨, an English finite verb or final period | name the topic; the claim goes into the lead. A warning for a card or plot heading |
| LEAD | a content page has no `data-role="lead"`, under every profile but `default`; a warning when it runs over one line | write the result of the page in one line under the title |
| WORD | a word about making the deck, a private word or picture, or an abbreviation not explained at first use (a warning for a built deck without a ledger); a warning for words a talk may well be about, such as approval, draft and recording | reword; explain it in brackets or under Terms |
| STATE | the still page, the end of the motion and the second visit show different text, reported once per page | write the final text into the file |
| FACT | a number with a unit has no `data-fact`, or differs from `facts.json`; a warning for bare numbers of three digits | add the row and its source |
| BAKED | never fails: a drawing that reaches the edge of its file is listed under `look` | open the file and see whether it was cut before |

RANK, EMPH, TITLE and LEAD need `data-role`; FACT needs `facts.json`. The report says which codes did not run.
Text inside a drawn SVG is checked for WORD and FACT only. Text inside a picture file is not read at all: look at it.

## Exceptions

`data-ok="CROP: a round portrait"` on the element, or on a box around it, accepts that code there. Several are parted by
`;`. The reason is required and the report prints it. Do not accept a finding only to make the check pass.

## Known wrong findings

Measured on a finished 38-page talk that its owner had accepted: 15 failures, 5 of them wrong. Expect these, look, and
accept them with a reason:

- STATE on a page whose player runs in a loop and changes its caption.
- DUP when one logo stands beside two separate entries.
- PAD on a card that holds other cards, or whose picture is centred in the space above the text.
- NOPIC on a page of small pictures that lies just under 6 %.

What it does not see: that better material existed and was not used, that two boxes should change places, that a line needs
more weight. In a first draft of 33 pages it caught every note about a cut picture, about half of the notes about unused
material and few of the notes about layout. Those need the story check and a reader.

## Thresholds

They stand in `profiles/default.json`. Another file in `profiles/` may change single values under `"check"`; `Profile` in `brief.md` or
`--profile name` chooses it. A clean report means that none of these faults was found, not that the page is good. Look at every page.

Why some stand where they do:

- NOPIC adds the areas up. Asking for one picture of 6 % failed 17 sound pages that carried several middling pictures;
  the sum fails one, and still fails a page of small icons.
- CROP leaves out a strip under 1 px, which is rounding in a small drawn icon, and only warns on a cover, where a cut
  picture is a choice.
- EMPTY and NOPIC judge content pages only: contents and section pages are empty on purpose.
- THIN counts cells of 24 px that are not one flat colour. An accepted 38-page talk had 74 % or more on every content page;
  a first draft its owner rejected had under 60 % on 11 of 26 pages. EMPTY sees only one large hole, so a page that is airy
  all over passed it. Accepted on more than a quarter of the content pages, it fails on all of them.
- PAD only warns about room at the bottom: the text is shorter than its card, and EMPTY judges the size of the hole.
