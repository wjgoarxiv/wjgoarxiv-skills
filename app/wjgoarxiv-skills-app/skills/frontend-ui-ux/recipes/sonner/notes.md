# sonner: a short message that holds an undo

Use when: an action is finished at once and the person may want it back, or a save runs in the background and its end matters.
Not when: the message must be read (put it on the page), a field is wrong (say it beside the field), or the project has a toast.

Settings that matter
- One `<Toaster />` for the whole app, near the root. Call `toast()` from anywhere.
- Give the toast the `id` of the thing it talks about: a second press replaces it and does not stack.
- `duration` 8000 when it holds an action; the default 4000 is short for reading and pressing.
- `toast.promise(save(), { loading, success, error })` is one toast for a whole request.
- Colours come from `--normal-bg`, `--normal-text`, `--normal-border` and `--border-radius`. Set them in `style` on `<Toaster />`; the
  library's theme rule wins over the same names in a style sheet.

Reduced motion: it follows the setting by itself; the toast appears and goes without sliding.
Without script: nothing is shown, so the page itself must also show the new state, as the rows here do.
Keyboard: Alt+T moves to the toasts, and time stops while one has focus or the pointer is on it.

In an existing project: `npm i sonner@2.0.8`. Wire the colours to the project's own variables. Keep any toast component it already
has; two toast systems on one screen overlap.
