// report.json and report.txt, and the mm:ss.ff timecode every finding uses.
import { writeFileSync } from "node:fs";
import { join } from "node:path";

/** mm:ss.ff for a time in seconds on a clip of `fps` frames per second (ff is the frame within the second). */
export function timecode(seconds, fps) {
  const base = Math.max(1, Math.round(fps));
  const total = Math.max(0, Math.round(seconds * fps));
  const s = Math.floor(total / base);
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}.${pad(total % base, base > 99 ? 3 : 2)}`;
}

/** The lines `check` prints and stores. */
export function renderText({ command, input, facts, entries }) {
  const width = Math.max(...entries.map((e) => e.id.length));
  const lines = [`video-review ${command}`, `input: ${input}`];
  if (facts) lines.push(`facts: ${facts}`);
  lines.push("");
  for (const e of entries) lines.push(`${e.id.padEnd(width)}  ${e.status.padEnd(4)}  ${e.detail}`);
  return `${lines.join("\n")}\n`;
}

/** Write both files into an existing folder; returns their paths. */
export function writeReport(dir, { command, input, facts, entries }) {
  const json = join(dir, "report.json");
  const txt = join(dir, "report.txt");
  writeFileSync(json, `${JSON.stringify({ command, input, entries }, null, 2)}\n`);
  writeFileSync(txt, renderText({ command, input, facts, entries }));
  return { json, txt };
}
