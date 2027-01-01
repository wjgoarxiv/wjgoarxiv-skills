# glitched-writer: one string turns into the next

Use when: a short value changes while the reader watches and the change should be noticed: a board, a status, a code.
Not when: sentences, numbers people compare (they are unreadable mid change), or text that updates every few seconds.

Settings that matter
- From the script file the class is `GlitchedWriter.default`. `new GlitchedWriter.default(element, options)` once for each changing element, then `write(text)`.
- `glyphs` is the set it scrambles through. Match the text: capitals and digits for a board. The default includes zalgo marks.
- `steps` counts scrambles for each letter, `interval` and `delay` are milliseconds. Ranges `[min, max]` are random.
- `maxGhosts: 0` stops extra passing characters, so the line does not grow in width.
- `mode: 'normal'` changes letters in place; `clear` and `erase` empty the line first.
- Presets by name instead of options: `neo`, `typewriter`, `terminal`, `encrypted`, `nier`.
- Use a monospace font and `nowrap`, and leave room for the longest value.

Reduced motion: set `textContent` to the final string and do not call `write`.
Without script: the starting values are in the HTML. The button stays hidden.
Screen readers: announce the result once in a hidden live region, never on the scrambling element.

In an existing project: one writer for each element, made in an effect; call `pause()` on unmount.
