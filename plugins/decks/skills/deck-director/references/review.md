# Review rounds

Two or three rounds, never more. `deck.mjs rounds my-deck` reads `rounds.json`, counts, and says whether to go on. It exits
0 when the review may stop.

## One round

1. Run `ledger`, `check` and `pdf`. Give readers `out/deck.pdf`, `story.md`, `facts.json` and the sources, not your own opinion of the draft.
2. Start fresh readers, **three at most at the same time**. One reads the whole talk for `facts`, `contradictions` and `spoken`.
   The others take one section each, as `rounds` prints them, for `ten-seconds` and `figures`, and from round two for
   `changed`. Without subagents read each lens in its own pass and say so in the reply.
3. Give every finding to a **refuter**, a fresh reader who did not make it. The refuter opens the page and the source and
   tries to show that the finding is wrong.
4. Write the round into `rounds.json`, refuted findings too. Mend what was accepted, and run both checks.

## The six lenses

| Lens | Question |
| --- | --- |
| `facts` | Does the source say this, today, in this unit? Is it still valid, or was it withdrawn? |
| `contradictions` | Do two pages, or a page and its spoken text, give another value, name, order or direction? |
| `ten-seconds` | Can someone from another field say after ten seconds what the page tells? Is it too full, or too detailed? |
| `spoken` | Read `Say` and `Bridge` aloud. Where does it break? Which word is new to the listener? |
| `figures` | Does the figure show what the text beside it says: values, labels, arrows, order, colours with a meaning? |
| `changed` | Is every repair of the last round right, and did it break something on its page or on another one? |

A page that is too full or hard to grasp is a finding, never a matter of taste. A preference without a reader who would
misunderstand something is none.

## The brief for a reader

"You see this talk for the first time. Look at pages X to Y with these questions: (the lenses). Report each fault with the
page, one sentence, and the evidence: the exact words, or what the figure shows. Say nothing about what is good. If you
find nothing, say so." Do not hint at what you expect to be found.

## rounds.json

```json
[{ "round": 1,
   "lenses": ["facts", "contradictions", "ten-seconds", "spoken", "figures"],
   "findings": [{ "id": "r1-01", "pages": ["04-tank", "09-loop"], "lens": "contradictions",
     "claim": "The tank has two sizes.", "evidence": "page 4: 12 m³; page 9: 10 m³",
     "verdict": "accepted", "checked": "opened both pages and facts.json: 12 is right", "caused_by": "" }] }]
```

| Verdict | Meaning |
| --- | --- |
| `accepted` | it stood up; mend it |
| `refuted` | the source or the page shows that it is wrong; `checked` says where |
| `owner` | only the user can know; change nothing, collect the questions and ask them together |

`caused_by` is the `id` of the accepted finding whose repair made this fault. Look for it honestly, in `.history/` when
needed: when half of the accepted findings of a round come from repairs, another round does more harm than good, and
`rounds` says stop.
