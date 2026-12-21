// agentvfx live panel: turns the INPUTS of a template exported with `agentvfx export-web` into the shared live control
// panel (live-controls.js, next to this file), so a person tunes the effect by dragging instead of editing a score.
// Controls are grouped by what they do (Colour, Motion, Audio response, Glitch / FX, Post, Layout); the template's own
// presets are offered as saved presets; the panel's before/after switch (B) compares against the values the page opened with.
// Dependency-free ES module. Importing it does nothing; a page opts in by calling mountPanel().
//
//   import { mountPanel } from "./live-panel.js";
//   const fx = await AgentVfx.mount(canvas, { templates, template: "lattice", preset: "cobalt-fine" });
//   mountPanel(fx, { templates, template: "lattice", preset: "cobalt-fine" });
//
// Rendered clips (agentvfx render, MP4) never show it: it exists only on a live page. `?controls=0` starts it hidden, H hides it.
import { createControls } from "./live-controls.js";

export const GROUP_ORDER = ["Colour", "Motion", "Audio response", "Glitch / FX", "Post", "Layout"];
// First match wins, top to bottom; a template's own audioBind decides Audio response before any name does.
const BY_NAME = [
  ["Audio response", /audio|kick|onset|beat|spectrum|freq|^f(min|max)$|^db(min|max)$|bandcount|levelgain|risegain|widthgain|floorlevel|ceillevel|smooth|release|attack/i],
  ["Colour", /colou?r|tint|hue|palette|saturat|contrast|gamma|bias|bright|(?<!half)tone|ramp|^(neon|ink|paper|ground)$/i],
  ["Post", /bloom|glow|halo|vignette|blur|feedback|decay|persist|blend|dim|letterbox|exposure|flare|ghost|spike|leak|rays?|sharpen|fade|opacity|^amount$/i],
  ["Glitch / FX", /glitch|tear|shear|jitter|noise|grain|scan|chroma|fringe|split|shake|punch|stutter|dropout|wobble|flicker|ringing|mosaic|static|stretch|invert|solid|swap|shift|dither|sort|mosh|melt|burst|jolt|dust|streak|hatch|ripple|echo|spark|particle|trail|pop|taps/i],
  ["Motion", /speed|rate|spin|drift|flow|sweep|tide|wave|rot|angle|zoom|pulse|period|hz$|tempo|stagger|phase|delay|frames|time|^ms$|ms$|hold|scroll|roll|gravity|drag|life|settle|intro|bounce/i],
];

/** Which group a template input belongs to. A heuristic by name; a wrong guess only moves a slider to another group. */
export function groupOf(name, audioBound = []) {
  if (audioBound.includes(name)) return "Audio response";
  for (const [group, re] of BY_NAME) if (re.test(name)) return group;
  return "Layout";
}

const NICE = [1, 2, 5];
/** A slider step of about a 200th of the range, rounded to 1, 2 or 5 times a power of ten. */
export function stepFor(min, max) {
  const raw = Math.max((max - min) / 200, 1e-6);
  const mag = 10 ** Math.floor(Math.log10(raw));
  return +(NICE.map((n) => n * mag).find((s) => s >= raw) ?? 10 * mag).toPrecision(1);
}

const hex2 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0");
export const toHex = (rgba) => `#${hex2(rgba[0])}${hex2(rgba[1])}${hex2(rgba[2])}`;
export const fromHex = (hex, alpha = 1) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).concat(alpha);
const label = (name) => name.replace(/([a-z0-9])([A-Z])/gu, "$1 $2").replace(/^./u, (c) => c.toUpperCase());

/**
 * The panel for one template: { groups, entries, initial }. `groups` is what createControls takes, `entries` maps each control
 * key back to the template input it drives, `initial` holds the starting value of every control. Inputs that carry no value a
 * person sets (images, audio textures, the cell contents of a collage) get no control.
 */
export function inputGroups(fx, { preset = null, params = {} } = {}) {
  const x = fx.X_AGENTVFX ?? {};
  const audioBound = Object.keys(x.audioBind ?? {});
  const start = { ...Object.fromEntries((fx.INPUTS ?? []).filter((i) => i.DEFAULT !== undefined).map((i) => [i.NAME, i.DEFAULT])), ...(x.presets?.[preset] ?? {}), ...params };
  const entries = {};
  const initial = {};
  const buckets = new Map(GROUP_ORDER.map((g) => [g, []]));
  for (const input of fx.INPUTS ?? []) {
    const { NAME: name, TYPE: type } = input;
    const group = groupOf(name, audioBound);
    const put = (key, param, entry) => { entries[key] = { name, ...entry }; initial[key] = param.value; buckets.get(group).push(param); };
    const has = start[name] !== undefined;
    if (type === "float" || type === "long") {
      if (!(Number.isFinite(input.MIN) && Number.isFinite(input.MAX)) || input.MAX - input.MIN >= 1e6) continue;
      const v = has ? start[name] : (input.MIN + input.MAX) / 2;
      if (Array.isArray(input.VALUES) && Array.isArray(input.LABELS) && input.VALUES.length === input.LABELS.length) {
        const labels = input.LABELS.map(String);
        put(name, { key: name, label: label(name), type: "select", options: labels, value: labels[Math.max(0, input.VALUES.indexOf(v))] }, { kind: "choice", values: input.VALUES, options: labels });
      } else {
        put(name, { key: name, label: label(name), min: input.MIN, max: input.MAX, step: type === "long" ? 1 : stepFor(input.MIN, input.MAX), value: Math.min(input.MAX, Math.max(input.MIN, v)) }, { kind: "number" });
      }
    } else if (type === "bool") {
      put(name, { key: name, label: label(name), type: "toggle", value: Boolean(has ? start[name] : false) }, { kind: "bool" });
    } else if (type === "color") {
      const c = has ? start[name] : [1, 1, 1, 1];
      put(name, { key: name, label: label(name), type: "color", value: toHex(c) }, { kind: "color", alpha: c[3] ?? 1 });
    } else if (type === "point2D") {
      const p = has ? start[name] : [0.5, 0.5];
      put(`${name}.x`, { key: `${name}.x`, label: `${label(name)} X`, min: 0, max: 1, step: 0.01, value: p[0] }, { kind: "point", axis: 0 });
      put(`${name}.y`, { key: `${name}.y`, label: `${label(name)} Y`, min: 0, max: 1, step: 0.01, value: p[1] }, { kind: "point", axis: 1 });
    }
  }
  const groups = GROUP_ORDER.map((name) => ({ name, params: buckets.get(name) })).filter((g) => g.params.length);
  return { groups, entries, initial };
}

/** The `fx.set` argument for one changed control; `values` is the panel's whole value object (a point needs both axes). */
export function paramFor(entry, key, values) {
  if (entry.kind === "choice") return { [entry.name]: entry.values[entry.options?.indexOf(values[key])] ?? entry.values[0] };
  if (entry.kind === "color") return { [entry.name]: fromHex(values[key], entry.alpha) };
  if (entry.kind === "point") return { [entry.name]: [values[`${entry.name}.x`], values[`${entry.name}.y`]] };
  return { [entry.name]: values[key] };
}

/** The template's own presets as full panel values, for the Presets list. */
export function presetValues(fx) {
  return Object.fromEntries(Object.keys(fx.X_AGENTVFX?.presets ?? {}).map((name) => [name, inputGroups(fx, { preset: name }).initial]));
}

/**
 * Show the panel for the mounted effect. `templates` and `template` are the ones given to AgentVfx.mount; `preset` and `params`
 * are the starting values the page used. Returns the panel from createControls, plus `groups` (names) for a check.
 */
export function mountPanel(fx, { templates, template, preset = null, params = {}, title, storageKey } = {}) {
  const spec = templates?.[template];
  if (!spec) throw new Error(`live-panel: unknown template ${template}`);
  const { groups, entries } = inputGroups(spec.fx, { preset, params });
  if (!groups.length) throw new Error(`live-panel: ${template} has no input a person can set`);
  const keyName = storageKey ?? `agentvfx-${template}-v1`;
  try {
    // The template's own presets, offered once under Presets; deleting one sticks.
    if (!localStorage.getItem(keyName)) localStorage.setItem(keyName, JSON.stringify(presetValues(spec.fx)));
  } catch { /* storage blocked: the template presets are simply not listed */ }
  const panel = createControls({
    title: title ?? template,
    storageKey: keyName,
    groups,
    onChange(values, key) {
      const entry = entries[key];
      if (entry) fx.set(paramFor(entry, key, values));
    },
  });
  return Object.assign(panel, { groups: groups.map((g) => g.name) });
}
