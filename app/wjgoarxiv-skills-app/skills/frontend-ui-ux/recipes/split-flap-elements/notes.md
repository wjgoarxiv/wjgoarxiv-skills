Use when: a few short fields change now and then and the change should be noticed, as on a departure board.
Not when: text updates often, is long, or sits in a dense table.
Reduced motion: the cell checks the setting itself and sets the new value at once.
Without script: the table lists every sailing; the board and button stay hidden.
In an existing project: import `dist/board.js` (it pulls in the cell), then set each cell's `reel` and the board's `sequence`.

- A reel item can be a whole word, so one cell holds a place name. Every target value must be in its reel.
- `seek(i)` shows one frame; `play()` runs all, with `hold` per frame. `announce` reads settled values aloud.
- Style with the `--sfe-*` properties. Cell widths are fixed by default; here flex shares the row.
- Timing: `spin-duration` defaults to 1400 ms, `flip-duration` to 140 ms.
