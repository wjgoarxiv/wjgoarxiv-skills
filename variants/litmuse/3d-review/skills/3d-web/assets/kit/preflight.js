// What the browser path tracer renders faithfully. No imports, so the capture harness and node tests can run it too.
const OK_MATERIALS = new Set(['MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshStandardNodeMaterial', 'MeshPhysicalNodeMaterial']);
const OK_LIGHTS = new Set(['DirectionalLight', 'PointLight', 'SpotLight', 'RectAreaLight', 'PhysicalSpotLight', 'ShapedAreaLight']);
const IGNORED_LIGHTS = new Set(['AmbientLight', 'HemisphereLight', 'LightProbe']);

/** { ok, problems: [string], warnings: [string] } for the visible meshes and lights of scene. */
export function preflight(scene) {
  const problems = [];
  const warnings = [];
  scene.traverseVisible((o) => {
    if (o.isMesh) {
      for (const m of [].concat(o.material)) {
        const t = m?.type ?? 'none';
        if (!OK_MATERIALS.has(t)) problems.push(`${o.name || o.uuid}: ${t} is not traced (use MeshStandardMaterial or MeshPhysicalMaterial)`);
      }
    } else if (o.isPoints || o.isLine || o.isSprite) problems.push(`${o.name || o.uuid}: ${o.type} is not traced`);
    else if (o.isLight) {
      if (IGNORED_LIGHTS.has(o.type)) warnings.push(`${o.name || o.type}: ${o.type} adds nothing in a path trace; light with the environment instead`);
      else if (!OK_LIGHTS.has(o.type)) problems.push(`${o.name || o.uuid}: ${o.type} is not supported by the tracer`);
    }
  });
  return { ok: problems.length === 0, problems, warnings };
}

