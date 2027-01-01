# odometer: digits that roll to the new value

Use when: one number on the page really changes, because the reader picks a plan, moves a slider or new data arrives.
Not when: the number never changes (set it as type), or a table of many numbers updates at once.

Settings that matter
- `window.odometerOptions = { auto: false }` before the script, or it takes over every element with the class `odometer`.
- `format`: `(,ddd)` groups thousands, `(,ddd).dd` keeps two decimals, `d` prints digits alone. It knows no locale or currency:
  put the unit beside the number in your own markup.
- `duration` 600 to 1200 ms. Longer makes the reader wait for the answer.
- `font-variant-numeric: tabular-nums` on the parent, or the width jumps.

Reduced motion: it has no setting for it. Write the number as plain text instead, as the recipe does.
Without script: the text inside the element shows, so write the real starting value there. Keep controls hidden until script runs.
Screen readers: the rolling digits are noise. Hide them with `aria-hidden` and say the value once in words beside them.

In an existing project: the package is from 2017 and finished. In an app with a build step take `number-flow` (`@number-flow/react`, `/vue`,
`/svelte`) instead: it formats by locale and follows reduced motion by itself.
