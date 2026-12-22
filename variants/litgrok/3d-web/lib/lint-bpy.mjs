#!/usr/bin/env node
// Reads a Blender job script before it runs. It refuses scripts that start processes, open sockets or reach the
// network, or reset Blender to factory settings (a refusal is exit 2 with a `refused:` line), and it warns about names
// that moved in Blender 4.x and 5.x, from the table in skills/3d-build/references/api-drift.md (warnings do not stop a
// run; look the name up before editing). Viewport-only operators are warned too, since jobs run headless.
// Usage: lint-bpy.mjs <job.py>
import { readFileSync } from 'node:fs';

const UNSAFE_MODULES = ['subprocess', 'socket', 'urllib', 'http', 'requests', 'ftplib', 'smtplib', 'asyncio', 'multiprocessing', 'ctypes', 'webbrowser'];
const UNSAFE_CALLS = [
  [/\bos\.(system|popen|exec\w*|spawn\w*|fork|kill)\s*\(/u, 'os process call'],
  [/\bbpy\.ops\.wm\.(read_factory_settings|read_homefile|quit_blender)\b/u, 'factory reset or quit'],
  [/\b__import__\s*\(/u, 'dynamic import'],
  [/(?<![.\w])(exec|eval)\s*\(/u, 'code run from text'],
];

// Moved or removed names: [pattern, what it was, what to use]. Kept in step with references/api-drift.md.
export const DRIFT = [
  [/\buse_auto_smooth\b/u, 'Mesh.use_auto_smooth (removed in 4.1)', 'a Smooth by Angle modifier, or bpy.ops.object.shade_auto_smooth'],
  [/\bauto_smooth_angle\b/u, 'Mesh.auto_smooth_angle (removed in 4.1)', 'the Smooth by Angle modifier angle input'],
  [/inputs\[\s*["']Subsurface["']\s*\]/u, 'Principled "Subsurface" (renamed in 4.0)', '"Subsurface Weight"'],
  [/inputs\[\s*["']Specular["']\s*\]/u, 'Principled "Specular" (renamed in 4.0)', '"Specular IOR Level"'],
  [/inputs\[\s*["']Transmission["']\s*\]/u, 'Principled "Transmission" (renamed in 4.0)', '"Transmission Weight"'],
  [/inputs\[\s*["']Clearcoat["']\s*\]/u, 'Principled "Clearcoat" (renamed in 4.0)', '"Coat Weight"'],
  [/inputs\[\s*["']Sheen["']\s*\]/u, 'Principled "Sheen" (renamed in 4.0)', '"Sheen Weight"'],
  [/inputs\[\s*["']Emission["']\s*\]/u, 'Principled "Emission" (renamed in 4.0)', '"Emission Color"'],
  [/["']BLENDER_EEVEE_NEXT["']/u, 'engine id BLENDER_EEVEE_NEXT (4.2 to 4.4 only)', 'the EEVEE id listed in probe.json'],
  [/\bimport\s+bgl\b/u, 'the bgl module (removed)', 'the gpu module'],
  [/\.sequences(_all)?\b/u, 'SequenceEditor.sequences (renamed to strips)', '.strips / .strips_all'],
  [/\bscene\.node_tree\b/u, 'Scene.node_tree for the compositor (replaced in 5.0)', 'Scene.compositing_node_group, after checking probe.json'],
];

const VIEWPORT_ONLY = [/\bbpy\.ops\.view3d\./u, /\bbpy\.ops\.sculpt\./u, /\bbpy\.ops\.paint\./u, /\bbpy\.ops\.screen\./u, /\bbpy\.ops\.render\.view_show\b/u];

/** { refused: [reason], drift: [line], viewport: [line] } for a job script's text. */
export function lintJob(src) {
  const code = src.split('\n').map((l) => l.replace(/#.*$/u, '')).join('\n');
  const refused = [];
  for (const m of code.matchAll(/^\s*(?:import\s+([\w.,\s]+)|from\s+([\w.]+)\s+import)/gmu)) {
    const names = (m[1] ?? m[2]).split(',').map((s) => s.trim().split(/\s+/u)[0].split('.')[0]);
    for (const n of names) if (UNSAFE_MODULES.includes(n)) refused.push(`unsafe import ${n}`);
  }
  for (const [re, what] of UNSAFE_CALLS) if (re.test(code)) refused.push(`unsafe call (${what})`);
  const lines = code.split('\n');
  const drift = [];
  const viewport = [];
  lines.forEach((l, i) => {
    for (const [re, was, use] of DRIFT) if (re.test(l)) drift.push(`line ${i + 1}: ${was}; use ${use}`);
    for (const re of VIEWPORT_ONLY) if (re.test(l)) viewport.push(`line ${i + 1}: viewport-only operator; jobs run headless, use the data API`);
  });
  return { refused: [...new Set(refused)], drift, viewport };
}

function main(argv) {
  if (!argv[0]) {
    console.error('usage: lint-bpy.mjs <job.py>');
    process.exit(2);
  }
  const r = lintJob(readFileSync(argv[0], 'utf8'));
  for (const x of r.refused) console.log(`refused: ${x}`);
  for (const x of r.drift) console.log(`drift: ${x}`);
  for (const x of r.viewport) console.log(`viewport: ${x}`);
  if (!r.refused.length && !r.drift.length && !r.viewport.length) console.log('lint: clean');
  process.exit(r.refused.length ? 2 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
