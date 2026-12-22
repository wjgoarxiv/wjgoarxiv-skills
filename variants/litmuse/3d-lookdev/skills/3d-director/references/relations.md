# Layout relations

A multi-object scene is described as relations between brief object ids, not as coordinates. The model places objects,
then `lib/checks/layout.mjs` scores every relation from world bounds and lists the ones that fail; the model moves
objects and checks again. There is no solver.

Each relation is `{ "rel": "<name>", "ids": [...], ...parameters }`.

| Relation | Ids | Holds when | Parameters |
| --- | --- | --- | --- |
| `on` | a, b | a's bottom sits on b's top within `on_gap_m`, and a's centre is over b's footprint | — |
| `beside` | a, b | they share some height and their side gap is at most `beside_max_gap_m` | — |
| `facing` | a, b | a's forward vector (from the scene report) points at b's centre within `facing_deg` | `tol_deg` |
| `aligned` | a, b | their centres match on one axis within `aligned_m` | `axis`: `x`, `y` or `z` |
| `between` | a, b, c | a's centre lies on the floor-plan line from b to c, within `between_offset_m` of it | — |
| `apart-by` | a, b | their centres are `d` metres apart on the floor plan, within 10 % | `d`, optional `tol` in metres |
| `symmetric` | a, b | b sits where a's mirror image across a plane would be, within `symmetric_m` | `axis`, `plane` (metres) |
| `repeated` | three or more | the centres are evenly spaced, within 5 % of the mean step | — |

Tolerances live in `lib/checks/tolerances.json`; a brief overrides one only when the user asked for it.

## Big scenes

Split a large scene into ordered parts in the brief's `parts` list (room shell, then large furniture, then props).
Build and check one part at a time: a relation over objects of a later part waits until that part exists.

## Reading the output

`layout.mjs` prints `relations: 3/4 pass` and one `relation pass:` or `relation fail:` line per relation, with the
measured gap, offset or angle. Fix the failing relation by moving the object it names first, then run the check again.
An unknown relation name, a wrong number of ids or an id the brief does not declare stops the check with exit 2.
