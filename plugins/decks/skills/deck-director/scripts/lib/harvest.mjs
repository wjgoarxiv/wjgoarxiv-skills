import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DeckError } from "./stage.mjs";

const SCRIPT = fileURLToPath(new URL("../harvest.py", import.meta.url));

/** Run harvest.py in the plugin's office runtime. Returns its exit code. */
export function harvest(dir, sources) {
  if (!sources.length) throw new DeckError("name at least one PPTX, PDF, picture or folder");
  const r = spawnSync("python3", [SCRIPT, dir, ...sources], { stdio: "inherit" });
  if (r.error) throw new DeckError(`python3 did not start: ${r.error.message}`);
  return r.status ?? 1;
}
