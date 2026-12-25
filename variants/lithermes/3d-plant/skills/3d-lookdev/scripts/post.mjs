#!/usr/bin/env node
// The post chain: one fixed order, every value inside a cap, grain last. A post config is JSON with one key per pass,
// each switchable with "off": true for a before/after diff:
//   { "bloom": { "threshold": 2, "strength": 0.15 }, "exposure": { "stops": 0.3 }, "tonemap": { "view_transform": "AgX", "look": "None" },
//     "grade": { "temperature_k": 6000, "saturation": 1.05, "contrast": 1.05 }, "vignette": { "strength": 0.15 },
//     "chromatic_aberration": { "px": 1 }, "soften": { "sigma_px": 0.4 }, "grain": { "strength": 4 } }
// The Blender passes (denoise, bloom, exposure, tone map) are set by post.py before the render; this script applies
// the image passes (grade, vignette, chromatic aberration, soften, grain) to a rendered still, a frame sequence or a
// video with ffmpeg, in that order, and writes <out>.post.json with the order it applied.
// Usage: post.mjs check <config.json>
//        post.mjs apply --in render.png|frames/frame_%04d.png|film.mp4 --out out.png|out.mp4 --config config.json [--sensor-mm 36] [--fps 24] [--alpha]
// --alpha keeps the transparency of a cut-out (render.py "transparent"), for PNG stills and PNG sequences. Vignette and
// chromatic aberration belong to a whole frame, so they are skipped there and named.
// Exit codes: 0 ok, 2 a value over its cap, an unknown pass or bad usage, 3 ffmpeg failed.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const CAPS = JSON.parse(readFileSync(fileURLToPath(new URL('../../../lib/post-caps.json', import.meta.url)), 'utf8'));

/** Problems with a config: unknown passes, values outside their caps, an unknown view transform. */
export function validate(config) {
  const problems = [];
  for (const [pass, values] of Object.entries(config)) {
    if (!CAPS.order.includes(pass)) { problems.push(`unknown pass ${pass} (passes: ${CAPS.order.join(', ')})`); continue; }
    for (const [k, v] of Object.entries(values ?? {})) {
      if (k === 'off' || k === 'look' || k === 'view_transform') continue;
      const cap = CAPS.caps[`${pass}.${k}`];
      if (!cap) problems.push(`${pass}.${k} is not a setting`);
      else if (typeof v !== 'number' || v < cap[0] || v > cap[1]) problems.push(`${pass}.${k} ${v} is outside its cap ${cap[0]}..${cap[1]}`);
    }
    if (pass === 'tonemap' && values?.view_transform && !CAPS.view_transforms.includes(values.view_transform)) {
      problems.push(`tonemap.view_transform ${values.view_transform} is not one of ${CAPS.view_transforms.join(', ')}`);
    }
  }
  return problems;
}

/** Grain size from the implied camera: a smaller sensor and a larger output show coarser grain. */
export const grainSize = (width, sensorMm = 36) => Math.min(3, Math.max(1, Math.round((width / 1920) * (36 / sensorMm))));

const WHOLE_FRAME = ['vignette', 'chromatic_aberration'];

/** The ffmpeg filter graph and the order applied, for the image passes that are on. */
export function chain(config, { width, height, sensorMm = 36, video = false, alpha = false }) {
  const on = (p) => config[p] && !config[p].off && !(alpha && WHOLE_FRAME.includes(p));
  const steps = [];
  const f = [];
  if (on('grade')) {
    const g = config.grade;
    if (g.temperature_k) f.push(`colortemperature=temperature=${g.temperature_k}`);
    if (g.saturation || g.contrast) f.push(`eq=saturation=${g.saturation ?? 1}:contrast=${g.contrast ?? 1}`);
    steps.push('grade');
  }
  if (on('vignette')) { f.push(`vignette=angle=${(config.vignette.strength * Math.PI * 0.9).toFixed(4)}`); steps.push('vignette'); }
  if (on('chromatic_aberration')) {
    const px = Math.round(config.chromatic_aberration.px);
    if (px > 0) { f.push(`rgbashift=rh=-${px}:bh=${px}:edge=smear`); steps.push('chromatic_aberration'); }
  }
  const soft = on('soften') && config.soften.sigma_px > 0;
  if (soft) { if (!alpha) f.push(`gblur=sigma=${config.soften.sigma_px}`); steps.push('soften'); }
  let graph = `[0:v]format=rgb24${f.length ? `,${f.join(',')}` : ''}`;
  if (alpha) {
    // The colour under clear pixels is black. Colour is blurred with its alpha, or a dark rim would creep in.
    graph = `[0:v]format=rgba,split[c0][a0];[a0]alphaextract[a1];[c0]format=rgb24${f.length ? `,${f.join(',')}` : ''}[c1];[c1][a1]alphamerge,format=gbrap`
      + `${soft ? `,premultiply=inplace=1,gblur=sigma=${config.soften.sigma_px},unpremultiply=inplace=1` : ''},split[c2][a2];[a2]alphaextract[a3];[c2]format=rgb24`;
  }
  if (on('grain') && config.grain.strength > 0) {
    const s = config.grain.size_px ?? grainSize(width, sensorMm);
    const flags = video ? 't+u' : 'u';
    if (s === 1) graph += `,noise=alls=${config.grain.strength}:allf=${flags}`;
    else {
      graph += `,split[img][n];[n]scale=${Math.round(width / s)}:${Math.round(height / s)},lutrgb=r=128:g=128:b=128,`
        + `noise=alls=${config.grain.strength * 2}:allf=${flags},scale=${width}:${height}:flags=bicubic[g];[img][g]blend=all_mode=overlay`;
    }
    steps.push(`grain(${s}px)`);
  }
  return { graph: alpha ? `${graph}[c3];[c3][a3]alphamerge,format=rgba[out]` : `${graph}[out]`, steps };
}

export function apply({ input, out, config, sensorMm = 36, fps = 24, alpha = false }) {
  const problems = validate(config);
  if (alpha && !/\.png$/iu.test(out)) problems.push(`${out}: --alpha writes PNG only`);
  if (problems.length) return { code: 2, lines: problems.map((p) => `post: refused ${p}`) };
  const seq = input.includes('%');
  const probeTarget = seq ? input.replace(/%0?(\d*)d/u, (_m, n) => '1'.padStart(Number(n || 1), '0')) : input;
  const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', probeTarget], { encoding: 'utf8' });
  const [width, height] = pr.stdout.trim().split(',').map(Number);
  if (!width) return { code: 3, lines: [`post: fail cannot read ${probeTarget}`] };
  const video = seq || /\.(mp4|mov|webm|mkv)$/iu.test(input);
  const { graph, steps } = chain(config, { width, height, sensorMm, video, alpha });
  const args = ['-y', '-v', 'error', ...(seq ? ['-framerate', String(fps)] : []), '-i', input, '-filter_complex', graph, '-map', '[out]'];
  if (/\.(mp4|mov)$/iu.test(out)) args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16');
  else if (!seq || !out.includes('%')) args.push('-frames:v', '1');
  args.push(out);
  const r = spawnSync('ffmpeg', args, { encoding: 'utf8' });
  if (r.status !== 0) return { code: 3, lines: [`post: fail ffmpeg: ${r.stderr.trim().split('\n').slice(-2).join(' ')}`] };
  const blender = CAPS.order.filter((p) => CAPS.where[p] === 'blender' && config[p] && !config[p].off);
  const skipped = alpha ? WHOLE_FRAME.filter((p) => config[p] && !config[p].off) : [];
  const record = { order: [...blender.map((p) => `${p} (blender)`), ...steps], config, input, out };
  writeFileSync(`${out}.post.json`, JSON.stringify(record, null, 2));
  return { code: 0, lines: [`post: ${record.order.join(' -> ') || 'nothing on'}${steps.length && steps.at(-1).startsWith('grain') ? ' (grain last)' : ''}`,
    ...(skipped.length ? [`post: skipped ${skipped.join(', ')}: a cut-out has no frame`] : [])] };
}

function main(argv) {
  const arg = (k) => argv[argv.indexOf(k) + 1];
  if (argv[0] === 'check' && argv[1]) {
    const problems = validate(JSON.parse(readFileSync(argv[1], 'utf8')));
    for (const p of problems) console.log(`post: refused ${p}`);
    if (!problems.length) console.log('post: config within caps');
    process.exit(problems.length ? 2 : 0);
  }
  if (argv[0] === 'apply' && argv.includes('--in') && argv.includes('--out') && argv.includes('--config')) {
    const r = apply({ input: arg('--in'), out: arg('--out'), config: JSON.parse(readFileSync(arg('--config'), 'utf8')),
      sensorMm: argv.includes('--sensor-mm') ? Number(arg('--sensor-mm')) : 36, fps: argv.includes('--fps') ? Number(arg('--fps')) : 24, alpha: argv.includes('--alpha') });
    for (const l of r.lines) console.log(l);
    process.exit(r.code);
  }
  console.error('usage: post.mjs check <config.json> | post.mjs apply --in <file> --out <file> --config <config.json> [--sensor-mm 36] [--fps 24] [--alpha]');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
