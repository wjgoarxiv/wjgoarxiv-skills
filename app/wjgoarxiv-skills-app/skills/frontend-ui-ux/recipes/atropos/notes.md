Use when: one object worth picking up (a packet, a ticket, a cover) gains from depth under the pointer.
Not when: it would be on every card in a grid, or the card holds text to read or form controls.
Reduced motion: do not start it; the card is flat and the tip button stays hidden.
Without script: the card shows flat with all its layers and text; the button stays hidden.
In an existing project: markup is `.atropos > .atropos-scale > .atropos-rotate > .atropos-inner`; `data-atropos-offset` (percent) moves a layer. Call `destroy()` on unmount.
Defaults: `rotateXMax` and `rotateYMax` 15, `duration` 300, `activeOffset` 50. `rotateTouch: 'scroll-y'` lets a finger still scroll the page.
The button sends synthetic pointer events, since there is no call that sets a tilt; check it again after an upgrade.
