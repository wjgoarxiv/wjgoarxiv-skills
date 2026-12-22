#!/usr/bin/env node
// The size a library model was authored at. Poly Haven models are modelled at real scale in metres (glTF is Y up), so
// the numbers here are the truth to start from: scale a model only to meet a reference, never to a guess. Reads the
// POSITION accessors of a .gltf (min and max are required by the format) and prints width (X), depth (Z in glTF, Y in
// Blender) and height (Y in glTF, Z in Blender) of the union, ignoring node transforms other than a uniform scale.
// Usage: native_size.mjs <file.gltf> [--json]
import { readFileSync } from 'node:fs';

/** { width, depth, height } in metres of a parsed glTF; accessors with no min and max are skipped. */
export function nativeSize(gltf) {
  const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const a = gltf.accessors?.[prim.attributes?.POSITION];
      if (!a?.min || !a?.max) continue;
      for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], a.min[i]); max[i] = Math.max(max[i], a.max[i]); }
    }
  }
  if (!Number.isFinite(min[0])) return null;
  const k = (gltf.nodes ?? []).map((n) => n.scale?.[0]).find((s) => s && Math.abs(s - 1) > 1e-6) ?? 1;
  const r = (v) => Math.round(v * k * 1000) / 1000;
  return { width: r(max[0] - min[0]), depth: r(max[2] - min[2]), height: r(max[1] - min[1]) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file) { console.error('usage: native_size.mjs <file.gltf> [--json]'); process.exit(2); }
  const s = nativeSize(JSON.parse(readFileSync(file, 'utf8')));
  if (!s) { console.error('native_size: no POSITION bounds in the file'); process.exit(5); }
  console.log(process.argv.includes('--json') ? JSON.stringify(s)
    : `native: ${file.split('/').pop()} ${s.width} x ${s.depth} m on the ground, ${s.height} m high (authored size; scale only to meet a reference)`);
}
