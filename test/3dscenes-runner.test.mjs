import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findBlender, runJob } from '../plugins/3dscenes/lib/scene-run.mjs';
import { manifestAdd, manifestProblem, staleOutputs, validateReceipt, verdictOf, writeReceipt } from '../plugins/3dscenes/lib/receipt.mjs';
import { lintJob } from '../plugins/3dscenes/lib/lint-bpy.mjs';
import { safeEntryPath, unsafeEntries } from '../plugins/3dscenes/lib/safe-extract.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-run-'));
const quiet = () => {};
const SCALE = fileURLToPath(new URL('../plugins/3dscenes/lib/checks/scale.mjs', import.meta.url));

// A stand-in for Blender that honours boot.py's contract: it reads the job text after `--` and acts on a keyword.
const FAKE = `#!/usr/bin/env node
const fs = require('fs'); const path = require('path'); const { spawn } = require('child_process');
const a = process.argv.slice(process.argv.indexOf('--') + 1); const o = {};
for (let i = 0; i < a.length; i += 2) o[a[i].replace(/^--/, '')] = a[i + 1];
const job = fs.readFileSync(o.job, 'utf8');
fs.writeFileSync(path.join(o.run, 'probe.json'), JSON.stringify({ blender: 'fake 5.1.2', devices: [] }));
const result = (r) => fs.writeFileSync(path.join(o.run, 'job_result.json'), JSON.stringify(r));
if (job.includes('FAKE_RAISE')) {
  result({ checks: [], outputs: [], error: { type: 'error', error: 'ValueError', message: 'bad size', where: ['job.py:3: raise'] } });
  console.log('@@3dscenes ' + JSON.stringify({ type: 'error', error: 'ValueError', message: 'bad size', where: ['job.py:3: raise'] }));
  process.exit(3);
}
if (job.includes('FAKE_SLEEP')) {
  const c = spawn('sleep', ['30'], { stdio: 'ignore' });
  fs.writeFileSync(path.join(o.run, 'child.pid'), String(c.pid));
  setTimeout(() => {}, 60000);
} else {
  const still = path.join(o.run, 'still.png'); fs.writeFileSync(still, 'png ' + o.run);
  const status = job.includes('FAKE_DEGRADED') ? 'degraded' : 'pass';
  const outputs = [{ path: still, kind: 'still' }];
  if (o.save) { fs.writeFileSync(o.save, 'blend'); outputs.push({ path: o.save, kind: 'scene' }); }
  result({ checks: [{ name: 'frame', status, evidence: 'frame: ' + status }], outputs, device: 'METAL:fake' });
  console.log('@@3dscenes {"type":"ok"}');
}
`;

function fakeBlender(dir) {
  const p = join(dir, 'blender');
  writeFileSync(p, FAKE);
  chmodSync(p, 0o755);
  return p;
}
const job = (dir, name, body) => { const p = join(dir, name); writeFileSync(p, body); return p; };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

test('a job that raises exits 3 and the receipt carries the error line', async () => {
  const d = tmp();
  const lines = [];
  const r = await runJob({ job: job(d, 'job.py', '# FAKE_RAISE\n'), in: 'none', out: join(d, 'out') }, { blender: fakeBlender(d), log: (l) => lines.push(l) });
  assert.equal(r.code, 3);
  assert.equal(r.receipt.run.status, 'error');
  assert.equal(r.receipt.run.error.message, 'bad size');
  assert.equal(r.receipt.verdict, 'fail');
  assert.ok(lines.some((l) => l.startsWith('@@3dscenes ')), lines.join('\n'));
});

test('a job that sleeps past --timeout exits 4 and leaves no child process', async () => {
  const d = tmp();
  const r = await runJob({ job: job(d, 'job.py', '# FAKE_SLEEP\n'), in: 'none', out: join(d, 'out'), timeout: 2 }, { blender: fakeBlender(d), log: quiet });
  assert.equal(r.code, 4);
  assert.equal(r.receipt.run.status, 'timeout');
  const pid = Number(readFileSync(join(r.runDir, 'child.pid'), 'utf8'));
  await new Promise((done) => setTimeout(done, 200));
  assert.equal(alive(pid), false, 'the grandchild was killed with the group');
});

test('an ok job exits 0, writes probe.json at the root, and two parallel calls get two run folders', async () => {
  const d = tmp();
  const b = fakeBlender(d);
  const j = job(d, 'job.py', 'print("hi")\n');
  const [x, y] = await Promise.all([1, 2].map(() => runJob({ job: j, in: 'none', out: join(d, 'out') }, { blender: b, log: quiet })));
  assert.equal(x.code, 0);
  assert.equal(y.code, 0);
  assert.notEqual(x.runDir, y.runDir);
  assert.ok(existsSync(join(d, 'out', 'probe.json')));
  assert.equal(x.receipt.verdict, 'pass');
  assert.equal(x.receipt.device, 'METAL:fake');
  assert.ok(x.receipt.command.includes('--disable-autoexec'), 'auto-execution off in the logged command');
  assert.deepEqual(validateReceipt(x.receipt), []);
});

test('an ok job prints where each output went, since files land in the run folder and not in --out itself', async () => {
  const d = tmp();
  const lines = [];
  const r = await runJob({ job: job(d, 'job.py', '# fine\n'), in: 'none', out: join(d, 'out') }, { blender: fakeBlender(d), log: (l) => lines.push(l) });
  assert.ok(lines.includes(`wrote: ${join(r.runDir, 'still.png')}`), lines.join('\n'));
  assert.ok(lines.at(-1).startsWith('run: ok'), 'the verdict stays the last line');
});

test('a scene check whose report is not there says so in one line and exits 2, without a stack trace', () => {
  const d = tmp();
  writeFileSync(join(d, 'brief.json'), '{"objects":[]}');
  const r = spawnSync(process.execPath, [SCALE, '--brief', join(d, 'brief.json'), '--report', join(d, 'scene_report.json')], { encoding: 'utf8' });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /^missing: .*scene_report\.json.*`wrote:` line/);
  assert.doesNotMatch(r.stderr, /node:fs/);
});

test('--args that is not JSON exits 2 with the reason before Blender starts, and never throws', async () => {
  const d = tmp();
  const lines = [];
  const r = await runJob({ job: job(d, 'job.py', '# fine\n'), in: 'none', out: join(d, 'out'), args: '{still:1}' }, { blender: fakeBlender(d), log: (l) => lines.push(l) });
  assert.equal(r.code, 2);
  assert.match(lines[0], /^usage: --args is not valid JSON/);
  assert.equal(existsSync(join(d, 'out')), false, 'nothing was made');
});

test('--out equal to --in exits 2, and a save never overwrites an existing file', async () => {
  const d = tmp();
  const b = fakeBlender(d);
  const v1 = join(d, 'scene_v1.blend');
  writeFileSync(v1, 'blend');
  const j = job(d, 'job.py', 'pass\n');
  assert.equal((await runJob({ job: j, in: v1, out: v1 }, { blender: b, log: quiet })).code, 2);
  writeFileSync(join(d, 'scene_v2.blend'), 'old');
  assert.equal((await runJob({ job: j, in: v1, out: join(d, 'scene_v2.blend') }, { blender: b, log: quiet })).code, 2);
});

test('a two-step edit leaves v1 and v2 and a receipt chain; the v1 still is then stale', async () => {
  const d = tmp();
  const b = fakeBlender(d);
  const j = job(d, 'job.py', 'pass\n');
  const first = await runJob({ job: j, in: 'none', out: join(d, 'scene_v1.blend') }, { blender: b, log: quiet });
  const render = await runJob({ job: j, in: join(d, 'scene_v1.blend'), out: d, slug: 'render' }, { blender: b, log: quiet });
  const second = await runJob({ job: j, in: join(d, 'scene_v1.blend'), out: join(d, 'scene_v2.blend') }, { blender: b, log: quiet });
  assert.equal(first.code + render.code + second.code, 0);
  assert.equal(second.receipt.input.sha256, first.receipt.scene.sha256, 'v2 was made from the v1 the first step saved');
  assert.equal(second.receipt.scene.version, 2);
  const stale = staleOutputs(d);
  assert.ok(stale.some((s) => s.revision === 1 && s.current === 2), JSON.stringify(stale));
});

test('an unsafe job is refused before Blender starts', async () => {
  const d = tmp();
  const lines = [];
  const r = await runJob({ job: job(d, 'job.py', 'import subprocess\nsubprocess.run(["ls"])\n'), in: 'none', out: join(d, 'out') }, { blender: '/nonexistent', log: (l) => lines.push(l) });
  assert.equal(r.code, 2);
  assert.equal(r.receipt.run.status, 'refused');
  assert.ok(lines.includes('refused: unsafe import subprocess'), lines.join('\n'));
});

test('receipt: one degraded check makes the verdict degraded, and --require-pass turns it into exit 5', async () => {
  assert.equal(verdictOf({ run: { status: 'ok' }, checks: [{ name: 'a', status: 'pass' }, { name: 'b', status: 'degraded', evidence: 'skipped' }] }), 'degraded');
  assert.equal(verdictOf({ run: { status: 'ok' }, checks: [] }), 'degraded');
  assert.throws(() => writeReceipt(join(tmp(), 'r.json'), { run: { status: 'ok' }, checks: [{ name: 'a', status: 'fail' }], outputs: [] }), /no evidence/u);
  const d = tmp();
  const r = await runJob({ job: job(d, 'job.py', '# FAKE_DEGRADED\n'), in: 'none', out: join(d, 'out'), requirePass: true }, { blender: fakeBlender(d), log: quiet });
  assert.equal(r.receipt.verdict, 'degraded');
  assert.equal(r.code, 5);
});

test('manifest: a glTF changed after hand-off is refused, and a wrong kind too', () => {
  const d = tmp();
  const f = join(d, 'chair.glb');
  writeFileSync(f, 'glTF one');
  manifestAdd(join(d, 'manifest.json'), f, 'mesh', 'blender');
  assert.equal(manifestProblem(join(d, 'manifest.json'), f, 'mesh'), null);
  assert.match(manifestProblem(join(d, 'manifest.json'), f, 'plate'), /not a plate/u);
  writeFileSync(f, 'glTF two');
  assert.match(manifestProblem(join(d, 'manifest.json'), f, 'mesh'), /hash differs/u);
});

test('lint: the removed auto-smooth property and old Principled names are flagged; network and reset are refused', () => {
  const r = lintJob('me.use_auto_smooth = True\nbsdf.inputs["Specular"].default_value = 0.5\n# import socket is fine in a comment\n');
  assert.equal(r.drift.length, 2);
  assert.deepEqual(r.refused, []);
  assert.deepEqual(lintJob('from urllib.request import urlopen\n').refused, ['unsafe import urllib']);
  assert.equal(lintJob('bpy.ops.wm.read_factory_settings()\n').refused.length, 1);
  assert.equal(lintJob('import os\nos.system("rm -rf /")\n').refused.length, 1);
  for (const x of ['exec("import subprocess")', 'eval(text)']) assert.equal(lintJob(`${x}\n`).refused.length, 1, x);
  assert.deepEqual(lintJob('w = curve.eval(0.5)\nbpy.ops.wm.redraw_timer("EXEC_DEFAULT")\n').refused, [], 'a method named eval is fine');
  assert.equal(lintJob('bpy.ops.sculpt.sculptmode_toggle()\n').viewport.length, 1);
});

test('safe-extract: absolute and climbing entries are rejected, plain ones resolve inside the root', () => {
  const root = tmp();
  assert.equal(safeEntryPath(root, '../evil.txt'), null);
  assert.equal(safeEntryPath(root, '/etc/passwd'), null);
  assert.equal(safeEntryPath(root, 'a/../../x'), null);
  assert.equal(safeEntryPath(root, 'C:\\x'), null);
  assert.equal(safeEntryPath(root, 'textures/wood.png'), join(root, 'textures/wood.png'));
  assert.deepEqual(unsafeEntries(root, ['ok.png', '../no.png']), ['../no.png']);
});

const blender = findBlender();
test('a real Blender call writes probe.json and a receipt', { skip: blender ? false : 'Blender not found (set THREEDSCENES_BLENDER)', timeout: 180000 }, async () => {
  const d = tmp();
  mkdirSync(join(d, 'out'));
  const j = job(d, 'cube.py', 'import bpy\nbpy.ops.mesh.primitive_cube_add(size=2)\nctx.check("cube", "pass" if "Cube" in bpy.data.objects else "fail", "objects: " + ",".join(o.name for o in bpy.data.objects))\n');
  const r = await runJob({ job: j, in: 'none', out: join(d, 'scene_v1.blend'), timeout: 120 }, { log: quiet });
  assert.equal(r.code, 0, readFileSync(join(r.runDir, 'blender.log'), 'utf8').slice(-2000));
  const probe = JSON.parse(readFileSync(join(d, 'probe.json'), 'utf8'));
  assert.match(probe.blender, /^\d+\.\d+/u);
  assert.ok(probe.engines.includes('CYCLES'));
  assert.equal(r.receipt.verdict, 'pass');
  assert.ok(existsSync(join(d, 'scene_v1.blend')));
  const bad = job(d, 'bad.py', 'raise ValueError("chair is 100x too big")\n');
  const lines = [];
  const e = await runJob({ job: bad, in: join(d, 'scene_v1.blend'), out: d, timeout: 120 }, { log: (l) => lines.push(l) });
  assert.equal(e.code, 3);
  assert.ok(lines.some((l) => l.startsWith('@@3dscenes ') && l.includes('ValueError')), lines.join('\n'));
  assert.match(e.receipt.run.error.where.join('\n'), /bad\.py:1/u);
});
