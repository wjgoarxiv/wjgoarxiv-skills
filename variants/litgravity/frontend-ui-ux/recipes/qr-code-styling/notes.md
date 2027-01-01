Use when: a printed or on-screen code should match the product and be saved as a file.
Not when: a plain black code will do, or the reader is already on the device that shows it.
Reduced motion: nothing to do, the code is still.
Without script: the typed code under the picture does the same job; the empty box stays hidden.
In an existing project: `new QRCodeStyling(options).append(element)`; `download({ extension: 'svg' })` saves it.

- `type: 'svg'` stays sharp in print; the drawing is scaled with CSS.
- Keep dark marks on a light ground with a quiet margin. In a dark theme, give the code its own light tokens.
- `errorCorrectionLevel` is L, M, Q or H. Use Q or H when a logo covers the middle.
- Scan the real output with a phone before shipping. Styled dots can fail on cheap printers.
- Always print the value as text too.
