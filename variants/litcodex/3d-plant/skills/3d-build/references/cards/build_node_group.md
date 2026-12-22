# card: build_node_group

## What it does

Builds a geometry-nodes group from a declarative spec: node ids and types, settings, input values and links. Settings
are applied before any socket is looked up, and sockets are found by name on the live node, so a node whose sockets
change with its mode (Math, Random Value, Switch) gets the right ones. An unknown socket raises with the list of
sockets the node really has.

## Parameters

| Parameter | Meaning |
| --- | --- |
| `name` | Name of the new node group |
| `spec.inputs` | Group inputs: `{"name", "type": FLOAT/INT/BOOLEAN/VECTOR/OBJECT/COLLECTION/MATERIAL/GEOMETRY, "default"}` |
| `spec.nodes` | `{"id", "type": "<bl_idname>", "settings": {...}, "inputs": {"<socket>": value}}` |
| `spec.links` | `[from_id, from_socket, to_id, to_socket]`; `group_in` and `group_out` are the group's ends |

Use `"Value#1"` for the second socket of the same name. Use `geo.set_input(mod, name, value)` to change a group input
on the modifier afterwards.

## Facts to fill from the brief

- Which quantities the user may want to turn later (counts, sizes, seeds): expose those as group inputs, not as
  constants inside nodes.
- Real sizes in metres for every distance input.
- A second value for at least one input, to prove the tree is live: build, measure, change the input, measure again.

## Worked call

A grid of 0.5 m posts whose count follows one input:

```python
import geo
spec = {
    "inputs": [{"name": "Count", "type": "INT", "default": 5}],
    "nodes": [
        {"id": "line", "type": "GeometryNodeMeshLine", "inputs": {"Offset": (0.5, 0, 0)}},
        {"id": "post", "type": "GeometryNodeMeshCylinder", "inputs": {"Radius": 0.03, "Depth": 0.5}},
        {"id": "inst", "type": "GeometryNodeInstanceOnPoints"},
    ],
    "links": [["group_in", "Count", "line", "Count"], ["line", "Mesh", "inst", "Points"],
              ["post", "Mesh", "inst", "Instance"], ["inst", "Instances", "group_out", "Geometry"]],
}
mod = obj.modifiers.new("posts", "NODES")
mod.node_group = geo.build_node_group("posts", spec)
geo.set_input(mod, "Count", 8)
ctx.check("posts", "pass", f"card: build_node_group · {geo.count_instances(obj)} posts")
```
