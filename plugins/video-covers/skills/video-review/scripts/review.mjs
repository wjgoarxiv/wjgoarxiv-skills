#!/usr/bin/env node
// video-review: checks and sheets for a finished video. It reads the user's file and never writes beside it.
//   review.mjs check <file> [--out <dir>]
// A new subcommand is one entry in COMMANDS: { options (util.parseArgs spec), run({ positionals, values }) }.
// Exit codes: 0 done, 12 no ffmpeg or ffprobe, 22 input missing or unreadable, 23 output folder exists, 2 usage.
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { check, checkOptions } from "../lib/check.mjs";
import { EXIT, ExitError } from "../lib/session.mjs";

const COMMANDS = {
  check: { usage: "check <file> [--out <dir>]", options: checkOptions, run: check },
};

function usage() {
  return `usage: review.mjs <command> ...\n${Object.values(COMMANDS).map((c) => `  ${c.usage}`).join("\n")}\n`;
}

async function main(argv) {
  const command = COMMANDS[argv[0]];
  if (!command) {
    process.stderr.write(usage());
    return EXIT.USAGE;
  }
  try {
    const { values, positionals } = parseArgs({ args: argv.slice(1), options: command.options, allowPositionals: true });
    const result = await command.run({ positionals, values });
    process.stdout.write(readFileSync(result.files.txt, "utf8"));
    process.stdout.write(`report: ${result.files.json}\n`);
    return result.code;
  } catch (err) {
    if (err instanceof ExitError) {
      process.stderr.write(`${err.message}\n`);
      return err.code;
    }
    if (err?.code === "ERR_PARSE_ARGS_UNKNOWN_OPTION" || err?.code === "ERR_PARSE_ARGS_INVALID_OPTION_VALUE") {
      process.stderr.write(`${err.message}\n${usage()}`);
      return EXIT.USAGE;
    }
    throw err;
  }
}

process.exitCode = await main(process.argv.slice(2));
