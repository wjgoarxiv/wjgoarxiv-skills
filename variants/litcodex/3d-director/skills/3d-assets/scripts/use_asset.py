"""Job: bring a fetched asset into the scene. Run with lib/scene-run.mjs run use_asset.py --in scene_vN.blend
--out scene_vN+1.blend --args '<json>':
    {"kind": "hdri", "file": "/abs/sky_1k.hdr", "strength": 1.0, "rotation_deg": 120}
    {"kind": "model", "file": "/abs/chair.gltf", "name": "chair"}        then place it with 3d-build place.py
                                                                         (glTF, GLB or USD: .usd .usda .usdc .usdz)
    {"kind": "texture", "target": "floor", "maps": {"Base Color": "/abs/a_diff.jpg", "Roughness": "/abs/a_rough.jpg",
     "Normal": "/abs/a_nor_gl.jpg"}, "scale_m": 2.0,
     "relief": {"map": "/abs/a_disp.png", "height_m": 0.04}, "variation": 0.2}
Colour maps load as sRGB; every other map as Non-Color. Texture size on the surface follows scale_m (metres per tile).
relief turns the height map into real geometry (the surface is subdivided until a vertex sits about every 1/128 of a
tile, then each vertex moves along its normal), so stones and roots cast their own shadows; a normal map alone leaves
a flat sticker. variation multiplies the colour by large, slow noise (0.2 = up to 20 % lighter or darker over several
tiles), which breaks the repeat a single tile shows from a distance.
Patterns with a direction (wood grain, brushed metal, a rug's stripes): pass "targets": [names] to give several parts
the same scan, and "grain": "long" (the part's longest side) or 0/1/2 (a local axis) to run the pattern along it; each
distinct axis gets its own material, so a table's legs and its top both follow their own long side. "grain_along": "v"
when the scan's grain runs up the image instead of across it (check one close render). Rugs and fabrics take the same
path: a scanned weave on a thin box or plane, "scale_m" set to the real size of one repeat (a rug pattern is 0.3-1 m).
"""
import math
import os

import bpy
from mathutils import Euler


def grain_axis(obj, grain):
    """Local axis (0, 1, 2) the pattern should run along: an int, or "long" for the part's longest side; None keeps the
    texture as it comes."""
    if grain is None:
        return None
    if grain == "long":
        d = list(obj.dimensions)
        return d.index(max(d))
    return int(grain)


def grain_rotation(axis, along):
    """Mapping rotation (radians, XYZ) that turns the texture's U (along="u") or V (along="v") onto the local axis, so a
    wood grain or a rug stripe runs along the part. Box projection puts U on the first and V on the second of the two
    axes a face spans, so this holds on the long faces of a board, leg or rug."""
    quarter = math.pi / 2
    table = {"u": {0: (0, 0, 0), 1: (0, 0, -quarter), 2: (0, quarter, 0)},
             "v": {0: (0, 0, quarter), 1: (0, 0, 0), 2: (-quarter, 0, 0)}}
    return table[along][axis]


def make_material(a, axis, obj):
    mat = bpy.data.materials.new(os.path.basename(next(iter(a["maps"].values()))).split("_")[0])
    mat.use_nodes = True
    nt = mat.node_tree
    p = nt.nodes["Principled BSDF"]
    coord, mapping = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeMapping")
    s = 1.0 / float(a.get("scale_m", 1.0))
    mapping.inputs["Scale"].default_value = (s, s, s)
    extra = []
    if axis is not None:
        along = a.get("grain_along", "u")
        rot = grain_rotation(axis, along)
        mapping.inputs["Rotation"].default_value = rot
        row = Euler(rot).to_matrix()[0 if along == "u" else 1]
        assert abs(abs(row[axis]) - 1.0) < 1e-6, f"grain rotation {rot} does not put {along} on axis {axis}"
        extra.append(f"grain along local {'XYZ'[axis]} ({along.upper()})")
    nt.links.new(coord.outputs["Object"], mapping.inputs["Vector"])
    for inp, path in a["maps"].items():
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(path, check_existing=True)
        tex.image.colorspace_settings.name = "sRGB" if inp == "Base Color" else "Non-Color"
        tex.projection = "BOX"
        tex.projection_blend = 0.2
        nt.links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
        if inp == "Normal":
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nt.links.new(tex.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], p.inputs["Normal"])
        else:
            nt.links.new(tex.outputs["Color"], p.inputs[inp])
    if a.get("variation"):
        v = float(a["variation"])
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1.0 / (4.0 * float(a.get("scale_m", 1.0)))
        noise.inputs["Detail"].default_value = 3.0
        nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
        rng = nt.nodes.new("ShaderNodeMapRange")
        rng.inputs["To Min"].default_value, rng.inputs["To Max"].default_value = 1.0 - v, 1.0 + v
        nt.links.new(noise.outputs["Fac"], rng.inputs["Value"])
        hsv = nt.nodes.new("ShaderNodeHueSaturation")
        base_link = p.inputs["Base Color"].links[0] if p.inputs["Base Color"].is_linked else None
        if base_link:
            nt.links.new(base_link.from_socket, hsv.inputs["Color"])
        nt.links.new(rng.outputs["Result"], hsv.inputs["Value"])
        nt.links.new(hsv.outputs["Color"], p.inputs["Base Color"])
        extra.append(f"variation {v}")
    return mat, extra


def apply_relief(obj, a):
    r = a["relief"]
    height, tile = float(r["height_m"]), float(a.get("scale_m", 1.0))
    me = obj.data
    edge = sum((me.vertices[e.vertices[0]].co - me.vertices[e.vertices[1]].co).length for e in me.edges) / max(len(me.edges), 1)
    level = max(0, min(int(r.get("max_level", 10)), math.ceil(math.log2(max(edge / (tile / 128.0), 1.0)))))
    verts = len(me.vertices) * 4 ** level
    if verts > int(r.get("max_verts", 4_000_000)):
        raise ValueError(f"relief would make about {verts} vertices; raise scale_m, lower max_level or split the surface")
    img = bpy.data.images.load(r["map"], check_existing=True)
    img.colorspace_settings.name = "Non-Color"
    ng = bpy.data.node_groups.new(f"relief_{obj.name}", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n, link = ng.nodes, ng.links.new
    gi, go = n.new("NodeGroupInput"), n.new("NodeGroupOutput")
    sub = n.new("GeometryNodeSubdivideMesh")
    sub.inputs["Level"].default_value = level
    pos, nor = n.new("GeometryNodeInputPosition"), n.new("GeometryNodeInputNormal")
    uv = n.new("ShaderNodeVectorMath")
    uv.operation = "SCALE"
    uv.inputs["Scale"].default_value = 1.0 / tile
    tex = n.new("GeometryNodeImageTexture")
    tex.inputs["Image"].default_value = img
    tex.extension = "REPEAT"
    mid = n.new("ShaderNodeMath")
    mid.operation = "SUBTRACT"
    mid.inputs[1].default_value = float(r.get("midlevel", 0.5))
    amp = n.new("ShaderNodeMath")
    amp.operation = "MULTIPLY"
    amp.inputs[1].default_value = height
    off = n.new("ShaderNodeVectorMath")
    off.operation = "SCALE"
    setp = n.new("GeometryNodeSetPosition")
    link(gi.outputs["Geometry"], sub.inputs["Mesh"])
    link(sub.outputs["Mesh"], setp.inputs["Geometry"])
    link(pos.outputs["Position"], uv.inputs[0])
    link(uv.outputs["Vector"], tex.inputs["Vector"])
    link(tex.outputs["Color"], mid.inputs[0])
    link(mid.outputs["Value"], amp.inputs[0])
    link(nor.outputs["Normal"], off.inputs[0])
    link(amp.outputs["Value"], off.inputs["Scale"])
    link(off.outputs["Vector"], setp.inputs["Offset"])
    link(setp.outputs["Geometry"], go.inputs["Geometry"])
    obj.modifiers.new("relief", "NODES").node_group = ng
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()
    return f"relief {height} m at subdivision level {level} (about {verts} vertices)"


a = ctx.args  # noqa: F821
kind = a["kind"]
scene = bpy.context.scene

if kind == "hdri":
    w = scene.world or bpy.data.worlds.new("world")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(a["file"], check_existing=True)
    mapping = nt.nodes.new("ShaderNodeMapping")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping.inputs["Rotation"].default_value[2] = math.radians(float(a.get("rotation_deg", 0)))
    nt.links.new(coord.outputs["Generated"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = float(a.get("strength", 1.0))
    ctx.check("asset", "pass", f"asset: world lit by {os.path.basename(a['file'])} at strength {bg.inputs['Strength'].default_value}, rotated {a.get('rotation_deg', 0)} deg")  # noqa: F821
elif kind == "model":
    before = set(bpy.data.objects)
    usd = a["file"].lower().endswith((".usd", ".usda", ".usdc", ".usdz"))
    if usd:
        # Real meshes instead of collection instances, so place.py and the size checks see them.
        bpy.ops.wm.usd_import(filepath=a["file"], support_scene_instancing=False)
        bare = [o for o in bpy.data.objects if o not in before and o.type == "EMPTY" and all(c.type == "EMPTY" for c in o.children_recursive)]
        for o in bare:   # physics, grasp and material scopes come in as empties that hold nothing
            bpy.data.objects.remove(o)
    else:
        bpy.ops.import_scene.gltf(filepath=a["file"])
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None or o.parent not in new]
    if a.get("name") and len(roots) == 1:
        roots[0].name = a["name"]
    ctx.check("asset", "pass" if new else "fail", f"asset: imported {len(new)} objects from {os.path.basename(a['file'])}, roots {', '.join(o.name for o in roots)}")  # noqa: F821
elif kind == "texture":
    targets = a.get("targets") or [a["target"]]
    mats = {}   # one material per grain axis, so each part keeps its own pattern direction
    notes = []
    for tname in targets:
        obj = bpy.data.objects[tname]
        axis = grain_axis(obj, a.get("grain"))
        if axis not in mats:
            mats[axis] = make_material(a, axis, obj)
        mat, extra = mats[axis]
        if a.get("relief"):
            extra = extra + [apply_relief(obj, a)]
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        notes.append(f"{mat.name} on {obj.name}" + "".join(f"; {e}" for e in extra))
    ctx.check("asset", "pass", f"asset: {'; '.join(notes)} with {', '.join(a['maps'])} at {a.get('scale_m', 1.0)} m per tile")  # noqa: F821
else:
    raise ValueError('kind must be "hdri", "model" or "texture"')
