// What a downloaded file really is (magic bytes, not its name), which format to prefer per source and engine, and how
// texture maps are named. An HTML error page saved as model.glb is caught here before any import.

/** The kind of file a buffer holds, from its first bytes. */
export function sniff(buf) {
  const s = buf.subarray(0, 64).toString('latin1');
  if (s.startsWith('glTF')) return 'glb';
  if (s.startsWith('PK\x03\x04')) return 'zip';
  if (s.startsWith('\x89PNG')) return 'png';
  if (s.startsWith('\xFF\xD8\xFF')) return 'jpg';
  if (s.startsWith('\x76\x2F\x31\x01')) return 'exr';
  if (s.startsWith('#?RADIANCE') || s.startsWith('#?RGBE')) return 'hdr';
  if (s.startsWith('BLENDER') || s.startsWith('\x28\xB5\x2F\xFD')) return 'blend';
  if (s.startsWith('Kaydara FBX Binary')) return 'fbx';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'webp';
  if (s.startsWith('PXR-USDC')) return 'usdc';
  if (s.startsWith('#usda ')) return 'usda';
  const t = buf.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
  if (t.startsWith('<!doctype html') || t.startsWith('<html') || t.startsWith('<?xml') || t.startsWith('<')) return 'html';
  if (t.startsWith('{') && t.includes('"asset"')) return 'gltf';
  if (t.startsWith('{') || t.startsWith('[')) return 'json';
  if (/^(#|v |vn |vt |o |g |mtllib )/mu.test(t)) return 'obj';
  return 'unknown';
}

const EXPECT = { glb: ['glb'], gltf: ['gltf'], zip: ['zip'], png: ['png'], jpg: ['jpg'], jpeg: ['jpg'], exr: ['exr'], hdr: ['hdr'],
  blend: ['blend'], fbx: ['fbx'], obj: ['obj'], webp: ['webp'], usdc: ['usdc'], usda: ['usda'], usd: ['usdc', 'usda'], usdz: ['zip'], bin: ['unknown', 'json', 'obj'] };

/** { ok, line } for a file named `name` whose bytes are `buf`. */
export function checkSniff(name, buf) {
  const ext = name.split('.').pop().toLowerCase();
  const kind = sniff(buf);
  const want = EXPECT[ext];
  const ok = want ? want.includes(kind) : kind !== 'html';
  return { ok, kind, line: ok ? `sniff: ${name} is ${kind}` : `sniff: refused ${name} holds ${kind}, not ${ext}${kind === 'html' ? ' (an error page)' : ''}` };
}

// Preferred download format per source and asset type. Blender keeps Poly Haven's own .blend materials intact; glTF
// loses some shader detail but is what three.js and other engines read.
export const PREFER = {
  polyhaven: { hdri: ['hdr', 'exr'], texture: ['jpg', 'png', 'exr'], model: { blender: ['blend', 'gltf'], web: ['gltf'], other: ['gltf', 'fbx'] } },
  ambientcg: { hdri: ['HDR', 'EXR'], texture: ['JPG', 'PNG'], model: { blender: ['glb', 'obj'], web: ['glb'], other: ['glb', 'obj'] } },
  sketchfab: { model: { blender: ['glb', 'gltf'], web: ['glb', 'gltf'], other: ['glb', 'gltf'] } },
};

// Texture map names per source -> the shader input they feed. Only colour maps are colour data; the rest are Non-Color.
export const MAPS = {
  polyhaven: { Diffuse: 'Base Color', Rough: 'Roughness', nor_gl: 'Normal', Displacement: 'Displacement', AO: 'AO', arm: 'ARM', Metal: 'Metallic' },
  ambientcg: { Color: 'Base Color', Roughness: 'Roughness', NormalGL: 'Normal', Displacement: 'Displacement', AmbientOcclusion: 'AO', Metalness: 'Metallic', Opacity: 'Alpha' },
};
export const isColourMap = (input) => input === 'Base Color';

/** Exact map key for a file name (`rock_wall_08_nor_gl_1k.jpg` -> nor_gl), or null. Longest key wins. */
export function mapOf(source, file) {
  const keys = Object.keys(MAPS[source] ?? {}).sort((a, b) => b.length - a.length);
  return keys.find((k) => new RegExp(`(^|_)${k}(_|\\.|$)`, 'u').test(file)) ?? null;
}

/** LOD0 when a list of names carries LOD suffixes, else the list as it is. */
export function lod0(names) {
  const lods = names.filter((n) => /lod\d/iu.test(n));
  return lods.length ? names.filter((n) => !/lod\d/iu.test(n) || /lod0/iu.test(n)) : names;
}
