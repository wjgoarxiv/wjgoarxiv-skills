"""Procedural and modifier-based modelling helpers for headless jobs. Each public function has a card in
references/cards/<name>.md: read it and fill its facts from the brief before calling.

Everything here uses the data and modifier APIs, never viewport operators. Random inputs take an explicit seed, so a
build reproduces; scatter estimates its point count before it builds anything.
"""
import math

import bpy
from mathutils import Vector

# Generators carry a card each (references/cards/<name>.md); utilities only measure or bake.
GENERATORS = ("build_node_group", "scatter", "bevel", "detail")
UTILITIES = ("set_input", "surface_area", "count_instances", "apply_modifiers")

# Socket type names for group interface sockets, by the short names a spec uses.
SOCKET = {"GEOMETRY": "NodeSocketGeometry", "FLOAT": "NodeSocketFloat", "INT": "NodeSocketInt", "BOOLEAN": "NodeSocketBool",
          "VECTOR": "NodeSocketVector", "OBJECT": "NodeSocketObject", "COLLECTION": "NodeSocketCollection", "MATERIAL": "NodeSocketMaterial"}


def _socket(sockets, name, node):
    """A socket by name ("Value#1" for the second socket of that name), read from the live node after its settings."""
    base, _, idx = name.partition("#")
    found = [s for s in sockets if s.name == base and getattr(s, "enabled", True)]
    if not found:
        found = [s for s in sockets if s.identifier == base]
    if len(found) <= int(idx or 0):
        have = ", ".join(sorted({s.name for s in sockets if getattr(s, "enabled", True)}))
        raise KeyError(f"node {node.bl_idname} has no socket {name!r}; it has: {have}")
    return found[int(idx or 0)]


def build_node_group(name, spec):
    """A geometry-node group from a declarative spec:
        {"inputs": [{"name", "type", "default"}], "nodes": [{"id", "type", "settings": {}, "inputs": {}}],
         "links": [[from_id, from_socket, to_id, to_socket]]}
    `group_in` and `group_out` are the group's input and output; both carry a "Geometry" socket."""
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    for s in spec.get("inputs", []):
        sock = ng.interface.new_socket(s["name"], in_out="INPUT", socket_type=SOCKET[s["type"]])
        if "default" in s and hasattr(sock, "default_value"):
            sock.default_value = s["default"]
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    nodes = {"group_in": ng.nodes.new("NodeGroupInput"), "group_out": ng.nodes.new("NodeGroupOutput")}
    for n in spec.get("nodes", []):
        node = ng.nodes.new(n["type"])
        for k, v in (n.get("settings") or {}).items():
            setattr(node, k, v)
        for k, v in (n.get("inputs") or {}).items():
            _socket(node.inputs, k, node).default_value = v
        nodes[n["id"]] = node
    for a, sa, b, sb in spec.get("links", []):
        ng.links.new(_socket(nodes[a].outputs, sa, nodes[a]), _socket(nodes[b].inputs, sb, nodes[b]))
    return ng


def set_input(mod, name, value):
    """Set a geometry-nodes modifier input by its interface name."""
    for item in mod.node_group.interface.items_tree:
        if getattr(item, "in_out", None) == "INPUT" and item.name == name:
            mod[item.identifier] = value
            mod.id_data.update_tag()  # an ID property write does not re-evaluate the modifier by itself
            bpy.context.view_layer.update()
            return
    raise KeyError(f"{mod.node_group.name} has no input {name!r}")


def surface_area(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = ev.to_mesh()
    mw = ev.matrix_world
    area = 0.0
    for p in me.polygons:
        vs = [mw @ me.vertices[i].co for i in p.vertices]
        for i in range(1, len(vs) - 1):
            area += ((vs[i] - vs[0]).cross(vs[i + 1] - vs[0])).length / 2
    ev.to_mesh_clear()
    return area


def scatter(target, instance, density, seed=None, scale=(1.0, 1.0), max_count=200000, align=True):
    """Scatter instances of `instance` over `target`'s surface, `density` points per square metre, seeded.
    Returns (modifier, estimated_count). Raises before building when the seed is missing or the estimate is too high."""
    if seed is None:
        raise ValueError("scatter needs an explicit seed so the build reproduces (card: scatter)")
    estimate = int(surface_area(target) * density)
    if estimate > max_count:
        raise ValueError(f"scatter would make about {estimate} instances (max_count {max_count}); lower the density or raise max_count")
    spec = {
        "inputs": [{"name": "Density", "type": "FLOAT", "default": density}, {"name": "Seed", "type": "INT", "default": seed}],
        "nodes": [
            {"id": "dist", "type": "GeometryNodeDistributePointsOnFaces", "settings": {"distribute_method": "RANDOM"}},
            {"id": "info", "type": "GeometryNodeObjectInfo", "settings": {"transform_space": "ORIGINAL"}, "inputs": {"Object": instance}},
            {"id": "rand", "type": "FunctionNodeRandomValue", "settings": {"data_type": "FLOAT"}, "inputs": {"Min": scale[0], "Max": scale[1]}},
            {"id": "inst", "type": "GeometryNodeInstanceOnPoints"},
            {"id": "join", "type": "GeometryNodeJoinGeometry"},
        ],
        "links": [
            ["group_in", "Geometry", "dist", "Mesh"], ["group_in", "Density", "dist", "Density"], ["group_in", "Seed", "dist", "Seed"],
            ["group_in", "Seed", "rand", "Seed"], ["dist", "Points", "inst", "Points"], ["info", "Geometry", "inst", "Instance"],
            ["rand", "Value", "inst", "Scale"], ["group_in", "Geometry", "join", "Geometry"], ["inst", "Instances", "join", "Geometry"],
            ["join", "Geometry", "group_out", "Geometry"],
        ],
    }
    if align:
        spec["links"].append(["dist", "Rotation", "inst", "Rotation"])
    mod = target.modifiers.new(f"scatter_{instance.name}", "NODES")
    mod.node_group = build_node_group(f"scatter_{instance.name}", spec)
    print(f"seed={seed} density={density} estimate={estimate}")
    return mod, estimate


def count_instances(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    return sum(1 for i in dg.object_instances if i.is_instance and i.parent and i.parent.original == obj)


def bevel(obj, width=None, segments=3, angle_deg=30.0):
    """Round hard edges with a bevel sized to the object (default 1 % of its smallest side), limited by angle."""
    dims = [d for d in obj.dimensions if d > 1e-6]
    w = width if width is not None else 0.01 * min(dims)
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width = w
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(angle_deg)
    mod.harden_normals = False
    return mod


def detail(obj, strength, seed=None, feature_m=None, voxel_m=None):
    """Sculpt-like surface detail without brushes: a voxel remesh for even topology, then a noise displacement whose
    feature size is in metres. `seed` moves the noise; it is required so the surface reproduces."""
    if seed is None:
        raise ValueError("detail needs an explicit seed so the surface reproduces (card: detail)")
    size = min(d for d in obj.dimensions if d > 1e-6)
    remesh = obj.modifiers.new("detail_remesh", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel_m or size / 120
    tex = bpy.data.textures.new(f"detail_{obj.name}", "CLOUDS")
    tex.noise_scale = feature_m or size / 8
    tex.noise_depth = 4
    anchor = bpy.data.objects.new(f"detail_{obj.name}_origin", None)
    bpy.context.scene.collection.objects.link(anchor)
    anchor.location = Vector((seed * 7.31, seed * 3.17, seed * 5.53))
    anchor.parent = obj
    anchor.hide_render = anchor.hide_viewport = True
    disp = obj.modifiers.new("detail_displace", "DISPLACE")
    disp.texture = tex
    disp.texture_coords = "OBJECT"
    disp.texture_coords_object = anchor
    disp.strength = strength
    disp.mid_level = 0.5
    print(f"seed={seed} strength={strength} voxel={remesh.voxel_size:.5f}")
    return remesh, disp


def apply_modifiers(obj):
    """Bake every modifier into the mesh (data API, no operator)."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), depsgraph=dg)
    old = obj.data
    obj.modifiers.clear()
    obj.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return obj
