#!/usr/bin/env node
// The camera against the brief's shot type. Each type has a focal-length range, an f-stop range and whether depth of
// field is expected; a value outside them fails unless the brief names it in `shot` (focal_mm, fstop or dof), which
// counts as the user's choice. The ranges are starting points a photographer would use, not laws: say why when the
// brief overrides one. Full-frame (36 mm) equivalents; other sensor widths are converted.
// Usage: camera.mjs --brief brief.json --report scene_report.json   (exit 5 on any fail)
import { fmt, readJson } from './scene.mjs';

export const SHOTS = {
  product: { focal: [70, 200], fstop: [2.8, 16], dof: true },
  interior: { focal: [14, 35], fstop: [4, 11], dof: false },
  portrait: { focal: [70, 135], fstop: [1.4, 4], dof: true },
  street: { focal: [24, 50], fstop: [2, 11], dof: null },
  landscape: { focal: [14, 200], fstop: [5.6, 16], dof: false },
  macro: { focal: [60, 200], fstop: [2.8, 22], dof: true },
};

/** One line per audited value: { status, line }. */
export function checkCamera(brief, report) {
  const shot = brief.shot ?? {};
  const want = SHOTS[shot.type];
  const cam = report.camera;
  if (!cam) return [{ status: 'fail', line: 'camera: fail the scene has no active camera' }];
  if (!want) return [{ status: 'degraded', line: `camera: degraded no shot type in the brief (one of ${Object.keys(SHOTS).join(', ')})` }];
  const rows = [];
  const add = (ok, text) => rows.push({ status: ok ? 'pass' : 'fail', line: `camera: ${ok ? 'pass' : 'fail'} ${text}` });
  const ff = cam.focal_mm * (36 / (cam.sensor_mm || 36));
  if (shot.focal_mm !== undefined) add(true, `focal ${fmt(ff)} mm (set by the brief)`);
  else add(ff >= want.focal[0] && ff <= want.focal[1], `focal ${fmt(ff)} mm full-frame equivalent, ${shot.type} range ${want.focal.join('-')} mm`);
  const dofOn = Boolean(cam.dof?.use);
  const wantDof = shot.dof ?? want.dof;
  if (wantDof !== null && wantDof !== undefined) {
    add(dofOn === wantDof, `depth of field ${dofOn ? 'on' : 'off'}${shot.dof !== undefined ? ' (brief)' : `, ${shot.type} expects ${wantDof ? 'on' : 'off'}`}`);
  }
  if (dofOn) {
    if (shot.fstop !== undefined) add(true, `f/${fmt(cam.dof.fstop)} (set by the brief)`);
    else add(cam.dof.fstop >= want.fstop[0] && cam.dof.fstop <= want.fstop[1], `f/${fmt(cam.dof.fstop)}, ${shot.type} range f/${want.fstop.join('-f/')}`);
    add(Boolean(cam.dof.focus_object) || cam.dof.focus_m > 0, `focus ${cam.dof.focus_object ? `on object ${cam.dof.focus_object}` : `at ${fmt(cam.dof.focus_m)} m (no focus object: it will not follow a move)`}`);
  }
  return rows;
}

function main(argv) {
  const arg = (k) => argv[argv.indexOf(k) + 1];
  if (!argv.includes('--brief') || !argv.includes('--report')) {
    console.error('usage: camera.mjs --brief brief.json --report scene_report.json');
    process.exit(2);
  }
  const rows = checkCamera(readJson(arg('--brief')), readJson(arg('--report')));
  for (const r of rows) console.log(r.line);
  process.exit(rows.some((r) => r.status === 'fail') ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
