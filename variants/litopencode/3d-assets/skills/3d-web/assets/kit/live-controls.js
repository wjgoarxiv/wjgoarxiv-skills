// Live controls: a small, dependency-free panel that turns the main parameters of a browser piece into sliders, selects,
// toggles and colour pickers, with presets (saved in localStorage, exported and imported as JSON) and a before/after
// switch. It does not know about three.js or any other library, so any page can use it.
//
//   import { createControls } from '/kit/live-controls.js';
//   const panel = createControls({ title: 'Scene', storageKey: 'my-piece-v1', groups: [...], onChange(values, key) {} });
//
// A group is { name, params: [{ key, label, value, min, max, step, unit }] }. A param's type is 'range' (default),
// 'select' (options), 'toggle' or 'color'. Loading this file with <script type="module"> also sets window.LiveControls.
// URL: ?controls=0 starts the panel hidden. Keys: H hides or shows it, B switches before/after.
const CSS = `
#live-controls{position:fixed;top:0;right:0;bottom:0;width:288px;max-width:100vw;box-sizing:border-box;overflow-y:auto;
  z-index:2147483000;padding:10px 12px 14px;background:rgba(18,18,22,.92);color:#ececf0;border-left:1px solid #3a3a44;
  font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color-scheme:dark}
#live-controls[hidden]{display:none}
#live-controls *{box-sizing:border-box}
#live-controls h2{margin:0 0 8px;font-size:14px;font-weight:600;display:flex;align-items:center;justify-content:space-between}
#live-controls button{font:inherit;color:inherit;background:#2c2c36;border:1px solid #4a4a58;border-radius:4px;padding:3px 8px;cursor:pointer}
#live-controls button:hover{background:#383846}
#live-controls button[aria-pressed="true"]{background:#d9a441;border-color:#d9a441;color:#14110a}
#live-controls :focus-visible{outline:2px solid #7fb4ff;outline-offset:1px}
#live-controls .lc-bar,#live-controls .lc-row-actions{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
#live-controls details{border-top:1px solid #34343e;padding:4px 0}
#live-controls summary{cursor:pointer;font-weight:600;padding:4px 0}
#live-controls .lc-param{display:grid;grid-template-columns:1fr auto;gap:2px 8px;align-items:center;margin:6px 0}
#live-controls .lc-param label{grid-column:1}
#live-controls .lc-param output{grid-column:2;font-variant-numeric:tabular-nums;color:#b8b8c4}
#live-controls .lc-param .lc-input{grid-column:1 / 3}
#live-controls input[type=range]{width:100%;margin:0}
#live-controls input[type=color]{width:100%;height:26px;padding:0;border:1px solid #4a4a58;background:none}
#live-controls select,#live-controls input[type=text],#live-controls textarea{width:100%;font:inherit;color:inherit;background:#1d1d25;border:1px solid #4a4a58;border-radius:4px;padding:3px 6px}
#live-controls textarea{height:70px;font:11px/1.3 ui-monospace,monospace;resize:vertical}
#live-controls .lc-presets{border-top:1px solid #34343e;margin-top:8px;padding-top:6px}
#live-controls .lc-note{color:#9a9aa8;font-size:12px;margin:4px 0 0}
`;

const decimals = (step) => (String(step).split('.')[1] ?? '').length;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...kids);
  return e;
}

export function createControls({ title = 'Controls', storageKey = 'live-controls', groups = [], onChange = () => {} } = {}) {
  if (typeof document === 'undefined') throw new Error('live-controls needs a browser document');
  document.getElementById('live-controls')?.remove();
  if (!document.getElementById('live-controls-style')) document.head.append(el('style', { id: 'live-controls-style', text: CSS }));

  const params = groups.flatMap((g) => g.params);
  const defs = new Map(params.map((p) => [p.key, { type: 'range', ...p }]));
  const defaults = Object.fromEntries(params.map((p) => [p.key, p.value]));
  const values = { ...defaults };
  let before = { ...defaults };
  let held = null; // the current values, kept aside while the before snapshot is shown
  let hidden = new URLSearchParams(location.search).get('controls') === '0';
  const ui = new Map(); // key -> { input, out }
  const uid = `lc${Math.random().toString(36).slice(2, 7)}`;

  const fmt = (p, v) => `${p.type === 'range' ? Number(v).toFixed(decimals(p.step ?? 1)) : v}${p.unit ? ` ${p.unit}` : ''}`;
  const coerce = (p, v) => {
    if (p.type === 'toggle') return Boolean(v);
    if (p.type === 'range') return Math.min(p.max, Math.max(p.min, Number(v)));
    return String(v);
  };
  const paint = (key) => {
    const p = defs.get(key);
    const { input, out } = ui.get(key);
    if (p.type === 'toggle') input.checked = values[key]; else input.value = values[key];
    out.textContent = p.type === 'toggle' ? (values[key] ? 'on' : 'off') : fmt(p, values[key]);
  };
  const apply = (key, v, notify = true) => {
    const p = defs.get(key);
    if (!p) throw new Error(`live-controls: unknown parameter ${key}`);
    const next = coerce(p, v);
    if (same(values[key], next)) { paint(key); return false; }
    values[key] = next;
    paint(key);
    if (notify) onChange(values, key);
    return true;
  };
  const applyAll = (next) => { for (const [k, v] of Object.entries(next)) if (defs.has(k)) apply(k, v); };

  // Before/after. Any edit made while "before" is showing first puts the current values back.
  const syncCompareButton = () => { compareBtn.setAttribute('aria-pressed', String(held !== null)); compareBtn.textContent = held ? 'Showing before' : 'Before / after'; };
  const compare = (on = held === null) => {
    if (on && !held) { held = { ...values }; applyAll(before); }
    else if (!on && held) { const back = held; held = null; applyAll(back); }
    syncCompareButton();
    return held !== null;
  };
  const leaveCompare = () => { if (held) compare(false); };
  const set = (key, v) => { leaveCompare(); apply(key, v); };
  const pinBefore = () => { before = { ...(held ?? values) }; };
  const resetGroup = (g) => { leaveCompare(); for (const p of g.params) apply(p.key, defaults[p.key]); };

  // Presets, stored as { name: values } under storageKey.
  const read = () => { try { return JSON.parse(localStorage.getItem(storageKey)) ?? {}; } catch { return {}; } };
  const write = (all) => { try { localStorage.setItem(storageKey, JSON.stringify(all)); } catch { /* storage blocked: presets last until reload */ } };
  const listPresets = () => Object.keys(read());
  const refreshPresets = (pick) => {
    presetSelect.replaceChildren(...listPresets().map((n) => el('option', { value: n, text: n })));
    if (pick) presetSelect.value = pick;
  };
  const savePreset = (name) => {
    name = String(name ?? '').trim();
    if (!name) return false;
    write({ ...read(), [name]: { ...(held ?? values) } });
    refreshPresets(name);
    return true;
  };
  const loadPreset = (name) => {
    const p = read()[name];
    if (!p) return false;
    leaveCompare();
    applyAll(p);
    return true;
  };
  const deletePreset = (name) => {
    const all = read();
    if (!(name in all)) return false;
    delete all[name];
    write(all);
    refreshPresets();
    return true;
  };
  const exportJSON = () => JSON.stringify({ storageKey, values: { ...(held ?? values) }, presets: read() }, null, 2);
  const importJSON = (text) => {
    const data = JSON.parse(text);
    if (data.presets && typeof data.presets === 'object') { write({ ...read(), ...data.presets }); refreshPresets(); }
    if (data.values && typeof data.values === 'object') { leaveCompare(); applyAll(data.values); }
  };

  // DOM
  const root = el('div', { id: 'live-controls', 'data-live-controls': true, role: 'region', 'aria-label': `${title} controls` });
  const compareBtn = el('button', { type: 'button', 'aria-pressed': 'false', title: 'Swap to the before values and back (B)', onclick: () => compare() });
  root.append(
    el('h2', {}, el('span', { text: title }), el('button', { type: 'button', 'aria-label': 'Hide controls (H)', title: 'Hide (H)', text: '\u00d7', onclick: () => hide() })),
    el('div', { class: 'lc-bar' }, compareBtn, el('button', { type: 'button', title: 'Make the current values the before snapshot', text: 'Pin as before', onclick: pinBefore })),
  );
  for (const g of groups) {
    const body = el('details', { open: true, 'data-group': g.name }, el('summary', { text: g.name }));
    for (const raw of g.params) {
      const p = defs.get(raw.key);
      const id = `${uid}-${p.key}`;
      let input;
      if (p.type === 'select') input = el('select', { id }, ...p.options.map((o) => el('option', { value: o, text: o })));
      else if (p.type === 'toggle') input = el('input', { id, type: 'checkbox' });
      else if (p.type === 'color') input = el('input', { id, type: 'color' });
      else input = el('input', { id, type: 'range', min: p.min, max: p.max, step: p.step ?? 1 });
      input.dataset.key = p.key;
      const out = el('output', { for: id });
      const evt = p.type === 'select' || p.type === 'toggle' ? 'change' : 'input';
      input.addEventListener(evt, () => set(p.key, p.type === 'toggle' ? input.checked : input.value));
      const row = el('div', { class: 'lc-param', title: 'Double-click to reset' }, el('label', { for: id, text: p.label }), out, el('div', { class: 'lc-input' }, input));
      row.addEventListener('dblclick', () => set(p.key, defaults[p.key]));
      ui.set(p.key, { input, out });
      body.append(row);
    }
    body.append(el('div', { class: 'lc-row-actions' }, el('button', { type: 'button', text: 'Reset group', 'aria-label': `Reset ${g.name}`, onclick: () => resetGroup(g) })));
    root.append(body);
  }
  const nameInput = el('input', { type: 'text', id: `${uid}-name`, placeholder: 'Preset name', 'aria-label': 'Preset name' });
  const presetSelect = el('select', { id: `${uid}-presets`, 'aria-label': 'Saved presets' });
  const transfer = el('textarea', { 'aria-label': 'Presets as JSON', placeholder: 'Presets as JSON: Export fills this, Import reads it', spellcheck: 'false' });
  const note = el('p', { class: 'lc-note', role: 'status' });
  const say = (t) => { note.textContent = t; };
  root.append(el('div', { class: 'lc-presets' },
    el('strong', { text: 'Presets' }),
    el('div', { class: 'lc-row-actions' }, nameInput, el('button', { type: 'button', text: 'Save', onclick: () => say(savePreset(nameInput.value) ? `Saved ${nameInput.value.trim()}` : 'Type a name first') })),
    el('div', { class: 'lc-row-actions' }, presetSelect,
      el('button', { type: 'button', text: 'Load', onclick: () => say(loadPreset(presetSelect.value) ? `Loaded ${presetSelect.value}` : 'No preset selected') }),
      el('button', { type: 'button', text: 'Delete', onclick: () => { const n = presetSelect.value; say(deletePreset(n) ? `Deleted ${n}` : 'No preset selected'); } })),
    el('div', { class: 'lc-row-actions' },
      el('button', { type: 'button', text: 'Export', onclick: () => { transfer.value = exportJSON(); transfer.select(); say('Exported below; copy it'); } }),
      el('button', { type: 'button', text: 'Import', onclick: () => { try { importJSON(transfer.value); say('Imported'); } catch (e) { say(`Not valid JSON: ${e.message}`); } } })),
    transfer, note,
    el('p', { class: 'lc-note', text: 'H hides this panel, B swaps before and after, double-click a control to reset it.' }),
  ));
  for (const g of groups) for (const p of g.params) paint(p.key);
  refreshPresets();
  syncCompareButton();

  const state = {
    groups: groups.map((g) => g.name), params: params.length, presets: true, compare: true, hidden,
    hide: () => hide(), show: () => show(),
  };
  const setHidden = (h) => { hidden = h; root.hidden = h; state.hidden = h; };
  const hide = () => setHidden(true);
  const show = () => setHidden(false);
  setHidden(hidden);

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/u.test(t.tagName)) && !(t.type === 'range' || t.type === 'checkbox' || t.type === 'color')) return;
    const k = e.key.toLowerCase();
    if (k === 'h') { hidden ? show() : hide(); } else if (k === 'b') compare();
  };
  document.addEventListener('keydown', onKey);
  document.body.append(root);
  window.__liveControls = state;

  const destroy = () => {
    document.removeEventListener('keydown', onKey);
    root.remove();
    if (window.__liveControls === state) delete window.__liveControls;
  };
  return {
    values, set, pinBefore, compare, hide, show, destroy, root,
    savePreset, loadPreset, deletePreset, listPresets, exportJSON, importJSON,
    get comparing() { return held !== null; },
  };
}

if (typeof window !== 'undefined') window.LiveControls = { createControls };
