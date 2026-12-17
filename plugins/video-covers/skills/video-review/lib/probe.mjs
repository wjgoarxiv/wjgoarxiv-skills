// ffprobe reads: stream facts and the video packet times.
import { spawnSync } from "node:child_process";
import { EXIT, ExitError } from "./session.mjs";

const MAX = 1 << 28;

function ffprobe(tools, args) {
  const r = spawnSync(tools.ffprobe, ["-v", "error", ...args], { encoding: "utf8", maxBuffer: MAX });
  if (r.error || r.status !== 0) throw new ExitError(EXIT.NO_INPUT, `ffprobe could not read the file: ${(r.stderr || r.error?.message || "").trim().split("\n")[0]}`);
  return r.stdout;
}

const ratio = (text) => {
  const [n, d] = String(text ?? "").split("/").map(Number);
  return n > 0 && d > 0 ? n / d : n > 0 && d === undefined ? n : 0;
};

/** First video stream: size, frame rate, codec and the container-side colour fields. */
export function probeStream(tools, file) {
  const fields = "codec_name,width,height,r_frame_rate,avg_frame_rate,nb_frames,duration,pix_fmt,color_range,color_space,color_transfer,color_primaries";
  const json = JSON.parse(ffprobe(tools, ["-select_streams", "v:0", "-show_entries", `stream=${fields}`, "-of", "json", file]));
  const s = json.streams?.[0];
  if (!s) throw new ExitError(EXIT.NO_INPUT, "the file has no video stream");
  const fps = ratio(s.avg_frame_rate) || ratio(s.r_frame_rate);
  return {
    codec: s.codec_name,
    width: s.width,
    height: s.height,
    fps,
    declaredFrames: Number(s.nb_frames) || null,
    duration: Number(s.duration) || null,
    container: { range: s.color_range, matrix: s.color_space, transfer: s.color_transfer, primaries: s.color_primaries },
  };
}

/** Presentation times (s) of the video packets, ascending. */
export function probePackets(tools, file) {
  const out = ffprobe(tools, ["-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", file]);
  return out.split("\n").map((l) => l.split(",")[0].trim()).filter((v) => v !== "").map(Number).filter(Number.isFinite).sort((a, b) => a - b);
}
