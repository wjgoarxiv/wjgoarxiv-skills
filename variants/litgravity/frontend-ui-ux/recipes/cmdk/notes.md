# cmdk: one box that finds every page and every job

Use when: an app has more than about ten places or actions and the same people open it every day.
Not when: the site is small or seen once, or as the only way to a page. Everything in it also needs a normal place.

Settings that matter
- `keywords` on an item adds the words people really type: "late" finds the loans that are due.
- `onSelect` fires for Enter and for a press. Close the box first, then act.
- `loop` lets the arrow keys wrap. `Command.Empty` says what was not found.
- `shouldFilter={false}` when a server does the search; then show `Command.Loading`.
- It has no look of its own. Style `[cmdk-input]`, `[cmdk-item]`, `[cmdk-group-heading]` and `[data-selected='true']`.

Reduced motion: it does not move. Give the box no opening animation, or end it under the setting.
Without script: nothing opens, so the normal navigation must hold every entry.
Keyboard: show the shortcut on the button, and let Ctrl and Cmd both work.

In an existing project: `npm i cmdk@1.1.1`. `Command.Dialog` is there too, but it is a second dialog with its own shade; put `Command`
inside the dialog the project already has, or a native one as here.
