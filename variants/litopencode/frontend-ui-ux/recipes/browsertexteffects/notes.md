# browsertexteffects: terminal animations for a block of text

Use when: a short monospace block is the subject: a terminal screen, a receipt, a radio slip, an ASCII title.
Not when: prose, forms, anything read often, or a page that is not already in a terminal or printout style.

Settings that matter
- `createEffect(element, text, name, config)` returns `start()` and `stop()`. Names include `print`, `decrypt`, `wipe`, `sweep`, `matrix`.
- `color('rrggbb')` takes hex only. Read tokens through a canvas, as the recipe does.
- Set `finalGradientStops` to your ink colour; every effect has loud colours by default.
- `print` has `typingSpeed` (letters per frame) and `printHeadReturnSpeed`. Other effects have their own names.
- `onComplete` runs at the end. Put the real text back there so it selects, resizes and follows dark mode.
- Use a `div`, not a `pre`: with `pre` the `print` head overwrites the first letter of the last line.
- Nothing wraps. Keep lines under 30 characters for a 390 px screen. The files are about 53 KB compressed.

Reduced motion: do not create the effect; the plain text is already there.
Without script: the `pre` holds the full bulletin.

In an existing project: call `stop()` on unmount and empty the stage before starting another effect.
