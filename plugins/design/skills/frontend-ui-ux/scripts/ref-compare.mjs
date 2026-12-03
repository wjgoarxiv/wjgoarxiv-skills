#!/usr/bin/env node
// Reference compare: puts the interface probe's 1440 and 390 screenshots beside the closest image in a folder of
// real references the user collected, with palette, background share and brightness measured for both.
//
//   node ref-compare.mjs <probe out dir> <references dir> [--out <dir>]
//
// The references stay where the user keeps them (a project folder such as .design/refs), never inside this plugin
// and never committed by this script. Closest means the smallest palette distance plus half the difference in
// background share and in mean brightness; it is a way to pick which reference to look at, not a score.
// Exit 0: compare.png written. Exit 2: usage, a refused folder, or BLOCKED (no browser driver, no screenshots).
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { probeBrowserDriver, runBrowserCommand } from "../../browser-drive/scripts/capability-probe.mjs";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = resolve(SCRIPT_DIR, "../../..");
const IMAGE = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const MAX_REFS = 200;

export function refsAllowed(refsDir, pluginRoot = PLUGIN_ROOT) {
  const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
  const rel = relative(real(pluginRoot), real(refsDir));
  return /^\.\.(?:[\\/]|$)/u.test(rel) || isAbsolute(rel);
}

// Each colour of one palette goes to the nearest colour of the other; the cost is the colour gap plus the gap in how
// much of the image each covers, so a dark page with light type is far from a light page with dark type.
const near = (c, w, list) => Math.min(...list.map(([d, v]) => Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) / 441.673 + Math.abs(w - v)));
const oneWay = (a, b) => a.reduce((s, [c, w]) => s + w * near(c, w, b), 0) / (a.reduce((s, [, w]) => s + w, 0) || 1);
export function paletteDistance(a, b) { return (oneWay(a, b) + oneWay(b, a)) / 2; }

export function rankRefs(shot, refs) {
  return refs
    .map((r) => ({ ...r, distance: paletteDistance(shot.palette, r.palette) + 0.5 * Math.abs(shot.bg - r.bg) + 0.5 * Math.abs(shot.lum - r.lum) }))
    .sort((x, y) => x.distance - y.distance);
}

// Runs in the page: each image drawn 96 px wide, colours binned at 4 bits a channel; the five largest bins are the
// palette (mean colour, share), the largest bin's share is the background share, lum is mean brightness 0 to 1.
async function measureImages(files) {
  const out = [];
  for (const file of files) {
    const img = new Image(); img.src = file; await img.decode();
    const w = 96, h = Math.max(1, Math.round(96 * img.naturalHeight / img.naturalWidth));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, bins = new Map(); let lum = 0;
    for (let i = 0; i < d.length; i += 4) {
      const k = (d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4), b = bins.get(k) ?? [0, 0, 0, 0];
      b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++; bins.set(k, b);
      lum += (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    }
    const n = d.length / 4, top = [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, 5);
    out.push({ file, width: img.naturalWidth, height: img.naturalHeight, palette: top.map((b) => [[0, 1, 2].map((j) => Math.round(b[j] / b[3])), b[3] / n]), bg: top[0][3] / n, lum: lum / n });
  }
  return out;
}

const hex = ([r, g, b]) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
const pct = (v) => `${Math.round(v * 100)}%`;
const esc = (s) => String(s).replace(/[&<>"]/gu, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const width = (s) => /(\d+)\.png$/u.exec(s.file)?.[1] ?? "";
function sheet(shots, ranked) {
  const best = ranked[0], row = (s) => `<tr><td>${s.label}</td><td>${s.palette.map(([c, w]) => `<span class="sw" style="background:${hex(c)}" title="${hex(c)} ${pct(w)}"></span>`).join("")}</td><td>${pct(s.bg)}</td><td>${s.lum.toFixed(2)}</td></tr>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reference compare</title><style>
body{margin:0;background:#f4f4f2;color:#141414;font:15px/1.45 -apple-system,"Helvetica Neue",Arial,sans-serif}main{padding:24px;display:grid;gap:16px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}figure{margin:0}figcaption{font-weight:700;margin-bottom:8px}img{width:100%;display:block;border:1px solid #c8c8c4}
.narrow{display:grid;grid-template-columns:360px 1fr;gap:16px;align-items:start}table{border-collapse:collapse}td,th{padding:4px 12px 4px 0;text-align:left;vertical-align:middle}
.sw{display:inline-block;width:24px;height:24px;margin-right:4px;border:1px solid #0003}</style></head><body><main>
<div class="two"><figure><figcaption>Your page at ${width(shots[0])}</figcaption><img src="${shots[0].file}" alt="the page at ${width(shots[0])}"></figure>
<figure><figcaption>Closest reference: ${esc(basename(best.source))}</figcaption><img src="${best.file}" alt="the closest reference"></figure></div>
<div class="narrow"><figure><figcaption>Your page at 390</figcaption><img src="${shots[1]?.file ?? shots[0].file}" alt="the page at 390"></figure>
<table><tr><th></th><th>Palette (largest first)</th><th>Background</th><th>Brightness</th></tr>${row({ ...shots[0], label: `Page ${width(shots[0])}` })}${ranked.slice(0, 3).map((r, i) => row({ ...r, label: `${i ? "Next" : "Closest"}: ${esc(basename(r.source))} (${r.distance.toFixed(2)})` })).join("")}</table></div>
</main></body></html>`;
}

function startServer(root) {
  const child = spawn(process.execPath, [join(SCRIPT_DIR, "interface-probe-server.mjs"), root], { stdio: ["ignore", "pipe", "ignore"] });
  return new Promise((res, rej) => {
    let buf = ""; const t = setTimeout(() => { child.kill(); rej(new Error("local file server did not start")); }, 10_000);
    child.stdout.on("data", (c) => { buf += c; const m = /LISTENING (\d+)/u.exec(buf); if (m) { clearTimeout(t); res({ port: Number(m[1]), stop: () => child.kill("SIGTERM") }); } });
  });
}

async function main(argv) {
  const args = argv.slice(2), oi = args.indexOf("--out"), out = oi >= 0 ? (([, v]) => v && resolve(v))(args.splice(oi, 2)) : null;
  if (!args[0] || !args[1] || (oi >= 0 && !out)) { console.error("usage: node ref-compare.mjs <probe out dir> <references dir> [--out <dir>]"); return 2; }
  const [probeDir, refsDir] = args.slice(0, 2).map((p) => resolve(p));
  if (!refsAllowed(refsDir)) { console.error("keep references outside the plugin, in the project (for example .design/refs); they are never shipped"); return 2; }
  const shotFiles = ["1440", "390"].map((v) => join(probeDir, "screenshots", `${v}.png`)).filter(existsSync);
  if (!shotFiles.length) { console.error(`BLOCKED: no probe screenshots in ${join(probeDir, "screenshots")}; run interface-probe.mjs with --out first`); return 2; }
  const refs = existsSync(refsDir) ? readdirSync(refsDir).filter((f) => IMAGE.has(extname(f).toLowerCase())).sort().slice(0, MAX_REFS) : [];
  if (!refs.length) { console.error(`BLOCKED: no .png, .jpg or .webp references in ${refsDir}`); return 2; }
  const driver = probeBrowserDriver();
  if (!["available", "beyond-verified"].includes(driver?.status)) { console.error("BLOCKED: no browser driver (see browser-drive)"); return 2; }
  const dir = out ?? join(probeDir, "ref-compare"); mkdirSync(dir, { recursive: true });
  const shots = shotFiles.map((f) => { const n = `page-${basename(f)}`; copyFileSync(f, join(dir, n)); return n; });
  const copies = refs.map((f, i) => { const n = `ref-${String(i).padStart(3, "0")}${extname(f).toLowerCase()}`; copyFileSync(join(refsDir, f), join(dir, n)); return { file: n, source: join(refsDir, f) }; });
  writeFileSync(join(dir, "measure.html"), "<!doctype html><title>measure</title>");
  const server = await startServer(dir), session = `ref-compare-${process.pid}`, url = (p) => `http://127.0.0.1:${server.port}/${p}`;
  const br = (a, input) => runBrowserCommand(driver.command, ["--session", session, ...a], { encoding: "utf8", timeout: 60_000, ...(input === undefined ? {} : { input }) });
  try {
    for (const step of [["set", "viewport", "1440", "1400"], ["open", url("measure.html")]]) { const r = br(step); if (r?.status !== 0) { console.error(`BLOCKED: ${step.join(" ")} failed`); return 2; } }
    const script = `(async () => { const run = ${measureImages.toString()}; return JSON.stringify(await run(${JSON.stringify([...shots, ...copies.map((c) => c.file)])})); })()`;
    const ev = br(["eval", "--json", "--stdin"], script), env = (() => { try { return JSON.parse(ev?.stdout || "{}"); } catch { return { error: "the browser driver did not answer in JSON" }; } })();
    if (!env.success) { console.error(`BLOCKED: measuring failed: ${env.error ?? ev?.stderr ?? "no output"}`); return 2; }
    const measured = JSON.parse(env.data.result), byFile = new Map(measured.map((m) => [m.file, m]));
    const shotStats = shots.map((f) => byFile.get(f)), ranked = rankRefs(shotStats[0], copies.map((c) => ({ ...byFile.get(c.file), source: c.source })));
    writeFileSync(join(dir, "compare.html"), sheet(shotStats, ranked));
    writeFileSync(join(dir, "compare.json"), JSON.stringify({ page: shotStats, ranked: ranked.map(({ source, distance, palette, bg, lum }) => ({ source, distance, palette, bg, lum })) }, null, 1));
    for (const step of [["open", url("compare.html")], ["wait", "800"], ["screenshot", join(dir, "compare.png")]]) {
      const r = br(step); if (r?.status !== 0) { console.error(`BLOCKED: ${step[0]} of the compare sheet failed: ${(r?.stderr || r?.stdout || "").trim().slice(-300)}`); return 2; }
    }
    console.log(`Closest reference: ${ranked[0].source} (distance ${ranked[0].distance.toFixed(2)})`);
    ranked.slice(1, 3).forEach((r) => console.log(`Next: ${r.source} (${r.distance.toFixed(2)})`));
    console.log(`Look at: ${join(dir, "compare.png")}`);
    return 0;
  } finally { br(["close"]); server.stop(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv);
