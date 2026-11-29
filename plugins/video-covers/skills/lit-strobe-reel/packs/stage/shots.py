FLOOR = grit(mat("floor", tuple(v*.6 for v in PAL["ink"]), .32), 40, .08, .003, (.22,.4)); VNL = grit(mat("vnl", (.012,.012,.014), .22), 3, .02, .0004, (.18,.26), (1,1,400))
def _floor(): box((80,80,.2), FLOOR, (0,0,-.1), .01)
def _spot(loc, tgt, col, w, ang=.32):
    l = bpy.data.lights.new("sp", "SPOT"); l.color, l.energy, l.spot_size, l.spot_blend = col, w, ang, .25
    o = bpy.data.objects.new("sp", l); C.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt)-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
def _record(par, label="accent"):
    lathe([(1.5,0),(1.5,.03),(0,.03)], VNL, (0,0,0), par, 160); lathe([(.45,.031),(.45,.036),(0,.036)], mat("lb", PAL[label], .5), (0,0,0), par, 64)
def _knob(par, M=None):
    lathe([(1.0,0),(1.0,.9),(.75,1.2),(0,1.22)], M or ALU, (0,0,0), par, 96, .03, (.1,.85)); box((.12,.6,.04), RED, (0,.45,1.22), .01, par)
def parts(G):
    _record(G[0]); _knob(G[1]); lathe([(.9,0),(1.0,1.8),(.8,2.0),(0,2.0)], BLK, (0,0,0), G[2], 64); lathe([(.8,2.0),(.8,2.03),(0,2.03)], E("ln", PAL["accent"], 6), (0,0,0), G[2], 64)
    _record(G[3], "signal"); _knob(G[4], BLK); box((2.2,1.2,.3), WHT, (0,0,.15), .05, G[5]); _record(G[6], "flood"); _knob(G[7], WHT)
def props():
    r = bpy.data.objects.new("r", None); C.objects.link(r); r.location = (-4.4,-1.6,0); r.scale = (.8,.8,.8); _record(r)
    k = bpy.data.objects.new("k", None); C.objects.link(k); k.location = (4.7,1.5,0); k.scale = (.5,.5,.5); _knob(k)
def platter():
    sky(); _floor(); box((5.2,4.0,.5), BLK, (0,0,.25), .06)
    plat = lathe([(1.72,.5),(1.72,.62),(0,.62)], ALU, (-.5,0,0), None, 128)
    rec = lathe([(1.6,.62),(1.6,.645),(0,.645)], VNL, (-.5,0,0), None, 160); lab = lathe([(.48,.646),(.48,.65),(0,.65)], mat("lab", PAL["accent"], .5), (-.5,0,0), None, 64)
    lathe([(.035,.62),(.035,.78),(0,.8)], CHR, (-.5,0,0), None, 24)
    arm = bpy.data.objects.new("arm", None); C.objects.link(arm); arm.location = (1.85,1.3,.7)
    lathe([(.22,0),(.22,.18),(0,.2)], ALU, (0,0,-.2), arm, 48); box((.05,2.4,.05), CHR, (0,-1.2,.06), .01, arm); box((.12,.22,.06), BLK, (0,-2.4,.02), .01, arm)
    for i in range(6): box((.09,.09,.02), glow("led%d" % i, "signal" if i == 0 else "phosphor", 3+i), (2.1, -1.6+i*.2, .51), .01)
    wire(box((5.6,4.4,.02), None, (0,0,1.9), .0), .006, glow("grid", "phosphor", 1.5))
    light((-5,-3,6), (1,.96,.9), 500, 3); _spot((0,0,7), (0,0,0), PAL["accent"], 1800, .6)
    def pose(f):
        a = f*.09 if f > 3 else 0
        for o in (plat, rec, lab): o.rotation_euler.z = a
        arm.rotation_euler.z = .1+.22*min(1, f/10)
        camera(f, "crane", 24, centre=(-.4,0,.6), radius=6.2, height=3.0, lens=40, start=-.5, fstop=3.2)
    return pose
def synth():
    sky(); _floor(); box((7.2,2.6,.3), BLK, (0,0,.15), .05); box((7.2,.6,.5), BLK, (0,1.25,.4), .05)
    keys = []
    for i in range(29):
        k = box((.22,1.0,.12), WHT, (-3.2+i*.235,-.6,.36), .01); keys.append(k)
    kn = []
    for j in range(2):
        for i in range(12):
            lathe([(.12,0),(.12,.14),(.08,.18),(0,.18)], ALU if (i+j) % 3 else RED, (-3.0+i*.55, .55+j*.45, .3), None, 32)
            kn.append(box((.04,.04,.03), glow("kn%d%d" % (i, j), "phosphor", 0.0), (-3.0+i*.55, .72+j*.45, .3), .005))
    cab = []
    for i in range(5):
        x0 = -2.6+i*1.2; bm = bmesh.new(); pts = [bm.verts.new((x0+.1*math.sin(q*.5), .9+q*.12, .5+.6*math.sin(q*.42)*math.exp(-q*.05))) for q in range(28)]
        for a, b in zip(pts, pts[1:]): bm.edges.new((a, b))
        me = bpy.data.meshes.new("cab"); bm.to_mesh(me); bm.free(); o = ob(me, None); d = o.modifiers.new("s", "SKIN"); o.data.skin_vertices[0].data.foreach_set("radius", [.035]*len(o.data.vertices) * 2); o.data.materials.append(glow("cab%d" % i, ["accent","signal","flood","phosphor","accent"][i], 2.5))
    light((4,-4,5), (1,.95,.9), 400, 3); light((-5,2,3), PAL["flood"], 600, 4)
    def pose(f):
        for i, m in enumerate(kn):
            on = (i*7+f//2) % 9 < 3; m.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 8 if on else 0
        for i, k in enumerate(keys): k.location.z = .36-(.05 if (i*5+f//3) % 11 == 0 else 0)
        camera(f, "push", 24, centre=(0,.2,.4), radius=4.2, height=2.2, lens=34, start=.35, fstop=2.4)
    return pose
def rig():
    sky(); _floor(); haze(.06, WORLD["haze_colour"], (24,18,9), (0,0,4.5))
    truss = box((14,.5,.5), None, (0,0,7), 0); wire(truss, .025, ALU); truss2 = box((.5,10,.5), None, (0,0,7.4), 0); wire(truss2, .025, ALU)
    cans, beams = [], []
    for i in range(8):
        xi = -6+i*12/7; lathe([(.28,0),(.3,.7),(.22,.75),(0,.75)], BLK, (xi,0,6.1), None, 32)
        lens_ = lathe([(.24,.0),(.24,.02),(0,.02)], glow("lens%d" % i, "accent" if i % 3 else "signal", 0.0), (xi,0,6.08), None, 32); cans.append(lens_)
        beams.append(_spot((xi,0,6.0), (xi*.6, 2*math.sin(i), 0), PAL["accent"] if i % 3 else PAL["signal"], 0, .22))
    pts = points(box((8,4,.02), None, (0,-3,0), 0), .02, glow("dust", "paper", 2), 1)
    def pose(f):
        on = 8 if f >= 12 else min(8, f//1.5)
        for i, (c, b) in enumerate(zip(cans, beams)):
            lit = i < on; c.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 30 if lit else 0
            b.data.energy = (14000 if f >= 12 else 9000) if lit else 0; t = f*.05 + i
            b.rotation_euler = (Vector((math.sin(t)*3, 2*math.cos(t*.7), 0))-b.location).to_track_quat("-Z", "Y").to_euler()
        camera(f, "orbit", 24, centre=(0,0,4.6), radius=9.5, height=-3.4, lens=22, turn=.9, start=-.5, fstop=8)
    return pose
