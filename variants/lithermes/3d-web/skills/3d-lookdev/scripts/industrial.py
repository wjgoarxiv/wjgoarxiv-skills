"""Industrial and lab material recipes for Blender (Cycles), as a module.

A job imports it (the launcher puts this folder on sys.path):

    import industrial
    mat = industrial.make("stainless-pickled", axis=2, weld=True)    # cached by recipe and options
    obj.data.materials.append(mat)
    recipe, opts = industrial.pick("stainless", element="pp", kind=None)   # manifest material word -> recipe

Every recipe builds a Principled node tree from procedural textures only (no image files), so it needs nothing fetched
and never repeats a tile. What they share, and why:

- Edges are rounded by a Bevel node (radius 0.4-1.5 mm): CAD solids have knife edges that no real part has, and the
  rounded normal is what catches the edge highlight.
- Roughness is never one number: it is driven by a texture at low contrast (materials.md, "Values").
- Patterns follow the part: `axis` (0, 1, 2) is the local axis of the part's long direction, and brushing, extrusion
  streaks, seams and weld bands all run along it.
- Wear follows a cause: paint is worn on edges (the bevel mask), dust sits on up-facing surfaces, grime collects low.

Recipes: stainless-brushed, stainless-pickled (both with an optional weld heat tint that reads the object's custom
property `weld_w`, the band width as a fraction of the part's length), steel-painted (edge wear), galvanised,
aluminium-clad (ring and lap seams, pop rivets), hdpe (liquid level seen through the wall), pvc, glass (borosilicate,
optional liquid level), ptfe, rubber (braided hose), brass, plate-steel (name plates), engraving-black, band-paint, and
floor-epoxy / wall-paint for the room. Colours are linear RGB.
"""
import math

import bpy

_CACHE = {}


class Mat:
    """A material under construction: nodes, links and small helpers that hide Blender's socket indexing."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.nt = self.m.node_tree
        self.nt.nodes.clear()
        self.out = self.nt.nodes.new("ShaderNodeOutputMaterial")
        self.out.location = (1400, 0)
        self._x = 0

    def node(self, kind, **props):
        n = self.nt.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        self._x += 200
        n.location = (self._x % 1200, (len(self.nt.nodes) % 7) * -260)
        return n

    def put(self, sock, v):
        """Sets a socket to a constant or links a node output (or a node's first output) into it."""
        if isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.nt.links.new(v.outputs[0], sock)
        elif isinstance(v, (tuple, list)):
            sock.default_value = tuple(v) + ((1.0,) if len(v) == 3 and len(sock.default_value) == 4 else ())
        else:
            sock.default_value = v
        return sock

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.put(n.inputs[i], v)
        return n.outputs[0]

    def vmath(self, op, a, b=None, scale=None):
        n = self.node("ShaderNodeVectorMath", operation=op)
        self.put(n.inputs[0], a)
        if b is not None:
            self.put(n.inputs[1], b)
        if scale is not None:
            self.put(n.inputs["Scale"], scale)
        return n

    def mix(self, fac, a, b):
        n = self.node("ShaderNodeMix", data_type="RGBA")
        self.put(n.inputs[0], fac)
        self.put(n.inputs[6], a)
        self.put(n.inputs[7], b)
        return n.outputs[2]

    def mixf(self, fac, a, b):
        n = self.node("ShaderNodeMix", data_type="FLOAT")
        self.put(n.inputs[0], fac)
        self.put(n.inputs[2], a)
        self.put(n.inputs[3], b)
        return n.outputs[0]

    def rng(self, v, a0, a1, b0, b1, clamp=True):
        n = self.node("ShaderNodeMapRange", clamp=clamp)
        self.put(n.inputs[0], v)
        for i, x in zip((1, 2, 3, 4), (a0, a1, b0, b1)):
            self.put(n.inputs[i], x)
        return n.outputs[0]

    def ramp(self, fac, stops):
        n = self.node("ShaderNodeValToRGB")
        el = n.color_ramp.elements
        while len(el) < len(stops):
            el.new(1.0)
        for e, (pos, col) in zip(el, stops):
            e.position = pos
            e.color = tuple(col) + ((1.0,) if len(col) == 3 else ())
        self.put(n.inputs[0], fac)
        return n.outputs[0]

    def noise(self, vec, scale, detail=4.0, rough=0.55, fac=True):
        n = self.node("ShaderNodeTexNoise", noise_dimensions="3D")
        self.put(n.inputs["Vector"], vec)
        self.put(n.inputs["Scale"], scale)
        self.put(n.inputs["Detail"], detail)
        self.put(n.inputs["Roughness"], rough)
        return n.outputs["Factor" if fac else "Color"]

    def principled(self, **kw):
        n = self.node("ShaderNodeBsdfPrincipled")
        for k, v in kw.items():
            self.put(n.inputs[k.replace("_", " ")], v)
        return n

    def finish(self, shader, volume=None):
        self.nt.links.new(shader if isinstance(shader, bpy.types.NodeSocket) else shader.outputs[0], self.out.inputs["Surface"])
        if volume is not None:
            self.nt.links.new(volume, self.out.inputs["Volume"])
        return self.m

    # coordinates -------------------------------------------------------------------------------------------------
    def coords(self, axis):
        """Object-space position re-ordered so the part's long axis is W: returns (vector, u, v, w, generated_w)."""
        tc = self.node("ShaderNodeTexCoord")
        sep = self.node("ShaderNodeSeparateXYZ")
        self.put(sep.inputs[0], tc.outputs["Object"])
        order = {0: (1, 2, 0), 1: (2, 0, 1), 2: (0, 1, 2)}[axis]
        u, v, w = (sep.outputs[i] for i in order)
        comb = self.node("ShaderNodeCombineXYZ")
        self.put(comb.inputs[0], u)
        self.put(comb.inputs[1], v)
        self.put(comb.inputs[2], w)
        gen = self.node("ShaderNodeSeparateXYZ")
        self.put(gen.inputs[0], tc.outputs["Generated"])
        return comb.outputs[0], u, v, w, gen.outputs[order[2]]

    def height(self):
        """0 at the bottom and 1 at the top of the part as it stands in the world: a liquid finds its level whichever local
        axis the part came in on (glTF parts often have up along -Y), and in a tank lying on its side."""
        up = self.node("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="OBJECT")
        up.inputs[0].default_value = (0.0, 0.0, 1.0)
        tc = self.node("ShaderNodeTexCoord")
        off = self.vmath("SUBTRACT", tc.outputs["Generated"], (0.5, 0.5, 0.5))
        return self.math("ADD", self.vmath("DOT_PRODUCT", off.outputs[0], up.outputs[0]).outputs["Value"], 0.5)

    def stretched(self, vec, ku, kv, kw):
        """Vector scaled per axis: a small kw stretches a noise along W (streaks)."""
        n = self.node("ShaderNodeMapping", vector_type="POINT")
        self.put(n.inputs["Vector"], vec)
        n.inputs["Scale"].default_value = (ku, kv, kw)
        return n.outputs[0]

    # normals -----------------------------------------------------------------------------------------------------
    def bevel(self, radius=0.0008, samples=4):
        n = self.node("ShaderNodeBevel", samples=samples)
        n.inputs["Radius"].default_value = radius
        return n.outputs["Normal"]

    def edge_mask(self, bevel_n, gain=14.0):
        """1 on convex and concave edges, 0 on flat faces: 1 - dot(bevelled normal, interpolated normal), amplified."""
        geo = self.node("ShaderNodeNewGeometry")
        d = self.vmath("DOT_PRODUCT", bevel_n, geo.outputs["Normal"])
        return self.math("MULTIPLY", self.math("SUBTRACT", 1.0, d.outputs["Value"]), gain, clamp=True)

    def bump(self, height, strength, distance, normal=None):
        n = self.node("ShaderNodeBump")
        self.put(n.inputs["Height"], height)
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = distance
        if normal is not None:
            self.put(n.inputs["Normal"], normal)
        return n.outputs["Normal"]


# metals -------------------------------------------------------------------------------------------------------------

def _heat_tint(b, base, rough, metal, w):
    """Weld heat tint on stainless: straw to gold to purple to blue to dark, banded outwards from the weld at each end of
    the part. The band width is the object's custom property `weld_w` (fraction of the length) so one material serves
    every length. Returns (colour, roughness, metallic, bump height)."""
    attr = b.node("ShaderNodeAttribute", attribute_type="OBJECT", attribute_name="weld_w")
    width = b.math("MAXIMUM", attr.outputs["Fac"], 0.0001)
    near = b.math("MINIMUM", w, b.math("SUBTRACT", 1.0, w))                       # 0 at an end, 0.5 in the middle
    wobble = b.noise(b.stretched(b._u_vec, 400.0, 400.0, 30.0), 1.0, 3.0)         # the tint is never a clean ring
    t = b.math("DIVIDE", b.math("ADD", near, b.math("MULTIPLY", b.math("SUBTRACT", wobble, 0.5), b.math("MULTIPLY", width, 0.5))), width, clamp=True)
    m = b.math("SUBTRACT", 1.0, t, clamp=True)                                    # 1 at the weld, 0 outside the band
    tint = b.ramp(m, [(0.0, (0, 0, 0, 0)), (0.06, (0.30, 0.22, 0.08)), (0.22, (0.50, 0.34, 0.07)), (0.42, (0.30, 0.10, 0.22)),
                      (0.62, (0.05, 0.08, 0.38)), (0.82, (0.04, 0.05, 0.12)), (1.0, (0.02, 0.02, 0.025))])
    mask = b.rng(m, 0.0, 0.08, 0.0, 1.0)
    colour = b.mix(mask, base, tint)
    rough = b.mixf(mask, rough, 0.38)
    metal = b.mixf(mask, metal, 0.75)
    bead = b.rng(m, 0.9, 1.0, 0.0, 1.0)
    return colour, rough, metal, bead


def _stainless(name, brushed, axis, weld, tone=(0.80, 0.81, 0.82), roughness=None):
    b = Mat(name)
    vec, u, v, w, g = b.coords(axis)
    b._u_vec = vec
    n = b.bevel(0.0007)
    if brushed:
        streak = b.noise(b.stretched(vec, 2200.0, 2200.0, 18.0), 1.0, 6.0, 0.6)
        fine = b.noise(b.stretched(vec, 5000.0, 5000.0, 60.0), 1.0, 2.0, 0.5)
        base_r = roughness if roughness is not None else 0.30
        rough = b.rng(streak, 0.3, 0.7, base_r - 0.04, base_r + 0.06)
        height = b.math("ADD", b.math("MULTIPLY", fine, 0.7), b.math("MULTIPLY", streak, 0.3))
        pn = b.bump(height, 0.05, 0.0003, n)
        col = b.mix(b.rng(b.noise(vec, 40.0, 2.0), 0.3, 0.7, 0.0, 1.0), tone, tuple(c * 0.9 for c in tone))
    else:
        mott = b.noise(vec, 420.0, 5.0, 0.6)
        base_r = roughness if roughness is not None else 0.50
        rough = b.rng(mott, 0.25, 0.75, base_r - 0.09, base_r + 0.09)
        pn = b.bump(b.noise(vec, 2400.0, 2.0, 0.5), 0.08, 0.0003, n)
        col = b.mix(b.rng(b.noise(vec, 28.0, 3.0), 0.3, 0.7, 0.0, 1.0), tuple(c * 0.74 for c in tone), tuple(c * 0.66 for c in tone))
    metal = 1.0
    if weld:
        col, rough, metal, bead = _heat_tint(b, col, rough, metal, g)
        pn = b.bump(b.math("ADD", bead, 0.0), 0.35, 0.0006, pn)
    p = b.principled(Base_Color=col, Metallic=metal, Roughness=rough, Normal=pn)
    return b.finish(p)


def stainless_brushed(axis=2, weld=False, **kw):
    return _stainless("stainless-brushed", True, axis, weld, **kw)


def stainless_pickled(axis=2, weld=False, **kw):
    return _stainless("stainless-pickled", False, axis, weld, **kw)


def brass(axis=2):
    b = Mat("brass")
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0006)
    s = b.noise(b.stretched(vec, 2000.0, 2000.0, 22.0), 1.0, 4.0)
    rough = b.rng(s, 0.3, 0.7, 0.24, 0.34)
    col = b.mix(b.rng(b.noise(vec, 30.0, 3.0), 0.3, 0.7, 0.0, 1.0), (0.70, 0.44, 0.13), (0.55, 0.32, 0.09))
    return b.finish(b.principled(Base_Color=col, Metallic=1.0, Roughness=rough, Normal=b.bump(s, 0.04, 0.0003, n)))


def steel_painted(axis=2, color=(0.10, 0.11, 0.13), wear=0.6, gloss=0.38, name=None, dusty=1.0):
    """Painted carbon steel: paint over bare steel, chipped on the edges where hands and bumps reach, with a few chips
    low down and a film of dust on faces that look up. `wear` 0 is new paint, 1 is a worked-over skid;
    `dusty` 0 leaves the dust off, for a screen or a wiped panel."""
    b = Mat(name or "steel-painted")
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0016)
    edge = b.edge_mask(n, 22.0)
    breakup = b.noise(vec, 260.0, 5.0, 0.6)
    chips = b.rng(b.noise(vec, 700.0, 3.0, 0.7), 0.60, 0.70, 0.0, 1.0)
    low = b.rng(w, -2.0, 0.0, 0.0, 1.0)
    worn = b.math("MULTIPLY", b.math("MAXIMUM", b.math("MULTIPLY", edge, b.rng(breakup, 0.3, 0.55, 0.2, 1.0)), b.math("MULTIPLY", chips, 0.5)), 0.4 + wear * 1.2, clamp=True)
    worn = b.rng(worn, 0.2, 0.45, 0.0, 1.0)
    geo = b.node("ShaderNodeNewGeometry")
    up = b.rng(b.vmath("DOT_PRODUCT", geo.outputs["Normal"], (0.0, 0.0, 1.0)).outputs["Value"], 0.4, 1.0, 0.0, 1.0)
    dust = b.math("MULTIPLY", up, b.rng(b.noise(vec, 90.0, 4.0), 0.4, 0.7, 0.2 * dusty, 0.9 * dusty))
    grime = b.node("ShaderNodeAmbientOcclusion", samples=4, inside=False, only_local=False)
    grime.inputs["Distance"].default_value = 0.08
    pc = b.mix(b.math("MULTIPLY", dust, 0.18, clamp=True), color, (0.45, 0.43, 0.40))
    pc = b.mix(b.math("SUBTRACT", 1.0, grime.outputs["AO"], clamp=True), pc, tuple(c * 0.35 for c in color))
    orange_peel = b.noise(vec, 1300.0, 2.0, 0.5)
    prough = b.rng(b.noise(vec, 180.0, 3.0), 0.3, 0.7, gloss - 0.07, gloss + 0.1)
    paint = b.principled(Base_Color=pc, Metallic=0.0, Roughness=b.mixf(dust, prough, 0.7),
                         Normal=b.bump(orange_peel, 0.05, 0.0003, n), Coat_Weight=0.25, Coat_Roughness=0.15)
    steel_rough = b.rng(b.noise(vec, 500.0, 4.0), 0.3, 0.7, 0.35, 0.65)
    rust = b.rng(b.noise(vec, 160.0, 5.0), 0.55, 0.75, 0.0, 1.0)
    steel_col = b.mix(b.math("MULTIPLY", rust, b.math("MULTIPLY", low, 0.6)), (0.30, 0.30, 0.32), (0.22, 0.09, 0.04))
    bare = b.principled(Base_Color=steel_col, Metallic=1.0, Roughness=steel_rough, Normal=n)
    sh = b.node("ShaderNodeMixShader")
    b.put(sh.inputs[0], worn)
    b.nt.links.new(paint.outputs[0], sh.inputs[1])
    b.nt.links.new(bare.outputs[0], sh.inputs[2])
    return b.finish(sh)


def galvanised(axis=2):
    """Hot-dip zinc: crystalline spangles (each a slightly different reflectance) over a slightly rough, soft grey metal."""
    b = Mat("galvanised")
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0007)
    vor = b.node("ShaderNodeTexVoronoi", feature="F1", voronoi_dimensions="3D")
    b.put(vor.inputs["Vector"], vec)
    b.put(vor.inputs["Scale"], 220.0)
    cell = b.node("ShaderNodeSeparateColor")
    b.put(cell.inputs[0], vor.outputs["Color"])
    sp = cell.outputs[0]
    col = b.mix(b.rng(sp, 0.0, 1.0, 0.0, 1.0), (0.40, 0.42, 0.43), (0.55, 0.57, 0.58))
    rough = b.rng(b.math("ADD", sp, b.noise(vec, 60.0, 4.0)), 0.3, 1.4, 0.3, 0.46)
    edge = b.math("MULTIPLY", vor.outputs["Distance"], 1.0)
    pn = b.bump(b.math("ADD", b.math("MULTIPLY", edge, 0.5), b.noise(vec, 1800.0, 2.0)), 0.05, 0.0003, n)
    dull = b.rng(b.noise(vec, 22.0, 4.0), 0.4, 0.7, 0.0, 0.25)
    return b.finish(b.principled(Base_Color=b.mix(dull, col, (0.30, 0.31, 0.31)), Metallic=1.0, Roughness=b.mixf(dull, rough, 0.62), Normal=pn))


def aluminium_clad(axis=2, ring_pitch=0.9, rivets=24, name=None):
    """Aluminium cladding over insulation: embossed sheet, an overlap lap along the top and a ring seam every `ring_pitch`
    metres along the part, with a row of pop rivets in each ring. Reads W as the run direction."""
    b = Mat(name or "aluminium-clad")
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0009)
    ang = b.math("ARCTAN2", v, u)                                                    # -pi..pi around the run
    ring_t = b.math("FRACT", b.math("DIVIDE", w, ring_pitch))
    ring_d = b.math("MINIMUM", ring_t, b.math("SUBTRACT", 1.0, ring_t))              # distance to the nearest ring, in pitches
    ring_w = b.math("MULTIPLY", ring_d, ring_pitch)                                  # metres
    lap = b.rng(ring_w, 0.0, 0.006, 1.0, 0.0)
    groove = b.rng(ring_w, 0.0, 0.0012, 1.0, 0.0)
    seam_a = b.math("ABSOLUTE", b.math("SUBTRACT", ang, math.pi / 2))                 # lap along the top of a horizontal run
    lap_long = b.rng(seam_a, 0.0, 0.10, 1.0, 0.0)
    pitch_a = b.math("FRACT", b.math("MULTIPLY", ang, rivets / (2 * math.pi)))
    dot_a = b.rng(b.math("ABSOLUTE", b.math("SUBTRACT", pitch_a, 0.5)), 0.5, 0.42, 0.0, 1.0)
    dot_w = b.rng(ring_w, 0.0045, 0.0030, 0.0, 1.0)
    rivet = b.math("MULTIPLY", dot_a, dot_w)
    emboss = b.noise(vec, 700.0, 2.0, 0.5)
    height = b.math("ADD", b.math("ADD", b.math("MULTIPLY", lap, 0.5), b.math("MULTIPLY", rivet, 0.8)), b.math("MULTIPLY", emboss, 0.02))
    height = b.math("SUBTRACT", height, b.math("MULTIPLY", groove, 0.6))
    pn = b.bump(height, 0.5, 0.0012, n)
    tone = b.rng(b.noise(vec, 12.0, 3.0), 0.3, 0.7, 0.0, 1.0)
    col = b.mix(b.math("MAXIMUM", groove, 0.0), b.mix(tone, (0.80, 0.82, 0.84), (0.66, 0.68, 0.70)), (0.18, 0.18, 0.19))
    rough = b.rng(b.noise(vec, 300.0, 4.0), 0.3, 0.7, 0.24, 0.42)
    return b.finish(b.principled(Base_Color=col, Metallic=1.0, Roughness=b.mixf(groove, rough, 0.7), Normal=pn))


# plastics -----------------------------------------------------------------------------------------------------------

def hdpe(axis=2, color=(0.74, 0.75, 0.72), level=0.7, name=None):
    """Rotationally moulded natural HDPE: waxy, slightly translucent, an orange-peel skin, vertical weathering streaks.
    The stored liquid shows through the wall as a darker, yellower zone below `level` (fraction of the part's height)."""
    b = Mat(name or "hdpe")
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0015)
    peel = b.noise(vec, 700.0, 3.0, 0.55)
    rough = b.rng(b.noise(vec, 110.0, 4.0), 0.3, 0.7, 0.32, 0.5)
    streak = b.rng(b.noise(b.stretched(vec, 30.0, 30.0, 3.0), 1.0, 4.0), 0.4, 0.75, 0.0, 1.0)
    inside = b.rng(b.height(), level + 0.06, level - 0.06, 0.0, 1.0)
    col = b.mix(b.math("MULTIPLY", streak, 0.28), color, (0.52, 0.50, 0.44))
    col = b.mix(b.math("MULTIPLY", inside, 0.4), col, (0.58, 0.62, 0.40))
    p = b.principled(Base_Color=col, Roughness=rough, Subsurface_Weight=b.mixf(inside, 0.12, 0.3), Subsurface_Scale=0.01,
                     Normal=b.bump(peel, 0.18, 0.0004, n))
    p.inputs["Subsurface Radius"].default_value = (0.9, 0.8, 0.6)
    p.inputs["Specular IOR Level"].default_value = 0.45
    return b.finish(p)


def pvc(axis=2, color=(0.16, 0.175, 0.185), name=None):
    """PVC-U grey (RAL 7011 type): satin, extrusion streaks along the run, faint solvent-weld sheen, light dust."""
    b = Mat(name or "pvc")
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0008)
    ext = b.noise(b.stretched(vec, 500.0, 500.0, 18.0), 1.0, 4.0, 0.55)
    rough = b.rng(b.noise(vec, 90.0, 3.0), 0.3, 0.7, 0.26, 0.42)
    col = b.mix(b.rng(ext, 0.3, 0.7, 0.0, 0.5), color, tuple(c * 0.85 for c in color))
    col = b.mix(b.rng(b.noise(vec, 14.0, 3.0), 0.45, 0.75, 0.0, 0.25), col, (0.42, 0.41, 0.38))
    p = b.principled(Base_Color=col, Roughness=rough, Normal=b.bump(ext, 0.05, 0.0003, n), Subsurface_Weight=0.05, Subsurface_Scale=0.003)
    p.inputs["Specular IOR Level"].default_value = 0.5
    return b.finish(p)


def ptfe(axis=2):
    """PTFE: dense white, waxy and soft-looking, machined with fine turning rings, slightly translucent."""
    b = Mat("ptfe")
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0008)
    ring = b.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Z", wave_profile="SIN")
    b.put(ring.inputs["Vector"], vec)
    b.put(ring.inputs["Scale"], 900.0)
    b.put(ring.inputs["Distortion"], 1.5)
    b.put(ring.inputs["Detail"], 2.0)
    rough = b.rng(b.noise(vec, 160.0, 3.0), 0.3, 0.7, 0.4, 0.55)
    p = b.principled(Base_Color=(0.83, 0.82, 0.78), Roughness=rough, Subsurface_Weight=0.35, Subsurface_Scale=0.004,
                     Normal=b.bump(b.math("MULTIPLY", ring.outputs["Fac"], 1.0), 0.06, 0.0002, n))
    p.inputs["Subsurface Radius"].default_value = (1.0, 0.9, 0.7)
    return b.finish(p)


def rubber(axis=2, braid=True):
    """EPDM or braided rubber hose: near black, satin, a diagonal braid under the cover and a moulded seam line."""
    b = Mat("rubber")
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0008)
    ang = b.math("ARCTAN2", v, u)
    helix_a = b.math("SINE", b.math("ADD", b.math("MULTIPLY", ang, 12.0), b.math("MULTIPLY", w, 420.0)))
    helix_b = b.math("SINE", b.math("SUBTRACT", b.math("MULTIPLY", ang, 12.0), b.math("MULTIPLY", w, 420.0)))
    weave = b.math("MULTIPLY", b.math("ADD", helix_a, 1.0), b.math("ADD", helix_b, 1.0)) if braid else b.noise(vec, 600.0, 3.0)
    seam = b.rng(b.math("ABSOLUTE", b.math("SINE", ang)), 0.03, 0.0, 0.0, 1.0)
    height = b.math("ADD", b.math("MULTIPLY", weave, 0.25 if braid else 0.5), b.math("MULTIPLY", seam, 0.4))
    rough = b.rng(b.noise(vec, 180.0, 4.0), 0.3, 0.7, 0.42, 0.66)
    p = b.principled(Base_Color=b.mix(b.rng(b.noise(vec, 30.0, 3.0), 0.3, 0.7, 0.0, 1.0), (0.012, 0.012, 0.014), (0.03, 0.03, 0.032)),
                     Roughness=rough, Normal=b.bump(height, 0.35, 0.0006, n))
    p.inputs["Specular IOR Level"].default_value = 0.4
    return b.finish(p)


def glass(level=None, liquid=(0.55, 0.62, 0.14), density=18.0, thin=True, axis=2, name=None):
    """Borosilicate glass, optionally with a liquid level. Glass has IOR 1.47, no tint beyond a faint green edge, and a
    hair of roughness. `thin=True` (a solid blank standing in for a hollow tube or window, as CAD parts are) uses a
    Fresnel mix of clear and mirror so the part reads as a thin wall without a solid lens bending the picture behind
    it; `thin=False` refracts through the whole solid (a rod, a thick lens). A `level` (fraction of the part's height)
    fills the lower part with liquid: absorption in the volume and a meniscus line where the surface meets the wall."""
    b = Mat(name or ("glass-liquid" if level is not None else "glass"))
    vec, u, v, w, g = b.coords(axis)
    n = b.bevel(0.0006)
    if thin:
        fres = b.node("ShaderNodeFresnel")
        fres.inputs["IOR"].default_value = 1.47
        clear = b.node("ShaderNodeBsdfTransparent")
        clear.inputs["Color"].default_value = (0.93, 0.97, 0.95, 1.0)
        gloss = b.node("ShaderNodeBsdfGlossy")
        gloss.inputs["Roughness"].default_value = 0.02
        b.nt.links.new(n, gloss.inputs["Normal"])
        sh = b.node("ShaderNodeMixShader")
        b.nt.links.new(fres.outputs[0], sh.inputs[0])
        b.nt.links.new(clear.outputs[0], sh.inputs[1])
        b.nt.links.new(gloss.outputs[0], sh.inputs[2])
        shader = sh
    else:
        shader = b.principled(Base_Color=(0.92, 0.97, 0.94), Roughness=0.02, IOR=1.47, Transmission_Weight=1.0, Normal=n)
    volume = None
    if level is not None:
        height = b.height()
        inside = b.rng(height, level + 0.004, level - 0.004, 0.0, 1.0)
        ab = b.node("ShaderNodeVolumeAbsorption")
        ab.inputs["Color"].default_value = tuple(liquid) + (1.0,)
        b.put(ab.inputs["Density"], b.math("MULTIPLY", inside, density))
        volume = ab.outputs[0]
        # liquid in a thin-walled blank still shows as a tinted fill seen from outside
        if thin:
            tint = b.node("ShaderNodeBsdfTransparent")
            tint.inputs["Color"].default_value = tuple(c * 0.8 + 0.2 for c in liquid) + (1.0,)
            tint_mix = b.node("ShaderNodeMixShader")
            b.put(tint_mix.inputs[0], b.math("MULTIPLY", inside, 0.78))
            b.nt.links.new(shader.outputs[0], tint_mix.inputs[1])
            b.nt.links.new(tint.outputs[0], tint_mix.inputs[2])
            shader = tint_mix
            meniscus = b.rng(b.math("ABSOLUTE", b.math("SUBTRACT", height, level)), 0.012, 0.0, 0.0, 0.6)
            line = b.node("ShaderNodeMixShader")
            dark = b.node("ShaderNodeBsdfGlossy")
            dark.inputs["Roughness"].default_value = 0.05
            b.put(line.inputs[0], meniscus)
            b.nt.links.new(shader.outputs[0], line.inputs[1])
            b.nt.links.new(dark.outputs[0], line.inputs[2])
            shader = line
    if thin:
        # seen from inside a closed blank the Fresnel factor flips to total reflection and the walls trap the rays: the far wall is clear
        geo = b.node("ShaderNodeNewGeometry")
        back = b.node("ShaderNodeMixShader")
        clear2 = b.node("ShaderNodeBsdfTransparent")
        b.nt.links.new(geo.outputs["Backfacing"], back.inputs[0])
        b.nt.links.new(shader.outputs[0], back.inputs[1])
        b.nt.links.new(clear2.outputs[0], back.inputs[2])
        shader = back
    m = b.finish(shader, volume)
    m.use_backface_culling = False
    return m


# markings, plates, room ---------------------------------------------------------------------------------------------

def plate_steel():
    """Stainless name plate: satin, a fine grain along its length, a little duller than a machined part (stamped, not polished)."""
    b = Mat("plate-steel")
    vec, u, v, w, g = b.coords(0)
    n = b.bevel(0.0004)
    streak = b.noise(b.stretched(vec, 4500.0, 4500.0, 12.0), 1.0, 5.0)
    return b.finish(b.principled(Base_Color=(0.58, 0.59, 0.60), Metallic=1.0, Roughness=b.rng(streak, 0.3, 0.7, 0.33, 0.4),
                                 Normal=b.bump(streak, 0.03, 0.0002, n)))


def engraving_black():
    """Black enamel filling engraved letters: matte, a soft sheen."""
    b = Mat("engraving-black")
    return b.finish(b.principled(Base_Color=(0.012, 0.012, 0.014), Roughness=0.45))


def band_paint(color, name="band"):
    """Colour-code band (vinyl or paint): satin, flat colour, slightly lifted at the edges by the bevel."""
    b = Mat(name)
    vec, u, v, w, g = b.coords(2)
    n = b.bevel(0.0004)
    return b.finish(b.principled(Base_Color=color, Roughness=b.rng(b.noise(vec, 200.0, 3.0), 0.3, 0.7, 0.28, 0.4), Normal=n, Coat_Weight=0.1))


def floor_epoxy(diffuse=None, rough=None, normal=None, tile_m=2.4, tint=(1.0, 1.0, 1.0), sat=0.35, value=0.9, flat=(0.12, 0.135, 0.13), name="floor-epoxy"):
    """Sealed concrete or epoxy floor from scanned maps (colour sRGB, the rest Non-Color), tiled by object position so it
    needs no UVs; two noise layers break the tiling and pool a little grime near the walls and under equipment."""
    b = Mat(name)
    tc = b.node("ShaderNodeTexCoord")
    mp = b.node("ShaderNodeMapping", vector_type="POINT")
    b.put(mp.inputs["Vector"], tc.outputs["Object"])
    mp.inputs["Scale"].default_value = (1.0 / tile_m,) * 3
    mp2 = b.node("ShaderNodeMapping", vector_type="POINT")
    b.put(mp2.inputs["Vector"], tc.outputs["Object"])
    mp2.inputs["Scale"].default_value = (1.0 / (tile_m * 2.7),) * 3
    mp2.inputs["Rotation"].default_value = (0.0, 0.0, 0.7)

    def img(path, color):
        t = b.node("ShaderNodeTexImage", interpolation="Cubic")
        t.image = bpy.data.images.load(path, check_existing=True)
        t.image.colorspace_settings.name = "sRGB" if color else "Non-Color"
        b.put(t.inputs["Vector"], mp.outputs[0])
        return t

    blot = b.noise(mp2.outputs[0], 1.6, 4.0, 0.6)
    n = None
    if normal:
        nt = img(normal, False)
        nm = b.node("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.6
        b.put(nm.inputs["Color"], nt.outputs["Color"])
        n = nm.outputs[0]
    col = img(diffuse, True).outputs["Color"] if diffuse else (0.30, 0.31, 0.30, 1.0)
    hs = b.node("ShaderNodeHueSaturation")
    hs.inputs["Saturation"].default_value = sat
    hs.inputs["Value"].default_value = value
    b.put(hs.inputs["Color"], col)
    col = hs.outputs[0]
    col = b.vmath("MULTIPLY", col, tuple(tint)).outputs[0]
    col = b.mix(0.4, flat, col)                                                      # the scan gives texture, the epoxy gives the colour
    col = b.mix(b.rng(blot, 0.35, 0.7, 0.0, 0.10), col, (0.03, 0.03, 0.03))
    r = img(rough, False).outputs["Color"] if rough else 0.5
    r = b.math("MULTIPLY", b.math("MULTIPLY", r, 0.4), b.rng(blot, 0.3, 0.7, 0.85, 1.15))
    spill = b.rng(b.noise(mp2.outputs[0], 0.9, 3.0, 0.5), 0.60, 0.66, 0.0, 1.0)   # dark, glossy spill and wet patches
    col = b.mix(b.math("MULTIPLY", spill, 0.55), col, (0.02, 0.022, 0.022))
    r = b.mixf(spill, b.math("MINIMUM", r, 0.6), 0.07)
    p = b.principled(Base_Color=col, Roughness=r, Coat_Weight=0.8, Coat_Roughness=0.06)
    if n is not None:
        b.nt.links.new(n, p.inputs["Normal"])
    return b.finish(p)


def wall_paint(color=(0.20, 0.205, 0.20), name="wall-paint"):
    """Painted block or render wall: matte, a mottled finish, a darker band low down where mops and trolleys reach."""
    b = Mat(name)
    vec, u, v, w, g = b.coords(2)
    mott = b.noise(vec, 3.0, 5.0, 0.6)
    col = b.mix(b.rng(mott, 0.3, 0.7, 0.0, 0.35), color, tuple(c * 0.8 for c in color))
    streak = b.rng(b.noise(b.stretched(vec, 6.0, 6.0, 0.5), 1.0, 4.0), 0.45, 0.75, 0.0, 0.28)     # rain-and-condensation runs down the wall
    col = b.mix(streak, col, tuple(c * 0.45 for c in color))
    return b.finish(b.principled(Base_Color=col, Roughness=b.rng(b.noise(vec, 40.0, 3.0), 0.3, 0.7, 0.62, 0.8), Normal=b.bump(b.noise(vec, 900.0, 2.0), 0.08, 0.001)))


def wall_scan(diffuse, rough=None, normal=None, tile_m=2.6, paint=(0.30, 0.31, 0.31), cover=0.35, name="wall-scan"):
    """Concrete or render wall from scanned maps, projected from the world position on all three axes, so a wall built from
    several pieces round its windows shows one unbroken surface. `cover` is how much a coat of `paint` hides the scan."""
    b = Mat(name)
    geo = b.node("ShaderNodeNewGeometry")
    mp = b.node("ShaderNodeMapping", vector_type="POINT")
    b.put(mp.inputs["Vector"], geo.outputs["Position"])
    mp.inputs["Scale"].default_value = (1.0 / tile_m,) * 3

    def img(path, color):
        t = b.node("ShaderNodeTexImage", interpolation="Cubic", projection="BOX", projection_blend=0.1)
        t.image = bpy.data.images.load(path, check_existing=True)
        t.image.colorspace_settings.name = "sRGB" if color else "Non-Color"
        b.put(t.inputs["Vector"], mp.outputs[0])
        return t.outputs["Color"]

    hs = b.node("ShaderNodeHueSaturation")
    hs.inputs["Saturation"].default_value = 0.15
    b.put(hs.inputs["Color"], img(diffuse, True))
    col = b.mix(cover, hs.outputs[0], paint)
    stain = b.rng(b.noise(geo.outputs["Position"], 0.35, 6.0, 0.6), 0.3, 0.7, 0.0, 0.35)      # metres-wide stains, so the tiles do not show
    col = b.mix(stain, col, tuple(c * 0.45 for c in paint))
    kw = {}
    if normal:  # the scan's green channel as height: a tangent normal map has no meaning on a box projection
        sep = b.node("ShaderNodeSeparateColor")
        b.put(sep.inputs[0], img(normal, False))
        kw["Normal"] = b.bump(sep.outputs[1], 0.25, 0.004)
    return b.finish(b.principled(Base_Color=col, Roughness=img(rough, False) if rough else 0.75, **kw))


def paint_plain(color, rough=0.45, name="paint"):
    b = Mat(name)
    vec, u, v, w, g = b.coords(2)
    n = b.bevel(0.001)
    return b.finish(b.principled(Base_Color=color, Roughness=b.rng(b.noise(vec, 120.0, 3.0), 0.3, 0.7, rough - 0.08, rough + 0.1), Normal=n))


# geometry helpers ---------------------------------------------------------------------------------------------------

def grating(name, width, depth, pitch=0.030, rod_pitch=0.10, bar_h=0.025, bar_t=0.003, frame_t=0.006):
    """Galvanised bar grating as real geometry: bearing bars every `pitch` along X, cross rods every `rod_pitch`, and an
    angle-iron frame. Returns an object centred on the origin, top face at z = bar_h / 2."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()

    def box(cx, cy, cz, sx, sy, sz):
        r = bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=r["verts"])
        bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=r["verts"])

    nbar = max(2, int(width / pitch))
    for i in range(nbar + 1):
        box(-width / 2 + i * width / nbar, 0, 0, bar_t, depth - 2 * frame_t, bar_h)
    nrod = max(2, int(depth / rod_pitch))
    for j in range(1, nrod):
        box(0, -depth / 2 + j * depth / nrod, bar_h * 0.3, width - 2 * frame_t, 0.004, 0.004)
    box(0, depth / 2 - frame_t / 2, 0, width, frame_t, bar_h)
    box(0, -depth / 2 + frame_t / 2, 0, width, frame_t, bar_h)
    box(width / 2 - frame_t / 2, 0, 0, frame_t, depth, bar_h)
    box(-width / 2 + frame_t / 2, 0, 0, frame_t, depth, bar_h)
    bm.to_mesh(me)
    bm.free()
    return bpy.data.objects.new(name, me)


# registry -----------------------------------------------------------------------------------------------------------

RECIPES = {
    "stainless-brushed": stainless_brushed, "stainless-pickled": stainless_pickled, "steel-painted": steel_painted,
    "galvanised": galvanised, "aluminium-clad": aluminium_clad, "hdpe": hdpe, "pvc": pvc, "glass": glass, "ptfe": ptfe,
    "rubber": rubber, "brass": brass, "plate-steel": plate_steel, "engraving-black": engraving_black,
}


def make(recipe, **opts):
    """A material from a recipe, built once per (recipe, options)."""
    key = (recipe, tuple(sorted((k, repr(v)) for k, v in opts.items())))
    if key not in _CACHE:
        _CACHE[key] = RECIPES[recipe](**opts)
    return _CACHE[key]


# Manifest material word (the last word of each solid's name in 3d-plant's export) -> recipe and options. `element` is the
# piece code of a pipe-run member (pp pipe or tube, el elbow, tee, red reducer, fl flange, sup support) and `kind` the owner's
# part kind, so the same word looks different where it is a different object.
PAINTS = {
    "paint-dark": (0.045, 0.05, 0.06), "paint-white": (0.62, 0.64, 0.62), "paint-blue": (0.025, 0.12, 0.40),
    "paint-teal": (0.0, 0.30, 0.28), "paint-ivory": (0.60, 0.60, 0.56), "paint-grey": (0.30, 0.32, 0.33), "paint-yellow": (0.80, 0.55, 0.03),
    "paint-red": (0.50, 0.03, 0.02), "paint-orange": (0.70, 0.17, 0.03),
}


def pick(material, element=None, kind=None):
    """(recipe, options) for a manifest material word on an element of a part kind."""
    el = (element or "").rstrip("0123456789")
    if material == "stainless":
        if el in ("pp", "el", "red", "tee"):
            return ("stainless-pickled", {"weld": True}) if el == "pp" else ("stainless-brushed", {"weld": False})
        return "stainless-brushed", {}
    if material == "steel":
        return "galvanised", {}
    if material == "plastic-grey":
        if kind and kind.startswith("vessel"):
            return "glass", {"level": 0.62, "liquid": (0.52, 0.60, 0.16), "thin": True}
        return "pvc", {}
    if material == "paint-white" and kind and kind.startswith("vessel"):
        return "hdpe", {"level": 0.7}
    if material in PAINTS:
        wear = 0.9 if material == "paint-dark" else 0.5
        return "steel-painted", {"color": PAINTS[material], "wear": wear, "name": material}
    if material == "glass":
        return "glass", {"thin": True}
    if material == "rubber":
        return "rubber", {}
    if material == "brass":
        return "brass", {}
    if material == "ptfe":
        return "ptfe", {}
    if material == "aluminium":
        return "aluminium-clad", {}
    return "pvc", {}
