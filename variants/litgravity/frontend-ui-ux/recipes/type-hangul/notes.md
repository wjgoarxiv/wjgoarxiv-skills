# type-hangul: Korean typed the way a keyboard builds it

Use when: a short Korean line should appear as if someone is typing it: a reply, a search hint, one headline.
Not when: the text is not Korean, it is long (every syllable takes two or three strokes), or people need it at once.

Settings that matter
- `TypeHangul.type(selector, options)` types into every element the selector matches.
- `text` is the line to type; without it the element's own text is typed.
- `intervalType` is milliseconds per jamo, 120 by default. 40 to 70 keeps a sentence under five seconds.
- `humanize: 0.4` varies each stroke by up to 40 percent. `append: true` adds to what is there.
- It fires `th.startType`, `th.beforeType`, `th.afterType` and `th.endType` on the element.
- There is no stop call. Before typing again, swap the element for a fresh copy, as the recipe does.
- Reserve the final height with a hidden copy, or the page jumps as lines are added.

Reduced motion: write the whole string with `textContent`.
Without script: the first answer is in the HTML. The question buttons stay hidden.
Screen readers: hide the typing element and say the full line once in a live region.

In an existing project: give each typing element its own id and remove it on unmount to end its run.
