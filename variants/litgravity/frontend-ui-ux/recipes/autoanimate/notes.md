Use when: items in a list are added, removed or moved and the reader should see where each one went.
Not when: you need exits with their own story, shared moves between two parents, or very long lists.
Reduced motion: it turns itself off under the reduced motion setting; do not pass `disrespectUserMotionPreference`.
Without script: the running order is a plain list and the buttons are not there.
In an existing project: call `autoAnimate(parent, { duration: 350 })` once; it watches the direct children. In React, call it on the list from a ref.
Defaults are 250 ms and `ease-in-out`. It sets `position: relative` on a static parent. Move focus yourself after a row is removed.
