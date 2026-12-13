# Reference compare

A page judged only against rules drifts toward the average page a model makes. Put it beside a real screen the
user admires and the gaps show at once: type that is too small, a palette that is too even, too little empty space,
a hero that tries harder than any real product does. This step does that comparison mechanically, so the look rounds
start from a real reference instead of from memory.

## Collecting references

- The user collects them: screenshots of products, sites or print they admire for this project, PNG, JPG or WebP,
  ideally captured at 1440 wide. Ten good ones beat a hundred loose ones.
- Keep them in the project, for example `.design/refs/`, and keep that folder out of commits when the screens
  belong to someone else. They are a private study set; nothing from them is shipped, copied into the page or
  traced. The script refuses a folder inside this plugin.
- Name files after what they show (`linear-changelog.png`, `stripe-pricing.png`), so the sheet says which one won.

## Running it

```bash
node "$FRONTEND_UIUX_SKILL_ROOT/scripts/interface-probe.mjs" <page> --out <evidence dir>
node "$FRONTEND_UIUX_SKILL_ROOT/scripts/ref-compare.mjs" <evidence dir> <project>/.design/refs
```

It measures the probe's 1440 and 390 screenshots and every reference in the same browser the probe uses, picks the
closest reference, and writes `<evidence dir>/ref-compare/compare.png`: the page at 1440 beside that reference,
the page at 390, and a table with each image's five largest colours, its background share and its mean brightness.
Exit 2 with a `BLOCKED:` line means no screenshots, no references or no browser driver.

"Closest" weighs both colours and how much of the image each covers, so a dark page with light type sits far from
a light page with dark type. It chooses which reference to look at. It is not a score, and a small distance does not
mean the page is good.

## Reading the sheet

Look at the two 1440 images together and answer, in this order:

1. **Scale.** Is the reference's largest type larger or smaller than the page's? Real products often run one much
   larger size and keep the rest quiet.
2. **Space.** Compare the background share. A reference at 70% with the page at 45% says the page is crowded.
3. **Colour.** How many colours carry weight in each palette row? A reference with one accent against a page with
   three says cut two.
4. **Restraint.** Name anything on the page the reference does without (a gradient, a glow, a badge, a second card
   style). Each is a candidate to remove.

Fix the two largest gaps, re-run the probe and the compare, and stop after two rounds. Then continue with the LOOK
questions in `craft-floor.md`.

## Credit

The method (a curated set of real screens, the nearest one found for the page at hand, and the two looked at side
by side) follows rob1-alt/ui-taste (MIT). This plugin carries the method only; it ships none of that project's
screens, rules or text.
