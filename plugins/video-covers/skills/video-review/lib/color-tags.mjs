// COLOR-TAGS: the four colour values read in two places, the first coded picture and the container, against
// limited BT.709 (primaries 1, transfer 1, matrix 1, range 0).
import { spawnSync } from "node:child_process";

export const COLOR_TAGS = Object.freeze({ primaries: 1, transfer: 1, matrix: 1, range: 0 });

const NAMES = Object.freeze({
  primaries: { 1: "bt709", 4: "bt470m", 5: "bt470bg", 6: "smpte170m", 7: "smpte240m", 8: "film", 9: "bt2020", 10: "smpte428", 11: "smpte431", 12: "smpte432" },
  transfer: { 1: "bt709", 4: "gamma22", 5: "gamma28", 6: "smpte170m", 7: "smpte240m", 8: "linear", 13: "iec61966-2-1", 14: "bt2020-10", 15: "bt2020-12", 16: "smpte2084", 18: "arib-std-b67" },
  matrix: { 0: "gbr", 1: "bt709", 4: "fcc", 5: "bt470bg", 6: "smpte170m", 7: "smpte240m", 8: "ycgco", 9: "bt2020nc", 10: "bt2020c" },
  range: { 0: "tv", 1: "pc" },
});
const FIELDS = ["primaries", "transfer", "matrix", "range"];
const nameOf = (field, value) => NAMES[field][value] ?? String(value);

// Header field names for H.264 / HEVC (VUI) and AV1 (colour config), as ffmpeg's trace_headers prints them.
const TRACE = {
  primaries: /\b(?:colou?r_primaries)\b.*= (\d+)\s*$/u,
  transfer: /\b(?:transfer_characteristics)\b.*= (\d+)\s*$/u,
  matrix: /\b(?:matrix_coefficients)\b.*= (\d+)\s*$/u,
  range: /\b(?:video_full_range_flag|color_range)\b.*= (\d+)\s*$/u,
};

/** Pure: the four values from trace_headers text. A value never printed, or "unspecified" (2), is null. */
export function parseTrace(text) {
  const out = { primaries: null, transfer: null, matrix: null, range: null };
  for (const line of text.split("\n")) {
    for (const field of FIELDS) {
      if (out[field] !== null) continue;
      const m = TRACE[field].exec(line);
      if (m) out[field] = field !== "range" && Number(m[1]) === 2 ? null : Number(m[1]);
    }
  }
  return out;
}

/** Pure: the container side from ffprobe's stream fields (names such as "bt709", "tv"; "unknown" is unread). */
export function fromProbe(stream) {
  const invert = (field, name) => {
    if (!name || name === "unknown" || name === "unspecified") return null;
    const hit = Object.entries(NAMES[field]).find(([, n]) => n === name);
    return hit ? Number(hit[0]) : name;
  };
  return {
    primaries: invert("primaries", stream.primaries),
    transfer: invert("transfer", stream.transfer),
    matrix: invert("matrix", stream.matrix),
    range: invert("range", stream.range),
  };
}

/** The first coded picture's header values; all null when ffmpeg cannot trace the codec. */
export function readBitstream(tools, file) {
  const r = spawnSync(tools.ffmpeg, ["-v", "trace", "-nostdin", "-i", file, "-map", "0:v:0", "-c", "copy", "-bsf:v", "trace_headers", "-frames:v", "1", "-f", "null", "-"],
    { encoding: "utf8", maxBuffer: 1 << 28 });
  return parseTrace(`${r.stderr ?? ""}\n${r.stdout ?? ""}`);
}

const describe = (side) => FIELDS.map((f) => `${f} ${side[f] === null ? "not read" : nameOf(f, side[f])}`).join(", ");

/** Pure: the report entry from the two reads. */
export function judgeColorTags({ bitstream, container }) {
  const sides = { "first coded picture": bitstream, container };
  const bad = [];
  const unread = [];
  for (const [side, values] of Object.entries(sides)) {
    const wrong = FIELDS.filter((f) => values[f] !== null && values[f] !== COLOR_TAGS[f]);
    if (wrong.length) bad.push(`${side} (${wrong.map((f) => `${f} ${nameOf(f, values[f])}, want ${nameOf(f, COLOR_TAGS[f])}`).join("; ")})`);
    const missing = FIELDS.filter((f) => values[f] === null);
    if (missing.length) unread.push(`${side}: ${missing.join(", ")}`);
  }
  const tail = unread.length ? ` Not read: ${unread.join("; ")}.` : "";
  if (bad.length) return { id: "COLOR-TAGS", status: "WARN", detail: `${bad.join(" and ")} disagrees with limited BT.709.${tail}` };
  if (unread.length) return { id: "COLOR-TAGS", status: "INFO", detail: `partial: nothing read disagrees with limited BT.709. Not read: ${unread.join("; ")}.` };
  return { id: "COLOR-TAGS", status: "PASS", detail: `first coded picture and container both say limited BT.709 (${describe(bitstream)}).` };
}
