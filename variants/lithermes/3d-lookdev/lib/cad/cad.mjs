// The exact-geometry (B-rep) kernel for 3dscenes: build123d on OpenCascade, in its own Python 3.12 environment under
// the 3dscenes cache, fetched on first use with uv. Nothing of it ships in the repository. Installs run under a lock
// into a staging folder that is renamed into place only when the import check passes, so two callers at once end up
// with one working environment.
//
// Job runner: runCad(job, args) runs a Python job from lib/cad/jobs or a skill's own folder with that interpreter.
// A job prints one JSON line last; exit codes as everywhere in 3dscenes: 0 ok, 2 usage or kernel missing, 3 job
// error, 4 timeout, 5 the job's own checks rejected the result.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PINS = { python: '3.12', build123d: '0.15.0' };
export const EXIT = { ok: 0, usage: 2, job: 3, timeout: 4, rejected: 5 };
export const JOBS = resolve(dirname(fileURLToPath(import.meta.url)), 'jobs');

export const cadRoot = (env = process.env) => join(env.THREEDSCENES_CACHE ?? join(env.XDG_CACHE_HOME || join(homedir(), '.cache'), '3dscenes'), 'cad');
export const cadPython = (env = process.env) => join(cadRoot(env), 'venv', 'bin', 'python');

function findUv(env) {
  for (const p of [env.UV, join(homedir(), '.local', 'bin', 'uv'), '/opt/homebrew/bin/uv', '/usr/local/bin/uv']) if (p && existsSync(p)) return p;
  const r = spawnSync('uv', ['--version'], { encoding: 'utf8' });
  return r.status === 0 ? 'uv' : null;
}

const importCheck = (python) => spawnSync(python, ['-c', 'import build123d, nanocct; print(build123d.__version__)'], { encoding: 'utf8' });

/** Returns the kernel's Python, installing it first when it is missing or on another pin. Throws with code 2. */
export function ensureCad({ env = process.env, log = console.log, install = true } = {}) {
  const root = cadRoot(env), python = cadPython(env), stamp = join(root, 'venv', '.3dscenes-pins.json');
  const want = JSON.stringify(PINS);
  if (existsSync(python) && existsSync(stamp) && readFileSync(stamp, 'utf8') === want) return python;
  if (existsSync(python) && !existsSync(stamp)) {
    // An environment made by hand (the install line in the skill's README): accept it when it imports at the pin.
    const r = importCheck(python);
    if (r.status === 0 && r.stdout.trim() === PINS.build123d) { writeFileSync(stamp, want); return python; }
  }
  if (!install) throw Object.assign(new Error(`cad: the kernel is not installed at ${root}`), { code: EXIT.usage });
  const uv = findUv(env);
  if (!uv) throw Object.assign(new Error('cad: uv is needed to fetch the CAD kernel (https://docs.astral.sh/uv/); install it and retry'), { code: EXIT.usage });
  mkdirSync(root, { recursive: true });
  const lock = join(root, '.install-lock');
  const until = Date.now() + 15 * 60 * 1000;
  for (;;) {
    try { mkdirSync(lock); break; } catch {
      if (existsSync(stamp) && readFileSync(stamp, 'utf8') === want) return python; // another caller finished it
      try { if (Date.now() - statSync(lock).mtimeMs > 20 * 60 * 1000) { rmSync(lock, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() > until) throw Object.assign(new Error(`cad: another install holds ${lock}`), { code: EXIT.usage });
      spawnSync('sleep', ['1']);
    }
  }
  try {
    if (existsSync(stamp) && readFileSync(stamp, 'utf8') === want) return python;
    const stage = join(root, `stage-${process.pid}`);
    rmSync(stage, { recursive: true, force: true });
    log(`cad: fetching Python ${PINS.python} and build123d ${PINS.build123d} into ${root} (first use only)`);
    const venv = spawnSync(uv, ['venv', '--python', PINS.python, stage], { encoding: 'utf8' });
    const pip = venv.status === 0 && spawnSync(uv, ['pip', 'install', `build123d==${PINS.build123d}`], { encoding: 'utf8', env: { ...env, VIRTUAL_ENV: stage } });
    const check = pip && pip.status === 0 && importCheck(join(stage, 'bin', 'python'));
    if (!check || check.status !== 0) {
      rmSync(stage, { recursive: true, force: true });
      const why = (venv.status !== 0 ? venv.stderr : pip && pip.status !== 0 ? pip.stderr : check?.stderr) ?? '';
      throw Object.assign(new Error(`cad: install failed: ${why.trim().split('\n').slice(-3).join(' ')}`), { code: EXIT.usage });
    }
    writeFileSync(join(stage, '.3dscenes-pins.json'), want);
    rmSync(join(root, 'venv'), { recursive: true, force: true });
    renameSync(stage, join(root, 'venv'));
    return python;
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

/** Runs one Python job. Resolves to { code, result, stderr } and never throws for a job failure. */
export async function runCad(job, args = [], { env = process.env, timeoutS = 600, log = () => {} } = {}) {
  let python;
  try { python = ensureCad({ env, log }); } catch (e) { return { code: e.code ?? EXIT.usage, result: null, stderr: e.message }; }
  const file = existsSync(job) ? job : join(JOBS, job.endsWith('.py') ? job : `${job}.py`);
  if (!existsSync(file)) return { code: EXIT.usage, result: null, stderr: `cad: no job ${job}` };
  const child = spawn(python, ['-I', file, ...args.map(String)], { detached: true, env: { ...env, PYTHONDONTWRITEBYTECODE: '1' } });
  let out = '', err = '', timedOut = false;
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  const timer = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ } }, timeoutS * 1000);
  const code = await new Promise((done) => child.on('close', (c) => done(c)));
  clearTimeout(timer);
  const last = out.trim().split('\n').reverse().find((l) => l.startsWith('{'));
  let result = null;
  try { result = last ? JSON.parse(last) : null; } catch { result = null; }
  if (timedOut) return { code: EXIT.timeout, result, stderr: err };
  if (code === EXIT.rejected) return { code: EXIT.rejected, result, stderr: err };
  if (code !== 0 || !result) return { code: EXIT.job, result, stderr: err };
  return { code: EXIT.ok, result, stderr: err };
}
