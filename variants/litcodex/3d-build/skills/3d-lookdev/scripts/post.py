"""Job: set the Blender side of the post chain before a render: denoise, bloom, exposure and tone map.

Run with lib/scene-run.mjs run post.py --in scene_vN.blend --out scene_vN+1.blend --args '{"config": <post config>}'
after `post.mjs check` passed on the same config. Bloom goes through a compositor Glare node when this Blender has the
compositor node-group API (probe feature compositing_node_group); otherwise bloom is left to the image passes and the
check says so. The image passes (grade, vignette, chromatic aberration, soften, grain) run after the render, in
post.mjs.
"""
import json
import os

import bpy

caps_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "lib", "post-caps.json")
with open(caps_path) as f:
    CAPS = json.load(f)

cfg = ctx.args.get("config") or {}  # noqa: F821
scene = bpy.context.scene
done = []


def on(p):
    return p in cfg and not cfg[p].get("off")


def capped(key, value):
    lo, hi = CAPS["caps"][key]
    if not lo <= value <= hi:
        raise ValueError(f"{key} {value} is outside its cap {lo}..{hi}; run post.mjs check first")
    return value


if scene.render.engine == "CYCLES" and not (cfg.get("denoise") or {}).get("off"):
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    done.append("denoise (OIDN, albedo+normal)")

if on("bloom"):
    b = cfg["bloom"]
    if "compositing_node_group" in type(scene).bl_rna.properties:
        ng = bpy.data.node_groups.new("3dscenes_post", "CompositorNodeTree")
        ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        rl, gl, out = ng.nodes.new("CompositorNodeRLayers"), ng.nodes.new("CompositorNodeGlare"), ng.nodes.new("NodeGroupOutput")
        gl.inputs["Type"].default_value = "Bloom"
        gl.inputs["Threshold"].default_value = capped("bloom.threshold", b.get("threshold", 1.0))
        gl.inputs["Strength"].default_value = capped("bloom.strength", b.get("strength", 0.1))
        if "size" in b:
            gl.inputs["Size"].default_value = capped("bloom.size", b["size"])
        ng.links.new(rl.outputs["Image"], gl.inputs["Image"])
        ng.links.new(gl.outputs["Image"], out.inputs[0])
        scene.compositing_node_group = ng
        done.append(f"bloom (compositor glare, threshold {gl.inputs['Threshold'].default_value})")
    else:
        done.append("bloom skipped: no compositor node-group API in this Blender")

if on("exposure"):
    scene.view_settings.exposure = capped("exposure.stops", cfg["exposure"].get("stops", 0.0))
    done.append(f"exposure {scene.view_settings.exposure:+.2f} stops")

if on("tonemap"):
    t = cfg["tonemap"]
    vt = t.get("view_transform", "AgX")
    if vt not in CAPS["view_transforms"]:
        raise ValueError(f"view transform {vt} is not allowed")
    scene.view_settings.view_transform = vt
    if t.get("look"):
        scene.view_settings.look = t["look"]
    done.append(f"tonemap {vt}{' / ' + t['look'] if t.get('look') else ''}")

ctx.check("post", "pass", "post: blender " + " -> ".join(done) + " · image passes follow in post.mjs")  # noqa: F821
