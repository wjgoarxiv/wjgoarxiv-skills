# Working toward a deadline

`deck.mjs status my-deck --until TIME` says how much fits. `TIME` is `40m`, `2h`, `3d`, `14:30`, `2027-03-02` (the start of
that day) or `"2027-03-02 09:00"`. Run it after the brief is filled, and again after every step: it counts the slides and rounds that are there.

| Line | What to do |
| --- | --- |
| `finished version and its PDF by` | Build every page first, simple but complete, and print it. Improve only after that |
| `sample pages` | Make so many. `wait for the choice` means stop and ask; otherwise show the page and go on building |
| `review rounds` | So many rounds, still in the order of `review.md` |
| `the user's remarks` | With a turn of its own, ask for remarks and wait. Otherwise take in what comes |
| `conversion checks` | How often to run `deliver`: the first soon after the finished version, the last at the end |
| `stop changing pages at` | After this only the last `deliver`, the presenter pack and a look at both files |
| `backup PDF` | Print again whenever it says `missing` or `older than the slides` |
| `too short for` | Ask the user which pages to leave out. Do not make all of them worse |

**Never left out, however short the time:** `ledger` and `check` with every code. A cut picture (`CROP`) and a number without a
source (`FACT`) do more harm in front of an audience than a missing page. Take the page out instead.

The time of `check`, `pdf` and `deliver` is measured each time they run over the whole deck and kept in `out/times.json`.
The time for a page, a round and an answer from the user is assumed; the last line says which values. When the work so far went
slower, tell the user, and plan for less than the lines say. Of a longer stretch eight hours a day count as work.
