// The plant graph (plant.json): what a drawing says, as data. Equipment, the items inline on each line in flow order,
// instruments, terminals and the lines that join them, each end named as `ref` plus `port`. Every later step (sizing,
// parts, layout, the round-trip check) reads this and nothing else, so a drawing read from SVG and one read from a
// picture end up in the same shape.
export const SCHEMA = '3dscenes.plant.v1';

/** Which role a lit-schematic kind plays in the plant. */
export function roleOf(kind) {
  const head = kind.split('.')[0];
  if (['valve', 'line', 'flow', 'relief'].includes(head)) return 'inline';
  if (head === 'instrument' || head === 'logic') return 'instrument';
  if (head === 'terminal') return 'terminal';
  return 'equipment';
}

/** `1"-NAOCL-102-P1` or `1 1/2"-CW-201-A1A` → size in inches, fluid, sequence, piping class. Other text is kept as is. */
export function parseLineNumber(text) {
  if (!text) return {};
  const m = /^\s*(\d+(?:\.\d+)?(?:\s+\d+\/\d+)?|\d+\/\d+)\s*(?:"|in|″)\s*-\s*([A-Z0-9]+)\s*-\s*([A-Z0-9]+)\s*-\s*([A-Z0-9]+)\s*$/iu.exec(text);
  if (!m) return { number: text };
  const size = m[1].split(/\s+/u).reduce((a, p) => a + (p.includes('/') ? Number(p.split('/')[0]) / Number(p.split('/')[1]) : Number(p)), 0);
  return { number: text, size_in: size, fluid: m[2].toUpperCase(), seq: m[3], class: m[4].toUpperCase() };
}

/** Checks a plant graph; returns a list of problems (empty when it is sound). */
export function validate(g) {
  const out = [];
  if (g?.schema !== SCHEMA) out.push(`schema must be ${SCHEMA}`);
  const ids = new Map();
  for (const group of ['equipment', 'inline', 'instruments', 'terminals']) {
    for (const n of g?.[group] ?? []) {
      if (!n.id) out.push(`${group}: an item has no id`);
      else if (ids.has(n.id)) out.push(`${n.id}: id used twice`);
      else ids.set(n.id, n);
      if (group === 'equipment' && !/^[A-Z]{1,4}-\d{2,4}[A-Z]?$/u.test(n.tag ?? '')) out.push(`${n.id}: equipment tag "${n.tag ?? ''}" is not like R-101 or P-101A`);
    }
  }
  const tags = new Map();
  for (const n of ids.values()) if (n.tag) { if (tags.has(n.tag)) out.push(`tag ${n.tag} used by ${tags.get(n.tag)} and ${n.id}`); tags.set(n.tag, n.id); }
  const lineIds = new Set((g?.lines ?? []).map((l) => l.id));
  const endOk = (e, where) => {
    if (!e?.ref) { out.push(`${where}: end not resolved`); return; }
    if (e.ref.startsWith('tap:')) { if (!lineIds.has(e.ref.slice(4))) out.push(`${where}: taps unknown line ${e.ref.slice(4)}`); return; }
    const n = ids.get(e.ref);
    if (!n) out.push(`${where}: unknown ref ${e.ref}`);
    else if (n.ports && e.port && !(e.port in n.ports)) out.push(`${where}: ${e.ref} has no port ${e.port}`);
  };
  for (const l of g?.lines ?? []) {
    endOk(l.from, `${l.id} from`);
    endOk(l.to, `${l.id} to`);
    for (const it of l.items ?? []) if (!ids.has(it) || roleOf(ids.get(it).kind) !== 'inline') out.push(`${l.id}: item ${it} is not an inline item`);
  }
  for (const i of g?.inline ?? []) if (!(g.lines ?? []).some((l) => (l.items ?? []).includes(i.id))) out.push(`${i.id}: inline ${i.kind} sits on no line`);
  return out;
}
