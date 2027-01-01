Use when: people need to see where something happens in a sound and jump to it.
Not when: the sound is only background, or a native `audio` control is enough.
Reduced motion: nothing moves until Play; the cursor then follows the sound. `setTime` jumps at once.
Without script: the table gives the time and loudness of each strike; the wave and buttons stay hidden.
In an existing project: `WaveSurfer.create({ container })`, then `load(url)` or `loadBlob(blob)`.

- Buttons are your own: `playPause()`, `setTime(seconds)`, events `ready`, `timeupdate`, `play`, `pause`.
- `barWidth`, `barGap` and `barRadius` draw bars instead of a solid shape.
- Never autoplay. Marked regions need the regions plugin file, which this recipe does not load.
