#!/usr/bin/env node
// Depth of field that agrees with size. From lens, f-stop, focus distance and a circle of confusion tied to the output
// width (a blur under about 1.5 pixels reads as sharp), it computes the near and far sharp limits and warns when a big
// subject gets a sharp zone much thinner than itself, which reads as a miniature.
// Usage: dof.mjs --focal <mm> --fstop <N> --focus <m> --subject <m> [--sensor <mm>=36] [--width <px>=1920] [--miniature-ok]
//        dof.mjs --report scene_report.json --brief brief.json   (camera from the report, subject from the brief's hero)
// Prints one `dof:` line; exits 5 when the miniature warning fires and the brief did not ask for that look.
import { boxOf, fmt, readJson, size, tolerances } from './scene.mjs';

/** Near and far sharp limits in metres (far may be Infinity) and the circle of confusion in mm. */
export function sharpZone({ focal_mm, fstop, focus_m, sensor_mm = 36, width_px = 1920 }) {
  const f = focal_mm;
  const s = focus_m * 1000;
  const c = (1.5 * sensor_mm) / width_px;
  const H = (f * f) / (fstop * c) + f;
  const near = (s * (H - f)) / (H + s - 2 * f);
  const far = s < H ? (s * (H - f)) / (H - s) : Infinity;
  return { near_m: near / 1000, far_m: far / 1000, depth_m: (far - near) / 1000, coc_mm: c, hyperfocal_m: H / 1000 };
}

/** { status, line, zone }: `fail` when a subject over the size limit gets a sharp zone thinner than ratio x its size. */
export function checkDof(cam, subject_m, tol = tolerances(), { miniatureOk = false } = {}) {
  if (cam.use_dof === false) return { status: 'pass', line: 'dof: off (everything sharp)', zone: null };
  const zone = sharpZone(cam);
  const thin = subject_m > tol.miniature_subject_m && zone.depth_m < tol.miniature_ratio * subject_m;
  const where = `sharp ${fmt(zone.near_m)}-${fmt(zone.far_m)} m (${fmt(zone.depth_m)} m deep) for a ${fmt(subject_m)} m subject`;
  if (thin && !miniatureOk) return { status: 'fail', line: `dof: fail miniature look: ${where}`, zone };
  return { status: 'pass', line: `dof: pass ${where}${thin ? ' (miniature look asked for)' : ''}`, zone };
}

function fromReport(report, brief) {
  const cam = report.camera ?? {};
  const hero = (brief.objects ?? []).find((o) => o.role === 'hero') ?? brief.objects?.[0];
  const box = hero && boxOf(report, hero);
  return {
    cam: { focal_mm: cam.focal_mm, fstop: cam.dof?.fstop, focus_m: cam.dof?.focus_m, sensor_mm: cam.sensor_mm,
      width_px: report.render?.width, use_dof: cam.dof?.use },
    subject: box ? Math.max(...size(box)) : 0,
    miniatureOk: brief.shot?.miniature === true,
  };
}

function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
  let cam; let subject; let miniatureOk = argv.includes('--miniature-ok'); let tol = tolerances();
  if (arg('--report')) {
    const brief = readJson(arg('--brief'));
    ({ cam, subject, miniatureOk } = fromReport(readJson(arg('--report')), brief));
    tol = tolerances(brief);
  } else {
    cam = { focal_mm: +arg('--focal'), fstop: +arg('--fstop'), focus_m: +arg('--focus'), sensor_mm: +arg('--sensor', 36), width_px: +arg('--width', 1920) };
    subject = +arg('--subject', 0);
  }
  if (cam.use_dof !== false && ![cam.focal_mm, cam.fstop, cam.focus_m].every((n) => n > 0)) {
    console.error('dof: need focal, fstop and focus distance');
    process.exit(2);
  }
  const r = checkDof(cam, subject, tol, { miniatureOk });
  console.log(r.line);
  process.exit(r.status === 'fail' ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
