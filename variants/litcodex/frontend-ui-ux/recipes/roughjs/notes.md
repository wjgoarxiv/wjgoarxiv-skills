Use when: a diagram or plan is a proposal and should look open to change.
Not when: readers must take exact values from the drawing, or the product's diagrams are already crisp.
Reduced motion: nothing to do, the drawing never moves.
Without script: the heading and the table of beds carry everything; the empty SVG stays hidden.
In an existing project: `rough.svg(svgElement)` returns shapes as SVG groups that you append yourself.

- Set `seed`, or every redraw gives a different line.
- `fillStyle` names used here: hachure (default), cross-hatch, dots. `hachureAngle` and `hachureGap` tune the fill.
- Colours are read once from the tokens; redraw if the theme changes.
- Keep text outside filled shapes, hatching makes it hard to read.
