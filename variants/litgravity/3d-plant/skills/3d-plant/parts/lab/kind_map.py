"""Which lab part stands for each lit-schematic kind in the lab rigs (hydrate view cell, gas mixing manifold, adsorption
rig), and which lab port stands for each schematic port.

    lab_kind("vessel.jacketed", {"name": "High-pressure view cell", "info": ["0.3 L, SS316, sapphire windows"]})
        -> "lab.view-cell"
    port_name("lab.view-cell", "right@0.06") -> "thermowell"

Hints are the equipment's own words (`name`, `tag`, `text`, `info` from plant.json). A kind with no hardware to model
(DCS bubbles, off-page terminals, connections) maps to None.
"""
import re

# Plain kind -> lab kind. Kinds that need the equipment's words to decide are in WORDS below.
KIND_MAP = {
    "gas.cylinder": "lab.gas-cylinder-2stage",
    "pump.positive": "lab.syringe-pump",
    "pump.metering": "lab.syringe-pump",
    "flow.mfc": "lab.mfc",
    "valve.ball": "lab.ball-valve-mini",
    "valve.plug": "lab.ball-valve-mini",
    "valve.needle": "lab.needle-valve",
    "valve.globe": "lab.needle-valve",
    "valve.globe.diaphragm": "lab.needle-valve",
    "valve.check": "lab.check-valve",
    "valve.safety": "lab.relief-valve",
    "valve.regulator": "lab.regulator",
    "valve.backpressure": "lab.regulator",
    "vessel.jacketed": "lab.view-cell",
    "vessel.column": "lab.stand",
    "package.unit": "lab.daq",
    "instrument.discrete-field": None,  # decided by the tag letters, see INSTRUMENT_LETTERS
}

# (pattern on the equipment's words, lab kind) tried in order for these kinds; the plain map above is the fallback.
WORDS = {
    "package.unit": [(r"view cell", "lab.view-cell-bath"), (r"syringe", "lab.syringe-pump"), (r"cylinder", "lab.gas-cylinder-2stage"),
                     (r"chromatograph", "lab.gc-7890"), (r"low-temperature", "lab.chiller-lowtemp"), (r"chill|refrigerat|cooler", "lab.chiller"), (r"bath|thermostat|circulat", "lab.circulating-bath"),
                     (r"analys|spectromet|\bMS\b|\bGC\b", "lab.analyser"), (r"DAQ|data acq|logger", "lab.daq")],
    "vessel.jacketed": [(r"view cell|sapphire|window", "lab.view-cell"), (r"reactor|glass|borosilicate", "lab.jacketed-glass-reactor")],
    "vessel.column": [(r"retort|\bstand\b", "lab.stand"), (r"packed|adsorb|bed|column", "lab.packed-column")],
}

# Tag letters of an instrument bubble -> lab kind.
INSTRUMENT_LETTERS = {"PT": "lab.pressure-transducer", "PI": "lab.pressure-gauge", "PIT": "lab.pressure-transducer",
                      "TT": "lab.thermocouple", "TI": "lab.thermocouple", "TE": "lab.thermocouple", "TIT": "lab.thermocouple"}

# What a rig draws that has no lab part, and why (kept so the gap is visible, not silent).
UNMAPPED = {
    "instrument.shared-main": "a DCS or panel bubble: no hardware",
    "terminal.offpage": "a drawing reference", "terminal.vent": "a vent symbol, not equipment", "terminal.drain": "a drain symbol",
    "terminal.utility": "a utility tie-in symbol", "process-minor": "a tube line, routed with lab.tube-run", "process-major": "a pipe line: lab rigs use tube",
    "utility": "a utility hose line, routed between lab barbs", "connection": "a line, routed with lab.tube-run", "signal-electric": "a signal line",
    "signal-mechanical": "a signal line", "line.filter": "no inline filter part in the lab set",
    "vessel.vertical": "a buffer vessel: no lab part, built with the process vessel",
}

# Schematic port -> lab port, per lab kind. A key may be a regular expression written as re:<pattern>.
PORT_MAP = {
    "lab.view-cell": {"top": "top", "top-left": "top-left", "top-right": "top-right", "bottom": "bottom", "bottom-left": "bottom",
                      "bottom-right": "bottom", "jacket-in": "jacket-in", "jacket-out": "jacket-out", "re:^right@": "thermowell", "re:^left@": "bottom"},
    "lab.jacketed-glass-reactor": {"top": "tc", "top-left": "inlet", "top-right": "vent", "jacket-in": "jacket-in", "jacket-out": "jacket-out"},
    "lab.syringe-pump": {"suction": "suction", "discharge": "discharge", "signal": "signal"},
    "lab.view-cell-bath": {k: k for k in ("top-left", "top", "top-right", "sample", "thermowell", "bottom", "coil-in", "coil-out")},
    "lab.chiller-lowtemp": {"supply": "supply", "return": "return", "setpoint": "setpoint"},
    "lab.gc-7890": {"sample": "sample", "signal": "signal"},
    "lab.chiller": {"supply": "supply", "return": "return", "setpoint": "setpoint"},
    "lab.circulating-bath": {"supply": "supply", "return": "return", "setpoint": "setpoint"},
    "lab.daq": {"pt-in": "pt-in", "tt-in": "tt-in", "mfc-out": "mfc-out", "ch-out": "ch-out"},
    "lab.analyser": {"in": "in", "vent": "vent"},
    "lab.gas-cylinder-2stage": {"outlet": "outlet"},
    "lab.mfc": {"a": "a", "b": "b", "signal": "signal"},
    "lab.relief-valve": {"inlet": "inlet", "outlet": "outlet", "a": "inlet", "b": "outlet"},
    "lab.pressure-gauge": {"left": "process", "bottom": "process", "top": "signal", "right": "signal"},
    "lab.pressure-transducer": {"left": "process", "bottom": "process", "top": "signal", "right": "signal"},
    "lab.thermocouple": {"left": "tip", "bottom": "tip", "top": "signal", "right": "signal"},
    "lab.stand": {"top": "rod-top"},
    "lab.packed-column": {"top": "top", "bottom": "bottom"},
}
for _k in ("lab.ball-valve-mini", "lab.needle-valve", "lab.check-valve", "lab.regulator", "lab.compression-fitting", "lab.tube-run"):
    PORT_MAP[_k] = {"a": "a", "b": "b"}


def _words(hints):
    hints = hints or {}
    parts = [str(hints.get("name") or ""), str(hints.get("tag") or "")] + [str(t) for t in (hints.get("text") or [])] + [str(t) for t in (hints.get("info") or [])]
    return " ".join(parts)


def lab_kind(kind, hints=None):
    """The lab kind for a lit-schematic kind, or None when nothing models it."""
    words = _words(hints)
    if kind == "instrument.discrete-field":
        letters = re.match(r"[A-Z]+", str((hints or {}).get("tag") or (hints or {}).get("text", [""])[0]))
        return INSTRUMENT_LETTERS.get(letters.group(0)) if letters else None
    for pattern, lab in WORDS.get(kind, []):
        if re.search(pattern, words, re.IGNORECASE):
            return lab
    return KIND_MAP.get(kind)


def port_name(lab, port):
    """The port of lab kind `lab` that stands for schematic port `port`, or None."""
    table = PORT_MAP.get(lab, {})
    if port in table:
        return table[port]
    for key, value in table.items():
        if key.startswith("re:") and re.search(key[3:], port):
            return value
    base = port.split("@")[0]
    return table.get(base)
