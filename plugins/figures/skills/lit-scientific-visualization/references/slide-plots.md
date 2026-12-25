# Plots for slides

Use this when the plot will stand on a slide. A journal figure keeps the source's own presets.

## Draw at the size it will have

`scripts/slide_style.py` (in this skill, not in the vendor folder) sets the style. Give the size of the place on the slide in pixels of a 1280 x 720 stage: 16 pt in the plot is then 16 pt on the slide. A plot that is drawn large and shrunk later loses its labels.

```python
import sys; sys.path.insert(0, "<this skill>/scripts")
import matplotlib.pyplot as plt
import slide_style as s

tokens = s.slide(600, 420, tokens="deck-tokens.json")
fig, ax = plt.subplots()
ax.plot(hours, level, label="물높이")
ax.set(xlabel="시간 (h)", ylabel="물높이 (mm)")
s.save(fig, "level.svg", "level.png")
```

- All text is 16 pt or larger, the axis numbers and the source line included. If it does not fit, use fewer ticks, a shorter label or one panel less; keep the size.
- The frame is closed, with ticks on all four sides, pointing in.
- The ground is transparent, so the plot takes the colour of the slide.
- One plot, one point: up to four series, and one panel below 700 px. Leave the plot's title out, because the slide has one.
- An exponent is smaller than its number. Write `ppm` or `x 1000` in the label instead of 10³ where that says the same.
- `save()` stops with `SLIDE_PLOT_FAIL` and the reason: small text, an open frame, ticks on one side, overlapping axis numbers, a cut label, a missing Korean letter. Repair the plot; do not write it by another route.

Then look at the PNG at the size of its place on the slide.

## Deck colours: `tokens`

`deck-tokens.json` holds the look of the slides:

```json
{
  "stage": { "width": 1280, "height": 720 },
  "color": { "ground": "#ffffff", "ink": "#1b2a2a", "muted": "#55625f", "line": "#cdd6d4", "accent": "#0b7a75", "accent2": "#c4572a" },
  "font": { "body": "Pretendard", "mono": "JetBrains Mono" },
  "size": { "title": 38, "lead": 20, "body": 15, "label": 13, "source": 12 }
}
```

`color` and `font.body` are used. Series take `accent`, `accent2`, `muted` and `ink` in that order, each with its own dash and marker; text, frame and ticks are `ink`, the grid is `line`. For unordered points use `ax.scatter` or `linestyle="none"`. Draw the series the slide is about first. Without a file the plot uses a colour-blind-safe pair and dark grey.

If the font is not installed, the script says which one it took instead. Pass the file with `font_files=["Pretendard-Regular.otf"]`; install nothing without asking.

## A plot redrawn from a published table

Numbers read from a paper need their origin on the figure and a file that others can check.

1. Write the numbers to a CSV beside the plot, with the units in the header, exactly as printed. Convert units in the script, not in the CSV.
2. Plot from that CSV.
3. Call `s.redrawn(fig, "<author year>", "Table 2", "table-2.csv")` before `s.save`. It puts "출처: <author year>, Table 2, 다시 그림" under the plot, and stops when the CSV is missing.
4. Hand over the CSV with the figure.

Only numbers printed in the paper. Values read off a picture of a curve are estimates: say "그림에서 읽은 값" and never call them a table. A fitted line of your own is named as yours.
