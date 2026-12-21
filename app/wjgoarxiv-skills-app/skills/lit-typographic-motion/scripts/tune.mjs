#!/usr/bin/env node
// lit-typographic-motion tune: opens a stage page in a browser, live, with the shared control panel, so the
// look rounds are spent dragging sliders instead of re-prompting. It serves <out>/stage/ on 127.0.0.1 through the
// same router the renderer uses (house style, fonts, kit) and adds one thing the renderer never loads: the panel and a
// real-time player (tune/tune-driver.js, tune/live-controls.js). Nothing here touches the render, so captured frames
// carry no panel and stay deterministic.
//
//   node tune.mjs --out <dir> [--port N]      prints the URL, serves until Ctrl-C
//
// The page opts in by setting window.litTune = { title, storageKey, groups, values } (references/stage.md, Tune).
import { existsSync, readFileSync, realpathSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILES = {
  "/lit/live-controls.js": path.join(HERE, "tune", "live-controls.js"),
  "/lit/tune.js": path.join(HERE, "tune", "tune-driver.js"),
};
const JS = "text/javascript; charset=utf-8";

/** The page with the player added before </body>; `key` names the presets so two films never share them. */
export function injectTune(html, key) {
  const tag = `<script>window.__litTuneKey=${JSON.stringify(key)};</script>\n<script type="module" src="/lit/tune.js"></script>\n`;
  return /<\/body>/iu.test(html) ? html.replace(/<\/body>/iu, `${tag}</body>`) : `${html}\n${tag}`;
}

/** Start the tune server for a run folder. Resolves { server, url, close, notes }. */
export async function startTune({ out, port = 0, env = process.env }) {
  const { loadTreatment } = await import("../engine/node/treatment.mjs");
  const { stageFonts, stageRouter, STAGE_ORIGIN } = await import("../engine/node/stage-serve.mjs");
  const { styleAssets } = await import("../engine/node/stage.mjs");
  const treatment = loadTreatment(out, { pathName: "stage" });
  const stageDir = path.join(out, "stage");
  if (!existsSync(path.join(stageDir, "index.html"))) throw new Error(`${path.join(stageDir, "index.html")} is missing; run scaffold first`);
  const notes = [];
  let faces = [];
  try {
    faces = stageFonts(env);
  } catch (error) {
    notes.push(`fonts not installed (${String(error.message).split(":")[0]}): the page shows a fallback face while tuning; renders are unaffected`);
  }
  const router = stageRouter({ stageDir, faces, style: styleAssets(treatment) });
  const key = `lit-tune-${path.basename(path.resolve(out))}`;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const send = (status, type, body) => { res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" }); res.end(body); };
    if (FILES[url.pathname]) return send(200, JS, readFileSync(FILES[url.pathname]));
    const answer = router.route(`${STAGE_ORIGIN}${url.pathname}`);
    if (answer.kind === "missing" || answer.kind === "blocked") return send(404, "text/plain", "not found");
    const body = answer.kind === "file" ? readFileSync(answer.file) : Buffer.from(answer.body);
    const isPage = answer.kind === "file" && /^\/(?:index\.html)?$/u.test(url.pathname);
    return send(200, answer.type, isPage ? injectTune(body.toString("utf8"), key) : body);
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", resolve); });
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}/index.html`;
  return { server, url: base, notes, close: () => new Promise((resolve) => server.close(resolve)) };
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(path.resolve(process.argv[1]))) {
  const argv = process.argv.slice(2);
  const arg = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const out = arg("--out");
  if (!out) {
    process.stderr.write("usage: node tune.mjs --out <dir> [--port N]\n");
    process.exit(2);
  }
  try {
    const live = await startTune({ out: path.resolve(out), port: Number(arg("--port") ?? 0) });
    for (const n of live.notes) process.stderr.write(`note: ${n}\n`);
    process.stdout.write(`TUNE: ${live.url}\nOpen it in a browser. Tune, save presets, then tell me the values (Export) or the preset name; Ctrl-C stops the server.\n`);
  } catch (error) {
    process.stderr.write(`TUNE_FAILED: ${error.message}\n`);
    process.exit(error.code && Number.isInteger(error.code) ? error.code : 1);
  }
}
