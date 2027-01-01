# Scopes, existing pages and the library catalogue

Read this for every request that changes a page that already exists, and before taking any web library. Where another
reference of this skill says something else about these two things, this file wins.

Commands start from the folder of the selected `SKILL.md`, bound to an absolute path:

```bash
FRONTEND_UIUX_SKILL_ROOT="<directory containing the selected SKILL.md>"
```

## 1. Scope first

Read the request and the repository, take one scope, and name it in one line before the first edit.

| Scope | The request | May change | Library |
| --- | --- | --- | --- |
| `fix` | Names a defect or one small change: "the button is cut off", "간격 좀 맞춰줘" | The defect and what uses it directly | Never |
| `improve` | Better, same look: "make this dashboard easier to read", "다듬어줘", "개선해줘" | The three to five worst problems | Only for what the project lacks |
| `overhaul` | A new look for the same product: "redesign", "modernise", "전면 개편" | Everything visual; no route, text, control or data meaning | At most one showpiece a page |
| `new` | No interface exists for it yet | The new surface | At most one showpiece a page |

- Unclear between `improve` and `overhaul`: take `improve` and say so in one line.
- A new screen inside an existing product is `new`, but the product's tokens and components win: no style question, no kit, no lock.
- A review, a plan or a bare skill name changes nothing. "Just check it" belongs to `visual-qa`, when installed.
- The scope settles the lane: `fix` and `improve` are `brownfield`, `overhaul` is `redesign`, `new` is `new-build`. `reference-fidelity` and
  `design-system` can go with any scope. `polish` is a `fix` that touches values only; `harden` is a `fix` or `improve` driven by stress.

## 2. Work on something that exists: `fix`, `improve`, `overhaul`

1. **Look.** Find the project's tokens, shared components, styling system, run command and uncommitted files. Its own system wins over
   this skill's kit, and its code style over yours. Start the app, or open the page.
2. **Baseline, before the first edit.** Run the probe on each affected page and look at its 1440 and 390 pictures:

   ```bash
   node "$FRONTEND_UIUX_SKILL_ROOT/scripts/probe.mjs" --page "<page.html or http://127.0.0.1:PORT/ address>" --evidence-root "<evidence>/before"
   ```

   Keep the evidence folder out of the repository's tracked files, and leave `before` as it is: a baseline made after the first edit proves
   nothing. An app that needs a sign-in, or does not start: work from the source and say exactly which screens were not checked.
3. **Change.**
   - `fix`: find the cause, then make the smallest change there. If it sits in a shared component, look at the other places that use it.
     No new file, package, colour or restyle; mention other problems you saw in one line instead of fixing them.
   - `improve`: list what gets in the reader's way, from the pictures and the baseline table; rank by what people cannot do or find, then
     by how often they meet it; fix the worst three to five and stop. Keep the look: its colours, typeface and components, not its sizes
     and order. Then make the ranking visible: the first thing on the list is the largest and strongest on the screen at 1440 and at 390,
     a value that is off says so in place, and the rest is quieter. A row of equal boxes says that everything matters equally. A page with
     no scale of its own gets one for type and spacing.
   - `overhaul`: read `references/redesign-playbook.md`. Agree the new look once: with a brand, keep its logo and colours and agree the
     rest; without one, ask as `references/design-choice.md` says. Then change tokens and shared parts first and pages after. Every route, text, control, field and number
     stays unless the person agreed to drop it. A kit style may come in only when the person picked one. One signature moment, every
     requirement first, as for a new page.
4. **Compare.** Run the same probe again with the baseline:

   ```bash
   node "$FRONTEND_UIUX_SKILL_ROOT/scripts/probe.mjs" --page "<page.html or http://127.0.0.1:PORT/ address>" --baseline "<evidence>/before/probe.json" --evidence-root "<evidence>/after"
   ```

   Findings that were there before are listed as known and do not count towards exit 1; a new one, or a known one that got worse, does. A
   `fix` leaves known ones alone and names them in one line, an `improve` takes the ones among its worst three to five, an `overhaul`
   clears them. KEEP-001 (a link, button or field is gone, HIGH) and KEEP-002 (text is gone, MEDIUM) mean: put it back, or name it in the
   reply as agreed. Links count by destination, so look yourself when you remove a main link whose address also stands in the navigation.
   Use the changed control by hand, run the project's own tests, then fix what is new in at most three rounds.
5. **Show.** Give the before and after pictures the probe names, what changed in one or two lines, and what you left alone.

## 3. A library, when it earns its place

Look when the signature moment needs more than the kit has, or when the request asks for an effect or component the project lacks.
Never for a `fix`.

```bash
node "$FRONTEND_UIUX_SKILL_ROOT/scripts/find-library.mjs" "<what it should do>" [--stack react|vue|svelte] [--single-file]   # or --for <moment kind or tag>
node "$FRONTEND_UIUX_SKILL_ROOT/scripts/add-library.mjs" add <id> --dir "<project>"
node "$FRONTEND_UIUX_SKILL_ROOT/scripts/add-library.mjs" inline "<page.html>" --out "<new file>"
```

- The search reads one local file and gives at most five of 425 checked libraries, tested ones first. What the project already has comes first.
- When the request names an effect and a tested recipe does it, use that library: read `recipes/<id>/notes.md`, start from `recipe.html`
  (React: `recipe.jsx`), dress it in the page's own tokens. Write the effect by hand only when you tried the recipe and it cannot do something
  the request asks for; name that in the reply. When nobody asked for the effect: one or none, and a few plain lines win over a package.
- `add` is the one command of this skill that reaches the network: it fetches one pinned package from the npm registry, checks its
  recorded hash, runs none of its scripts and writes to `vendor/`. In an app with a package manager it prints the pinned install line
  instead. Run `add` or that line only when the request covers a new dependency; otherwise ask first. This is the exception to every
  "no network, no install" line elsewhere in this skill.
- Never link a CDN in a delivered page: `inline` makes one file that works offline and keeps the licence. If the entry carries licence
  conditions, name them in the reply.
- Every effect has a still state under reduced motion.
- One way of drawing per page: when the request or the brand names one (pen, brush, line, photo, 3D, print), the main picture, the icons and
  the marks all use it, and the style's default art stays out.

## Where the catalogue comes from

Uncommon Web (https://webdev.teknium.io/), a curated list of web libraries, read on 2027-01-01, says which libraries exist and how they are
grouped. Versions, dates and hashes come from npm, licences from the projects; every description, tag and recipe is written for this skill.
No text, demo, snippet or picture of the site and no library source is included. Each library keeps its own licence, named in its record.
