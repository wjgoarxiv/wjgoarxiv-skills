import { existsSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

// Where a path really is, links followed. The part that does not exist yet is added as it is written.
export function realPlace(path) {
  const rest = [];
  let at = resolve(path);
  while (!existsSync(at)) { rest.unshift(basename(at)); at = dirname(at); }
  return join(realpathSync(at), ...rest);
}
