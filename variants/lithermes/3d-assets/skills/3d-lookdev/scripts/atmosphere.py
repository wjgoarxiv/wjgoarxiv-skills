"""Job: depth for scenes that show the ground and the distance. Two parts, either or both:

    {"haze": {"visibility_m": 70, "height_m": 6, "anisotropy": 0.3}}
    {"far_ground": {"from": "ground", "size_m": 600, "z_m": -0.03, "tile_mult": 4}}

haze lays a thin scattering layer over the ground, a box `size_m` wide (default 400) and `height_m` tall (default 6), with
the camera inside it. Looking along the ground a ray crosses hundreds of metres of it, so the far trees and hills fade
into the colour of the sky that lights it; looking up a ray leaves the top in a few metres, so the sky stays clear.
That is the grey-blue, low-contrast distance the eye reads as depth. The air is white and takes its colour from the
light, so no colour is guessed. `visibility_m` is the distance at which a dark object has faded to about 5 % of its
contrast (density = 3 / visibility): 40 m is thick mist, 120 m a damp forest, 400 m clear air. A layer is used rather
than a world-wide volume on purpose: an unbounded volume swallows the sky behind it and renders as noise. budget.py
raises the volume bounces when it finds the layer.
far_ground lays a flat plane of `size_m` square under the near ground, sharing its material at the same real tile
size (`tile_mult` times larger, so the repeat is not read at a distance), so the ground runs out to the horizon instead of ending at a cut edge. It is flat, so give it the haze.
Run with lib/scene-run.mjs run atmosphere.py --in scene_vN.blend --out scene_vN+1.blend --args '<json>'.
Prints an `atmosphere:` check per part.
"""
import bmesh
import bpy

a = ctx.args  # noqa: F821
scene = bpy.context.scene

if a.get("haze"):
    h = a["haze"]
    vis = float(h.get("visibility_m", 70))
    if vis <= 0:
        raise ValueError("visibility_m must be positive")
    width, height = float(h.get("size_m", 400)), float(h.get("height_m", 6))
    below = 0.5   # the layer reaches under the ground so the ground never shows a gap at its foot
    me = bpy.data.meshes.new("haze_layer")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)   # outward normals, so the camera inside it is inside the volume
    for v in bm.verts:
        v.co = (v.co.x * width, v.co.y * width, (v.co.z + 0.5) * (height + below) - below)
    bm.to_mesh(me)
    bm.free()
    mat = bpy.data.materials.new("haze")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    sc = nt.nodes.new("ShaderNodeVolumeScatter")
    sc.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    sc.inputs["Density"].default_value = 3.0 / vis
    sc.inputs["Anisotropy"].default_value = float(h.get("anisotropy", 0.3))
    nt.links.new(sc.outputs["Volume"], out.inputs["Volume"])
    me.materials.append(mat)
    layer = bpy.data.objects.new("haze_layer", me)
    scene.collection.objects.link(layer)
    layer.visible_shadow = False
    ctx.check("atmosphere", "pass",  # noqa: F821
              f"atmosphere: haze layer {width:g} m wide, {height:g} m tall, visibility {vis:g} m (density {3.0 / vis:.4f} per m), anisotropy {sc.inputs['Anisotropy'].default_value:g}")

if a.get("far_ground"):
    f = a["far_ground"]
    src = bpy.data.objects[f["from"]]
    if not src.data.materials:
        raise ValueError(f"{src.name} has no material to share")
    half = float(f.get("size_m", 600)) / 2
    me = bpy.data.meshes.new(f"{src.name}_far")
    me.from_pydata([(-half, -half, 0), (half, -half, 0), (half, half, 0), (-half, half, 0)], [], [(0, 1, 2, 3)])
    me.update()
    mat = src.data.materials[0].copy()      # its own copy, so the far tiles can be larger than the near ones
    mat.name = f"{mat.name}_far"
    mult = float(f.get("tile_mult", 4))
    for n in mat.node_tree.nodes:
        if n.type == "MAPPING":
            for i in range(3):
                n.inputs["Scale"].default_value[i] /= mult
    me.materials.append(mat)
    far = bpy.data.objects.new(f"{src.name}_far", me)
    far.location = (0, 0, float(f.get("z_m", -0.03)))
    for c in src.users_collection:
        c.objects.link(far)
    ctx.check("atmosphere", "pass",  # noqa: F821
              f"atmosphere: far ground {2 * half:g} m square under {src.name} at z {far.location.z:g} m, material {mat.name} (tiles {mult:g}x larger)")
