"""Ray budget for Cycles, set from the materials in the scene.

Glass and other transmissive surfaces need more transmission and glossy bounces or they render black; volumes need
volume bounces; stacked alpha cards (leaves, hair cards, decals) need transparent bounces. The table below starts
every scene low and raises only what its materials need. Fireflies are handled with Filter Glossy and an indirect
clamp; samples stop early by an adaptive noise threshold, and the denoiser gets albedo and normal guides.

As a job: lib/scene-run.mjs run budget.py --in scene_vN.blend --out scene_vN+1.blend [--tier final]
    [--args '{"clamp_indirect": 10, "samples": 512}']   writes a `budget:` check with every value it set.
As a module: render.py calls apply_budget(scene, tier, overrides).
"""
import bpy

BASE = {"max_bounces": 8, "diffuse_bounces": 3, "glossy_bounces": 4, "transmission_bounces": 4, "volume_bounces": 0,
        "transparent_max_bounces": 8}
RAISE = {
    "glass": {"transmission_bounces": 12, "glossy_bounces": 8, "max_bounces": 16},
    "volume": {"volume_bounces": 4, "max_bounces": 12},
    "alpha": {"transparent_max_bounces": 32},
}
TIERS = {"draft": {"samples": 64, "adaptive_threshold": 0.05}, "final": {"samples": 1024, "adaptive_threshold": 0.01}}


def classes(scene):
    """Which material classes are in use: glass (transmission), volume, alpha (cut-out cards)."""
    found = set()
    used = {s.material for o in scene.objects if not o.hide_render for s in getattr(o, "material_slots", []) if s.material}
    for mat in used:
        if not (mat.use_nodes and mat.node_tree):
            continue
        for n in mat.node_tree.nodes:
            if n.type in {"BSDF_GLASS", "BSDF_REFRACTION"}:
                found.add("glass")
            if n.type == "BSDF_PRINCIPLED":
                t = n.inputs.get("Transmission Weight")
                if t is not None and (t.is_linked or t.default_value > 0.01):
                    found.add("glass")
                a = n.inputs.get("Alpha")
                if a is not None and (a.is_linked or a.default_value < 0.99):
                    found.add("alpha")
            if n.type == "BSDF_TRANSPARENT":
                found.add("alpha")
            if n.type == "OUTPUT_MATERIAL" and n.inputs["Volume"].is_linked:
                found.add("volume")
    w = scene.world
    if w and w.use_nodes and w.node_tree:
        for n in w.node_tree.nodes:
            if n.type == "OUTPUT_WORLD" and n.inputs["Volume"].is_linked:
                found.add("volume")
    return sorted(found)


def apply_budget(scene, tier="draft", overrides=None):
    """Sets the Cycles budget and returns the values set, for the receipt."""
    overrides = overrides or {}
    c = scene.cycles
    found = classes(scene)
    values: dict = dict(BASE)
    for k in found:
        for key, v in RAISE[k].items():
            values[key] = max(values[key], v)
    values.update(TIERS.get(tier, TIERS["draft"]))
    values["clamp_indirect"] = float(overrides.get("clamp_indirect", 10.0))
    values["clamp_direct"] = float(overrides.get("clamp_direct", 0.0))
    values["filter_glossy"] = float(overrides.get("filter_glossy", 1.0))
    for k in ("samples", "adaptive_threshold", "max_bounces", "diffuse_bounces", "glossy_bounces", "transmission_bounces",
              "volume_bounces", "transparent_max_bounces"):
        if k in overrides:
            values[k] = overrides[k]
    for k in ("max_bounces", "diffuse_bounces", "glossy_bounces", "transmission_bounces", "volume_bounces", "transparent_max_bounces"):
        setattr(c, k, int(values[k]))
    c.samples = int(values["samples"])
    c.use_adaptive_sampling = True
    c.adaptive_threshold = float(values["adaptive_threshold"])
    c.sample_clamp_indirect = values["clamp_indirect"]
    c.sample_clamp_direct = values["clamp_direct"]
    c.blur_glossy = values["filter_glossy"]
    c.caustics_reflective = c.caustics_refractive = False
    c.use_denoising = True
    if hasattr(c, "denoiser"):
        c.denoiser = "OPENIMAGEDENOISE"
    if hasattr(c, "denoising_input_passes"):
        c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    values["classes"] = found
    return values


def line(values):
    v = values
    return (f"budget: classes {','.join(v['classes']) or 'plain'} · bounces max {v['max_bounces']} diffuse {v['diffuse_bounces']} "
            f"glossy {v['glossy_bounces']} transmission {v['transmission_bounces']} volume {v['volume_bounces']} "
            f"transparent {v['transparent_max_bounces']} · clamp direct {v['clamp_direct']} indirect {v['clamp_indirect']} · "
            f"filter glossy {v['filter_glossy']} · samples {v['samples']} adaptive {v['adaptive_threshold']} · denoise OIDN albedo+normal")


if __name__ == "__main__":
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    vals = apply_budget(scene, ctx.tier, ctx.args)  # noqa: F821
    ctx.check("budget", "pass", line(vals))  # noqa: F821
