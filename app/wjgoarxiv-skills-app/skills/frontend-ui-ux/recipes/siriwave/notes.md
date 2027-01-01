# siriwave recipe

Use when: a voice, call or recording is playing and the page should show that sound is live.
Not when: people must read the real signal, such as editing audio. It draws a fixed shape scaled by one number, not a waveform.
Reduced motion: `autostart: false` and call `draw()` once. The button redraws one taller frame and changes the status text.
Without script: the notice and the spoken words stay. The box is empty and the button hidden.
In an existing project: feed `setAmplitude` from your own level meter, and call `dispose()` when the box goes away.

Settings, from siriwave 2.4.0:
- `style` `'ios'` (one colour) or `'ios9'` (three fixed colours); `color` must be a hex string.
- `amplitude` 0 to 1 scales height; `speed` moves the phase; `frequency` sets how many waves.
- `setAmplitude` and `setSpeed` ease toward the value, by `lerpSpeed` (default 0.1) each frame.
- Width and height are read from the container when it is built, so give it a height and rebuild on resize.
- `globalCompositeOperation` defaults to `'lighter'`, made for dark backgrounds.
- Always show the words too. The wave says nothing to a screen reader.
