"""Job: let metal reflect a softbox studio. Adds a studio HDRI to the world for glossy rays only, so the scene keeps the
sky, the wall colour or the dark room it already has for light and background, while polished metal, chrome and clear
coats see broad rectangular highlights instead of a plain grey. Without this a bright steel part in an ordinary world
renders as flat grey plastic: it can only reflect what is around it.

Run with lib/scene-run.mjs run studio_env.py --in scene_vN.blend --out scene_vN+1.blend --args '<json>':
    {"file": "/abs/studio_small_09_1k.hdr", "strength": 1.5, "rotation_deg": 0}
`file` is a softbox studio HDRI from 3d-assets (Poly Haven studio_small_08 and studio_small_09 are CC0 and have
softboxes and umbrellas). `strength` is the radiance the metal sees, absolute (1.0 = the HDRI as photographed);
`rotation_deg` turns the studio until a softbox lies where the key light is, so the long highlight sits on the
side the light comes from. Prints a `studio_env:` check.
"""
import math

import bpy

a = ctx.args  # noqa: F821
scene = bpy.context.scene
world = scene.world or bpy.data.worlds.new("world")
scene.world = world
world.use_nodes = True
nt = world.node_tree
out = next((n for n in nt.nodes if n.type == "OUTPUT_WORLD"), None) or nt.nodes.new("ShaderNodeOutputWorld")
bg = next((n for n in nt.nodes if n.type == "BACKGROUND"), None)
if bg is None:
    bg = nt.nodes.new("ShaderNodeBackground")
    nt.links.new(bg.outputs[0], out.inputs["Surface"])
if any(n.type == "LIGHT_PATH" and n.outputs["Is Glossy Ray"].is_linked for n in nt.nodes):
    raise ValueError("this world already separates glossy rays; remove that mix or start from the version before it")

base = bg.inputs["Color"]
base_src = base.links[0].from_socket if base.is_linked else None
base_col = tuple(base.default_value)
level = max(float(bg.inputs["Strength"].default_value), 1e-4)

tc = nt.nodes.new("ShaderNodeTexCoord")
mp = nt.nodes.new("ShaderNodeMapping")
mp.inputs["Rotation"].default_value[2] = math.radians(float(a.get("rotation_deg", 0)))
env = nt.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(a["file"], check_existing=True)
nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])

want = float(a.get("strength", 1.0))
scale = nt.nodes.new("ShaderNodeVectorMath")      # the background strength multiplies every ray, so divide it out
scale.operation = "SCALE"
scale.inputs["Scale"].default_value = want / level
nt.links.new(env.outputs["Color"], scale.inputs[0])

lp = nt.nodes.new("ShaderNodeLightPath")
mix = nt.nodes.new("ShaderNodeMix")
mix.data_type = "RGBA"   # sockets by position: names repeat for the float, vector and colour variants
nt.links.new(lp.outputs["Is Glossy Ray"], mix.inputs[0])
if base_src is not None:
    nt.links.new(base_src, mix.inputs[6])
else:
    mix.inputs[6].default_value = base_col
nt.links.new(scale.outputs["Vector"], mix.inputs[7])
nt.links.new(mix.outputs[2], base)
ctx.check("studio_env", "pass",  # noqa: F821
          f"studio_env: {a['file'].split('/')[-1]} for glossy rays at radiance {want} (world strength {level:g}), rotated {a.get('rotation_deg', 0)} deg; "
          "diffuse light and the background are unchanged")
