Use when: the reader moves or resizes a thing on a plan and you need snapping, limits or two-finger gestures.
Not when: you only reorder a list, or a few fixed choices would do; use buttons or a select.
Reduced motion: `inertia: false`, so a released item stops where you let go.
Without script: the plan shows the fixed places; the stall and buttons stay hidden.
In an existing project: `interact(el).draggable({ listeners })` gives `dx` and `dy`; you keep the position and draw it. Call `interact(el).unset()` on unmount.
Put `touch-action: none` on the dragged element. The library has no keyboard support: add buttons and arrow keys that call the same move function.
