"""Dimensions from published piping standards for the process parts, in millimetres. The pipe, flange, face-to-face and
fitting tables are the same numbers as data/standards.mjs (which the sizing step reads); the hub, raised-face and
weld-neck figures are ASME B16.5 class 150/300 values the Node table does not carry.

Pipe OD and wall: ASME B36.10M / B36.19M. Flanges: ASME B16.5 weld-neck, raised face (1.6 mm). Valves: ASME B16.10
class 150 face-to-face. Fittings: ASME B16.9 long-radius elbows and straight tees.
"""
IN = 25.4

# NPS (inches) -> OD and wall by schedule.
PIPE = {
    0.125: (10.3, {"10S": 1.24, 40: 1.73, 80: 2.41}), 0.25: (13.7, {"10S": 1.65, 40: 2.24, 80: 3.02}),
    0.375: (17.1, {"10S": 1.65, 40: 2.31, 80: 3.2}), 0.5: (21.3, {"10S": 2.11, 40: 2.77, 80: 3.73}),
    0.75: (26.7, {"10S": 2.11, 40: 2.87, 80: 3.91}), 1: (33.4, {"10S": 2.77, 40: 3.38, 80: 4.55}),
    1.25: (42.2, {"10S": 2.77, 40: 3.56, 80: 4.85}), 1.5: (48.3, {"10S": 2.77, 40: 3.68, 80: 5.08}),
    2: (60.3, {"10S": 2.77, 40: 3.91, 80: 5.54}), 2.5: (73.0, {"10S": 3.05, 40: 5.16, 80: 7.01}),
    3: (88.9, {"10S": 3.05, 40: 5.49, 80: 7.62}), 4: (114.3, {"10S": 3.05, 40: 6.02, 80: 8.56}),
    6: (168.3, {"10S": 3.4, 40: 7.11, 80: 10.97}), 8: (219.1, {"10S": 3.76, 40: 8.18, 80: 12.7}),
    10: (273.1, {"10S": 4.19, 40: 9.27, 80: 15.09}), 12: (323.9, {"10S": 4.57, 40: 10.31, 80: 17.48}),
}

# [OD, tf, bolt circle, bolt count, bolt size] in inches, tf without the raised face.
_F150 = {0.5: (3.5, 0.38, 2.38, 4, 0.5), 0.75: (3.88, 0.44, 2.75, 4, 0.5), 1: (4.25, 0.5, 3.12, 4, 0.5),
         1.25: (4.62, 0.56, 3.5, 4, 0.5), 1.5: (5.0, 0.62, 3.88, 4, 0.5), 2: (6.0, 0.69, 4.75, 4, 0.625),
         2.5: (7.0, 0.82, 5.5, 4, 0.625), 3: (7.5, 0.88, 6.0, 4, 0.625), 4: (9.0, 0.88, 7.5, 8, 0.625),
         6: (11.0, 0.94, 9.5, 8, 0.75), 8: (13.5, 1.06, 11.75, 8, 0.75)}
_F300 = {0.5: (3.75, 0.5, 2.62, 4, 0.5), 0.75: (4.62, 0.56, 3.25, 4, 0.625), 1: (4.88, 0.62, 3.5, 4, 0.625),
         1.5: (6.12, 0.69, 4.5, 4, 0.75), 2: (6.5, 0.75, 5.0, 8, 0.625), 3: (8.25, 0.94, 6.62, 8, 0.75),
         4: (10.0, 1.06, 7.88, 8, 0.75), 6: (12.5, 1.19, 10.62, 12, 0.75)}

# Raised-face diameter, weld-neck hub diameter at the base and weld-neck length (class 150; class 300 uses the same
# raised face and a hub 6 % wider).
RAISED_FACE = {0.5: 34.9, 0.75: 42.9, 1: 50.8, 1.25: 63.5, 1.5: 73.0, 2: 92.1, 2.5: 104.8, 3: 127.0, 4: 157.2, 6: 215.9, 8: 269.9}
HUB = {0.5: 30.0, 0.75: 38.0, 1: 49.0, 1.25: 59.0, 1.5: 65.0, 2: 78.0, 2.5: 90.0, 3: 108.0, 4: 135.0, 6: 192.0, 8: 246.0}
NECK = {0.5: 48.0, 0.75: 52.0, 1: 56.0, 1.25: 57.0, 1.5: 62.0, 2: 64.0, 2.5: 70.0, 3: 70.0, 4: 76.0, 6: 89.0, 8: 102.0}


def _r1(v):
    return round(v * 10) / 10


def _flange_table(t):
    return {k: {"od": _r1(od * IN), "tf": _r1(tf * IN), "rf": 1.6, "bc": _r1(bc * IN), "bolts": n, "bolt": _r1(b * IN)}
            for k, (od, tf, bc, n, b) in t.items()}


FLANGE = {150: _flange_table(_F150), 300: _flange_table(_F300)}

# B16.10 class 150 face-to-face by valve type and NPS.
VALVE_FTF = {
    "gate": {0.5: 108, 0.75: 117, 1: 127, 1.5: 165, 2: 178, 3: 203, 4: 229, 6: 267},
    "ball": {0.5: 108, 0.75: 117, 1: 127, 1.5: 165, 2: 178, 3: 203, 4: 229, 6: 267},
    "globe": {0.5: 108, 0.75: 117, 1: 127, 1.5: 165, 2: 203, 3: 241, 4: 292, 6: 406},
    "check": {0.5: 108, 0.75: 117, 1: 127, 1.5: 165, 2: 203, 3: 241, 4: 292, 6: 356},
    "butterfly": {2: 43, 3: 46, 4: 52, 6: 56, 8: 60},
}

# B16.9 long-radius 90 degree elbow centre-to-end and straight tee centre-to-end.
FITTING = {0.5: (38.1, 25.4), 0.75: (28.6, 28.6), 1: (38.1, 38.1), 1.5: (57.2, 57.2), 2: (76.2, 63.5), 3: (114.3, 85.7),
           4: (152.4, 104.8), 6: (228.6, 142.9), 8: (304.8, 177.8)}

# Instrument tube: OD, typical wall.
TUBE = {0.125: (3.18, 0.71), 0.25: (6.35, 0.89), 0.375: (9.53, 0.89), 0.5: (12.7, 1.24)}

NPS_ORDER = sorted(PIPE)


def pipe(nps, sch=40):
    od, walls = PIPE[nps]
    return od, walls[sch]


def nps_of_od(od):
    """The NPS whose OD is closest to `od` (mm)."""
    return min(PIPE, key=lambda k: abs(PIPE[k][0] - od))


def nps_of_flange_od(fod, cls=150):
    """The NPS of the flange whose OD is `fod`; None when no table row matches within 1 mm."""
    for k, f in FLANGE[cls].items():
        if abs(f["od"] - fod) < 1.0:
            return k
    return None


def flange(nps, cls=150):
    """B16.5 flange row for the NPS, snapped up to the nearest tabulated size, with the raised face, hub and neck."""
    tab = FLANGE[cls] if nps in FLANGE[cls] else FLANGE[150]
    key = nps if nps in tab else min((k for k in tab if k >= nps), default=max(tab))
    f = dict(tab[key])
    f["nps"] = key
    f["rfd"] = RAISED_FACE[key]
    f["hub"] = HUB[key] * (1.06 if cls == 300 else 1.0)
    f["neck"] = NECK[key]
    return f


def smaller(nps):
    """The next smaller NPS in the pipe table (a reducer's small end)."""
    lower = [k for k in NPS_ORDER if k < nps]
    return lower[-1] if lower else nps


def face_to_face(kind, nps):
    t = VALVE_FTF.get(kind, {})
    if nps in t:
        return t[nps]
    return round(2.4 * PIPE[nps][0] + 60)
