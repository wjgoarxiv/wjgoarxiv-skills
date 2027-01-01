# splitting: one span for each letter, moved by your CSS

Use when: one short heading or name should arrive letter by letter or word by word, and its order means something.
Not when: body text, long headings, or text that changes many times a second. Most headings need no effect.

Settings that matter
- `by`: `chars`, `words` or `lines`. `chars` also wraps words, so lines still break between words.
- Each span gets `--char-index` or `--word-index`. Use it in `animation-delay`; keep the whole run under about 1.5 s.
- It only splits. All motion is your CSS, and so is the reduced-motion rule.
- `force: true` splits an element again after you give it new text.
- Put `aria-label` with the whole string on the element and `aria-hidden` on the spans.
- `splitting.css` makes the letters `inline-block`. Without it a transform does nothing.

Reduced motion: the animation is written only inside `prefers-reduced-motion: no-preference`.
Without script: the heading is plain text and reads as normal. The next button stays hidden.

In an existing project: let the library split an element your framework does not re-render, or split again after each change.
In React, call it in an effect on a ref and key the element by its text.
