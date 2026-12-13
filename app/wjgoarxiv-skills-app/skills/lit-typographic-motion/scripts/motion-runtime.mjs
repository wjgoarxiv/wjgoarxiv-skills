#!/usr/bin/env node
// `node <skill dir>/scripts/motion-runtime.mjs install|status` runs the pre-warm from this skill folder. install is the only step that writes the
// motion cache: pinned engine deps (npm ci), pinned and hash-verified fonts with their licences,
// and, when asked, the librosa venv (--audio) or the word-timing plan (--word-timing). status only
// reads. A render never installs anything; an unwarmed cache is BLOCKED 14.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const USAGE = `lit-typographic-motion runtime

usage:
  node <skill dir>/scripts/motion-runtime.mjs install [--audio] [--word-timing]
  node <skill dir>/scripts/motion-runtime.mjs status [--json]

install  pre-warms the pinned engine dependencies and fonts into the LitClaude motion cache
         (outside any sandboxed session). --audio adds the librosa beat-grid venv (Tier 2);
         --word-timing prints the Tier-3 model size and pins, then stops: its aligner runtime is
         not part of this release.
status   reports what is ready and names the command that fixes anything missing.
`;

export async function main(argv, { env = process.env, stdout = process.stdout, stderr = process.stderr } = {}) {
  const [command, ...rest] = argv;
  if (!command || ["--help", "-h", "help"].includes(command)) {
    stdout.write(USAGE);
    return command ? 0 : 2;
  }
  // An install flag this script does not know (a dry-run guess, a typo) stops before anything
  // is installed rather than being ignored.
  const unknownInstallFlag = command === "install" ? rest.find((arg) => !["--audio", "--word-timing"].includes(arg)) : undefined;
  if (unknownInstallFlag !== undefined) {
    stderr.write(`unknown install option: ${unknownInstallFlag}\n${USAGE}`);
    return 2;
  }
  const runtime = await import("../engine/node/runtime.mjs");
  if (command === "status") {
    const status = runtime.runtimeStatus({ env });
    if (rest.includes("--json")) stdout.write(`${JSON.stringify(status, null, 2)}\n`);
    else stdout.write(`${runtime.formatStatus(status).join("\n")}\n`);
    return 0;
  }
  if (command === "install") {
    const audio = rest.includes("--audio");
    // Tier 3 states its download size and every pin before anything else runs; with no aligner
    // runtime in this release it stops there, having downloaded nothing.
    if (rest.includes("--word-timing")) {
      stdout.write(`${runtime.wordTimingPlan().lines.join("\n")}\n`);
      return 14;
    }
    try {
      await runtime.installRuntime({ env, audio, log: (line) => stderr.write(`motion-runtime: ${line}\n`) });
      stdout.write(`${runtime.formatStatus(runtime.runtimeStatus({ env })).join("\n")}\n`);
      stdout.write("MOTION_RUNTIME_INSTALL_PASS\n");
      return 0;
    } catch (error) {
      stderr.write(`MOTION_RUNTIME_INSTALL_FAIL: ${error.message}\n`);
      stdout.write(`Motion runtime not pre-warmed (${error.message.split("\n")[0].slice(0, 160)}); run: ${runtime.INSTALL_COMMAND}\n`);
      return 1;
    }
  }
  stderr.write(`unknown command: ${command}\n${USAGE}`);
  return 2;
}

// Real-path compare: a symlinked install path must still run main().
const invokedDirectly = (() => {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

// Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY is set at start-up (the Claude app's
// sandbox reaches the web only through its proxy), so an install there re-runs itself with it set.
const proxied = (env) => Boolean(env.HTTPS_PROXY || env.https_proxy) && !env.NODE_USE_ENV_PROXY;
if (invokedDirectly && process.argv[2] === "install" && proxied(process.env)) {
  const run = spawnSync(process.execPath, process.argv.slice(1), { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  process.exitCode = run.status ?? 1;
} else if (invokedDirectly) process.exitCode = await main(process.argv.slice(2));
