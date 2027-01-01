# rough-notation: pen marks over real text

Use when: a reader must catch two or three facts in a short text, such as a price, a date or a changed clause.
Not when: every line is marked, the text is long reading, or the mark is the only sign of meaning (say it in words too).

Settings that matter
- `type`: `underline`, `box`, `circle`, `highlight`, `strike-through`, `crossed-off`, `bracket`.
- `color` is a string; read it from a token. For `highlight` take a pale one, such as the accent wash, so text stays readable.
- `annotationGroup([...]).show()` draws them one after another, in the order you list them.
- `animationDuration` defaults to 800 ms. `animate: false` puts the mark there at once.
- `multiline: true` marks each line of wrapped text. Without it, keep the marked words on one line (`nowrap`), and keep them short.
- Start after `document.fonts.ready`, or the marks are measured around the wrong font.
- `circle` runs outside its words, and with little padding it crosses them. Use `padding: [6, 12]`, the same side margin and a line height of 2.

Reduced motion: set `animate` to false, as the recipe does, so the marks are simply there.
Without script: the text reads as normal with no marks. The toggle stays hidden.

In an existing project: call `remove()` on unmount. It redraws on resize by itself; call `show()` again after the words change.
