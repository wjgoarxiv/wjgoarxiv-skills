#!/usr/bin/env node
// Exact solid parts through an external CAD-style modeller (Sculta), when the user has installed it. The program runs
// in strict mode inside a root folder with a timeout and writes one GLB; the step fails on a non-zero exit, a timeout,
// a GLB flagged as using approximate booleans, or a part name the brief asked for that is missing. The GLB then goes
// to Blender (import, look) or three.js. Without the modeller it says so and the skill models in Blender instead.
// Usage: solid.mjs --program part.sculta --out parts.glb [--root dir] [--timeout 120] [--unit mm] [--parts body,lid]
// The modeller is THREEDSCENES_SOLID, else `sculta` on PATH.
// Exit codes: 0 ok, 2 modeller missing or bad usage, 3 modeller error or approximation, 4 timeout, 5 missing parts.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';

export function findModeller(env = process.env) {
  if (env.THREEDSCENES_SOLID) return existsSync(env.THREEDSCENES_SOLID) ? env.THREEDSCENES_SOLID : null;
  for (const dir of String(env.PATH ?? '').split(delimiter).filter(Boolean)) {
    const f = join(dir, 'sculta');
    if (existsSync(f)) return f;
  }
  return null;
}

/** The JSON chunk of a GLB, or null when the bytes are not a GLB. */
export function glbJson(buf) {
  if (buf.length < 20 || buf.toString('latin1', 0, 4) !== 'glTF') return null;
  const len = buf.readUInt32LE(12);
  if (buf.toString('latin1', 16, 20) !== 'JSON') return null;
  return JSON.parse(buf.toString('utf8', 20, 20 + len));
}

/** Runs the modeller; resolves { code, lines }. */
export async function solid({ program, out, root, timeout = 120, unit, parts = [], modeller = findModeller() }) {
  const lines = [];
  const say = (l) => { lines.push(l); };
  if (!modeller) {
    say('solid: off (no modeller found: install Sculta and set THREEDSCENES_SOLID, or model the part in Blender)');
    return { code: 2, lines };
  }
  const cwd = resolve(root ?? dirname(resolve(program)));
  const args = ['eval', '--strict', ...(unit ? ['--unit', unit] : []), '--out', resolve(out), resolve(program)];
  const child = spawn(modeller, args, { cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = '';
  child.stdout.on('data', () => {});
  child.stderr.on('data', (d) => { err += d; });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ } }, timeout * 1000);
  const code = await new Promise((done) => child.on('close', (c) => done(c)));
  clearTimeout(timer);
  if (timedOut) { say(`solid: fail timeout after ${timeout} s`); return { code: 4, lines }; }
  if (code !== 0) { say(`solid: fail modeller exited ${code}: ${err.trim().split('\n').slice(-3).join(' ')}`); return { code: 3, lines }; }
  if (!existsSync(out)) { say('solid: fail modeller wrote no file'); return { code: 3, lines }; }
  const json = glbJson(readFileSync(out));
  if (!json) { say('solid: fail output is not a GLB'); return { code: 3, lines }; }
  if (json.asset?.extras?.boolean_approximate) { say('solid: fail the modeller used approximate booleans; tighten the program'); return { code: 3, lines }; }
  const names = (json.nodes ?? []).map((n) => n.name).filter(Boolean);
  const missing = parts.filter((p) => !names.includes(p));
  if (missing.length) { say(`solid: fail missing parts ${missing.join(', ')} (have ${names.join(', ') || 'none'})`); return { code: 5, lines }; }
  say(`solid: pass ${names.length} named parts (${names.join(', ')}) in ${out}`);
  return { code: 0, lines };
}

async function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (!arg('--program') || !arg('--out')) {
    console.error('usage: solid.mjs --program part.sculta --out parts.glb [--root dir] [--timeout 120] [--unit mm] [--parts a,b]');
    process.exit(2);
  }
  const r = await solid({ program: arg('--program'), out: arg('--out'), root: arg('--root'), timeout: Number(arg('--timeout') ?? 120),
    unit: arg('--unit'), parts: arg('--parts')?.split(',') ?? [] });
  for (const l of r.lines) console.log(l);
  process.exit(r.code);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
