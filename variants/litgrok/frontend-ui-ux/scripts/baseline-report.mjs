// What the probe of this edition needs around interface-probe-baseline.mjs: reading a long answer out of the page, and
// printing known findings apart from new ones.

const ANSWER_PART = 16_000;

// Runs `expression` (it gives a JSON string) in the page and returns the parsed value. The browser driver may print 64 KB at a
// time, so the answer waits in the page and is read in parts. `ask` runs one script and gives its value; each part starts
// with "~", so an `ask` that parses JSON by itself leaves it alone.
export async function readLong(ask, expression) {
  const length = Number(await ask(`(() => { window.__probeAnswer = (${expression}).replace(/[\\ud800-\\udfff]/g, (unit) => "\\\\u" + unit.charCodeAt(0).toString(16)); return String(window.__probeAnswer.length); })()`));
  let answer = "";
  while (answer.length < length) {
    const part = String(await ask(`"~" + window.__probeAnswer.slice(${answer.length}, ${answer.length + ANSWER_PART})`)).slice(1);
    if (!part) throw new Error("the page changed while it was read");
    answer += part;
  }
  return JSON.parse(answer);
}

export const KNOWN_HEADING = "Already there before this edit (reported, not blocking; fix one only when it is part of the request):";

// The first places of each rule, then one line that counts the others.
export function capRows(rows, print, perRule = 12) {
  const seen = new Map();
  const shown = rows.filter((row) => { const at = (seen.get(row.rule) ?? 0) + 1; seen.set(row.rule, at); return at <= perRule; });
  return shown.flatMap((row, index) => {
    const more = seen.get(row.rule) - perRule;
    const last = !shown.slice(index + 1).some((other) => other.rule === row.rule);
    return last && more > 0 ? [print(row), `| ${row.severity} | ${row.rule} | ${more} more place(s), listed in the JSON report | | |`] : [print(row)];
  });
}

// One line per picture to open, with the picture of the baseline beside it.
export function pictureLines(manifest, ids = ["1440", "390", "320"]) {
  const before = new Map((manifest.baseline?.screenshots ?? []).map(({ viewport, path }) => [viewport, path]));
  return (manifest.screenshots ?? []).filter(({ viewport }) => ids.includes(viewport))
    .map((shot) => `- ${shot.viewport}: ${before.has(shot.viewport) ? `before ${before.get(shot.viewport)}, after ` : ""}${shot.path}`);
}

// Without a design lock the page has its own look, so the questions about the moment and the kit ask about that look.
const OWN_LOOK = new Map([
  ["LOOK-1", "One focal point: what this screen is for is where the eye lands first at 1440 and at 390; nothing else competes with it."],
  ["LOOK-4", "Same family: every changed part uses the project's own components, colours and spacing; nothing looks pasted in from another product."],
]);
export const lookLines = (rubric, locked) => rubric.map(([id, text]) => `${id} ${(locked ? null : OWN_LOOK.get(id)) ?? text}`);
