// 3d-plant's outlines.mjs: the parts of a built plant as true orthographic line drawings, hidden lines removed, without Blender.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { cadPython, runCad } from '../plugins/3dscenes/lib/cad/cad.mjs';

const SCRIPT = resolve('plugins/3dscenes/skills/3d-plant/scripts/outlines.mjs');
const JOBS = resolve('plugins/3dscenes/skills/3d-plant/parts/jobs');
const real = existsSync(cadPython()) || process.env.THREEDSCENES_REAL === '1' ? { timeout: 120000 } : { skip: 'CAD kernel not installed (THREEDSCENES_REAL=1 installs it)' };
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const dir = mkdtempSync(join(tmpdir(), '3ds-outlines-'));

// Four parts, each a post behind a wall 400 wide and 300 high, with a long foot to the right: the wall in steel (A), in glass (B), in
// steel and the whole part turned by 90 degrees (C), and an inline item (I1). Line L1 ends on A.
const MAKE = `import json, sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(JOBS)})
import cadio
from build123d import Box, Compound, Cylinder, Location
out = Path(sys.argv[1])
def rig(tag, wall, x, turn):
    solids = [Box(400, 20, 300).moved(Location((0, -100, 150))), Cylinder(50, 200).moved(Location((0, 0, 100))), Box(200, 40, 40).moved(Location((300, 0, 20)))]
    kids = []
    for s, name in zip(solids, (wall, "post#steel", "foot#steel")):
        k = s.solid().moved(Location((x, 0, 0), (0, 0, turn)))
        k.label = name
        kids.append(k)
    return Compound(children=kids, label=tag)
made = [rig("A", "wall#steel", 0, 0), rig("B", "wall#glass", 2000, 0), rig("C", "wall#steel", 4000, 90), rig("I1", "wall#steel", 6000, 0)]
inline = {"tag": None, "kind": "valve.gate", "role": "inline"}
parts = [{"id": m.label, "box": cadio.bbox_of(m), **(inline if m.label == "I1" else {"tag": m.label, "kind": "vessel.tank", "role": "equipment"})} for m in made]
ok, _ = cadio.write_step_ap242(Compound(children=made, label="plant"), out / "assembly.step")
(out / "assembly.json").write_text(json.dumps({"step": "assembly.step", "parts": parts, "lines": {"L1": {"points": [[400, 0, 20], [900, 0, 20], [900, 0, 500]]}}}))
at = {"A": [0, 0, 0], "B": [2000, 0, 0], "C": [4000, 0, 0], "I1": [6000, 0, 150]}
(out / "plan.json").write_text(json.dumps({"parts": [{"id": k, "at": v, "rotZ": 90 if k == "C" else 0} for k, v in at.items()]}))
(out / "plant.json").write_text(json.dumps({"lines": [{"id": "L1", "from": {"ref": "A", "port": "right"}, "to": {"ref": "T1", "port": "in"}}]}))
print(json.dumps({"ok": bool(ok)}))
`;
const outline = (name, ...extra) => {
  const r = run(dir, '--plant', join(dir, 'plant.json'), '--out', join(dir, name), ...extra);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return JSON.parse(readFileSync(join(dir, name, 'outlines.json'), 'utf8'));
};
const near = (a, b, tol, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= tol, `${what}: ${a} is not ${b}`));
const pairs = (lines) => lines.flatMap((l) => l.slice(1).map((q, i) => [l[i], q]));
/** Is there a long upright line x mm from the left? */
const upright = (p, x) => pairs([...p.outer, ...p.inner]).some(([a, b]) => Math.abs(a[0] - x) < 1 && Math.abs(b[0] - x) < 1 && Math.abs(a[1] - b[1]) > 100);
const extent = (lines) => { const p = lines.flat(); const [xs, ys] = [p.map((q) => q[0]), p.map((q) => q[1])]; return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

let front;
before(async () => {
  if (real.skip) return;
  const job = join(dir, 'make.py');
  writeFileSync(job, MAKE);
  const r = await runCad(job, [dir]);
  assert.ok(r.result?.ok, r.stderr);
  front = outline('front');
});

test('outlines: the front view has the size of the part, and what stands behind a wall is not drawn', real, () => {
  assert.equal(front.schema, 'lit.part-outlines.v1');
  assert.deepEqual(Object.keys(front.parts), ['A', 'B', 'C', 'I1']);
  const { A } = front.parts;
  assert.equal(A.view, 'front');
  near(A.mm, [600, 300], 0.5, 'size');
  near(extent([...A.outer, ...A.inner]), [0, 0, 600, 300], 1, 'edges');
  near(extent(A.silhouette), [0, 0, 600, 300], 2, 'silhouette');
  assert.ok(!upright(A, 150) && !upright(A, 250), 'the post behind the steel wall is hidden');
  assert.ok(upright(A, 0) && upright(A, 400), 'the wall is drawn');
});

test('outlines: a glass wall hides nothing and is still drawn', real, () => {
  const { B } = front.parts;
  assert.ok(upright(B, 150) && upright(B, 250), 'both sides of the post show through');
  assert.ok(upright(B, 0) && upright(B, 400), 'the wall has its own outline');
});

test('outlines: a part the layout turned looks the same as one it did not', real, () => {
  const { A, C } = front.parts;
  near(C.mm, A.mm, 0.5, 'size');
  assert.ok(!upright(C, 150) && upright(C, 400));
});

test('outlines: ports and the point on the line are fractions of the drawing; edges on the silhouette are told from the inner ones', real, () => {
  near(front.parts.A.ports.right, [1, 280 / 300], 0.005, 'port');
  near(front.parts.I1.axis, [200 / 600, 0.5], 0.005, 'axis');
  assert.equal(front.parts.A.axis, undefined);
  const top = (lines) => pairs(lines).some(([a, b]) => Math.abs(a[1]) < 1 && Math.abs(b[1]) < 1 && Math.abs(a[0] - b[0]) > 100);
  assert.ok(top(front.parts.A.outer) && !top(front.parts.A.inner), 'the top of the wall lies on the silhouette');
  const post = (lines) => pairs(lines).some(([a, b]) => Math.abs(a[0] - 150) < 1 && Math.abs(b[0] - 150) < 1 && Math.abs(a[1] - b[1]) > 100);
  assert.ok(post(front.parts.B.inner) && !post(front.parts.B.outer), 'the post in the glass lies inside it');
});

test('outlines: --top draws the named part from above, --only keeps to the named parts', real, () => {
  const r = outline('top', '--top', 'A', '--only', 'A,B');
  assert.deepEqual(Object.keys(r.parts), ['A', 'B']);
  assert.deepEqual([r.parts.A.view, r.parts.B.view], ['top', 'front']);
  near(r.parts.A.mm, [600, 160], 0.5, 'size from above');
});

test('outlines: usage, a missing assembly and an unknown tag exit 2 and say why', real, () => {
  assert.equal(run(dir).status, 2);
  const none = run(join(dir, 'nowhere'), '--plant', join(dir, 'plant.json'), '--out', join(dir, 'x'));
  assert.equal(none.status, 2);
  assert.match(none.stdout, /assembly\.json not found/u);
  const odd = run(dir, '--plant', join(dir, 'plant.json'), '--out', join(dir, 'x'), '--top', 'ZZ-9');
  assert.equal(odd.status, 2);
  assert.match(odd.stdout, /ZZ-9/u);
});
