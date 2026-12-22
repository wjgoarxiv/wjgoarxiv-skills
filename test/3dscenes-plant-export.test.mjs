import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXIT, cadPython, runCad } from '../plugins/3dscenes/lib/cad/cad.mjs';
import { readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';
import { assumptionsMarkdown, sizePlant } from '../plugins/3dscenes/skills/3d-plant/scripts/size.mjs';
import { cachedAssembly } from '../plugins/3dscenes/skills/3d-plant/scripts/lib/build-assembly.mjs';
import { checkGltf, exportPlant, verifyStep } from '../plugins/3dscenes/skills/3d-plant/scripts/export.mjs';

const SKILL = 'plugins/3dscenes/skills/3d-plant';
const EXPORT = `${SKILL}/scripts/export.mjs`;
// Runs for real when the kernel is installed (or THREEDSCENES_REAL=1 asks for the install); skips with the reason otherwise.
const real = existsSync(cadPython()) || process.env.THREEDSCENES_REAL === '1' ? {} : { skip: 'CAD kernel not installed (THREEDSCENES_REAL=1 installs it)' };

let dir, out, assembly, graph, result, assumptionRows;
before(async () => {
  if (real.skip) return;
  graph = readSvg(readFileSync(`${SKILL}/examples/dosing-skid/pid-dosing-skid.svg`, 'utf8')).graph;
  const { sized, assumptions } = sizePlant(graph);
  const ledger = assumptionsMarkdown(sized, assumptions);
  assumptionRows = assumptions.length;
  dir = await cachedAssembly('dosing', sized, { 'plant.json': JSON.stringify(graph), 'assumptions.md': ledger });
  assembly = JSON.parse(readFileSync(join(dir, 'assembly.json'), 'utf8'));
  out = mkdtempSync(join(tmpdir(), '3ds-export-'));
  result = await exportPlant(dir, out, { name: 'dosing-skid' });
}, { timeout: 1800000 });

// A re-import written separately from the export job: the names and counts as a plain reader sees them.
const READ = `import json, sys
from build123d import import_step
r = import_step(sys.argv[1])
def leaves(s):
    k = list(s.children)
    return [s] if not k and type(s).__name__ == 'Solid' else [x for c in k for x in leaves(c)]
cols = {tuple(round(v, 2) for v in tuple(s.color)[:3]) for s in leaves(r) if s.color is not None}
print(json.dumps({'root': r.label, 'groups': {g.label: [c.label for c in g.children] for g in r.children}, 'solids': len(leaves(r)), 'colours': len(cols), 'valid': sum(1 for s in leaves(r) if s.is_valid)}))
`;

test('export: the dosing skid writes a STEP whose re-import has the same parts and names as the assembly, coloured by material', { ...real, timeout: 900000 }, async () => {
  assert.equal(result.ok, true, result.problems.join('\n'));
  assert.deepEqual(result.problems, []);
  const step = join(out, 'dosing-skid.step');
  assert.match(readFileSync(step, 'utf8').slice(0, 2000), /AP242/u);
  const job = join(mkdtempSync(join(tmpdir(), '3ds-reader-')), 'read.py');
  writeFileSync(job, READ);
  const r = await runCad(job, [step]);
  assert.equal(r.code, EXIT.ok, r.stderr.slice(-500));
  const read = r.result;
  // expected, from assembly.json and the drawing's graph rather than from the export's own manifest
  const onLine = new Set(Object.values(assembly.lines).flatMap((l) => l.elements.filter((e) => e.kind === 'item').map((e) => e.id)));
  const top = assembly.parts.filter((p) => !onLine.has(p.id));
  const tagsOf = (g) => [...g.equipment, ...g.instruments, ...g.terminals, ...g.inline].map((n) => n.tag ?? n.id);
  const plantTags = new Set(tagsOf(graph));
  const equipment = top.filter((p) => !['frame', 'plinth', 'wall'].includes(p.role)).map((p) => p.tag ?? p.id);
  for (const t of equipment) assert.ok(plantTags.has(t), `${t} is a tag on the drawing`);
  const lineNames = Object.values(assembly.lines).map((l) => (l.number ? `${l.id} ${l.number}` : l.id).replaceAll('/', '_'));
  assert.equal(read.root, 'dosing-skid');
  assert.deepEqual(Object.keys(read.groups), ['equipment', 'lines', 'skid']);
  assert.deepEqual(read.groups.equipment, equipment, 'equipment products: same count, same names, same order');
  assert.deepEqual(read.groups.lines, lineNames, 'line products are named by line id and line number');
  assert.deepEqual(read.groups.skid, ['skid-frame']);
  assert.equal(read.solids, assembly.solids.length, 'every solid of the assembly is in the STEP');
  assert.equal(read.valid, read.solids - result.manifest.invalid_source.length, 'every solid is a valid B-rep except those already invalid in the assembler\'s own STEP');
  assert.ok(read.colours >= 8, `${read.colours} material colours in the STEP`);
  // every valve and meter of the drawing that stands on a line is a product under that line
  for (const id of onLine) assert.ok(result.manifest.nodes.some((n) => (n.children ?? []).includes(id)), `${id} is under its line`);
  // the export's own re-import agrees
  assert.equal(result.counts.products, equipment.length + lineNames.length + 1);
  assert.equal(result.tree[0], 'plant  (AP242, mm)'.replace('plant', 'dosing-skid'));
});

test('export: one STL per tag and per line, one glTF that validates and carries every name, and a README with the engineer\'s facts', { ...real, timeout: 900000 }, () => {
  const stl = readdirSync(join(out, 'stl'));
  assert.equal(stl.length, result.manifest.nodes.length, 'one STL per product');
  for (const f of ['TK-101.stl', 'P-101A.stl', 'L4.stl', 'skid-frame.stl']) assert.ok(stl.includes(f), `${f} written`);
  for (const f of stl) {
    const b = readFileSync(join(out, 'stl', f));
    assert.equal(b.length, 84 + 50 * b.readUInt32LE(80), `${f} is a binary STL whose triangle count matches its size`);
    assert.ok(b.readUInt32LE(80) > 0, `${f} has triangles`);
  }
  const glb = join(out, 'dosing-skid.glb');
  assert.equal(readFileSync(glb).subarray(0, 4).toString(), 'glTF');
  const g = checkGltf(glb, result.manifest);
  assert.equal(g.ok, true, `${g.line} ${g.missing.slice(0, 3)}`);
  assert.match(g.line, /gltf: valid · 0 errors/u);
  const md = readFileSync(join(out, 'README.md'), 'utf8');
  for (const need of ['millimetres', 'Origin', 'Axes', 'NX', 'Creo', 'SolidWorks', 'FreeCAD', '## What is assumed', '## Not provided', 'No native `.prt`', 'AP242', 'not a hydraulic', 'TK-101']) assert.ok(md.includes(need), `README says "${need}"`);
  const rows = md.split('\n').filter((l) => /^\| [A-Z0-9-]+ \| .* \| .* \| .* \|$/u.test(l) && !l.includes('---'));
  assert.ok(rows.length >= assumptionRows, `the sizing assumptions table (${assumptionRows} rows) is in the README`);
  assert.ok(md.includes('| Item | What | Value | Rule |'), 'the assumptions table header is there');
  assert.ok(existsSync(join(out, 'assumptions.md')), 'the ledger is delivered beside it');
  assert.ok(!existsSync(join(out, 'dosing-skid.prt')), 'no PRT is written');
  assert.ok(statSync(join(out, 'manifest.json')).size > 1000);
});

// Placement: every part stands where assembly.json says, read back from each deliverable on its own (not from the export's manifest).
const PLACED = `import json, sys
from build123d import import_step
r = import_step(sys.argv[1])
want = set(json.loads(sys.argv[2]))
def solids(s):
    k = list(s.children)
    return [s] if not k and type(s).__name__ == 'Solid' else [x for c in k for x in solids(c)]
out = {}
def walk(n):
    lab = n.label.replace('/', '_')
    if lab in want and lab not in out:
        boxes = [x.located(x.global_location).bounding_box() for x in solids(n)]
        out[lab] = [min(b.min.X for b in boxes), min(b.min.Y for b in boxes), min(b.min.Z for b in boxes), max(b.max.X for b in boxes), max(b.max.Y for b in boxes), max(b.max.Z for b in boxes)]
        return
    for c in n.children:
        walk(c)
walk(r)
print(json.dumps(out))
`;

/** World box (mm, Z up) of every named node of a glb, from its vertices through the node transforms. glTF is Y up in metres, so the
 *  scene root's own turn is part of the chain and the result is turned back: cad = (x, -z, y) * 1000. */
function glbBoxes(file, names) {
  const b = readFileSync(file);
  const jlen = b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, 20 + jlen).toString('utf8'));
  const bin = b.subarray(28 + jlen);
  const mul = (p, q) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += p[k * 4 + r] * q[c * 4 + k]; return o; };
  const local = (n) => {
    if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = n.scale ?? [1, 1, 1], [tx, ty, tz] = n.translation ?? [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
      2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
  };
  const verts = (acc) => {
    const a = g.accessors[acc], v = g.bufferViews[a.bufferView], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), st = v.byteStride ?? 12;
    return Array.from({ length: a.count }, (_, i) => [0, 4, 8].map((d) => bin.readFloatLE(o + i * st + d)));
  };
  const out = {}, want = new Set(names);
  const visit = (i, m, within) => {
    const n = g.nodes[i], w = mul(m, local(n));
    const mine = within ?? (want.has(n.name) && !(n.name in out) ? (out[n.name] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]) : null);
    if (mine && n.mesh !== undefined) {
      for (const pr of g.meshes[n.mesh].primitives) for (const [x, y, z] of verts(pr.attributes.POSITION)) {
        const X = (w[0] * x + w[4] * y + w[8] * z + w[12]) * 1000, Y = (w[1] * x + w[5] * y + w[9] * z + w[13]) * 1000, Z = (w[2] * x + w[6] * y + w[10] * z + w[14]) * 1000;
        const c = [X, -Z, Y];
        for (let k = 0; k < 3; k++) { mine[k] = Math.min(mine[k], c[k]); mine[k + 3] = Math.max(mine[k + 3], c[k]); }
      }
    }
    for (const c of n.children ?? []) visit(c, w, mine);
  };
  for (const r of g.scenes[g.scene ?? 0].nodes) visit(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], null);
  return out;
}

/** The box (mm) of the vertices of a binary STL. */
function stlBox(file) {
  const b = readFileSync(file), n = b.readUInt32LE(80), box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) {
    const x = b.readFloatLE(84 + t * 50 + 12 + v * 12 + k * 4);
    box[k] = Math.min(box[k], x); box[k + 3] = Math.max(box[k + 3], x);
  }
  return box;
}

test('export: every part stands where assembly.json puts it in the STEP, the glb and the STL (world boxes within 0.5 mm)', { ...real, timeout: 900000 }, async () => {
  const TOL = 0.5;
  const label = (p) => (p.id === 'frame' ? 'skid-frame' : (p.tag ?? p.id)).replaceAll('/', '_');
  const far = (got, want) => Math.max(...want.map((v, i) => Math.abs(v - got[i])));
  const wants = Object.fromEntries(assembly.parts.map((p) => [label(p), p.box]));
  const names = Object.keys(wants);
  assert.ok(names.length > 20, `${names.length} parts to place`);
  const off = (what, boxes, only = names) => only.filter((n) => !boxes[n] || far(boxes[n], wants[n]) > TOL).map((n) => `${what} ${n}: ${boxes[n] ? `${far(boxes[n], wants[n]).toFixed(1)} mm off` : 'not found'}`);
  // the glTF: node transforms and vertices, world box per named part node
  assert.deepEqual(off('glb', glbBoxes(join(out, 'dosing-skid.glb'), names)), [], 'every part node of the glb stands at its assembly.json box');
  assert.deepEqual(off('assembly.glb', glbBoxes(join(dir, 'assembly.glb'), names)), [], 'the assembler\'s own glb stands at the same boxes');
  // the STEP, read separately from the export job: solids with the whole chain of locations applied
  const job = join(mkdtempSync(join(tmpdir(), '3ds-placed-')), 'placed.py');
  writeFileSync(job, PLACED);
  const r = await runCad(job, [join(out, 'dosing-skid.step'), JSON.stringify(names)]);
  assert.equal(r.code, EXIT.ok, r.stderr.slice(-500));
  assert.deepEqual(off('step', r.result), [], 'every part product of the STEP stands at its assembly.json box');
  // the STL: one per top-level product, so the equipment, instruments and the frame; a line's STL spans its pieces and the parts on it
  const lineOf = Object.fromEntries(Object.entries(assembly.lines).flatMap(([lid, l]) => l.elements.filter((e) => e.kind === 'item').map((e) => [e.id, lid])));
  const top = assembly.parts.filter((p) => !(p.id in lineOf));
  const stl = Object.fromEntries(top.map((p) => [label(p), stlBox(join(out, 'stl', `${label(p).replace(/[^A-Za-z0-9._-]+/gu, '_')}.stl`))]));
  assert.deepEqual(off('stl', stl, Object.keys(stl)), [], 'every part STL stands at its assembly.json box');
  for (const lid of Object.keys(assembly.lines)) {
    const boxes = [...assembly.pieces.filter((x) => x.line === lid), ...assembly.parts.filter((p) => lineOf[p.id] === lid)].map((x) => x.box);
    const want = [0, 1, 2].map((k) => Math.min(...boxes.map((x) => x[k]))).concat([3, 4, 5].map((k) => Math.max(...boxes.map((x) => x[k]))));
    assert.ok(far(stlBox(join(out, 'stl', `${lid}.stl`)), want) <= TOL, `${lid}.stl spans its pieces and its valves where assembly.json puts them`);
  }
});

test('export: a corrupted STEP is caught by the re-import (truncated, closed after a cut, a renamed product)', { ...real, timeout: 900000 }, async () => {
  const step = join(out, 'dosing-skid.step');
  const manifest = join(out, 'manifest.json');
  const text = readFileSync(step, 'utf8');
  const bad = mkdtempSync(join(tmpdir(), '3ds-corrupt-'));
  const trunc = join(bad, 'truncated.step');
  writeFileSync(trunc, text.slice(0, Math.floor(text.length * 0.6)));
  const t = await verifyStep(trunc, manifest);
  assert.equal(t.ok, false);
  assert.ok(t.problems.some((p) => /complete STEP exchange file|cannot be re-imported|is missing|not named in the STEP text/u.test(p)), t.problems.slice(0, 3).join('\n'));
  const renamed = join(bad, 'renamed.step');
  writeFileSync(renamed, text.replaceAll("'TK-101'", "'TK-102'"));
  const n = await verifyStep(renamed, manifest);
  assert.equal(n.ok, false);
  assert.ok(n.problems.some((p) => /TK-101/u.test(p)), n.problems.join('\n'));
  // cut short with the end marker put back: the data is incomplete and must not be accepted
  const patched = join(bad, 'cut-and-closed.step');
  writeFileSync(patched, `${text.slice(0, Math.floor(text.length * 0.7))}\nENDSEC;\nEND-ISO-10303-21;\n`);
  const d = await verifyStep(patched, manifest);
  assert.equal(d.ok, false, 'a file cut short is not accepted even with its end marker put back');
  assert.ok(d.problems.some((p) => /incomplete: \d+ entities/u.test(p)), d.problems.join('\n'));
  // the CLI says the same, with exit 5 and one line per problem
  const cli = spawnSync(process.execPath, ['--max-old-space-size=1024', EXPORT, '--verify', renamed, manifest], { encoding: 'utf8' });
  assert.equal(cli.status, 5, cli.stdout);
  assert.match(cli.stdout, /^FAIL .*TK-101/mu);
  assert.match(cli.stdout, /export: re-import FAIL/u);
  // and the good file passes the same entry point
  const good = spawnSync(process.execPath, ['--max-old-space-size=1024', EXPORT, '--verify', step, manifest], { encoding: 'utf8' });
  assert.equal(good.status, 0, good.stdout);
});

test('export: a folder with no assembly is refused with exit 2', () => {
  const r = spawnSync(process.execPath, [EXPORT, mkdtempSync(join(tmpdir(), '3ds-none-')), '--out', mkdtempSync(join(tmpdir(), '3ds-out-'))], { encoding: 'utf8' });
  assert.equal(r.status, 2, r.stdout);
  assert.match(r.stdout, /run route\.mjs first/u);
  assert.equal(spawnSync(process.execPath, [EXPORT], { encoding: 'utf8' }).status, 2);
});
