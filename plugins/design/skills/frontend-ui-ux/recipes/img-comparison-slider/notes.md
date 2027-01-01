# img-comparison-slider: drag between before and after

Use when: two pictures of the same thing from the same angle: repair, photo edit, old and new screen, map years.
Not when: the two differ in framing (set them side by side), or there are more than two states (use tabs).

Settings that matter
- `slot="first"` and `slot="second"` take pictures or any block of the same size.
- `value` sets the start in percent. Put the line where the difference is clear at first sight.
- `hover` moves it with the pointer alone; leave it off on touch pages.
- Colours and width come from `--divider-width`, `--divider-color`, `--default-handle-color`, `--default-handle-opacity`.
- `tabindex="0"` and an `aria-label` on the element, or keyboard users cannot reach it.

Reduced motion: nothing moves by itself, so no change is needed.
Without script: the library's style hides the element until it starts. Keep the `:not(:defined)` rule so both pictures show.
Say in words what changed; the picture alone does not reach everyone.

In an existing project: it is a custom element, so it works in any framework. React has `@img-comparison-slider/react`.
