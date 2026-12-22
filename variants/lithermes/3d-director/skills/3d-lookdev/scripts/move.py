"""Job: put a planned camera move on a scene, as keyed frames of a new camera, and say where it starts and ends.

Run with lib/scene-run.mjs run move.py --in scene_vN.blend --out scene_vN+1.blend --args '<json>':
    move       "push": from the active camera (or "from") to a square, close view of `target`, the thing the shot is about
               "orbit": round the subject at eye height
    seconds    length (default push 8, orbit 10)      fps (default 24)      size [w, h] (default the scene's)
    lens, fstop                                       defaults: push 28 mm f/8, orbit 24 mm f/11
    lens_end   push only: the lens zooms to this on the way in (default 55), so the end is not shot from a hand's width off
  push:
    target     object names (or name prefixes) the move ends on (required)
    behind     metres behind the target's front that the last frame is focused on, for a window looked through (default 0)
    fill       share of the frame height the target fills in the last frame (default 0.5)
    from       [x, y, z] of the first camera position; default the active camera
    start_aim  [x, y, z] the first frame looks at; default the middle of the subject box, else the active camera's view
  orbit:
    subject    names or prefixes; default the scene's subject_box (3d-plant leaves one), else every mesh that is not `room:`
    degrees    how far round (default 330)            start   azimuth of the first frame, 0 in front (-Y), 90 on +X (default 40)
    eye        camera height above the floor (default 1.6)      clearance   metres kept from the subject's box (default 1.4)

A push closes the distance by the same share in every frame of its middle part, so the target grows evenly instead of standing
still and then rushing at the lens. It ends square to the target's flat face, and moves that end view round until nothing
stands between. An orbit follows the subject's own outline at an even walking speed, inside the room (`room_bounds`) when the
scene has one. Both ease in and out. Refuses (exit 3) when no clear view or no path fits. Check the result with path_check.py.
"""
import math

import bpy
from mathutils import Matrix, Vector

A = ctx.args  # noqa: F821
s = bpy.context.scene
kind = A.get("move")
if kind not in ("push", "orbit"):
    raise ValueError('args need "move": "push" or "orbit"')
if A.get("size"):
    s.render.resolution_x, s.render.resolution_y = (int(v) for v in A["size"])
s.render.resolution_percentage = 100
s.render.fps = int(A.get("fps", 24))
n = max(2, round(float(A.get("seconds", 8 if kind == "push" else 10)) * s.render.fps))
aspect = s.render.resolution_y / s.render.resolution_x
lens = float(A.get("lens", 28 if kind == "push" else 24))
UP = Vector((0, 0, 1))
dg = bpy.context.evaluated_depsgraph_get()
lens_end = float(A.get("lens_end", max(lens, 55.0))) if kind == "push" else lens
half_w = 18.0 / lens_end if aspect <= 1 else 18.0 / lens_end / aspect   # tangent of half the horizontal view at the end (36 mm on the long side)
half_h = half_w * aspect


def smooth(t):
    return t * t * (3 - 2 * t)


def pick(names, what):
    out = [o for o in s.objects if o.type == "MESH" and any(o.name == k or o.name.startswith(k) for k in names)]
    if not out:
        raise ValueError(f"no mesh in the scene is named or starts with {names} ({what})")
    return out


def box_of(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])


blockers = {}


def clear(a, b, allowed):
    """True when nothing but `allowed` objects stands between a and b."""
    d = b - a
    hit, _, _, _, ob, _ = s.ray_cast(dg, a + d.normalized() * 0.02, d.normalized(), distance=d.length - 0.02)
    if hit and ob.name not in allowed:
        blockers[ob.name] = blockers.get(ob.name, 0) + 1
        return False
    return True


def look(loc, aim):
    return (aim - loc).to_track_quat("-Z", "Y")


subject = s.get("subject_box")
if A.get("subject"):
    lo, hi = box_of(pick(A["subject"], "subject"))
elif subject:
    lo, hi = Vector(subject[:3]), Vector(subject[3:])
else:
    lo, hi = box_of([o for o in s.objects if o.type == "MESH" and not o.name.startswith("room:")])
room = s.get("room_bounds")
floor = room[4] if room else lo.z

if kind == "push":
    if not A.get("target"):
        raise ValueError('a push needs "target": the names of what it ends on')
    objs = pick(A["target"], "target")
    allowed = {o.name for o in objs}
    tlo, thi = box_of(objs)
    size, end_aim = thi - tlo, (tlo + thi) / 2
    old = s.camera
    if A.get("from"):
        start = Vector(A["from"])
    elif old:
        start = old.matrix_world.translation.copy()
    else:
        raise ValueError('a push needs a first position: an active camera or "from"')
    if A.get("start_aim"):
        aim0 = Vector(A["start_aim"])
    else:
        aim0 = (lo + hi) / 2
    # the face it ends square to: the target's thinnest side when it is a flat thing (a window, a dial, a plate), else the way it was seen from
    toward = Vector((start.x - end_aim.x, start.y - end_aim.y, 0)).normalized()
    thin = min(range(3), key=lambda i: size[i])
    face = toward
    if thin < 2 and size[thin] < 0.6 * sorted(size)[1]:
        axis = Vector([1.0 if i == thin else 0.0 for i in range(3)])
        face = axis if axis.dot(toward) >= 0 else -axis
    side = UP.cross(face).normalized()
    wide = abs(size.dot(Vector([abs(v) for v in side])))
    fill = float(A.get("fill", 0.5))
    depth = abs(size.dot(Vector([abs(v) for v in face]))) / 2
    dist = max(size.z / (2 * half_h * fill), wide / (2 * half_w * 0.9)) + depth
    probes = [end_aim + side * (x * wide * 0.35) + UP * (z * size.z * 0.35) + face * depth for x, z in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1))]
    best = None
    for az, el in sorted(((a, e) for a in range(-40, 41, 5) for e in range(-5, 31, 5)), key=lambda p: abs(p[0]) + 1.4 * abs(p[1] - 3)):
        d = (Matrix.Rotation(math.radians(az), 3, "Z") @ face * math.cos(math.radians(el)) + UP * math.sin(math.radians(el))).normalized()
        loc = end_aim + d * dist
        if all(clear(loc, p, allowed) for p in probes):
            best = (loc, az, el)
            break
    if not best:
        raise ValueError(f"no clear view of {A['target']} from {dist:.2f} m within 40 degrees of its face: {', '.join(sorted(blockers, key=blockers.get, reverse=True)[:3])} in front of it")
    end, az, el = best
    # distance to the target shrinks by a constant share per frame; the aim slides onto it over the first two thirds
    d0, d1 = (start - end_aim).length, (end - end_aim).length
    dir0, dir1 = (start - end_aim).normalized(), (end - end_aim).normalized()
    path, lenses = [], []
    for i in range(n):
        t = i / (n - 1)
        u = smooth(t) * 0.55 + t * 0.45 if t < 1 else 1.0
        u = u * smooth(min(1.0, t / 0.12)) if t < 0.12 else u
        d = d0 * (d1 / d0) ** u
        q = dir0.slerp(dir1, smooth(min(1.0, u * 1.15)))
        loc = end_aim + q * d
        k = smooth(min(1.0, u / 0.66))
        path.append((loc, aim0.lerp(end_aim, k)))
        lenses.append(lens * (lens_end / lens) ** u)
    focus = [end_aim + face * (depth - float(A.get("behind", 0)))] * n
    note = f"ends {d1:.2f} m from the target, {az:+d} deg round and {el:+d} deg up from square"
else:
    c = (lo + hi) / 2
    hx, hy = (hi.x - lo.x) / 2, (hi.y - lo.y) / 2
    gap = float(A.get("clearance", 1.4))
    # a superellipse round the subject's box: hugs its long sides, rounds its corners
    pw = 2.6
    k = 2 ** (1 / pw)
    rx, ry = hx * k * 0.93 + gap, hy * k * 0.93 + gap
    if room:
        lim = 0.45
        rx = min(rx, c.x - room[0] - lim, room[1] - c.x - lim)
        ry = min(ry, c.y - room[2] - lim, room[3] - c.y - lim)
        if rx < hx + 0.4 or ry < hy + 0.4:
            raise ValueError(f"no room to walk round the subject: {rx - hx:.2f} and {ry - hy:.2f} m between it and the walls")
    eye = floor + float(A.get("eye", 1.6))
    span, first = float(A.get("degrees", 330)), float(A.get("start", 40))

    def at(az):
        x, y = math.sin(math.radians(az)), -math.cos(math.radians(az))
        r = (abs(x / rx) ** pw + abs(y / ry) ** pw) ** (-1 / pw)
        return Vector((c.x + x * r, c.y + y * r, eye))

    # even walking speed along the outline, not an even angle: table of arc lengths
    m = 1440
    pts = [at(first + span * i / m) for i in range(m + 1)]
    arc = [0.0]
    for a, b in zip(pts, pts[1:]):
        arc.append(arc[-1] + (b - a).length)
    # look at the middle of what stands on the floor, not at the top of a vent stack
    aim_z = floor + min((hi.z - floor) * 0.42, 1.05)
    path, j = [], 0
    for i in range(n):
        t = i / (n - 1)
        u = 0.3 * smooth(t) + 0.7 * t
        while j < m and arc[j + 1] < u * arc[-1]:
            j += 1
        w = (u * arc[-1] - arc[j]) / max(1e-9, arc[min(j + 1, m)] - arc[j]) if j < m else 0.0
        loc = pts[j].lerp(pts[min(j + 1, m)], w)
        # the aim leads a little to the side the walker is heading for
        path.append((loc, Vector((c.x + (loc.x - c.x) * 0.10, c.y + (loc.y - c.y) * 0.10, aim_z))))
    focus, lenses = [p[1] for p in path], [lens] * n
    note = f"{span:.0f} deg round in {arc[-1]:.1f} m, {arc[-1] / (n / s.render.fps):.1f} m/s"

data = bpy.data.cameras.new("cam-move")
cam = bpy.data.objects.new("cam-move", data)
s.collection.objects.link(cam)
cam.rotation_mode = "QUATERNION"
data.lens, data.sensor_width, data.clip_start, data.clip_end = lens, 36.0, 0.01, 1500.0
data.dof.use_dof, data.dof.aperture_blades = True, 7
data.dof.aperture_fstop = float(A.get("fstop", 8 if kind == "push" else 11))
prev = None
for i, ((loc, aim), f) in enumerate(zip(path, focus)):
    q = look(loc, aim)
    if prev and q.dot(prev) < 0:
        q.negate()
    prev = q
    cam.location, cam.rotation_quaternion, data.dof.focus_distance = loc, q, max(0.05, (f - loc).length)
    cam.keyframe_insert("location", frame=i + 1)
    cam.keyframe_insert("rotation_quaternion", frame=i + 1)
    data.dof.keyframe_insert("focus_distance", frame=i + 1)
    if lens_end != lens:
        data.lens = lenses[i]
        data.keyframe_insert("lens", frame=i + 1)
s.frame_start, s.frame_end = 1, n
s.camera = cam
s.render.use_motion_blur, s.render.motion_blur_shutter = True, 0.5
s.frame_set(1)
ctx.check("move", "pass", f"move: {kind} {n} frames at {s.render.fps} fps, {note}")  # noqa: F821
