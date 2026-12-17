// `check <file> [--out <dir>]`: COLOR-TAGS, CADENCE, SPIKES and FLASH-AUDIT on a finished video.
import { statSync } from "node:fs";
import { cadenceEntry } from "./cadence.mjs";
import { judgeColorTags, fromProbe, readBitstream } from "./color-tags.mjs";
import { decodeFrames, decodeProxy } from "./decode.mjs";
import { FlashDetector, LINEAR_LUT, auditRecords, cellsFromRgba, gridFor } from "./flash.mjs";
import { probePackets, probeStream } from "./probe.mjs";
import { timecode, writeReport } from "./report.mjs";
import { EXIT, ExitError, createOutput, planOutput, requireTools, resolveInput } from "./session.mjs";
import { changesOf, spikesEntry } from "./spikes.mjs";

/** FLASH-AUDIT as INFO: the film skill's detector over the decoded frames, worst 1 s window. */
async function flashAuditEntry(tools, file, stream, at) {
  const grid = gridFor(stream.width, stream.height);
  const [w, h] = [grid.gw * 2, grid.gh * 2];
  const detector = new FlashDetector(grid);
  const records = [];
  for await (const frame of decodeFrames(tools, file, { width: w, height: h, pixFmt: "rgba" })) records.push(detector.push(cellsFromRgba(frame, w, h, LINEAR_LUT, grid)));
  const { general, red, pass } = auditRecords(records, stream.fps, { loop: false });
  const one = (name, worst) => `${name}: ${worst.flashes} flash(es) in the worst 1 s window${worst.flashes ? ` from ${at(worst.startFrame)}` : ""}`;
  return { id: "FLASH-AUDIT", status: "INFO", detail: `${one("general", general)}; ${one("red", red)}; the film skill's limit is 3 of each per second, ${pass ? "within it" : "exceeded"}.` };
}

export const checkOptions = { out: { type: "string" } };

/** Run the check; returns { code, text } after writing the review folder. */
export async function check({ positionals, values }) {
  const file = resolveInput(positionals[0]);
  const dir = planOutput(file, values.out);
  const tools = requireTools();

  const stream = probeStream(tools, file);
  const packets = probePackets(tools, file);
  const fps = stream.fps || 30;
  const proxy = await decodeProxy(tools, file, stream);
  if (!proxy.count) throw new ExitError(EXIT.NO_INPUT, "no video frames could be decoded");
  const times = packets.length === proxy.count ? packets : Array.from({ length: proxy.count }, (_, i) => i / fps);
  const at = (i) => timecode(times[i] ?? i / fps, fps);
  const changes = changesOf(proxy);

  const cadence = cadenceEntry({ times, fps, changes, at });
  const repeatRanges = cadence.allRanges ?? cadence.frames ?? [];
  const entries = [
    judgeColorTags({ bitstream: readBitstream(tools, file), container: fromProbe(stream.container) }),
    cadence,
    spikesEntry({ proxy, changes, at, repeatRanges }),
    await flashAuditEntry(tools, file, stream, at),
  ];

  createOutput(dir);
  const facts = `${stream.codec} ${stream.width}x${stream.height}, ${fps.toFixed(3)} fps, ${proxy.count} frames, last frame at ${timecode(times[times.length - 1] ?? 0, fps)}, ${(statSync(file).size / 1e6).toFixed(1)} MB`;
  const written = writeReport(dir, { command: "check", input: file, facts, entries });
  return { code: EXIT.DONE, dir, files: written, entries };
}
