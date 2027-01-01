Use when: one reading is judged against a range and a needle makes the distance obvious.
Not when: you compare many values, or a plain number says it all.
Reduced motion: pass `animation: false`, so a new `value` is drawn at once.
Without script: the sentence and the table give every reading; the canvas and button stay hidden.
In an existing project: `new RadialGauge({ renderTo, ... }).draw()`, then assign `gauge.value`. `LinearGauge` is the bar form.

- Every part has its own colour option; set all you show, the defaults are not theme aware.
- `highlights` marks ranges; `majorTicks` are the printed labels and must span min to max.
- Set `borderShadowWidth`, `borderMiddleWidth`, `borderInnerWidth` to 0 for a flat dial.
- A canvas has no text for screen readers: keep the reading in HTML too.
