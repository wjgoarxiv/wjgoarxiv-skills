# Goldens

Baselines for `test/3dscenes-goldens.test.mjs`, one per fixture, engine version and backend:
`<fixture>.<engine>-<version>.<backend>.png`. A test with no baseline for the running key skips and says so.

To make or replace a baseline, run the test with `UPDATE_GOLDENS=1 GOLDEN_REASON="<why>"`. The test refuses an update
without a reason and appends the reason to `REBASELINE.md`, so every baseline change is explained in the history.
