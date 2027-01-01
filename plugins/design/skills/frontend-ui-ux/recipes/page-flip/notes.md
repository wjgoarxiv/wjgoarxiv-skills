Use when: a short booklet, menu or catalogue is nicer read as turning pages, and every page has the same size.
Not when: the text is long, must be searched or printed, or pages differ in height.
Reduced motion: call `turnToNextPage` and `turnToPrevPage` (no fold) and set `useMouseEvents: false`.
Without script: the pages are ordinary blocks in order and the buttons stay hidden.
In an existing project: link `stPageFlip.css`, give `loadFromHTML` the page elements, and call `destroy()` on unmount. Keep real buttons; a corner drag has no keyboard path.
`size: 'stretch'` scales between `minWidth` and `maxWidth`. With `usePortrait` a narrow box shows one page, a wide one two. Text that does not fit a page is cut off.
