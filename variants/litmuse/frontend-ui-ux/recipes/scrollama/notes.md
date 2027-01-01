Use when: a short story of 3 to 6 steps changes one pinned graphic as the reader scrolls.
Not when: the steps do not change the graphic, or the reader needs to jump around; use plain sections or tabs.
Reduced motion: the graphic swaps with no tween (the kit cuts transitions to 1 ms) and the jump button scrolls at once.
Without script: all steps read as plain text next to the drawing at its first state.
In an existing project: one instance per story; `setup({ step, offset, progress, once })` then `onStepEnter`. Call `resize()` after layout changes and `destroy()` on unmount.
`offset` is 0 to 1 of the window height, default 0.5. The pinned graphic is plain CSS `position: sticky`; no parent may set `overflow: hidden`.
