# lenis: smooth wheel scrolling

Use when: a long read-once page (landing, story, report) where sections should glide, or when another part follows the scroll position.
Not when: dashboards, forms, tables, documentation, or a page shorter than three screens. People there want speed.

Settings that matter
- `lerp` 0.1 to 0.15. Lower feels heavy and delays the reader.
- `anchors: true`, or links to `#id` jump instead of gliding.
- `autoRaf: true`. Leave it out only when GSAP or your own loop calls `lenis.raf(time)`.
- Put `data-lenis-prevent` on every inner scroll area (dialog, table, code), or the wheel moves the page behind it.
- Call `lenis.stop()` while a dialog is open and `lenis.start()` after it closes.

Reduced motion: do not start it. The recipe also stops it when the setting changes.
Without script: the page scrolls as normal; nothing is hidden.

In an existing project: one start for the whole app, in the root layout, destroyed on unmount.
React: `import { ReactLenis } from 'lenis/react'` and wrap the page once with `root`.
Check after adding: Tab, Space, Page Down, Home, End, find in page and the back button still land where they should.
