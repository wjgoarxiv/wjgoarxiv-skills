// The HTML deck as an editable PowerPoint file: read the pages, write the file, check the file.
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DeckError } from "../lib/stage.mjs";
import { extract } from "./extract.mjs";

function python(script, args) {
  const r = spawnSync("python3", [fileURLToPath(new URL(script, import.meta.url)), ...args], { encoding: "utf8" });
  if (r.error) throw new DeckError(`python3 did not start: ${r.error.message}`);
  return r;
}

export async function convert(dir) {
  const { work } = await extract(dir);
  const file = path.join(dir, "out/deck.pptx");
  rmSync(file, { force: true });
  const made = python("build.py", [work, file]);
  if (made.status || !existsSync(file)) throw new DeckError(`the PowerPoint file was not made:\n${made.stderr.trim()}`);
  const checked = python("verify.py", [work, file, path.join(dir, "private.json")]);
  return { file, pass: checked.status === 0, report: (checked.stdout + checked.stderr).trim(), ...JSON.parse(made.stdout.trim().split("\n").at(-1)) };
}
