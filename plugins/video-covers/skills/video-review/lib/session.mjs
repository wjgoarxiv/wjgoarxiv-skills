// Shared plumbing for every subcommand: the exit codes, tool lookup and the review-<slug> output folder.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";

export const EXIT = Object.freeze({ DONE: 0, USAGE: 2, NO_FFMPEG: 12, NO_INPUT: 22, OUT_EXISTS: 23 });

export class ExitError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** ffmpeg and ffprobe, from FFMPEG_PATH / FFPROBE_PATH or the PATH; exit 12 when either does not run. */
export function requireTools(env = process.env) {
  const tools = { ffmpeg: env.FFMPEG_PATH || "ffmpeg", ffprobe: env.FFPROBE_PATH || "ffprobe" };
  for (const [name, bin] of Object.entries(tools)) {
    const r = spawnSync(bin, ["-version"], { stdio: "ignore", env });
    if (r.error || r.status !== 0) throw new ExitError(EXIT.NO_FFMPEG, `${name} is not available (looked for "${bin}"). Install ffmpeg, which ships ffprobe, or set FFMPEG_PATH and FFPROBE_PATH.`);
  }
  return tools;
}

export function slugOf(file) {
  const slug = basename(file, extname(file)).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/gu, "");
  return slug || "video";
}

/** The input file as an absolute path; exit 22 when it is missing or not a file. */
export function resolveInput(arg) {
  if (!arg) throw new ExitError(EXIT.USAGE, "give the video file to review");
  const file = resolve(arg);
  if (!existsSync(file) || !statSync(file).isFile()) throw new ExitError(EXIT.NO_INPUT, `input file not found: ${arg}`);
  return file;
}

/**
 * Where a review writes: --out, or review-<slug> in the working directory. An existing folder is refused (23).
 * Without --out the default never lands in the input file's own folder; point --out there to want that.
 */
export function planOutput(file, out, cwd = process.cwd()) {
  const inputs = [].concat(file);
  const dir = out ? resolve(out) : join(cwd, `review-${slugOf(inputs[0])}`);
  if (existsSync(dir)) throw new ExitError(EXIT.OUT_EXISTS, `output folder already exists, not overwriting: ${dir}`);
  if (!out && inputs.some((f) => realpathSync(dirname(dir)) === realpathSync(dirname(f)))) {
    throw new ExitError(EXIT.USAGE, `the working directory is an input file's folder; pass --out <dir> to write the review there or elsewhere`);
  }
  return dir;
}

/** Create the planned folder; a folder that appeared meanwhile is still refused. */
export function createOutput(dir) {
  mkdirSync(dirname(dir), { recursive: true });
  try {
    mkdirSync(dir);
  } catch (err) {
    if (err.code === "EEXIST") throw new ExitError(EXIT.OUT_EXISTS, `output folder already exists, not overwriting: ${dir}`);
    throw err;
  }
  return dir;
}
