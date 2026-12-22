"""Valves: gate, globe, ball, butterfly, check, needle, plug, diaphragm, three-way and angle valves, each with a hand
operator or a diaphragm, piston, motor or solenoid actuator (kind valve.<type>[.<actuator>]); pressure regulator and
back-pressure valve; safety valve. Bodies carry integral B16.5 flanges at the B16.10 face-to-face, so a and b sit
exactly face-to-face apart on the pipe axis. The actuator sits on +Z and its air or cable entry is the `actuator` port.
"""
import math

from build123d import Axis, Solid, Plane

from common import part
from . import _kit as k
from ._inline import IP, body_radius, end_bores, end_depth, end_ports, end_solids
from ._kit import X, Y, Z, Asm, bx, cbox, cone, cyl, handwheel, lathe, p, sphere, tube, union

QUARTER = ("ball", "butterfly", "plug", "threeway")
ACTS = ("diaphragm", "piston", "motor", "solenoid", "hand")


def hemisphere(r, at):
    return Solid.make_sphere(r, Plane(origin=at), angle1=0, angle2=90)


# ---------------------------------------------------------------- actuators

def linear_actuator(asm, kind, u, z0):
    """Linear actuator on a bonnet whose top is at z0; returns the `actuator` port."""
    if kind == "diaphragm":
        r = 1.9 * u
        yh = 1.9 * u
        for sx in (-1, 1):
            asm.add("paint-dark", bx(sx * 0.7 * u - 0.1 * u, sx * 0.7 * u + 0.1 * u, -0.28 * u, 0.28 * u, z0, z0 + yh))
        asm.add("paint-dark", cyl(0.2 * u, yh, (0, 0, z0)))
        z1 = z0 + yh
        asm.add("paint-yellow", cyl(r, 0.45 * r, (0, 0, z1)), cyl(r * 1.08, 0.08 * r, (0, 0, z1 + 0.45 * r)))
        asm.add("paint-yellow", cyl(r, 0.14 * r, (0, 0, z1 + 0.53 * r)), hemisphere(r, (0, 0, z1 + 0.67 * r)))
        for a in range(10):
            ang = 2 * math.pi * a / 10
            asm.add("steel", cyl(0.07 * u, 0.2 * u, (r * 1.04 * math.cos(ang), r * 1.04 * math.sin(ang), z1 + 0.35 * r), Z))
        top = z1 + 0.67 * r + r
        asm.add("brass", cyl(0.17 * u, 0.4 * u, (0, 0, top - 0.02 * u)))
        asm.add("paint-white", cbox(0, 1.0 * r, z1 - 0.1 * u, 0.8 * u, 0.9 * u, 1.3 * u))
        return p((0, 0, top + 0.38 * u), Z)
    if kind == "piston":
        r = 1.15 * u
        h = 3.0 * u
        for sx in (-1, 1):
            asm.add("paint-dark", bx(sx * 0.7 * u - 0.1 * u, sx * 0.7 * u + 0.1 * u, -0.28 * u, 0.28 * u, z0, z0 + 1.1 * u))
        z1 = z0 + 1.1 * u
        asm.add("paint-yellow", tube(r, r - 0.08 * u, h, (0, 0, z1)), cyl(r * 1.12, 0.3 * u, (0, 0, z1 - 0.1 * u)), cyl(r * 1.12, 0.3 * u, (0, 0, z1 + h - 0.2 * u)))
        for a in range(4):
            ang = math.pi / 2 * a + math.pi / 4
            asm.add("steel", cyl(0.07 * u, h + 0.3 * u, (r * 1.02 * math.cos(ang), r * 1.02 * math.sin(ang), z1 - 0.15 * u)))
        asm.add("steel", cyl(0.14 * u, 1.1 * u, (0, 0, z0)))
        asm.add("brass", cyl(0.15 * u, 0.5 * u, (0, 0, z1 + h + 0.1 * u)))
        return p((0, 0, z1 + h + 0.6 * u), Z)
    if kind == "motor":
        asm.add("paint-dark", cyl(0.7 * u, 0.5 * u, (0, 0, z0)))
        asm.add("paint-teal", cyl(1.45 * u, 1.9 * u, (0, 0, z0 + 0.5 * u)), cyl(1.55 * u, 0.2 * u, (0, 0, z0 + 2.15 * u)))
        zt = z0 + 2.4 * u
        asm.add("paint-teal", cyl(0.85 * u, 2.5 * u, (0, 0.9 * u, z0 + 1.4 * u), Y), cyl(0.7 * u, 0.7 * u, (0, 3.4 * u, z0 + 1.4 * u), Y))
        asm.add("paint-teal", cbox(0, 1.6 * u, z0 + 2.15 * u, 1.0 * u, 1.0 * u, 0.7 * u))
        asm.add("paint-red", handwheel(1.0 * u, zt + 0.2 * u, 3))
        asm.add("steel", cyl(0.12 * u, 0.6 * u, (0, 0, zt - 0.2 * u)))
        return p((0, 1.6 * u, z0 + 2.85 * u), Z)
    if kind == "solenoid":
        asm.add("steel", cyl(0.4 * u, 0.6 * u, (0, 0, z0)))
        asm.add("paint-dark", cyl(0.95 * u, 1.5 * u, (0, 0, z0 + 0.6 * u)))
        asm.add("steel", cyl(0.95 * u, 0.12 * u, (0, 0, z0 + 2.1 * u)))
        asm.add("paint-white", cbox(0.55 * u, 0, z0 + 2.2 * u, 0.9 * u, 0.7 * u, 0.7 * u))
        return p((0.55 * u, 0, z0 + 2.9 * u), Z)
    raise ValueError(kind)


def rotary_actuator(asm, kind, u, z0):
    """Quarter-turn actuator centred over the stem; returns the `actuator` port."""
    asm.add("paint-dark", cbox(0, 0, z0, 1.4 * u, 1.4 * u, 0.6 * u))
    zc = z0 + 0.6 * u + 0.95 * u
    if kind in ("diaphragm", "piston"):
        r = 0.95 * u
        L = 3.4 * u
        colour = "paint-yellow" if kind == "piston" else "paint-orange"
        asm.add(colour, cyl(r, L, (0, -L / 2, zc), Y), cyl(r * 1.1, 0.25 * u, (0, -L / 2 - 0.1 * u, zc), Y), cyl(r * 1.1, 0.25 * u, (0, L / 2 - 0.15 * u, zc), Y))
        asm.add("paint-dark", cbox(0, 0, z0 + 0.6 * u, 1.3 * u, 1.3 * u, 0.4 * u))
        if kind == "diaphragm":
            asm.add(colour, cyl(0.7 * u, 1.6 * u, (0, L / 2, zc), Y), cyl(0.7 * u, 1.6 * u, (0, -L / 2 - 1.6 * u, zc), Y))
        for a in range(4):
            ang = math.pi / 2 * a + math.pi / 4
            asm.add("steel", cyl(0.06 * u, L, (r * 0.95 * math.cos(ang), -L / 2, zc + r * 0.95 * math.sin(ang)), Y))
        asm.add("brass", cyl(0.14 * u, 0.4 * u, (0, 0.6 * u, zc + r - 0.05 * u)))
        return p((0, 0.6 * u, zc + r + 0.35 * u), Z)
    if kind == "motor":
        asm.add("paint-teal", cyl(1.2 * u, 2.35 * u, (0, 0, zc - 0.95 * u)), cyl(1.3 * u, 0.2 * u, (0, 0, zc + 1.2 * u)))
        asm.add("paint-teal", cyl(0.75 * u, 2.2 * u, (0, 0.9 * u, zc + 0.2 * u), Y), cbox(0, 1.8 * u, zc + 0.9 * u, 0.9 * u, 0.9 * u, 0.6 * u))
        asm.add("paint-red", handwheel(0.8 * u, zc + 1.6 * u, 3))
        asm.add("steel", cyl(0.1 * u, 0.5 * u, (0, 0, zc + 1.2 * u)))
        return p((0, 1.8 * u, zc + 1.5 * u), Z)
    if kind == "solenoid":
        r = 0.7 * u
        L = 2.8 * u
        asm.add("paint-yellow", cyl(r, L, (0, -L / 2, zc), Y), cyl(r * 1.1, 0.2 * u, (0, -L / 2 - 0.1 * u, zc), Y), cyl(r * 1.1, 0.2 * u, (0, L / 2 - 0.1 * u, zc), Y))
        asm.add("paint-dark", cbox(0, 0, z0 + 0.6 * u, 1.0 * u, 1.0 * u, 0.4 * u))
        asm.add("paint-dark", cyl(0.55 * u, 1.0 * u, (0.0, 0, zc + r), Z))
        asm.add("paint-white", cbox(0.4 * u, 0, zc + r + 0.8 * u, 0.7 * u, 0.6 * u, 0.5 * u))
        return p((0.4 * u, 0, zc + r + 1.3 * u), Z)
    raise ValueError(kind)


def bonnet_neck(asm, u, zt):
    """The neck an actuator stands on where the hand-operated valve has its yoke; returns the height of its top flange."""
    asm.add("paint-blue", cyl(0.5 * u, 1.0 * u, (0, 0, zt)), cyl(0.95 * u, 0.2 * u, (0, 0, zt + 0.8 * u)))
    return zt + 1.0 * u


def operator(asm, vtype, act, u, z0, hand):
    """Hand operator or actuator on a valve whose bonnet top is at z0. `hand` is the closure that draws the hand operator.
    Returns the actuator port or None."""
    if act in (None, "hand"):
        hand()
        return None
    if vtype in QUARTER:
        return rotary_actuator(asm, act, u, z0)
    return linear_actuator(asm, act, u, z0)


# ---------------------------------------------------------------- bodies

def valve_ends(asm, ip, rb, bore_depth=None):
    """Integral flanges of body radius rb at both ends (or tube nuts)."""
    for s in end_solids(ip, weld_od=2 * rb, neck=ip.y_flange + 6 if ip.flanged else None):
        asm.add("paint-blue" if ip.flanged else "brass", s)
    end_ports(asm, ip)


def barrel(ip, rb, y):
    L = 2 * (ip.half - y)
    return cyl(rb, L + 1.0, (-(ip.half - y) - 0.5, 0, 0), X)


def body_with_bores(ip, body):
    for c in end_bores(ip, ip.half * 0.55):
        body = body - c
    return body


def gate(ip, asm, act):
    u, rb = ip.u, body_radius(ip, 0.72)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    hb = rb + 0.5 * u
    body = union(barrel(ip, rb, y), cyl(0.6 * u, hb, (0, 0, 0)), cyl(0.95 * u, 0.2 * u, (0, 0, hb)))
    asm.add("paint-blue", body_with_bores(ip, body))
    valve_ends(asm, ip, rb)
    z1 = hb + 0.2 * u
    yh = 1.5 * u
    for sx in (-1, 1):
        asm.add("paint-blue", bx(sx * 0.58 * u - 0.1 * u, sx * 0.58 * u + 0.1 * u, -0.3 * u, 0.3 * u, z1, z1 + yh))
    asm.add("paint-blue", bx(-0.78 * u, 0.78 * u, -0.3 * u, 0.3 * u, z1 + yh, z1 + yh + 0.25 * u))
    zt = z1 + yh + 0.25 * u

    def hand():
        asm.add("steel", cyl(0.1 * u, zt - z1 + 1.8 * u, (0, 0, z1 - 0.2 * u)), cyl(0.2 * u, 0.4 * u, (0, 0, zt)))
        asm.add("paint-red", handwheel(1.5 * u, zt + 1.0 * u, 4))
    return operator(asm, "gate", act, u, zt, hand)


def globe(ip, asm, act, vtype="globe"):
    u, rb = ip.u, body_radius(ip, 0.62)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    rs = max(rb * 1.25, 0.26 * ip.ftf)
    hb = rs * 0.8 + 0.2 * u
    if vtype == "needle":
        rs = rb * 1.15
        hb = rs * 0.7
    body = union(barrel(ip, rb, y), sphere(rs), cyl(0.58 * u, rs + 0.4 * u, (0, 0, rs * 0.3)), cyl(0.9 * u, 0.22 * u, (0, 0, rs + 0.2 * u)))
    asm.add("paint-blue", body_with_bores(ip, body))
    valve_ends(asm, ip, rb)
    zt = rs + 0.42 * u
    if vtype == "diaphragm":
        asm.add("paint-blue", cyl(1.15 * u, 0.3 * u, (0, 0, rs - 0.05 * u)))
        asm.add("steel", *[cyl(0.06 * u, 0.5 * u, (1.05 * u * math.cos(a), 1.05 * u * math.sin(a), rs + 0.1 * u)) for a in [2 * math.pi * i / 8 for i in range(8)]])
        zt = rs + 0.3 * u

    def hand():
        if vtype == "needle":
            asm.add("steel", cyl(0.12 * u, 1.3 * u, (0, 0, zt - 0.1 * u)))
            asm.add("paint-red", cyl(0.9 * u, 0.55 * u, (0, 0, zt + 1.0 * u)), cyl(0.55 * u, 0.15 * u, (0, 0, zt + 1.55 * u)))
        else:
            asm.add("paint-blue", cyl(0.5 * u, 1.0 * u, (0, 0, zt)))
            asm.add("steel", cyl(0.1 * u, 2.2 * u, (0, 0, zt + 0.3 * u)), cyl(0.2 * u, 0.4 * u, (0, 0, zt + 1.0 * u)))
            asm.add("paint-red", handwheel(1.35 * u, zt + 1.8 * u, 4))
    if vtype == "globe" and act not in (None, "hand"):
        return operator(asm, vtype, act, u, bonnet_neck(asm, u, zt), hand)
    return operator(asm, vtype, act, u, zt, hand)


def ball(ip, asm, act, vtype="ball"):
    u, rb = ip.u, body_radius(ip, 0.82)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    L = ip.ftf - 2 * y
    body = cyl(rb, L + 1, (-L / 2 - 0.5, 0, 0), X)
    body = union(body, cyl(rb * 1.1, 0.16 * ip.ftf, (L / 2 - 0.16 * ip.ftf + 0.5, 0, 0), X))
    neck_r = 0.3 * u
    hn = rb + 0.55 * u
    body = union(body, cyl(neck_r * 1.3, hn, (0, 0, 0)), cyl(0.5 * u, 0.24 * u, (0, 0, hn - 0.1 * u)))
    if vtype == "plug":
        body = union(body, cone(rb * 1.0, 0.62 * u, 0.8 * u, (0, 0, rb * 0.9)))
        hn = rb * 0.9 + 0.8 * u
    asm.add("paint-blue", body_with_bores(ip, body))
    valve_ends(asm, ip, rb)
    zt = hn + 0.14 * u
    asm.add("steel", cyl(0.14 * u, 0.55 * u, (0, 0, hn - 0.1 * u)))

    def hand():
        if vtype == "plug":
            asm.add("steel", cbox(0, 0, zt, 0.36 * u, 0.36 * u, 0.5 * u))
            bar = bx(-1.3 * u, 1.3 * u, -0.1 * u, 0.1 * u, zt + 0.5 * u, zt + 0.7 * u)
            asm.add("paint-red", bar.rotate(Axis.Z, 90))
        else:
            bar = bx(-0.4 * u, 2.8 * u, -0.2 * u, 0.2 * u, zt + 0.2 * u, zt + 0.35 * u)
            asm.add("paint-red", bar, cyl(0.35 * u, 0.3 * u, (0, 0, zt + 0.1 * u)))
            asm.add("rubber", cyl(0.27 * u, 1.26 * u, (1.6 * u, 0, zt + 0.275 * u), X))
    return operator(asm, vtype, act, u, zt, hand)


def butterfly(ip, asm, act):
    u = ip.u
    rw = ip.fl["rfd"] / 2 if ip.flanged else ip.od * 0.8
    rw = max(rw, ip.bore / 2 + 8)
    hn = rw + 0.6 * u
    nr = min(0.38 * u, 0.4 * ip.ftf)
    body = union(cyl(rw, ip.ftf, (-ip.half, 0, 0), X), cyl(nr, hn, (0, 0, 0)), cbox(0, 0, hn - 0.1 * u, min(1.0 * u, 0.9 * ip.ftf), 1.0 * u, 0.22 * u))
    body = body - cyl(ip.bore / 2, ip.ftf + 2, (-ip.half - 1, 0, 0), X)
    asm.add("paint-blue" if ip.flanged else "brass", body)
    asm.add("stainless", cyl(0.07 * u, 2 * (ip.bore / 2) + 2, (0, 0, -ip.bore / 2 - 1)))
    end_ports(asm, ip)
    zt = hn + 0.12 * u
    asm.add("steel", cyl(0.12 * u, 0.5 * u, (0, 0, hn)))

    def hand():
        asm.add("paint-dark", cyl(0.6 * u, 0.12 * u, (0, 0, zt - 0.04 * u)))
        asm.add("paint-red", bx(0.0, 3.2 * u, -0.17 * u, 0.17 * u, zt + 0.28 * u, zt + 0.42 * u), cyl(0.3 * u, 0.4 * u, (0, 0, zt + 0.1 * u)))
        asm.add("rubber", cyl(0.25 * u, 1.1 * u, (2.0 * u, 0, zt + 0.35 * u), X))
    return operator(asm, "butterfly", act, u, zt, hand)


def check(ip, asm, act):
    u, rb = ip.u, body_radius(ip, 0.7)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    rh = rb * 1.28
    body = union(barrel(ip, rb, y), cyl(rh, rb + 0.55 * u, (0.04 * ip.ftf, 0, 0)), cyl(rh * 1.2, 0.2 * u, (0.04 * ip.ftf, 0, rb + 0.5 * u)))
    asm.add("paint-blue", body_with_bores(ip, body))
    valve_ends(asm, ip, rb)
    for a in range(8):
        ang = 2 * math.pi * a / 8
        asm.add("steel", cyl(0.07 * u, 0.3 * u, (0.04 * ip.ftf + rh * 1.1 * math.cos(ang), rh * 1.1 * math.sin(ang), rb + 0.65 * u), Z))
    asm.add("steel", cyl(0.2 * u, 0.3 * u, (0.04 * ip.ftf, 0, rb + 0.7 * u)))
    return None


def _threeway_branch(ip, asm, rb):
    """Third end connection c on -Z, built the way the a and b ends are, then turned down."""
    for s in end_solids(ip, weld_od=2 * rb, neck=ip.y_flange + 6 if ip.flanged else None, sign=(1,)):
        asm.add("paint-blue" if ip.flanged else "brass", s.rotate(Axis.Y, 90))
    asm.port("c", p((0, 0, -ip.half), (0, 0, -1), ip.od))


def three_way(ip, asm, act):
    u, rb = ip.u, body_radius(ip, 0.82)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    leg = ip.half - y
    body = union(barrel(ip, rb, y), cyl(rb, leg + 1, (0, 0, -leg - 0.5), Z), sphere(rb * 1.12),
                 cyl(0.3 * u * 1.3, rb + 0.55 * u, (0, 0, 0)), cyl(0.5 * u, 0.24 * u, (0, 0, rb + 0.45 * u)))
    for c in end_bores(ip, ip.half * 0.55):
        body = body - c
    body = body - cyl(ip.bore / 2, ip.half * 0.55, (0, 0, -ip.half - 0.01), Z)
    asm.add("paint-blue", body)
    valve_ends(asm, ip, rb)
    _threeway_branch(ip, asm, rb)
    hn = rb + 0.55 * u
    asm.add("steel", cyl(0.14 * u, 0.55 * u, (0, 0, hn - 0.1 * u)))
    zt = hn + 0.14 * u

    def hand():
        bar = bx(-0.4 * u, 2.8 * u, -0.2 * u, 0.2 * u, zt + 0.2 * u, zt + 0.35 * u)
        asm.add("paint-red", bar, cyl(0.35 * u, 0.3 * u, (0, 0, zt + 0.1 * u)))
        asm.add("rubber", cyl(0.27 * u, 1.26 * u, (1.6 * u, 0, zt + 0.275 * u), X))
    return operator(asm, "threeway", act, u, zt, hand)


def angle(ip, asm, act):
    """Inlet on -Z, outlet on +X, bonnet up: the body's two axes cross at the origin."""
    u, rb = ip.u, body_radius(ip, 0.62)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    leg = ip.half - y
    rs = max(rb * 1.25, 0.26 * ip.ftf)
    body = union(cyl(rb, leg + 1, (0, 0, -leg - 0.5), Z), cyl(rb, leg + 1, (-0.5, 0, 0), X), sphere(rs),
                 cyl(0.58 * u, rs + 0.4 * u, (0, 0, rs * 0.3)), cyl(0.9 * u, 0.22 * u, (0, 0, rs + 0.2 * u)))
    asm.add("paint-blue", body - cyl(ip.bore / 2, ip.half * 0.55, (0, 0, -ip.half - 0.01), Z) - cyl(ip.bore / 2, ip.half * 0.55, (ip.half + 0.01, 0, 0), (-1, 0, 0)))
    for sg, d, at in ((1, (1, 0, 0), (ip.half, 0, 0)), (1, (0, 0, -1), (0, 0, -ip.half))):
        if ip.flanged:
            f, _ = k.flange_solid(ip.fl["nps"], ip.cls, ip.wall, at, d, weld_od=2 * rb, neck=ip.y_flange + 6)
            asm.add("paint-blue", f)
        else:
            nl = ip.ftf * 0.2
            asm.add("brass", cyl(ip.od * 0.78, nl, at, tuple(-v for v in d)) - cyl(ip.bore / 2, nl + 1, tuple(a - 0.5 * v for a, v in zip(at, d)), tuple(-v for v in d)))
    asm.port("inlet", p((0, 0, -ip.half), (0, 0, -1), ip.od))
    asm.port("outlet", p((ip.half, 0, 0), (1, 0, 0), ip.od))
    zt = rs + 0.42 * u

    def hand():
        asm.add("paint-blue", cyl(0.5 * u, 1.0 * u, (0, 0, zt)))
        asm.add("steel", cyl(0.1 * u, 2.2 * u, (0, 0, zt + 0.3 * u)), cyl(0.2 * u, 0.4 * u, (0, 0, zt + 1.0 * u)))
        asm.add("paint-red", handwheel(1.35 * u, zt + 1.8 * u, 4))
    return operator(asm, "globe", act, u, zt if act in (None, "hand") else bonnet_neck(asm, u, zt), hand)


def regulator(ip, asm, act, back=False):
    u, rb = ip.u, body_radius(ip, 0.62)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    rs = max(rb * 1.25, 0.26 * ip.ftf)
    body = union(barrel(ip, rb, y), sphere(rs), cyl(0.7 * u, rs + 0.5 * u, (0, 0, rs * 0.3)))
    asm.add("paint-blue", body_with_bores(ip, body))
    valve_ends(asm, ip, rb)
    z0 = rs + 0.3 * u
    r = 1.45 * u
    colour = "paint-orange" if back else "paint-yellow"
    prof = [(0, 0), (r * 1.06, 0), (r * 1.06, 0.14 * r), (r, 0.14 * r), (r, 0.5 * r), (0.8 * r, 0.9 * r), (0.45 * r, 1.12 * r), (0.3 * r, 1.14 * r), (0, 1.14 * r)]
    asm.add(colour, k.place(lathe(prof), (0, 0, z0), Z))
    asm.add("steel", *[cyl(0.06 * u, 0.3 * u, (r * 1.03 * math.cos(a), r * 1.03 * math.sin(a), z0 + 0.14 * r - 0.05 * u)) for a in [2 * math.pi * i / 10 for i in range(10)]])
    zk = z0 + 1.14 * r
    asm.add("steel", cyl(0.35 * u, 0.7 * u, (0, 0, zk - 0.05 * u)), cyl(0.12 * u, 0.4 * u, (0, 0, zk + 0.55 * u)))
    asm.add("paint-dark", cyl(0.6 * u, 0.5 * u, (0, 0, zk + 0.7 * u)))
    if back:
        asm.add("steel", cyl(0.2 * u, 0.9 * u, (0, 0, -rs - 0.5 * u)), cyl(0.5 * u, 0.15 * u, (0, 0, -rs - 0.5 * u)))
    return None


def safety(ip, asm, act):
    """Inlet flange on -Z at z = -ftf/2 (flow enters from below), outlet flange on +X at x = ftf/2, spring bonnet up."""
    u, rb = ip.u, body_radius(ip, 0.7)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    leg = ip.half - y
    rs = rb * 1.35
    prof = [(0, -leg), (rb, -leg), (rb, -rs * 0.2), (rs, 0), (rs, rs * 0.8), (0.72 * u, rs * 0.95), (0.72 * u, rs + 1.0 * u), (0, rs + 1.0 * u)]
    body = union(lathe(prof), cyl(rb, leg + 1, (-0.5, 0, 0), X))
    asm.add("paint-blue", body - cyl(ip.bore / 2, ip.half * 0.55, (0, 0, -ip.half - 0.01), Z) - cyl(ip.bore / 2, ip.half * 0.55, (ip.half + 0.01, 0, 0), (-1, 0, 0)))
    for d, at in (((1, 0, 0), (ip.half, 0, 0)), ((0, 0, -1), (0, 0, -ip.half))):
        if ip.flanged:
            f, _ = k.flange_solid(ip.fl["nps"], ip.cls, ip.wall, at, d, weld_od=2 * rb, neck=ip.y_flange + 6)
            asm.add("paint-blue", f)
        else:
            nl = ip.ftf * 0.2
            asm.add("brass", cyl(ip.od * 0.78, nl, at, tuple(-v for v in d)) - cyl(ip.bore / 2, nl + 1, tuple(a - 0.5 * v for a, v in zip(at, d)), tuple(-v for v in d)))
    zb = rs + 1.0 * u
    asm.add("paint-red", cyl(0.95 * u, 0.28 * u, (0, 0, rs + 0.8 * u)), cyl(0.7 * u, 2.2 * u, (0, 0, zb)), cyl(0.82 * u, 0.2 * u, (0, 0, zb + 2.2 * u)))
    asm.add("paint-red", cone(0.7 * u, 0.4 * u, 0.5 * u, (0, 0, zb + 2.4 * u)))
    asm.add("steel", cyl(0.14 * u, 0.4 * u, (0, 0, zb + 2.9 * u)))
    asm.port("inlet", p((0, 0, -ip.half), (0, 0, -1), ip.od))
    asm.port("outlet", p((ip.half, 0, 0), (1, 0, 0), ip.od))
    return None


# ---------------------------------------------------------------- registration

BUILD = {"gate": gate, "globe": globe, "check": check, "butterfly": butterfly, "threeway": three_way, "angle": angle,
         "ball": lambda ip, a, c: ball(ip, a, c, "ball"), "plug": lambda ip, a, c: ball(ip, a, c, "plug"),
         "needle": lambda ip, a, c: globe(ip, a, c, "needle"), "diaphragm": lambda ip, a, c: globe(ip, a, c, "diaphragm")}


def make_valve(item):
    kind = item["kind"]
    parts = kind.split(".")
    typ = parts[1]
    act = parts[2] if len(parts) > 2 else None
    ip = IP(item)
    asm = Asm()
    if typ == "regulator":
        regulator(ip, asm, None, False)
    elif typ == "backpressure":
        regulator(ip, asm, None, True)
    elif typ == "safety":
        safety(ip, asm, None)
    else:
        if typ not in BUILD:
            raise ValueError(f"valve: unknown type {typ!r}")
        if typ == "check" and act not in (None, "hand"):
            raise ValueError("a check valve has no actuator")
        port = BUILD[typ](ip, asm, act)
        if port is not None:
            asm.port("actuator", port)
    return asm.build(item.get("tag") or kind, nps=ip.nps, face_to_face_mm=ip.ftf, kind=kind)


for _t in ("gate", "globe", "ball", "butterfly", "check", "needle", "plug", "diaphragm", "threeway", "angle"):
    part(f"valve.{_t}", f"valve.{_t}.")(make_valve)
part("valve.regulator", "valve.backpressure", "valve.safety")(make_valve)
