// Scores a plant graph read from a picture against the true graph (from the SVG, or a confirmed file). Used to measure
// how well drawings that are only pictures are read, and to show the user what is still missing before a build.

/** Equipment tags and tagged inline or instrument items. */
const tagsOf = (g) => new Set([...g.equipment, ...g.inline, ...g.instruments].map((n) => n.tag).filter(Boolean));

/** A line end named by the equipment or terminal it meets, ignoring port names (a picture rarely shows them). */
function endName(g, e) {
  if (!e?.ref) return '?';
  if (e.ref.startsWith('tap:')) return `tap(${lineKey(g.lines.find((l) => l.id === e.ref.slice(4)))})`;
  const n = [...g.equipment, ...g.inline, ...g.instruments, ...g.terminals].find((x) => x.id === e.ref);
  if (!n) return '?';
  return n.tag ?? `${n.kind}${n.text?.length ? `:${n.text.join(' ')}` : ''}`;
}
function lineKey(l) { return l ? (l.number ?? `${l.kind}`) : '?'; }

/** Process connections as unordered pairs "A — B", one per process line (signal lines are left out). */
export function connections(g) {
  const out = new Set();
  for (const l of g.lines) {
    if (l.kind?.startsWith('signal')) continue;
    out.add([endName(g, l.from), endName(g, l.to)].sort().join(' — '));
  }
  return out;
}

const pr = (truth, got) => {
  const hit = [...got].filter((x) => truth.has(x)).length;
  return { recall: truth.size ? hit / truth.size : 1, precision: got.size ? hit / got.size : 1, missing: [...truth].filter((x) => !got.has(x)), extra: [...got].filter((x) => !truth.has(x)) };
};

/** { tags, connections, inline } recall/precision with the missing and extra items listed. */
export function score(read, truth) {
  const inlineSeq = (g) => new Set(g.lines.filter((l) => l.number && l.items?.length).map((l) => `${l.number}: ${l.items.map((id) => g.inline.find((i) => i.id === id)?.kind).join(' > ')}`));
  return { tags: pr(tagsOf(truth), tagsOf(read)), connections: pr(connections(truth), connections(read)), inline: pr(inlineSeq(truth), inlineSeq(read)) };
}
