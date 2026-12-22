#!/usr/bin/env node
// glTF delivery: inspect, optimise, validate, then compress geometry last; check that a page wires a loader for every
// extension the file requires and that a decoder URL serves code, not an HTML page; count a hand-off's sections.
//
// Usage:
//   gltf.mjs inspect <file.glb>
//   gltf.mjs validate <file.glb>                                   (Khronos validator; errors fail)
//   gltf.mjs optimise <in.glb> <out.glb> [--compress meshopt|draco|none] [--texture-size 2048] [--ktx2]
//   gltf.mjs loaders <file.glb> <page.html|page.js> [--decoder-url http://...]
//   gltf.mjs sections <file.glb> <file.handoff.json>
// Exit codes: 0 ok, 2 usage or tool missing, 5 a check failed.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ensureDeps } from '../../../lib/web/deps.mjs';

/** The JSON chunk of a .glb, or the parsed .gltf. */
export function readGltfJson(file) {
  const b = readFileSync(file);
  if (b.subarray(0, 4).toString('latin1') !== 'glTF') return JSON.parse(b.toString('utf8'));
  const len = b.readUInt32LE(12);
  if (b.readUInt32LE(16) !== 0x4e4f534a) throw new Error(`${file}: first chunk is not JSON`);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
}

/** Extension -> what a three.js page must wire for it. */
export const LOADERS = {
  KHR_draco_mesh_compression: { name: 'DRACOLoader', wired: /setDRACOLoader\s*\(/u },
  EXT_meshopt_compression: { name: 'MeshoptDecoder', wired: /setMeshoptDecoder\s*\(/u },
  KHR_texture_basisu: { name: 'KTX2Loader', wired: /setKTX2Loader\s*\(/u },
  KHR_mesh_quantization: null,
  KHR_texture_transform: null,
  KHR_materials_emissive_strength: null,
  EXT_texture_webp: null,
};

/** { ok, lines } for the extensions a file requires against the page source. */
export function checkLoaders(gltf, pageSource) {
  const req = gltf.extensionsRequired ?? [];
  const lines = [];
  let ok = true;
  for (const ext of req) {
    const l = LOADERS[ext];
    if (l === null) { lines.push(`loaders: ${ext} needs nothing extra in GLTFLoader`); continue; }
    if (!l) { ok = false; lines.push(`loaders: fail ${ext} is required and no known three.js loader handles it`); continue; }
    const wired = l.wired.test(pageSource);
    if (!wired) ok = false;
    lines.push(`loaders: ${wired ? 'ok' : 'fail'} ${ext} needs ${l.name}${wired ? '' : ', which the page never sets on its GLTFLoader'}`);
  }
  if (!req.length) lines.push('loaders: the file requires no extensions');
  return { ok, lines };
}

/** { ok, line } for a decoder URL: it must answer 200 with JavaScript or wasm, not an HTML page. */
export async function checkDecoder(url, fetchImpl = fetch) {
  const res = await fetchImpl(url);
  const head = Buffer.from(await res.arrayBuffer()).subarray(0, 256).toString('utf8').trimStart().toLowerCase();
  const html = head.startsWith('<!doctype html') || head.startsWith('<html');
  const ok = res.ok && !html;
  return { ok, line: `decoder: ${ok ? 'ok' : 'fail'} ${url} answered ${res.status}${html ? ' with an HTML page' : ''}` };
}

/** { ok, lines } for a GLB against its hand-off report: every section is a node and holds its objects. */
export function checkSections(gltf, handoff) {
  const nodes = gltf.nodes ?? [];
  const byName = new Map(nodes.map((n, i) => [n.name, i]));
  const lines = [];
  let ok = true;
  for (const s of handoff.sections) {
    const i = byName.get(s.name);
    if (i === undefined) { ok = false; lines.push(`sections: fail ${s.name} is missing from the file`); continue; }
    const kids = new Set();
    const walk = (k) => { for (const c of nodes[k].children ?? []) { kids.add(nodes[c].name); walk(c); } };
    walk(i);
    const missing = s.objects.filter((o) => !kids.has(o));
    if (missing.length) ok = false;
    lines.push(`sections: ${missing.length ? 'fail' : 'ok'} ${s.name} holds ${s.objects.length - missing.length}/${s.objects.length} objects${missing.length ? `, missing ${missing.join(', ')}` : ''}`);
  }
  return { ok, lines };
}

function inspect(file) {
  const g = readGltfJson(file);
  const tris = (g.meshes ?? []).reduce((s, m) => s + m.primitives.reduce((t, p) => t + (p.indices !== undefined ? g.accessors[p.indices].count / 3 : g.accessors[p.attributes.POSITION].count / 3), 0), 0);
  return [`inspect: ${file} · ${g.nodes?.length ?? 0} nodes · ${g.meshes?.length ?? 0} meshes · ${Math.round(tris)} triangles · ${g.materials?.length ?? 0} materials · ${g.images?.length ?? 0} images`,
    `inspect: extensions used ${(g.extensionsUsed ?? []).join(', ') || 'none'} · required ${(g.extensionsRequired ?? []).join(', ') || 'none'}`];
}

function validate(file, vendor) {
  const req = createRequire(join(vendor, 'noop.js'));
  const v = req('gltf-validator');
  return v.validateBytes(new Uint8Array(readFileSync(file)), { maxIssues: 50 }).then((r) => {
    const n = r.issues;
    const first = (n.messages ?? []).filter((m) => m.severity === 0).slice(0, 3).map((m) => `${m.code} ${m.pointer ?? ''}`).join('; ');
    return { ok: n.numErrors === 0, line: `gltf: ${n.numErrors === 0 ? 'valid' : 'invalid'} · ${n.numErrors} errors, ${n.numWarnings} warnings${first ? ` · ${first}` : ''}` };
  });
}

function optimise(input, output, { compress = 'meshopt', textureSize = 2048, ktx2 = false }, vendor) {
  const cli = join(vendor, '@gltf-transform', 'cli', 'bin', 'cli.js');
  const tmp = `${output}.stage.glb`;
  const steps = [
    ['optimize', input, tmp, '--compress', 'false', '--texture-compress', ktx2 ? 'ktx2' : 'false', '--texture-size', String(textureSize), '--simplify', 'false'],
    ...(compress === 'none' ? [['copy', tmp, output]] : [[compress, tmp, output]]),
  ];
  for (const s of steps) {
    const r = spawnSync(process.execPath, [cli, ...s], { encoding: 'utf8' });
    if (r.status !== 0) return { ok: false, line: `optimise: ${s[0]} failed: ${(r.stderr || r.stdout).trim().split('\n').slice(-2).join(' ')}` };
  }
  spawnSync('rm', ['-f', tmp]);
  return { ok: true, line: `optimise: ${input} -> ${output} (geometry ${compress} last${ktx2 ? ', KTX2 textures' : ''}, textures at most ${textureSize} px)` };
}

async function main(argv) {
  const [cmd, a1, a2] = argv;
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  try {
    if (cmd === 'inspect' && a1) { inspect(a1).forEach((l) => console.log(l)); return 0; }
    if (cmd === 'validate' && a1) { const r = await validate(a1, ensureDeps()); console.log(r.line); return r.ok ? 0 : 5; }
    if (cmd === 'optimise' && a1 && a2) {
      const vendor = ensureDeps();
      const r = optimise(a1, a2, { compress: arg('--compress') ?? 'meshopt', textureSize: Number(arg('--texture-size') ?? 2048), ktx2: argv.includes('--ktx2') }, vendor);
      console.log(r.line);
      if (!r.ok) return 5;
      const v = await validate(a2, vendor);
      console.log(v.line);
      return v.ok ? 0 : 5;
    }
    if (cmd === 'loaders' && a1 && a2) {
      const r = checkLoaders(readGltfJson(a1), readFileSync(a2, 'utf8'));
      r.lines.forEach((l) => console.log(l));
      let ok = r.ok;
      if (arg('--decoder-url')) { const d = await checkDecoder(arg('--decoder-url')); console.log(d.line); ok = ok && d.ok; }
      return ok ? 0 : 5;
    }
    if (cmd === 'sections' && a1 && a2) {
      const r = checkSections(readGltfJson(a1), JSON.parse(readFileSync(a2, 'utf8')));
      r.lines.forEach((l) => console.log(l));
      console.log(`handoff: ${r.ok ? 'pass' : 'fail'} section count against ${a2}`);
      return r.ok ? 0 : 5;
    }
  } catch (e) { console.log(`gltf: ${e.message}`); return e.code ?? 5; }
  console.error('usage: gltf.mjs inspect f | validate f | optimise in out [--compress meshopt|draco|none] [--texture-size n] [--ktx2] | loaders f page [--decoder-url u] | sections f handoff.json');
  return 2;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2)).then((c) => process.exit(c));
