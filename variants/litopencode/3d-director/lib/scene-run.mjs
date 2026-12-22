#!/usr/bin/env node
// The one launcher every 3dscenes skill calls for Blender work. It finds Blender, lints the job, starts Blender headless
// with factory settings and script auto-execution off, wraps the job in boot.py, gives each call a fresh run folder,
// kills the whole process group on timeout, and writes receipt.json.
//
// Usage:
//   scene-run.mjs run <job.py> --in <scene.blend|none> --out <dir | scene_vN.blend> [--timeout <s>=900]
//                 [--tier draft|final] [--seed <n>] [--slug <name>] [--require-pass] [--args '<json>']
//   scene-run.mjs probe --out <dir>        writes <dir>/probe.json from a short Blender call
//   scene-run.mjs which                    prints the Blender it would use
// --out ending in .blend saves the edited scene there (never over --in, never over an existing file) and puts runs/
// beside it; any other --out is the scene root.
// Exit codes: 0 ok, 2 Blender missing, bad usage or refused job, 3 job error, 4 timeout, 5 checks rejected.
import { spawn } from 'node:child_process';
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { basename, delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintJob } from './lint-bpy.mjs';
import { sha256, versionOf, writeReceipt } from './receipt.mjs';

export const EXIT = Object.freeze({ ok: 0, usage: 2, job: 3, timeout: 4, rejected: 5 });
export const MAC_APP = '/Applications/Blender.app/Contents/MacOS/Blender';
const BOOT = fileURLToPath(new URL('./boot.py', import.meta.url));
const TAG = '@@3dscenes';

/** Where Blender is: THREEDSCENES_BLENDER (only if it exists), the macOS app, then `blender` on PATH; or null. */
export function findBlender({ env = process.env, exists = existsSync, platform = process.platform } = {}) {
  if (env.THREEDSCENES_BLENDER) return exists(env.THREEDSCENES_BLENDER) ? { path: env.THREEDSCENES_BLENDER, source: 'THREEDSCENES_BLENDER' } : null;
  if (platform === 'darwin' && exists(MAC_APP)) return { path: MAC_APP, source: 'app' };
  for (const dir of String(env.PATH ?? '').split(delimiter).filter(Boolean)) {
    const file = join(dir, platform === 'win32' ? 'blender.exe' : 'blender');
    if (exists(file)) return { path: file, source: 'PATH' };
  }
  return null;
}

/** The headless command line. Auto-execution is off before any .blend loads, so a foreign file runs no scripts. */
export function blenderArgs({ job, input, runDir, root, save = '', tier = 'draft', seed = 0, args = {} }) {
  return ['-b', '--factory-startup', '--disable-autoexec', '--python-exit-code', '3',
    ...(input ? [input] : []),
    '-P', BOOT, '--',
    '--job', job, '--run', runDir, '--root', root, '--save', save, '--tier', tier, '--seed', String(seed),
    '--args', JSON.stringify(args)];
}

let counter = 0;
const stamp = () => new Date().toISOString().replace(/[-:]/gu, '').replace('T', '-').replace(/\..*/u, '');
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '').slice(0, 40) || 'job';

/** A fresh run folder under <root>/runs/ that no parallel call shares. */
export function newRunDir(root, slug) {
  for (;;) {
    const dir = join(root, 'runs', `${stamp()}-${slugify(slug)}-${process.pid}-${counter++}`);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
      return dir;
    }
  }
}

function parseArgs(argv) {
  const o = { positional: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--require-pass') o.requirePass = true;
    else if (a.startsWith('--')) o[a.slice(2)] = argv[++i];
    else o.positional.push(a);
  }
  return o;
}

const scene = (p) => (p ? { path: p, sha256: existsSync(p) ? sha256(p) : null, version: versionOf(p) } : null);

/**
 * Runs one job. Resolves to { code, runDir, receipt, lines } and never throws for a job failure.
 * `blender` overrides the lookup (tests pass a fake); `log` receives each printed line.
 */
export async function runJob(o, { blender, log = console.log } = {}) {
  const fail = (code, msg) => { log(msg); return { code, runDir: null, receipt: null, lines: [msg] }; };
  if (!o.job || !existsSync(o.job) || !o.job.endsWith('.py')) return fail(EXIT.usage, `usage: job ${o.job ?? '(none)'} is not a .py file`);
  if (!o.in || !o.out) return fail(EXIT.usage, 'usage: --in <scene.blend|none> and --out <dir|scene_vN.blend> are required');
  let jobArgs;
  try { jobArgs = o.args ? JSON.parse(o.args) : {}; } catch (e) { return fail(EXIT.usage, `usage: --args is not valid JSON: ${e.message}`); }
  const job = resolve(o.job);
  const input = o.in === 'none' ? null : resolve(o.in);
  if (input && !existsSync(input)) return fail(EXIT.usage, `usage: --in ${input} does not exist`);
  const outAbs = resolve(o.out);
  const save = outAbs.endsWith('.blend') ? outAbs : '';
  if (save && save === input) return fail(EXIT.usage, 'refused: --out is the same file as --in; write a new version (scene_vN+1.blend)');
  if (save && existsSync(save)) return fail(EXIT.usage, `refused: ${basename(save)} exists; saves never overwrite a file`);
  const root = save ? dirname(save) : outAbs;
  mkdirSync(root, { recursive: true });
  const runDir = newRunDir(root, o.slug ?? basename(job, '.py'));
  const timeout = Number(o.timeout ?? 900);
  const base = { job: { path: job, sha256: sha256(job) }, input: scene(input), scene: scene(save || input), tier: o.tier ?? 'draft', checks: [], outputs: [] };
  const finish = (code, run, extra = {}) => {
    const receipt = writeReceipt(join(runDir, 'receipt.json'), { ...base, run, ...extra });
    const line = `run: ${run.status} · "verdict": "${receipt.verdict}" · receipt: ${join(runDir, 'receipt.json')}`;
    for (const x of receipt.outputs ?? []) log(`wrote: ${x.path}`);
    log(line);
    const rejected = code === EXIT.ok && o.requirePass && receipt.verdict !== 'pass';
    return { code: rejected ? EXIT.rejected : code, runDir, receipt, lines: [line] };
  };

  const lint = lintJob(readFileSync(job, 'utf8'));
  for (const d of [...lint.drift, ...lint.viewport]) log(`lint: ${d}`);
  if (lint.refused.length) {
    for (const r of lint.refused) log(`refused: ${r}`);
    return finish(EXIT.usage, { status: 'refused', exit: EXIT.usage, reasons: lint.refused, seconds: 0 });
  }
  const found = blender ? { path: blender, source: 'given' } : findBlender();
  if (!found) {
    log('Blender not found: set THREEDSCENES_BLENDER, install Blender 5.1 or later, or put blender on PATH.');
    return finish(EXIT.usage, { status: 'missing', exit: EXIT.usage, seconds: 0 });
  }

  const args = blenderArgs({ job, input, runDir, root, save, tier: base.tier, seed: o.seed ?? 0, args: jobArgs });
  const command = [found.path, ...args];
  const logFile = createWriteStream(join(runDir, 'blender.log'));
  const started = Date.now();
  const events = [];
  const child = spawn(found.path, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let buf = '';
  child.stdout.on('data', (d) => {
    logFile.write(d);
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i);
      buf = buf.slice(i + 1);
      if (l.startsWith(`${TAG} `)) {
        let e = null;
        try { e = JSON.parse(l.slice(TAG.length + 1)); events.push(e); } catch { /* a malformed line stays in the log */ }
        log(e?.type === 'check' ? (e.evidence || `${e.name}: ${e.status}`) : l);
      }
    }
  });
  child.stderr.on('data', (d) => logFile.write(d));
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ }
  }, timeout * 1000);
  const exit = await new Promise((done) => child.on('close', (code, signal) => done({ code, signal })));
  clearTimeout(timer);
  try { process.kill(-child.pid, 'SIGKILL'); } catch { /* group already empty */ }
  await new Promise((done) => logFile.end(done));
  const seconds = Math.round((Date.now() - started) / 10) / 100;

  const probeFile = join(runDir, 'probe.json');
  if (existsSync(probeFile) && !existsSync(join(root, 'probe.json'))) copyFileSync(probeFile, join(root, 'probe.json'));
  const resultFile = join(runDir, 'job_result.json');
  const result = existsSync(resultFile) ? JSON.parse(readFileSync(resultFile, 'utf8')) : {};
  const revision = (save && existsSync(save) ? versionOf(save) : null) ?? base.input?.version ?? null;
  const outputs = (result.outputs ?? []).filter((x) => existsSync(x.path))
    .map((x) => ({ ...x, sha256: statSync(x.path).isFile() ? sha256(x.path) : null, revision }));
  const extra = { command, blender: { path: found.path, source: found.source }, device: result.device ?? null, checks: result.checks ?? [], outputs,
    scene: scene(save && existsSync(save) ? save : input) };
  const error = events.find((e) => e.type === 'error') ?? result.error;
  if (timedOut) return finish(EXIT.timeout, { status: 'timeout', exit: EXIT.timeout, seconds, timeout_s: timeout }, extra);
  if (error || exit.code !== 0 || !events.some((e) => e.type === 'ok')) {
    const err = error ?? { type: 'error', error: 'BlenderExit', message: `Blender exited ${exit.code ?? exit.signal} without a result`, where: [] };
    return finish(EXIT.job, { status: 'error', exit: EXIT.job, seconds, error: err }, extra);
  }
  return finish(EXIT.ok, { status: 'ok', exit: 0, seconds }, extra);
}

const PROBE_JOB = fileURLToPath(new URL('./probe-job.py', import.meta.url));

async function main(argv) {
  const [cmd, ...rest] = argv;
  const o = parseArgs(rest);
  if (cmd === 'which') {
    const b = findBlender();
    console.log(b ? `${b.path} (${b.source})` : 'Blender not found');
    process.exit(b ? 0 : EXIT.usage);
  }
  if (cmd === 'probe' && o.out) {
    const r = await runJob({ job: PROBE_JOB, in: 'none', out: o.out, slug: 'probe', timeout: o.timeout ?? 120 });
    if (r.code === 0) console.log(`probe.json: ${join(resolve(o.out), 'probe.json')}`);
    process.exit(r.code);
  }
  if (cmd === 'run' && o.positional[0]) {
    const r = await runJob({ ...o, job: o.positional[0] });
    process.exit(r.code);
  }
  console.error('usage: scene-run.mjs run <job.py> --in <scene.blend|none> --out <dir|scene_vN.blend> [options] | probe --out <dir> | which');
  process.exit(EXIT.usage);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
