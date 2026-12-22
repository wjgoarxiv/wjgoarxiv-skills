"""Solids for the pieces the router plans: pipe and tube runs, long-radius elbows, tees, mating flanges, reducers, pipe
supports, the skid frame, plinths and walls. Everything is millimetres; a piece is a Compound labelled with its id whose
solids carry a role (the material class) as label and the matching colour, like the parts the makers return.
"""
import math

from build123d import Axis, Color, Compound, Face, Location, Plane, Solid, Vector, Wire

from process import _kit as k

ROLE_OF_MATERIAL = {"CS": "paint-grey", "SS316": "stainless", "SS304": "stainless", "PVC-U": "plastic-grey", "PP": "plastic-grey", "HDPE": "paint-white"}


def role_of(material):
    return ROLE_OF_MATERIAL.get(material, "stainless")


def coloured(shape, role, label=None):
    """Every solid of `shape` labelled with its role and coloured; returns the list of solids."""
    out = []
    for s in shape.solids():
        s.label = role
        s.color = Color(*k.ROLES[role])
        out.append(s)
    return out


def piece(label, role_shapes):
    """A Compound labelled `label` from (role, shape) pairs."""
    kids = []
    for role, shape in role_shapes:
        kids += coloured(shape, role)
    return Compound(children=kids, label=label)


def vec(v):
    return Vector(*v)


def pipe_run(p0, p1, od, wall):
    d = vec(p1) - vec(p0)
    length = d.length
    return k.tube(od / 2, od / 2 - wall, length, tuple(p0), tuple(d.normalized()))


def elbow(corner, din, dout, R, od, wall):
    """90 degree bend of centre radius R: the pipe's annulus swept about the bend centre."""
    C, a, b = vec(corner), vec(din), vec(dout)
    p0 = C - a * R
    centre = p0 + b * R
    axis_dir = a.cross(b).normalized()
    plane = Plane(origin=tuple(p0), z_dir=tuple(a))
    outer = Wire.make_circle(od / 2, plane)
    inner = Wire.make_circle(od / 2 - wall, plane)
    face = Face(outer, [inner])
    return Solid.revolve(face, 90, Axis(origin=tuple(centre), direction=tuple(axis_dir)))


def tee(at, run, branch, c, od, wall, bod, bwall):
    """Run and branch fused into one clean solid. A branch as large as the run would give two cylinders of one radius, whose
    intersection curve is singular and does not survive a STEP round trip, so the branch (outside and bore) is 0.05 mm smaller
    than the run, which no pipe on it can tell."""
    A, r, b = vec(at), vec(run), vec(branch)
    rb_out = min(bod / 2, od / 2 - 0.05)
    rb_in = min(bod / 2 - bwall, od / 2 - wall - 0.05)
    outer = k.cyl(od / 2, 2 * c, tuple(A - r * c), tuple(r)).fuse(k.cyl(rb_out, c, tuple(A), tuple(b))).clean()
    inner = k.cyl(od / 2 - wall, 2 * c + 0.2, tuple(A - r * (c + 0.1)), tuple(r)).fuse(k.cyl(rb_in, c + 0.1, tuple(A), tuple(b))).clean()
    return (outer - inner).clean()


def mating_flange(face, direction, nps, cls, wall):
    f, _ = k.flange_solid(nps, cls, wall, tuple(face), tuple(direction))
    return f


def reducer(p0, p1, od0, od1, wall0, wall1):
    d = vec(p1) - vec(p0)
    L = d.length
    r0, r1 = od0 / 2, od1 / 2
    i0, i1 = r0 - wall0, r1 - wall1
    body = k.lathe([(i0, 0), (r0, 0), (r1, L), (i1, L)])
    return k.place(body, tuple(p0), tuple(d.normalized()))


def support(at_xy, zpipe, od, axis, post=None, light=False):
    """Pipe stanchion: base plate on the frame, a square post, a saddle under the pipe and a strap ring round it. A `post` that
    stands beside the pipe carries the saddle on an arm; its third value is the height it stands on. `light` is a slim stand for tube."""
    x, y = at_xy
    px, py = (post[0], post[1]) if post else (x, y)
    z0 = post[2] if post else 0.0
    foot, half = (50, 8) if light else (80, 25)
    top = zpipe - od / 2
    saddle_t = 8.0
    post_top = top - saddle_t
    parts = [("paint-dark", k.bx(px - foot, px + foot, py - foot, py + foot, z0, z0 + 12))]
    if post_top > z0 + 12:
        parts.append(("paint-dark", k.bx(px - half, px + half, py - half, py + half, z0 + 12, post_top)))
    if (px, py) != (x, y):
        # the arm starts on the post's face, not inside it: two solids sharing a face plane flicker black in a render
        lo, hi = [min(x, px) - half, min(y, py) - half], [max(x, px) + half, max(y, py) + half]
        i, (a, b) = (0, (px, x)) if abs(px - x) > abs(py - y) else (1, (py, y))
        if b > a:
            lo[i] = a + half
        else:
            hi[i] = a - half
        parts.append(("paint-dark", k.bx(lo[0], hi[0], lo[1], hi[1], post_top - (16.0 if light else 60.0), post_top)))
    ax = vec(axis)
    along = 30.0 if light else 70.0
    # saddle block under the pipe, long axis along the pipe
    saddle = k.bx(-along / 2, along / 2, -(od / 2 + 14), od / 2 + 14, 0, saddle_t)
    ang = math.degrees(math.atan2(ax.Y, ax.X))
    saddle = saddle.rotate(Axis.Z, ang).moved(Location((x, y, post_top)))
    parts.append(("paint-dark", saddle))
    strap = k.tube(od / 2 + 5, od / 2, 20.0, (x - ax.X * 10, y - ax.Y * 10, zpipe), tuple(ax))
    parts.append(("steel", strap))
    return parts


def bracket(at, shell, od, axis, R):
    """Pipe bracket on a tower of radius `R` about `axis`: a pad on the shell at `shell`, a box-section arm out to the upright pipe at
    `at` and a strap round it. The arm and the pad are cut to the shell."""
    v = vec(at) - vec(shell)
    ang = math.degrees(math.atan2(v.Y, v.X))
    reach = v.length - od / 2 - 5
    here = Location(tuple(vec(shell)))
    inside = k.cyl(R - 0.5, 400.0, (axis[0], axis[1], at[2] - 200.0))
    arm = (k.bx(-150, reach, -30, 30, -40, 40) - k.bx(30, reach - 8, -24, 24, -34, 34)).rotate(Axis.Z, ang).moved(here)
    pad = k.bx(-150, 150, -80, 80, -80, 80).rotate(Axis.Z, ang).moved(here) & k.cyl(R + 10.0, 400.0, (axis[0], axis[1], at[2] - 200.0))
    return [("paint-dark", k.union(arm, pad) - inside), ("steel", k.tube(od / 2 + 5, od / 2, 50.0, (at[0], at[1], at[2] - 25)))]


def coupling(at, direction, gap, od0, od1):
    """Flexible disc coupling between two shaft tips `gap` apart: a hub on each shaft (bored to it), their flanges, the disc pack
    between them and its bolts. `at` is the first tip, `direction` the way to the second."""
    A, d = vec(at), vec(direction)
    big = max(od0, od1)
    rf, tf, hub = 1.35 * big, 0.22 * big, min(45.0, 0.9 * big)
    parts = []
    for tip, way, od in ((A, d * -1, od0), (A + d * gap, d, od1)):
        parts.append(("steel", k.union(k.cyl(0.8 * od, hub, tuple(tip), tuple(way)), k.cyl(rf, tf, tuple(tip), tuple(way))) - k.cyl(od / 2, hub + 2, tuple(tip - way), tuple(way))))
    parts.append(("stainless", k.tube(rf * 0.95, od0 / 2, gap, tuple(A), tuple(d))))
    side = Vector(-d.Y, d.X, 0)
    for i in range(6):
        ang = 2 * math.pi * i / 6
        c = A + (side * math.cos(ang) + Vector(0, 0, 1) * math.sin(ang)) * (rf * 0.8) - d * (tf + 0.12 * big)
        parts.append(("steel", k.cyl(0.07 * big, 2 * tf + gap + 0.24 * big, tuple(c), tuple(d))))
    return parts


def trestle(b):
    """Steel trestle filling the box `b` under one foot of a lifted piece: two box-section columns on base plates, a rail half way up and
    a head beam as wide as the foot."""
    x0, y0, z0, x1, y1, z1 = b
    c, head, t = 120.0, 150.0, 8.0
    xm = (x0 + x1) / 2

    def post(y):
        return k.bx(xm - c / 2, xm + c / 2, y, y + c, z0 + 20, z1 - head) - k.bx(xm - c / 2 + t, xm + c / 2 - t, y + t, y + c - t, z0 + 20, z1 - head)

    return [("paint-dark", k.union(post(y0), post(y1 - c), k.bx(x0, x1, y0, y0 + c + 60, z0, z0 + 20), k.bx(x0, x1, y1 - c - 60, y1, z0, z0 + 20),
                                   k.bx(xm - 40, xm + 40, y0 + c, y1 - c, (z0 + z1) / 2, (z0 + z1) / 2 + 100), k.bx(x0, x1, y0, y1, z1 - head, z1)))]


def tie(b):
    """Box-section beam between two trestles, filling the box `b`; it runs along X."""
    x0, y0, z0, x1, y1, z1 = b
    return [("paint-dark", k.bx(x0, x1, y0, y1, z0, z1) - k.bx(x0 - 1, x1 + 1, y0 + 6, y1 - 6, z0 + 6, z1 - 6))]


DECK_T = 6.0  # mm, the skid's deck plate


def skid_frame(x0, y0, x1, y1, height=150.0):
    """Skid base frame: a perimeter of 100 x 150 box section and cross members at least every 1 m, topped by a 6 mm deck plate
    whose top face is z = 0 (the plane every part stands on). Returns (beams, deck), the beams ending where the deck begins."""
    t, w = 6.0, 100.0
    z0, z1 = -height, -DECK_T

    def beam(a0, a1, b0, b1):
        return k.bx(a0, a1, b0, b1, z0, z1) - k.bx(a0 + t, a1 - t, b0 + t, b1 - t, z0 + t, z1 - t)

    members = [beam(x0, x1, y0, y0 + w), beam(x0, x1, y1 - w, y1), beam(x0, x0 + w, y0, y1), beam(x1 - w, x1, y0, y1)]
    n = max(1, int(math.ceil((x1 - x0) / 1000.0)))
    for i in range(1, n):
        xc = x0 + (x1 - x0) * i / n
        members.append(k.bx(xc - 50, xc + 50, y0 + w, y1 - w, z0, z1))
    return k.union(*members), k.bx(x0, x1, y0, y1, -DECK_T, 0.0)
