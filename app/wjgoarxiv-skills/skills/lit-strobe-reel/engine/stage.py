# Camera paths and look worlds for the Blender shots, in plain Python (no bpy) so they can be checked without Blender.
# hw.py runs this file before the shots; a shot calls path() for its camera and world() for its sky and haze.
import math

def _ease(u):
    u = max(0.0, min(1.0, u)); return u*u*(3-2*u)

LENS = (40.0, 85.0)   # wider reads as distortion, longer flattens the set; a film lens sits between
HOLD = .12            # the first and last 12% of a move stand still, so a cut lands on a settled frame
PACE = .3             # a move covers at most 30% of its radius in one beat (24 frames)

def _move(kind, e, centre, radius, height, turn, start):
    """the full move at eased progress e: (location, target, lens factor)"""
    cx, cy, cz = centre
    if kind == "orbit":
        a = start + turn*e; return ((cx+radius*math.sin(a), cy-radius*math.cos(a), cz+height), (cx, cy, cz), 1.0)
    if kind == "push":
        d = radius*(1-.45*e); return ((cx+d*math.sin(start), cy-d*math.cos(start), cz+height*(1-.3*e)), (cx, cy, cz), 1+.15*e)
    if kind == "crane":
        return ((cx+radius*math.sin(start), cy-radius*math.cos(start), cz+height*(.2+1.8*e)), (cx, cy, cz+height*.3*e), 1.0)
    if kind == "fly":
        y = -radius + 2*radius*e; return ((cx+.15*radius*math.sin(e*3.1), cy+y, cz+height+.25*math.sin(e*6.2)), (cx, cy+y+radius*.6, cz+height*.7), 1.0)
    raise ValueError("path kind must be orbit, push, crane or fly, not %r" % kind)

def _share(kind, n, k):
    """how much of the full move fits the pace over n frames"""
    pts = [_move(kind, i/64, **k)[0] for i in range(65)]; full = sum(math.dist(pts[i], pts[i+1]) for i in range(64))
    budget = PACE*k["radius"]*max(1, n-1)/24
    return 1.0 if full <= budget else budget/full

def path(kind, f, n, centre=(0,0,0), radius=8.0, height=2.0, lens=50.0, turn=0.6, start=0.0, hold=HOLD):
    """Camera at frame f of n along one move: (location, target, lens). kind: orbit, push, crane, fly.
    The lens is kept between 40 and 85 mm, the ends hold still, and a long move is cut to the part that fits the pace."""
    k = dict(centre=centre, radius=radius, height=height, turn=turn, start=start)
    u = max(0.0, min(1.0, (f/max(1, n-1) - hold)/(1 - 2*hold)))
    loc, tgt, z = _move(kind, _share(kind, n, k)*_ease(u), **k)
    return (loc, tgt, min(max(lens, LENS[0]), LENS[1])*z)

# light rigs: each light comes from where a source in the scene could be. Rows: role, kind, azimuth from the camera side
# (degrees, the camera sits at -y), elevation, distance and size in units of the subject, colour (linear RGB or a
# palette key), power at a subject of size 1. The fill always sits well under the key.
RIGS = {
    "night-practical": [("key", "area", -60, 15, 1.4, (1, .62, .34), 520, .35),
                        ("fill", "area", 75, 5, 2.2, (.40, .55, 1), 60, 2.5),
                        ("rim", "area", 165, 40, 1.6, "accent", 300, .8)],
    "low-sun":         [("key", "sun", -115, 7, 0, (1, .74, .48), 6, .02),
                        ("fill", "area", 60, 55, 3.0, (.55, .68, 1), 140, 6),
                        ("rim", "area", 170, 12, 2.0, (1, .80, .60), 220, 1.5)],
    "overcast":        [("key", "area", -25, 70, 2.5, (.94, .97, 1), 700, 6),
                        ("fill", "area", 90, 10, 3.0, (.85, .90, 1), 120, 6),
                        ("rim", "area", 180, 30, 2.5, (1, 1, 1), 160, 3)],
    "neon-haze":       [("key", "area", 70, 20, 1.5, "accent", 380, .5),
                        ("fill", "area", -80, 0, 2.5, "flood", 70, 3),
                        ("rim", "area", 175, 35, 1.4, "phosphor", 420, .6)],
    "sodium-practical":[("key", "area", -50, 25, 1.3, (1, .58, .28), 480, .25),
                        ("fill", "area", 80, 5, 2.4, (.35, .50, .75), 25, 3),
                        ("rim", "area", 170, 35, 1.6, "phosphor", 180, .6)],
}

# what a look changes in the Blender plates: rigs swapped by name, a factor on worn(), the AgX grade
PLATE_LOOKS = {
    "nightglass": {"rig": {"night-practical": "sodium-practical", "neon-haze": "sodium-practical"}, "wear": 1.6, "view": "AgX - Medium High Contrast"},
}

def plate_look(look):
    p = PLATE_LOOKS.get(look or "poster", {})
    return {"rig": dict(p.get("rig", {})), "wear": p.get("wear", 1.0), "view": p.get("view", "AgX - High Contrast")}

def rig_lights(name, centre=(0, 0, 0), scale=1.0):
    """the lights of a rig around a subject of this size: dicts with role, kind, loc, target, colour, power, size"""
    if name not in RIGS: raise ValueError("rig must be one of %s, not %r" % (", ".join(RIGS), name))
    cx, cy, cz = centre; out = []
    for role, kind, az, el, dist, col, p, size in RIGS[name]:
        a, e = math.radians(az), math.radians(el); d = max(dist, 1.0)*scale
        loc = (cx + d*math.sin(a)*math.cos(e), cy - d*math.cos(a)*math.cos(e), cz + d*math.sin(e))
        out.append({"role": role, "kind": kind, "loc": loc, "target": centre, "colour": col,
                    "power": p if kind == "sun" else p*scale*scale, "size": size*scale, "az": az, "el": el})
    return out

def path_keys(kind, n, **k):
    """Every frame of a move, for keyframing: [(frame, location, target, lens)]."""
    return [(f,) + path(kind, f, n, **k) for f in range(n)]

# a look's world: background colour key in the palette, its strength, and the haze (volume density, palette key)
WORLDS = {
    "poster":     {"sky": "ink",   "strength": .35, "haze": 0.0,  "haze_colour": "paper"},
    "dawn":       {"sky": "accent","strength": 1.2, "haze": .012, "haze_colour": "accent"},
    "nightglass": {"sky": "ink",   "strength": .04, "haze": .018, "haze_colour": "flood"},
    "blueprint":  {"sky": "flood", "strength": .5,  "haze": .008, "haze_colour": "paper"},
    "acidscan":   {"sky": "ink",   "strength": .02, "haze": .02,  "haze_colour": "flood"},
}

def world(look):
    return dict(WORLDS.get(look or "poster", WORLDS["poster"]))
