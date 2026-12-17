// One ffmpeg decode to a raw pipe per pass. The user's file is only read; nothing is encoded to disk.
import { spawn } from "node:child_process";
import { EXIT, ExitError } from "./session.mjs";

/** Yield every frame (never dropped or duplicated) scaled to width x height as raw gray, rgb24 or rgba bytes. Stopping early (return from the loop) ends ffmpeg. */
export async function* decodeFrames(tools, file, { width, height, pixFmt }) {
  const bytes = { gray: 1, rgb24: 3, rgba: 4 }[pixFmt] * width * height;
  const child = spawn(tools.ffmpeg, ["-v", "error", "-nostdin", "-i", file, "-map", "0:v:0", "-an", "-sn",
    "-vf", `scale=${width}:${height}:flags=area`, "-fps_mode", "passthrough", "-pix_fmt", pixFmt, "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "pipe"] });
  let err = "";
  child.stderr.on("data", (d) => { if (err.length < 4000) err += d; });
  const closed = new Promise((res) => child.on("close", res));
  let carry = Buffer.alloc(0);
  try {
    for await (const chunk of child.stdout) {
      carry = carry.length ? Buffer.concat([carry, chunk]) : chunk;
      let at = 0;
      while (carry.length - at >= bytes) {
        yield carry.subarray(at, at + bytes);
        at += bytes;
      }
      carry = carry.subarray(at);
    }
    const status = await closed;
    if (status !== 0) throw new ExitError(EXIT.NO_INPUT, `ffmpeg could not decode the file: ${err.trim().split("\n")[0]}`);
  } finally {
    if (child.exitCode === null) child.kill();
  }
}

/** The grey review proxy: every frame at about 96 x 54 (54 x 96 for a portrait file), as one flat array. */
export async function decodeProxy(tools, file, { width, height }) {
  const [w, h] = width >= height ? [96, 54] : [54, 96];
  const frames = [];
  for await (const f of decodeFrames(tools, file, { width: w, height: h, pixFmt: "gray" })) frames.push(Buffer.from(f));
  return { width: w, height: h, count: frames.length, data: Buffer.concat(frames) };
}
