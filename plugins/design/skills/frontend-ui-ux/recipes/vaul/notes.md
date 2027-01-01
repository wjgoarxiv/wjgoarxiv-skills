# vaul: a sheet that follows the finger

Use when: a phone screen needs details, filters or a short form, and the page behind must stay in place.
Not when: the content deserves its own address (make a page), one question is asked (use a dialog), or the screen is always wide.

Settings that matter
- `Drawer.Title` and `Drawer.Description` are needed: a screen reader says them when the sheet opens.
- Always a visible `Drawer.Close`. Pulling down is a shortcut that nobody can see.
- `shouldScaleBackground={false}` unless the whole app sits in a `data-vaul-drawer-wrapper`.
- `snapPoints={[0.4, 0.9]}` gives a low and a high stop; `handleOnly` when the sheet holds a slider or a map.
- Thin the shade in its `background` colour. The library sets `opacity` itself, so an `opacity` of your own ends up solid.
- `direction="right"` turns it into a side sheet for wide screens.

Reduced motion: the library has no setting for it. Switch off `animation` and `transition` on the sheet and the shade, as the CSS does.
Without script: the trigger does nothing, so a link to a plain page with the same content is the safe trigger in a server-rendered app.
Keyboard: focus moves in, stays in, and returns to the trigger; Esc closes. This comes from Radix Dialog.

In an existing project: `npm i vaul@1.1.2`. The last release is from December 2024 and its author calls it unmaintained. Use it when the
swipe matters; a dialog the project already has, fixed to the bottom edge, is enough for the rest.
