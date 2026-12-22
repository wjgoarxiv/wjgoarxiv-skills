import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findBlender, runJob } from '../plugins/3dscenes/lib/scene-run.mjs';
import { lintJob } from '../plugins/3dscenes/lib/lint-bpy.mjs';
import { ASSET_IDS, SHOTS, ensureAssets, gateFrame, renderPlant, resolveInputs } from '../plugins/3dscenes/skills/3d-plant/scripts/render.mjs';

const root = new URL('..', import.meta.url).pathname;
const SKILL = join(root, 'plugins/3dscenes/skills/3d-plant');
const LOOK = join(root, 'plugins/3dscenes/skills/3d-lookdev');
const blender = findBlender();
const skipBlender = blender ? {} : { skip: 'Blender not found (set THREEDSCENES_BLENDER or install Blender 5.1+)' };

// A small plant written by hand: the export's glTF layout (a Z-up root turned into glTF's Y-up, products named by tag and line,
// solids named `<owner>.<nn> <material>`, equipment in its own frame and pipe runs already in place), plus the assembly, the
// placement plan and the drawing's graph. No CAD kernel is needed, only Blender.
const box = (lo, hi) => ({ lo, hi });
function glb(leaves) {
  const meshes = [];
  const nodes = [{ name: 'mini', rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], children: [] }];
  const groups = {};
  const bufs = [];
  const views = [];
  const accessors = [];
  const add = (parent, node) => { nodes.push(node); const i = nodes.length - 1; (nodes[parent].children ??= []).push(i); return i; };
  for (const { group, owner, name, b } of leaves) {
    groups[group] ??= add(0, { name: group });
    const key = `${group}/${owner}`;
    groups[key] ??= add(groups[group], { name: owner });
    const [x0, y0, z0] = b.lo;
    const [x1, y1, z1] = b.hi;
    const pos = new Float32Array([x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1]);
    const idx = new Uint16Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 1, 2, 6, 1, 6, 5, 3, 0, 4, 3, 4, 7]);
    const offset = bufs.reduce((n, x) => n + x.byteLength, 0);
    bufs.push(Buffer.from(pos.buffer), Buffer.from(idx.buffer));
    views.push({ buffer: 0, byteOffset: offset, byteLength: pos.byteLength }, { buffer: 0, byteOffset: offset + pos.byteLength, byteLength: idx.byteLength });
    const a = accessors.length;
    accessors.push({ bufferView: views.length - 2, componentType: 5126, count: 8, type: 'VEC3', min: b.lo, max: b.hi }, { bufferView: views.length - 1, componentType: 5123, count: 36, type: 'SCALAR' });
    meshes.push({ primitives: [{ attributes: { POSITION: a }, indices: a + 1 }] });
    add(groups[key], { name, mesh: meshes.length - 1 });
  }
  const bin = Buffer.concat(bufs);
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes, meshes, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] }));
  const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const j = pad(json, 0x20);
  const bn = pad(bin, 0);
  const head = Buffer.alloc(12);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + j.length + 8 + bn.length, 8);
  const ch = (len, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(len, 0); h.write(type, 4, 'latin1'); return h; };
  return Buffer.concat([head, ch(j.length, 'JSON'), j, ch(bn.length, 'BIN\0'), bn]);
}
const m = (v) => v.map((x) => x / 1000);
const mm = (lo, hi) => box(m(lo), m(hi));

const NUMBER = '1"-NAOCL-102-P1';
const leaves = [
  { group: 'skid', owner: 'skid-frame', name: 'skid-frame.01 paint-dark', b: mm([-2000, -1500, -150], [2000, 1500, 0]) },
  { group: 'equipment', owner: 'TK-101', name: 'TK-101.01 steel', b: mm([-120, -800, 700], [120, -560, 900]) },
  { group: 'equipment', owner: 'TK-101', name: 'TK-101.02 paint-white', b: mm([-800, -800, 0], [800, 800, 2400]) },
  { group: 'equipment', owner: 'TK-101', name: 'TK-101.03 paint-dark', b: mm([-780, -780, 0], [780, 780, 200]) },
  { group: 'equipment', owner: 'P-101A', name: 'P-101A.01 paint-blue', b: mm([-150, -100, 0], [150, 100, 270]) },
  { group: 'equipment', owner: 'P-101A', name: 'P-101A.02 stainless', b: mm([-40, -100, 270], [40, 100, 330]) },
  { group: 'equipment', owner: 'P-101A', name: 'P-101A.03 glass', b: mm([-20, -100, 100], [20, -95, 160]) },
  { group: 'equipment', owner: 'T1', name: 'T1.01 steel', b: mm([-150, -75, -75], [150, 75, 75]) },
  { group: 'equipment', owner: 'PCV-104', name: 'PCV-104.01 paint-blue', b: mm([-55, -45, -70], [55, 45, 70]) },
  { group: 'equipment', owner: 'PCV-104', name: 'PCV-104.02 brass', b: mm([-10, -10, 70], [10, 10, 110]) },
  { group: 'lines', owner: 'L4.pp1', name: 'L4.pp1.01 plastic-grey', b: mm([-100, -317, 603], [1250, -283, 637]) },
  { group: 'lines', owner: 'L4.pp2', name: 'L4.pp2.01 plastic-grey', b: mm([1233, -283, 603], [1267, 0, 637]) },
  { group: 'lines', owner: 'L4.fl3', name: 'L4.fl3.01 steel', b: mm([-120, -350, 570], [-100, -250, 670]) },
  { group: 'lines', owner: 'L8.pp4', name: 'L8.pp4.01 stainless', b: mm([300, 500, 800], [1300, 520, 820]) },
  { group: 'lines', owner: 'L8.el5', name: 'L8.el5.01 rubber', b: mm([1300, 500, 800], [1340, 540, 840]) },
];
const parts = [
  { id: 'frame', role: 'frame', kind: 'skid-frame', box: [-2000, -1500, -150, 2000, 1500, 0] },
  { id: 'TK-101', tag: 'TK-101', role: 'equipment', kind: 'vessel.tank', box: [-1700, -1100, 0, -100, 500, 2400] },
  { id: 'P-101A', tag: 'P-101A', role: 'equipment', kind: 'pump.metering', box: [1250, -100, 0, 1550, 100, 330] },
  { id: 'T1', tag: 'T1', role: 'terminal', kind: 'terminal.offpage', box: [-2250, 125, 1025, -1950, 275, 1175] },
  { id: 'PCV-104', tag: 'PCV-104', role: 'inline', kind: 'valve.backpressure', box: [1645, -345, 830, 1755, -255, 1010] },
];
const plan = { parts: [{ id: 'TK-101', at: [-900, -300, 0], rotZ: 0 }, { id: 'P-101A', at: [1400, 0, 0], rotZ: 0 }, { id: 'T1', at: [-2100, 200, 1100], rotZ: 0 }, { id: 'PCV-104', at: [1700, -300, 900], rotZ: 0 }] };
const assembly = {
  parts,
  lines: {
    L4: { id: 'L4', number: NUMBER, spec: { od: 33.4, wall: 4.55, r: 54, material: 'PVC-U' }, points: [[-100, -300, 620], [1250, -300, 620], [1250, 0, 620]], elements: [], supports: [] },
    L8: { id: 'L8', number: null, spec: { od: 20, wall: 2, r: 40, material: '316L' }, points: [[300, 510, 810], [1300, 510, 810]], elements: [], supports: [] },
  },
};
const graph = {
  equipment: [{ id: 'TK-101', kind: 'vessel.tank', tag: 'TK-101', name: 'Hypochlorite tank', info: ['2.5 m3, HDPE'] }, { id: 'P-101A', kind: 'pump.metering', tag: 'P-101A', name: 'Dosing pump', info: ['Duty'] }],
  inline: [{ id: 'PCV-104', kind: 'valve.backpressure', tag: 'PCV-104' }], instruments: [],
  terminals: [{ id: 'T1', kind: 'terminal.offpage', text: ['FROM UNLOADING'] }],
  lines: [{ id: 'L4', kind: 'process-major', number: NUMBER, fluid: 'NAOCL' }, { id: 'L8', kind: 'connection' }],
};

let dir;
let result;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), '3ds-render-'));
  writeFileSync(join(dir, 'mini.glb'), glb(leaves));
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ glb: 'mini.glb', step: 'mini.step' }));
  writeFileSync(join(dir, 'assembly.json'), JSON.stringify(assembly));
  writeFileSync(join(dir, 'plan.json'), JSON.stringify(plan));
  writeFileSync(join(dir, 'plant.json'), JSON.stringify(graph));
  if (blender) result = await renderPlant(dir, join(dir, 'out'), { dryRun: true, assets: {}, log: () => {} });
}, { timeout: 600000 });

test('render dry run: the scene sets up, the glTF sits where assembly.json says, and nothing is rendered', skipBlender, () => {
  assert.equal(result.code, 0);
  assert.deepEqual(result.files, {});
  const r = result.report;
  assert.equal(r.frame.ok, true, JSON.stringify(r.frame));
  assert.equal(r.frame.placed_from_plan, 4);
  assert.ok(r.frame.worst_mm < 1, `worst ${r.frame.worst_mm} mm`);
  assert.equal(r.solids, leaves.length);
  assert.deepEqual(r.unmatched, []);
});

test('render dry run: every solid gets a recipe by its manifest role, the same word looking different on a different part', skipBlender, () => {
  const mats = result.report.materials;
  const words = new Set(leaves.map((l) => l.name.split(' ').pop()));
  assert.deepEqual(new Set(Object.keys(mats)), words, 'one row per manifest material word');
  const total = Object.values(mats).reduce((n, rec) => n + Object.values(rec).reduce((a, b) => a + b, 0), 0);
  assert.equal(total, leaves.length, 'every solid is counted exactly once');
  assert.deepEqual(Object.keys(mats['paint-white']), ['hdpe'], 'white on a tank is HDPE');
  assert.deepEqual(Object.keys(mats['plastic-grey']), ['pvc']);
  assert.deepEqual(Object.keys(mats.stainless).sort(), ['stainless-brushed', 'stainless-pickled'], 'a pipe run member is pickled with weld tint, a pump part is brushed');
  assert.deepEqual(Object.keys(mats.steel), ['galvanised']);
  assert.deepEqual(Object.keys(mats['paint-blue']), ['steel-painted']);
  assert.deepEqual(Object.keys(mats.glass), ['glass']);
  assert.deepEqual(Object.keys(mats.rubber), ['rubber']);
  assert.deepEqual(Object.keys(mats.brass), ['brass']);
});

test('render dry run: tag plates, line stencils and battery-limit labels are text objects whose bodies are the graph\'s tags and line numbers', skipBlender, () => {
  const r = result.report;
  const texts = r.text_objects;
  const bodies = (role) => texts.filter((t) => t.role === role).map((t) => t.body);
  const tags = [...graph.equipment, ...graph.inline, ...graph.instruments].map((n) => n.tag).sort();
  assert.deepEqual(bodies('tag').sort(), tags, 'one tag plate per physical tag, reading the tag');
  const numbers = graph.lines.map((l) => l.number).filter(Boolean);
  assert.deepEqual([...new Set(bodies('stencil'))], numbers, 'every numbered line carries its number, and only those');
  assert.ok(bodies('stencil').length >= 1);
  assert.deepEqual(bodies('label'), ['FROM UNLOADING']);
  assert.ok(bodies('info').includes('HYPOCHLORITE TANK\n2.5 m3, HDPE'));
  assert.ok(r.plates.every((p) => ['riveted', 'hung'].includes(p.mounting)));
  assert.equal(r.plates.find((p) => p.key === 'TK-101').mounting, 'riveted', 'a plate on a flat enough face is fixed to it, not hung');
});

test('render dry run: process lines carry colour bands by fluid, the cameras are placed and the macro looks at a tagged valve', skipBlender, () => {
  const r = result.report;
  assert.deepEqual(r.bands.lines, ['L4']);
  assert.deepEqual(r.bands.fluids, ['NAOCL']);
  assert.ok(r.bands.count >= 2);
  assert.deepEqual(Object.keys(r.cameras).sort(), [...SHOTS].sort());
  assert.equal(r.macro, 'PCV-104');
  const op = r.cameras.operator.location;
  assert.ok(Math.abs(op[2] - 1.45) < 1e-3, `operator eye ${op[2]} m: 1.6 m above the floor, which is 0.15 m under the frame's top`);
});

test('render dry run: the hero stands close, with the tagged equipment filling the frame', skipBlender, () => {
  const f = result.report.cameras.hero.fill; // extents of the tagged items as fractions of the half frame
  const widest = Math.max(...f.map(Math.abs));
  assert.ok(widest <= 0.93 + 1e-6, `tagged items reach ${widest} of the half frame`);
  assert.ok(widest >= 0.85, `the camera stands too far off: tagged items reach only ${widest}`);
  assert.ok(Math.abs(f[0] + f[1]) < 0.01 && Math.abs(f[2] + f[3]) < 0.01, `the tagged items sit off the middle of the frame: ${f}`);
});

test('render dry run: a piece on the floor close to the camera does not pull the hero off the middle', { ...skipBlender, timeout: 120000 }, async () => {
  // a bench rig: a cylinder at the far end, a small cell on the bench, a chiller on the floor at the near end
  const near = mkdtempSync(join(tmpdir(), '3ds-near-'));
  const at = { 'TK-101': [-1469, -436, 0, -1100, -206, 1297], 'P-101A': [1600, -1400, 0, 2000, -900, 700], 'PCV-104': [69, -405, 900, 237, -237, 1134] };
  for (const f of ['mini.glb', 'manifest.json', 'plan.json', 'plant.json']) copyFileSync(join(dir, f), join(near, f));
  writeFileSync(join(near, 'assembly.json'), JSON.stringify({ ...assembly, parts: parts.map((p) => ({ ...p, box: at[p.id] ?? p.box })) }));
  const f = (await renderPlant(near, join(near, 'out'), { dryRun: true, assets: {}, log: () => {} })).report.cameras.hero.fill;
  assert.ok(Math.max(...f.map(Math.abs)) >= 0.85, `the camera stands too far off: ${f}`);
  assert.ok(Math.abs(f[0] + f[1]) < 0.01 && Math.abs(f[2] + f[3]) < 0.01, `the tagged items sit off the middle of the frame: ${f}`);
});

test('render dry run: a tag plate leaves the window, display or dial it would hang over open, and lab tube has no weld tint', { ...skipBlender, timeout: 120000 }, async () => {
  assert.deepEqual(result.report.plates.filter((p) => p.covers_window), []);
  // a small cell with its window in the middle of the front, where a plate hangs by default
  const lab = mkdtempSync(join(tmpdir(), '3ds-lab-'));
  const cell = [['stainless', [-65, -65, 0], [65, 65, 234]], ['sapphire', [-19, -80, 98], [19, -60, 136]]].map(([mat, lo, hi], i) => ({ group: 'equipment', owner: 'P-101A', name: `P-101A.0${i + 1} ${mat}`, b: mm(lo, hi) }));
  const back = { group: 'equipment', owner: 'P-101A', name: 'P-101A.03 sapphire', b: mm([-19, 60, 98], [19, 80, 136]) };
  const tube = { group: 'lines', owner: 'L8.pp4', name: 'L8.pp4.01 stainless', b: mm([300, 500, 800], [1300, 520, 820]) };
  writeFileSync(join(lab, 'mini.glb'), glb([...leaves.filter((l) => l.owner !== 'P-101A' && l.owner !== 'L8.pp4'), ...cell, back, tube]));
  for (const f of ['manifest.json', 'plan.json', 'plant.json']) copyFileSync(join(dir, f), join(lab, f));
  const cellBox = [1335, -80, 0, 1465, 80, 234];
  writeFileSync(join(lab, 'assembly.json'), JSON.stringify({ ...assembly, lab: true, parts: parts.map((p) => (p.id === 'P-101A' ? { ...p, kind: 'vessel.jacketed', box: cellBox } : p)) }));
  const { report } = await renderPlant(lab, join(lab, 'out'), { dryRun: true, assets: {}, log: () => {} });
  const plate = report.plates.find((p) => p.key === 'P-101A');
  const [z, half] = [plate.center[2] * 1000, plate.plate_mm[1] / 2];
  assert.ok(z + half < 98 || z - half > 136, `the plate from ${z - half} to ${z + half} mm hangs over the window at 98 to 136 mm`);
  assert.ok(result.report.weld_tint >= 1, 'process pipe keeps its weld tint');
  assert.equal(report.weld_tint, 0);
  assert.deepEqual(report.dressing.contents, ['P-101A'], 'a cell with two opposed windows holds water, crystals and bubbles, lit from behind');
  assert.deepEqual(result.report.dressing.contents, [], 'nothing else does');
});

test('render dry run: the plant stands in a closed room, every camera is inside it, and the dressing is named as such', { ...skipBlender, timeout: 120000 }, async () => {
  const [x0, x1, y0, y1, z0, z1] = result.report.room;
  for (const [name, c] of Object.entries(result.report.cameras)) {
    const [x, y, z] = c.location;
    assert.ok(x > x0 + 0.5 && x < x1 - 0.5 && y > y0 + 0.5 && y < y1 - 0.5 && z > z0 && z < z1 - 0.5, `${name} stands at ${c.location}, outside ${result.report.room}`);
  }
  const scene = join(dir, 'closed_v1.blend');
  assert.equal((await renderPlant(dir, join(dir, 'out-closed'), { dryRun: true, assets: {}, scene, log: () => {} })).code, 0);
  const job = join(dir, 'closed.py');
  // rays from beside the plant in every direction must end on something of the room or the plant, never in the empty world
  writeFileSync(job, `import bpy, math
from mathutils import Vector
s = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
b = s["room_bounds"]
eye = Vector((b[1] - 1.0, b[2] + 1.0, b[4] + 1.6))
lost, sky = 0, 0
for i in range(72):
    for e in range(-60, 61, 10):
        a, el = math.radians(i * 5), math.radians(e)
        ok, _, _, _, ob, _ = s.ray_cast(dg, eye, Vector((math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el))))
        lost += not ok
        sky += ok and "-sky" in ob.name
soft = [o.name for o in s.objects if o.type == "LIGHT" and o.data.type == "AREA" and o.visible_camera]
ctx.check("closed", "pass", f"lost {lost} sky {sky > 0} seen lamps {soft} sun {'sun' in s.objects} subject {len(s['subject_box'])}")
`);
  const lines = [];
  await runJob({ job, in: scene, out: join(dir, 'closed') }, { log: (l) => lines.push(l) });
  assert.ok(lines.some((l) => l.includes('lost 0 sky True seen lamps [] sun True subject 6')), lines.join('\n'));
});

test('render dry run: --scene saves the built plant for a camera move, and never over a file', { ...skipBlender, timeout: 120000 }, async () => {
  const scene = join(dir, 'plant_v1.blend');
  const o = { dryRun: true, assets: {}, scene, exposure: -0.7, size: '1280x720', log: () => {} };
  const r = await renderPlant(dir, join(dir, 'out-scene'), o);
  assert.equal(r.code, 0);
  assert.ok(r.report.cameras.hero, 'the report still comes back');
  const job = join(dir, 'look.py');
  writeFileSync(job, `import bpy
s = bpy.context.scene
ctx.check("scene", "pass", f"{s.camera.name} {s.render.engine} {s.render.resolution_x}x{s.render.resolution_y} {s.view_settings.view_transform} {s.view_settings.exposure:.2f} {'TK-101' in bpy.data.objects}")
`);
  const lines = [];
  const seen = await runJob({ job, in: scene, out: join(dir, 'look') }, { log: (l) => lines.push(l) });
  assert.equal(seen.code, 0, lines.join('\n'));
  assert.ok(lines.some((l) => l.includes('cam-hero CYCLES 1280x720 AgX -0.70 True')), lines.join('\n'));
  assert.notEqual((await renderPlant(dir, join(dir, 'out-scene2'), o)).code, 0, 'a second save over the same file is refused');
});

test('render dry run: a plant over 8 m tall stands in an open yard under the sky, not in a hall', { ...skipBlender, timeout: 120000 }, async () => {
  const tall = mkdtempSync(join(tmpdir(), '3ds-tall-'));
  const at = [-1700, -1100, 0, -100, 500, 14000];
  writeFileSync(join(tall, 'mini.glb'), glb(leaves.map((l) => (l.name === 'TK-101.02 paint-white' ? { ...l, b: mm([-800, -800, 0], [800, 800, 14000]) } : l))));
  for (const f of ['manifest.json', 'plan.json', 'plant.json']) copyFileSync(join(dir, f), join(tall, f));
  writeFileSync(join(tall, 'assembly.json'), JSON.stringify({ ...assembly, parts: parts.map((p) => (p.id === 'TK-101' ? { ...p, box: at } : p)) }));
  const { code, report } = await renderPlant(tall, join(tall, 'out'), { dryRun: true, assets: {}, log: () => {} });
  assert.equal(code, 0);
  assert.equal(report.world.outdoor, true);
  assert.equal(result.report.world.outdoor, false, 'the small skid stays indoors');
  const [x, y] = report.cameras.hero.location;
  const [x0, x1, y0, y1] = report.room;
  assert.ok(x > x0 && x < x1 && y > y0 && y < y1, 'the hero stands inside the yard');
});

test('render dry run: the fittings hang above a plant taller than they usually do', { ...skipBlender, timeout: 120000 }, async () => {
  const high = mkdtempSync(join(tmpdir(), '3ds-high-'));
  writeFileSync(join(high, 'mini.glb'), glb(leaves.map((l) => (l.name === 'TK-101.02 paint-white' ? { ...l, b: mm([-800, -800, 0], [800, 800, 5600]) } : l))));
  for (const f of ['manifest.json', 'plan.json', 'plant.json']) copyFileSync(join(dir, f), join(high, f));
  writeFileSync(join(high, 'assembly.json'), JSON.stringify({ ...assembly, parts: parts.map((p) => (p.id === 'TK-101' ? { ...p, box: [-1700, -1100, 0, -100, 500, 5600] } : p)) }));
  const scene = join(high, 'high_v1.blend');
  assert.equal((await renderPlant(high, join(high, 'out'), { dryRun: true, assets: {}, scene, log: () => {} })).code, 0);
  const job = join(high, 'lamps.py');
  writeFileSync(job, `import bpy
s = bpy.context.scene
low = min(o.matrix_world.translation.z for o in s.objects if o.type == "LIGHT" and o.name.startswith("lamp-"))
ctx.check("lamps", "pass", f"above {low > 5.6} below the ceiling {low < s['room_bounds'][5]}")
`);
  const lines = [];
  await runJob({ job, in: scene, out: join(high, 'look') }, { log: (l) => lines.push(l) });
  assert.ok(lines.some((l) => l.includes('above True below the ceiling True')), lines.join('\n'));
});

test('render --cutouts: each part alone on a transparent ground, with its ports and its axis on the picture', { ...skipBlender, timeout: 180000 }, async () => {
  const out = join(dir, 'cut');
  const r = await renderPlant(dir, out, { cutouts: true, only: 'P-101A,PCV-104', samples: 4, assets: {}, log: () => {} });
  assert.equal(r.code, 0);
  const { schema, parts: done } = JSON.parse(readFileSync(join(out, 'parts.json'), 'utf8'));
  assert.equal(schema, 'lit.part-pictures.v1');
  assert.deepEqual(Object.keys(done).sort(), ['P-101A', 'PCV-104']);
  assert.equal(done['P-101A'].role, 'equipment');
  assert.ok(done['PCV-104'].axis.every((v) => v > 0 && v < 1), `axis ${done['PCV-104'].axis}`);
  for (const [id, p] of Object.entries(done)) {
    const png = readFileSync(join(out, p.file));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [...p.px, 6], `${id}: the size it says, with an alpha channel`);
    assert.ok(Math.abs(p.px[0] / p.px[1] - p.mm[0] / p.mm[1]) < 0.02, `${id}: one scale both ways`);
  }
  assert.ok(!existsSync(join(out, 'hero.png')), 'no plant shots in this mode');
});

test('render: a scene saved for a clip carries the wall and floor scans; a plain dry run fetches nothing', { ...skipBlender, timeout: 180000 }, async () => {
  const cached = Object.keys(ensureAssets({ fetch: false }));
  const saved = await renderPlant(dir, join(dir, 'out-scans'), { dryRun: true, fetch: false, scene: join(dir, 'scans_v1.blend'), log: () => {} });
  assert.deepEqual(Object.keys(saved.report.assets).sort(), cached.sort(), 'whatever the cache holds is in the saved scene');
  const plain = await renderPlant(dir, join(dir, 'out-plain'), { dryRun: true, fetch: false, log: () => {} });
  assert.deepEqual(plain.report.assets, {});
});

test('render: usage errors name the missing input; the job and the recipes pass the launcher\'s lint', () => {
  assert.throws(() => resolveInputs(tmpdir()), /manifest\.json/u);
  const bare = mkdtempSync(join(tmpdir(), '3ds-render-bare-'));
  writeFileSync(join(bare, 'manifest.json'), JSON.stringify({ glb: 'x.glb' }));
  assert.throws(() => resolveInputs(bare), /x\.glb is missing/u);
  for (const f of [`${SKILL}/render/plant_render.py`, `${SKILL}/render/plant_scene.py`, `${SKILL}/render/plant_room.py`, `${SKILL}/render/plant_cutouts.py`, `${LOOK}/scripts/industrial.py`, `${LOOK}/scripts/move.py`, `${LOOK}/scripts/material_swatches.py`]) {
    const l = lintJob(readFileSync(f, 'utf8'));
    assert.deepEqual([l.refused, l.drift, l.viewport], [[], [], []], f);
  }
  assert.ok(ASSET_IDS.hdri && ASSET_IDS.studio && ASSET_IDS.floor && ASSET_IDS.wall);
});

test('render: the gate prints the frame and exposure lines of a render and fails a black one', { skip: spawnSync('ffprobe', ['-version']).status === 0 ? false : 'ffprobe not found' }, async () => {
  const { writeFileSync: w } = await import('node:fs');
  const { deflateSync } = await import('node:zlib');
  const png = (rgb) => {
    const W = 64, H = 64, raw = Buffer.alloc((W * 3 + 1) * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * (W * 3 + 1) + 1 + x * 3; raw[o] = rgb; raw[o + 1] = rgb; raw[o + 2] = rgb; }
    const crc = (buf) => { let c, n, table = []; for (n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } let r = 0xffffffff; for (const b of buf) r = table[(r ^ b) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
    const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  };
  const black = join(mkdtempSync(join(tmpdir(), '3ds-gate-')), 'black.png');
  w(black, png(0));
  const g = gateFrame(black);
  assert.equal(g.ok, false);
  assert.ok(g.lines.some((l) => l.includes('frame: fail black')), g.lines.join('\n'));
});

test('lookdev: every recipe in industrial.py is documented in materials.md, and the module has no fetched or shipped image', () => {
  const src = readFileSync(`${LOOK}/scripts/industrial.py`, 'utf8');
  const table = src.slice(src.indexOf('RECIPES = {'), src.indexOf('def make('));
  const names = [...table.matchAll(/"([a-z-]+)":/gu)].map((x) => x[1]);
  assert.ok(names.length >= 13, names.join(','));
  const doc = readFileSync(`${LOOK}/references/materials.md`, 'utf8');
  for (const n of names) assert.ok(doc.includes(`\`${n}\``), `${n} is in materials.md`);
  assert.ok(!existsSync(`${LOOK}/assets`) && !existsSync(`${SKILL}/render/assets`), 'no downloaded assets inside the plugin');
});
