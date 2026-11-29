# Camera paths and look worlds for the Blender shots, in plain Python (no bpy) so they can be checked without Blender.
# hw.py runs this file before the shots; a shot calls path() for its camera and world() for its sky and haze.
import math

def _ease(u):
    u = max(0.0, min(1.0, u)); return u*u*(3-2*u)

def path(kind, f, n, centre=(0,0,0), radius=8.0, height=2.0, lens=35.0, turn=0.6, start=0.0):
    """Camera at frame f of n along one move: (location, target, lens). kind: orbit, push, crane, fly."""
    u = f/max(1, n-1); e = _ease(u); cx, cy, cz = centre
    if kind == "orbit":
        a = start + turn*e; return ((cx+radius*math.sin(a), cy-radius*math.cos(a), cz+height), (cx, cy, cz), lens)
    if kind == "push":
        d = radius*(1-.45*e); return ((cx+d*math.sin(start), cy-d*math.cos(start), cz+height*(1-.3*e)), (cx, cy, cz), lens*(1+.15*e))
    if kind == "crane":
        return ((cx+radius*math.sin(start), cy-radius*math.cos(start), cz+height*(.2+1.8*e)), (cx, cy, cz+height*.3*e), lens)
    if kind == "fly":
        y = -radius + 2*radius*e; return ((cx+.15*radius*math.sin(u*3.1), cy+y, cz+height+.25*math.sin(u*6.2)), (cx, cy+y+radius*.6, cz+height*.7), lens)
    raise ValueError("path kind must be orbit, push, crane or fly, not %r" % kind)

def path_keys(kind, n, **k):
    """Every frame of a move, for keyframing: [(frame, location, target, lens)]."""
    return [(f,) + path(kind, f, n, **k) for f in range(n)]

# a look's world: background colour key in the palette, its strength, and the haze (volume density, palette key)
WORLDS = {
    "poster":     {"sky": "ink",   "strength": .35, "haze": 0.0,  "haze_colour": "paper"},
    "dawn":       {"sky": "accent","strength": 1.2, "haze": .012, "haze_colour": "accent"},
    "nightglass": {"sky": "ink",   "strength": .05, "haze": .035, "haze_colour": "phosphor"},
    "blueprint":  {"sky": "flood", "strength": .5,  "haze": .008, "haze_colour": "paper"},
    "acidscan":   {"sky": "ink",   "strength": .02, "haze": .02,  "haze_colour": "flood"},
}

def world(look):
    return dict(WORLDS.get(look or "poster", WORLDS["poster"]))
