#!/usr/bin/env node
// The lights against what real sources look like. Fails a light with no size (razor shadows, pin highlights), a light
// close to the camera's axis (flat, flash-like front light), and a colour temperature that does not fit the light's
// name (a "candle" at 6500 K). Prints the mood light's energy beside the world's strength, so the source meant to set
// the mood can be seen to lead. The mood light is brief.mood_light, else the strongest light.
// Usage: lights.mjs --report scene_report.json [--brief brief.json] [--axis-deg 10]   (exit 5 on any fail)
import { fmt, readJson } from './scene.mjs';

// Plausible temperature ranges (kelvin) by a word in the light's name.
export const LABELS = [
  [/candle|fire|flame/u, [1500, 2200]],
  [/tungsten|bulb|incandescent|lamp|practical|warm/u, [2200, 3500]],
  [/sunset|sunrise|golden|dusk/u, [2000, 4000]],
  [/moon/u, [3800, 6000]],
  [/sun|daylight|noon/u, [4800, 6500]],
  [/sky|overcast|shade|north/u, [6000, 12000]],
  [/fluorescent|office|led|neon/u, [3000, 6500]],
];

const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const len = (a) => Math.sqrt(dot(a, a));

/** Rows { status, line } for every light, then the mood line. */
export function checkLights(report, brief = {}, { axisDeg = 10 } = {}) {
  const lights = (report.lights ?? []).filter((l) => !l.hidden);
  const cam = report.camera;
  const rows = [];
  if (!lights.length && !(report.world?.strength > 0)) return [{ status: 'fail', line: 'lights: fail no lights and no world light' }];
  for (const l of lights) {
    if (!(l.size > 0)) rows.push({ status: 'fail', line: `lights: fail ${l.name} ${l.type.toLowerCase()} has zero size; give it a real radius, area or angle` });
    if (cam && l.type !== 'SUN') {
      const to = sub(l.location, cam.location);
      const d = len(to);
      const cos = d ? Math.abs(dot(to, cam.forward)) / (d * len(cam.forward)) : 1;
      const deg = (Math.acos(Math.min(1, cos)) * 180) / Math.PI;
      if (d < 1e-6 || deg < axisDeg) rows.push({ status: 'fail', line: `lights: fail ${l.name} sits ${fmt(deg)} deg off the camera axis; move it off-axis for shape` });
    }
    if (l.temperature_k) {
      const hit = LABELS.find(([re]) => re.test(l.name.toLowerCase()));
      if (l.temperature_k < 1000 || l.temperature_k > 12000) rows.push({ status: 'fail', line: `lights: fail ${l.name} at ${l.temperature_k} K is outside any real source` });
      else if (hit && (l.temperature_k < hit[1][0] || l.temperature_k > hit[1][1])) {
        rows.push({ status: 'fail', line: `lights: fail ${l.name} at ${l.temperature_k} K does not fit its name (${hit[1].join('-')} K)` });
      }
    }
  }
  if (!rows.length) rows.push({ status: 'pass', line: `lights: pass ${lights.length} lights sized, off-axis, plausible` });
  const mood = lights.find((l) => l.name === brief.mood_light) ?? [...lights].sort((a, b) => b.energy - a.energy)[0];
  rows.push({ status: 'pass', line: `lights: mood ${mood ? `${mood.name} ${fmt(mood.energy)} W` : 'none'} beside world strength ${fmt(report.world?.strength ?? 0)}` });
  return rows;
}

function main(argv) {
  const arg = (k) => argv[argv.indexOf(k) + 1];
  if (!argv.includes('--report')) {
    console.error('usage: lights.mjs --report scene_report.json [--brief brief.json] [--axis-deg 10]');
    process.exit(2);
  }
  const rows = checkLights(readJson(arg('--report')), argv.includes('--brief') ? readJson(arg('--brief')) : {},
    { axisDeg: argv.includes('--axis-deg') ? Number(arg('--axis-deg')) : 10 });
  for (const r of rows) console.log(r.line);
  process.exit(rows.some((r) => r.status === 'fail') ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
