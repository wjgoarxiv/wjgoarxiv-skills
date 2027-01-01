Use when: one panel replaces another and a short shape reveal marks the change, such as a slide, a card or a photo.
Not when: the content changes often or is text a reader is in the middle of; also not for exits that must keep focus.
Reduced motion: do not set the attribute, so the new panel is simply there.
Without script: the CSS is not used; all panels read in a list and the button stays hidden.
In an existing project: link the one stylesheet and set `transition-style="in:circle:center"` on the element that enters. To replay it, remove the attribute first.
The button swaps panels with `hidden`; move focus yourself if the panel holds controls.
