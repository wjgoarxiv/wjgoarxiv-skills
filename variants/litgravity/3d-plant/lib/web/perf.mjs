// Performance measured on the real page: renderer counts and p50/p95 frame time after a warm-up at the capture's fixed
// viewport, compared with skills/3d-web/assets/budgets.json. Numbers from a software rasteriser are reported as invalid.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BUDGETS = resolve(dirname(fileURLToPath(import.meta.url)), '../../skills/3d-web/assets/budgets.json');
export const loadBudgets = () => JSON.parse(readFileSync(BUDGETS, 'utf8'));

/** Runs in the page: warm-up frames, then timed frames; returns { p50, p95, frames, info }. */
export async function measure(page, { warmup = 60, frames = 240 } = {}) {
  return page.evaluate(async ({ warmup, frames }) => {
    const h = window.__3d;
    for (let i = 0; i < warmup; i++) await h.frame();
    const t = [];
    let last = performance.now();
    for (let i = 0; i < frames; i++) {
      await h.frame();
      const now = performance.now();
      t.push(now - last);
      last = now;
    }
    t.sort((a, b) => a - b);
    const q = (p) => t[Math.min(t.length - 1, Math.floor(p * t.length))];
    return { p50: q(0.5), p95: q(0.95), frames, info: h.state().info };
  }, { warmup, frames });
}

/** { status: pass|fail|invalid, lines } for stats against one budget profile. */
export function judge(stats, budget, { software = false } = {}) {
  if (!budget) throw new Error('perf: unknown budget profile');
  const rows = [
    ['triangles', stats.info.triangles, budget.triangles],
    ['draw calls', stats.info.calls, budget.calls],
    ['geometries', stats.info.geometries, budget.geometries],
    ['textures', stats.info.textures, budget.textures],
    ['p95 ms', Number(stats.p95.toFixed(1)), budget.p95_ms],
  ];
  const over = rows.filter(([, v, max]) => v > max);
  const lines = [`perf: ${rows.map(([n, v, max]) => `${n} ${v}/${max}`).join(' · ')} · p50 ${stats.p50.toFixed(1)} ms`];
  if (software) {
    lines.push('perf: invalid, measured on a software rasteriser; frame times say nothing about real devices');
    return { status: 'invalid', lines, over: over.map(([n]) => n) };
  }
  lines.push(over.length ? `perf: fail over budget on ${over.map(([n]) => n).join(', ')}` : 'perf: pass');
  return { status: over.length ? 'fail' : 'pass', lines, over: over.map(([n]) => n) };
}
