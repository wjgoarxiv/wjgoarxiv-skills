#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inspectPage } from "./probe-page.mjs";
import { staticScan } from "./probe-static.mjs";
import { KEEP_RULES, applyBaseline, loadBaseline, readInventory } from "./interface-probe-baseline.mjs";
import { KNOWN_HEADING, capRows, lookLines, pictureLines, readLong } from "./baseline-report.mjs";
import { DS_RULES, LOCK_LIMITS, findLock, measureLock } from "./probe-lock.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const input = option("--path") ?? option("--url");
const output = option("--out") ? resolve(option("--out")) : null;
if (!input || !output) { process.stderr.write("Usage: probe.mjs --path FILE|DIR or --url LOOPBACK --out DIR [--lock design.lock.json] [--baseline EARLIER_probe.json] [--viewports ids]\n"); process.exit(2); }
// A baseline is an earlier probe.json: what it already found does not count towards exit 1; new and changed findings do.
const earlier = args.includes("--baseline") ? loadBaseline(option("--baseline") ?? "", output) : null;
if (earlier?.error) { process.stdout.write(`BLOCKED: baseline unusable: ${earlier.error}\n`); process.exit(2); }
const spec = JSON.parse(readFileSync(join(here, "probe-thresholds.json"), "utf8"));
const session = `uiux-${process.pid}-${Date.now()}`;
const browserEnv = { ...process.env, AGENT_BROWSER_HIDE_SCROLLBARS: "true", AGENT_BROWSER_IDLE_TIMEOUT_MS: "120000" };
delete browserEnv.AGENT_BROWSER_ALLOW_FILE_ACCESS;
// The fixed look rubric printed under every rendered run: concrete questions a screenshot answers.
const LOOK_RUBRIC = [
  ["LOOK-1", "One focal point: the signature moment (data-ui-moment) is where the eye lands first at 1440 and at 390; nothing else competes with it."],
  ["LOOK-2", "Shared edges: section content starts on the same left edge at 1440; no block floats on a width of its own."],
  ["LOOK-3", "Grouping by space: gaps between groups are visibly larger than gaps inside them; no empty band separates nothing."],
  ["LOOK-4", "Kit, not costume: every block is a kit part or a page rule on the locked tokens; nothing decorative without a job."],
  ["LOOK-5", "Composed mobile: at 390 and 320 the title breaks well, navigation and tables stay usable, nothing is a squeezed desktop."],
  ["LOOK-6", "Specific content: names, numbers and copy belong to this brief; no filler and no leftover slot."],
];
const subset = option("--viewports") ? new Set(option("--viewports").split(",").map((id) => id.trim()).filter(Boolean)) : null;
const blockedRules = ["RS-001", "RS-002", "RS-003", "RS-004", "RS-006", "RS-007", "CF-201", "CF-202", "CF-701"];

function entryFor(pathname) {
  const root = resolve(pathname);
  if (!existsSync(root) || lstatSync(root).isSymbolicLink()) return null;
  if (statSync(root).isFile()) return root.endsWith(".html") ? root : null;
  for (const rel of ["dist/index.html", "build/index.html", "out/index.html", "index.html"]) {
    const file = join(root, rel);
    if (existsSync(file) && statSync(file).isFile() && !lstatSync(file).isSymbolicLink()) return file;
  }
  return null;
}

function localUrl(value) {
  try { const url = new URL(value); return url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname); } catch { return false; }
}

// The first call starts the driver's daemon, which inherits stdout and stderr. On Windows "close" then
// waits for the daemon's copies of those pipes until the timeout kills a call that already finished, so
// there the output goes to owned files, read back when the direct child exits.
function run(command, parts, stdin = "", timeout = 20_000) {
  return new Promise((done) => {
    const windows = process.platform === "win32";
    const outDir = windows ? mkdtempSync(join(tmpdir(), "lo-uiux-out-")) : null;
    const files = windows ? [join(outDir, "stdout"), join(outDir, "stderr")] : [];
    const fds = files.map((file) => openSync(file, "w"));
    let child;
    try {
      child = spawn(command, parts, { env: browserEnv, stdio: ["pipe", fds[0] ?? "pipe", fds[1] ?? "pipe"] });
    } finally {
      for (const fd of fds) closeSync(fd);
    }
    let stdout = "", stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeout);
    const settle = (result) => {
      clearTimeout(timer);
      if (windows) {
        try { [stdout, stderr] = files.map((file) => readFileSync(file, "utf8")); } catch { /* keep what was read */ }
        // The daemon can still hold the files open; their content was already read.
        try { rmSync(outDir, { recursive: true, force: true }); } catch { /* left for the OS temp cleaner */ }
      }
      done({ ...result, stdout, stderr });
    };
    child.stdout?.on("data", (data) => { stdout += data; });
    child.stderr?.on("data", (data) => { stderr += data; });
    child.on("error", (error) => settle({ status: 2, error }));
    child.on(windows ? "exit" : "close", (status) => settle({ status }));
    child.stdin.end(stdin);
  });
}

async function browser(command, parts, stdin) {
  browserAttempted = true;
  const result = await run(command, ["--session", session, ...parts], stdin);
  if (result.status !== 0 || result.error) throw new Error(`${parts.join(" ")}: ${(result.stderr || result.error?.message || "failed").trim().slice(-300)}`);
  return result.stdout.trim();
}

const readPage = (command, expression) => readLong(async (script) => parseEval(await browser(command, ["eval", "--stdin"], script)), expression);

function parseEval(value) {
  let result = JSON.parse(value);
  if (typeof result === "string") { try { result = JSON.parse(result); } catch { /* plain text */ } }
  return result;
}

function startServer(root) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [join(here, "probe-server.mjs"), root], { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    const timer = setTimeout(() => { child.kill("SIGKILL"); fail(new Error("static server did not start")); }, 10_000);
    child.stdout.on("data", (data) => {
      output += data;
      const match = output.match(/LISTENING (\d+)/u);
      if (match) { clearTimeout(timer); done({ child, port: Number(match[1]) }); }
    });
    child.on("error", (error) => { clearTimeout(timer); fail(error); });
    child.on("exit", (code) => { if (!/LISTENING \d+/u.test(output)) { clearTimeout(timer); fail(new Error(`static server exited ${code}`)); } });
  });
}

function writeReport(manifest, findings) {
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, "probe.json"), `${JSON.stringify({ manifest, findings, inventory }, null, 2)}\n`);
  const rows = ["| Severity | Rule | Where | Measured | Fix |", "| --- | --- | --- | --- | --- |"];
  const print = (f) => `| ${f.severity} | ${f.rule} | ${String(f.selector ?? "document").replaceAll("|", "\\|")} @ ${f.viewport} | ${f.tier}: ${JSON.stringify(f.value).replaceAll("|", "\\|")} | ${(KEEP_RULES[f.rule]?.fix ?? JSON.stringify(f.threshold)).replaceAll("|", "\\|")} |`;
  const known = findings.filter((f) => f.known);
  const fresh = findings.filter((f) => !f.known);
  const head = [...rows];
  rows.push(...fresh.map(print));
  if (known.length) rows.push("", KNOWN_HEADING, "", ...head, ...capRows(known, print));
  const missing = manifest.not_verified.map((item) => `- ${item.rule} @ ${item.viewport ?? "all"}: ${item.reason}`);
  const shots = pictureLines(manifest);
  const look = shots.length ? ["", "Look before calling it done (open these screenshots; fix the two worst answers, re-run the probe, two look rounds at most):", ...shots, ...lookLines(LOOK_RUBRIC, manifest.design_lock)].join("\n") : "";
  writeFileSync(join(output, "review.md"), `# Interface probe\n\n${manifest.exit_code === 2 ? "Blocked" : manifest.exit_code === 1 ? "Block" : "Approve"}\n\n${rows.join("\n")}\n\n## Not verified\n\n${missing.join("\n") || "None"}\n${look ? `\n## Look\n${look}\n` : ""}`);
  if (manifest.exit_code === 2) process.stdout.write(`BLOCKED: ${manifest.blocked_reason}\n`);
  else process.stdout.write(`${fresh.length} ${earlier ? `new findings, ${known.length} known from the baseline` : "findings"}; ${manifest.exit_code === 1 ? "Block" : "Approve"}\n`);
  if (look) process.stdout.write(`${look.trimStart()}\n`);
  process.exitCode = manifest.exit_code;
}

const source = option("--source") ?? (option("--path") ? resolve(option("--path")) : null);
const fallback = staticScan(source);
const manifest = { url: null, viewports_run: [], browser_version: null, zoom_emulation: "viewport-halved", not_verified: [], screenshots: [], exit_code: 2, blocked_reason: null, design_lock: null, baseline: null };
const findings = [];
let inventory = null;
const block = (reason) => {
  manifest.blocked_reason = reason;
  manifest.not_verified.push(...fallback.notVerified);
  findings.push(...fallback.findings);
};

let server = null, command = null, browserAttempted = false, socketDir = null, lock = null;
try {
  const entry = option("--path") ? entryFor(option("--path")) : null;
  const lockState = findLock(entry, source, option("--lock"));
  lock = lockState.lock;
  if (lock) manifest.design_lock = { path: lockState.path, style: lock.style, family: lock.family ?? null, density: lock.density ?? null };
  else manifest.not_verified.push({ rule: "DS-001", reason: lockState.error ?? "no design.lock.json beside the page; lock conformance not checked" });
  if (option("--path") && !entry) { block("no entry page found"); }
  else if (option("--url") && !localUrl(option("--url"))) { block("browser unavailable"); }
  else if (args.includes("--static-only")) { block("browser unavailable"); }
  else {
    const capability = spawnSync(process.execPath, [resolve(here, "browser-driver-probe.mjs")], { encoding: "utf8", timeout: 15_000 });
    let status;
    try { status = JSON.parse(capability.stdout); } catch { status = null; }
    if (status?.status !== "available") block(status?.blocker?.includes("IDENTITY") ? "browser identity unverified" : "browser unavailable");
    else {
      command = status.command;
      manifest.browser_version = status.version;
      socketDir = mkdtempSync(join(process.platform === "win32" ? tmpdir() : "/tmp", "lo-uiux-"));
      browserEnv.AGENT_BROWSER_SOCKET_DIR = socketDir;
      if (entry) {
        server = await startServer(dirname(entry));
        manifest.url = `http://127.0.0.1:${server.port}/${encodeURIComponent(basename(entry))}`;
      } else manifest.url = option("--url");
      const started = Date.now();
      for (const probeCase of spec.matrix.filter((entry) => !subset || subset.has(entry.name))) {
        if (Date.now() - started > spec.values.runTimeBudgetMs) {
          manifest.not_verified.push(...blockedRules.map((rule) => ({ rule, viewport: probeCase.name, reason: "time budget exceeded" })));
          manifest.blocked_reason = "matrix incomplete";
          break;
        }
        await browser(command, ["set", "viewport", String(probeCase.width), String(probeCase.height)]);
        await browser(command, ["set", "media", probeCase.scheme, ...(probeCase.reducedMotion ? ["reduced-motion"] : [])]);
        await browser(command, ["open", manifest.url]);
        await browser(command, ["wait", "1200"]);
        let ready = parseEval(await browser(command, ["eval", "--stdin"], "JSON.stringify(document.readyState)"));
        if (ready !== "complete") {
          await browser(command, ["wait", "1200"]);
          ready = parseEval(await browser(command, ["eval", "--stdin"], "JSON.stringify(document.readyState)"));
        }
        if (ready !== "complete") {
          manifest.not_verified.push(...blockedRules.map((rule) => ({ rule, viewport: probeCase.name, reason: "page did not settle" })));
          manifest.blocked_reason = "matrix incomplete";
          break;
        }
        const state = { scheme: probeCase.scheme, reducedMotion: !!probeCase.reducedMotion, zoomEmulation: probeCase.zoomEmulation, density: lock?.density ?? null };
        const inspected = await readPage(command, `JSON.stringify((${inspectPage.toString()})(${JSON.stringify(probeCase.name)},${JSON.stringify(spec.values)},${JSON.stringify(state)}))`);
        findings.push(...inspected.findings);
        manifest.not_verified.push(...inspected.notVerified);
        if (lock) {
          const pass = probeCase.reducedMotion ? "reduced-motion" : probeCase.zoomEmulation ? "zoom" : probeCase.scheme === "dark" ? "dark" : "base";
          try {
            const locked = await readPage(command, `JSON.stringify((${measureLock.toString()})(${JSON.stringify({ rules: DS_RULES, limits: LOCK_LIMITS, lock, pass })}))`);
            findings.push(...locked.findings.map((finding) => ({ ...finding, viewport: probeCase.name })));
            manifest.not_verified.push(...locked.notVerified.map((item) => ({ ...item, viewport: probeCase.name })));
          } catch (error) {
            manifest.not_verified.push({ rule: "DS-001", viewport: probeCase.name, reason: `design-lock pass failed: ${error.message.slice(0, 120)}` });
          }
        }
        if (probeCase.name === "1440") inventory = await readPage(command, `JSON.stringify((${readInventory})())`).catch(() => null);
        for (const selector of inspected.hoverSelectors.slice(0, 5)) {
          await browser(command, ["hover", selector]);
          const duration = parseEval(await browser(command, ["eval", "--stdin"], `JSON.stringify((() => { const el = document.querySelector(${JSON.stringify(selector)}); return el ? Math.max(...getComputedStyle(el).transitionDuration.split(',').map((value) => value.trim().endsWith('ms') ? Number.parseFloat(value) : Number.parseFloat(value) * 1000)) : null; })())`));
          if (duration !== null && duration > spec.values.repeatedHoverMaxMs) findings.push({ rule: "CF-506", severity: "MEDIUM", tier: "measured", viewport: probeCase.name, selector, value: duration, threshold: spec.values.repeatedHoverMaxMs });
        }
        manifest.viewports_run.push(probeCase.name);
        const path = join(output, `${probeCase.name}.png`);
        mkdirSync(output, { recursive: true });
        await browser(command, ["screenshot", path]);
        const image = readFileSync(path);
        manifest.screenshots.push({ viewport: probeCase.name, path, bytes: image.length, width: image.readUInt32BE(16), height: image.readUInt32BE(20) });
        const errors = await browser(command, ["errors"]);
        if (errors && !/no errors|0 errors/iu.test(errors)) writeFileSync(join(output, `${probeCase.name}-errors.txt`), `${errors}\n`);
      }
      const missing = spec.requiredViewports.filter((name) => !manifest.viewports_run.includes(name));
      if (missing.length) manifest.blocked_reason = subset && !manifest.blocked_reason ? `partial matrix (--viewports ${[...subset].join(",")}); only the full matrix can approve` : `matrix incomplete (${missing.join(', ')})`;
      if (earlier) applyBaseline({ manifest, findings, inventory }, earlier.baseline);
      manifest.exit_code = findings.some((row) => !row.known && row.severity === "HIGH" && ["measured", "derived"].includes(row.tier)) ? 1 : manifest.blocked_reason ? 2 : 0;
    }
  }
} catch (error) {
  if (manifest.exit_code !== 2 || !manifest.blocked_reason) {
    manifest.exit_code = 2;
    manifest.blocked_reason = "browser unavailable";
    manifest.not_verified.push(...blockedRules.map((rule) => ({ rule, reason: error.message })));
  }
} finally {
  if (command && browserAttempted) {
    const closed = await run(command, ["--session", session, "close"]);
    if (closed.status !== 0 && manifest.exit_code !== 2) { manifest.exit_code = 2; manifest.blocked_reason = "browser cleanup failed"; }
  }
  if (server) {
    const child = server.child;
    child.kill("SIGTERM");
    if (child.exitCode === null && child.signalCode === null) await new Promise((done) => { const timer = setTimeout(() => { child.kill("SIGKILL"); done(); }, 2000); child.once("exit", () => { clearTimeout(timer); done(); }); });
    if (child.exitCode === null && child.signalCode === null) { manifest.exit_code = 2; manifest.blocked_reason = "browser cleanup failed"; }
  }
  if (socketDir) rmSync(socketDir, { recursive: true, force: true });
}
writeReport(manifest, findings);
