import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXIT, cadPython, ensureCad, runCad } from '../plugins/3dscenes/lib/cad/cad.mjs';

// Runs for real when the kernel is installed (or THREEDSCENES_REAL=1 asks for the install); skips with the reason otherwise.
const real = existsSync(cadPython()) || process.env.THREEDSCENES_REAL === '1' ? {} : { skip: 'CAD kernel not installed (THREEDSCENES_REAL=1 installs it)' };

test('cad: a vessel with 2:1 heads and a flanged nozzle goes to STEP AP242 and back, valid, with exact volumes and box', { ...real, timeout: 900000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), '3ds-cad-'));
  const r = await runCad('proof_vessel', [out]);
  assert.equal(r.code, EXIT.ok, r.stderr.slice(-800));
  assert.equal(r.result.schema, 'AP242DIS');
  assert.equal(r.result.valid, true);
  assert.equal(r.result.solids, 2);
  for (const e of r.result.volume_rel_err) assert.ok(e < 1e-3, `volume error ${e}`);
  assert.deepEqual(r.result.bbox_mm, r.result.bbox_want_mm);
  assert.match(readFileSync(join(out, 'proof_vessel.step'), 'utf8').slice(0, 2000), /FILE_SCHEMA/u);
  assert.ok(existsSync(join(out, 'proof_vessel.stl')));
});

test('cad: an open shell is rejected with exit 5 and the failing checks, not written as if it were sound', { ...real, timeout: 900000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), '3ds-cad-open-'));
  const r = await runCad('proof_vessel', [out, '--open']);
  assert.equal(r.code, EXIT.rejected, r.stderr.slice(-800));
  assert.equal(r.result.pass, false);
  assert.notEqual(r.result.solids, 2);
});

test('cad: an unknown job and a missing kernel are usage errors (exit 2), never a crash', async () => {
  const r = await runCad('no_such_job', [], { env: process.env });
  if (existsSync(cadPython())) assert.equal(r.code, EXIT.usage);
  const empty = mkdtempSync(join(tmpdir(), '3ds-cad-none-'));
  assert.throws(() => ensureCad({ env: { ...process.env, THREEDSCENES_CACHE: empty }, install: false }), (e) => e.code === EXIT.usage && /not installed/u.test(e.message));
});

test('cad: a job past its time limit exits 4 and takes the processes it started with it', { ...real, timeout: 60000 }, async () => {
  const d = mkdtempSync(join(tmpdir(), '3ds-cad-slow-'));
  writeFileSync(join(d, 'slow.py'), 'import subprocess, sys\nc = subprocess.Popen(["sleep", "20"])\nopen(sys.argv[1], "w").write(str(c.pid))\nc.wait()\n');
  const t = Date.now();
  const r = await runCad(join(d, 'slow.py'), [join(d, 'pid')], { timeoutS: 3 });
  assert.equal(r.code, EXIT.timeout, r.stderr);
  assert.ok(Date.now() - t < 15000, 'it returns at the limit, not when the child ends');
  await new Promise((done) => setTimeout(done, 200));
  assert.throws(() => process.kill(Number(readFileSync(join(d, 'pid'), 'utf8')), 0), 'the child is gone');
});

test('cad: three callers installing at once into an empty cache leave one working environment', { ...(process.env.THREEDSCENES_REAL === '1' ? {} : { skip: 'fetches the kernel again; set THREEDSCENES_REAL=1' }), timeout: 1800000 }, async () => {
  const cache = mkdtempSync(join(tmpdir(), '3ds-cad-race-'));
  const mod = new URL('../plugins/3dscenes/lib/cad/cad.mjs', import.meta.url).href;
  const one = () => new Promise((done) => {
    const c = spawn(process.execPath, ['--input-type=module', '-e', `import { ensureCad } from ${JSON.stringify(mod)}; console.log(ensureCad({ log: () => {} }));`], { env: { ...process.env, THREEDSCENES_CACHE: cache } });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.on('close', (code) => done({ code, out: out.trim() }));
  });
  const rs = await Promise.all([one(), one(), one()]);
  for (const r of rs) assert.equal(r.code, 0, JSON.stringify(rs));
  assert.equal(new Set(rs.map((r) => r.out)).size, 1);
  const env = { ...process.env, THREEDSCENES_CACHE: cache };
  assert.equal(ensureCad({ env, install: false }), cadPython(env));
});
