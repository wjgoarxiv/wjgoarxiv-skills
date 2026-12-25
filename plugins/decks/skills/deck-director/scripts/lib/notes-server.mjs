// Serves the deck to this computer only and keeps the user's notes. It hands out the built pages, css/ and assets/,
// never a ledger, and answers no other site and no other host name.
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TYPES, dropPictures, pictureOf, readNotes, shootBefore, updateNotes } from "./notes.mjs";

const SCRIPT = fileURLToPath(new URL("../../assets/stage/notes.js", import.meta.url));
const LIMIT = 100_000;
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".mp4": "video/mp4", ".webm": "video/webm", ".otf": "font/otf", ".ttf": "font/ttf", ".woff2": "font/woff2" };

class Refused extends Error {
  constructor(status) {
    super(String(status));
    this.status = status;
  }
}
const need = (ok, status = 400) => {
  if (!ok) throw new Refused(status);
};

async function readBody(req) {
  need(/^application\/json\b/u.test(req.headers["content-type"] ?? ""), 415);
  const parts = [];
  let size = 0;
  // An oversized body is read to its end and dropped, so that the sender gets to see the answer.
  for await (const chunk of req) if ((size += chunk.length) <= LIMIT) parts.push(chunk);
  need(size <= LIMIT, 413);
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    throw new Refused(400);
  }
}

const isId = (v) => typeof v === "string" && /^[a-z0-9]{4,40}$/u.test(v);
const isText = (v, max) => typeof v === "string" && v.length <= max;

/** What the page may say about a note. State, answer and code belong to the command line. */
function fromPage(n) {
  need(n && typeof n === "object" && isId(n.id));
  need(isText(n.page, 200) && /^[^/\\]+$/u.test(n.page) && !n.page.startsWith("."));
  need(isText(n.path, 2000) && isText(n.tag, 60) && isText(n.content, 300) && isText(n.selected, 300));
  need(isText(n.note, 10_000) && n.note.trim() && (n.type === "" || Object.hasOwn(TYPES, n.type)));
  const { id, page, path: at, tag, content, selected, note, type } = n;
  return { id, page, path: at, tag, content, selected, note: note.trim(), type };
}

/** Start serving. The port follows from the folder, so notes that wait in the browser find their way back. */
export async function serve(dir, { pictures = true } = {}) {
  const root = realpathSync(dir);
  const mark = createHash("sha256").update(root).digest("hex").slice(0, 12);
  readNotes(root);
  let hosts = [];
  let shots = Promise.resolve();
  const before = (note) => {
    if (pictures) shots = shots.then(() => shootBefore(root, note)).catch((e) => console.error(`no picture before ${note.id}: ${e.message}`));
  };

  const apply = (op) => {
    need(op && typeof op === "object");
    if (op.save) {
      const said = fromPage(op.save);
      let fresh = false;
      updateNotes(root, (rows) => {
        const old = rows.find((r) => r.id === said.id);
        if (!old) {
          fresh = true;
          return [...rows, { ...said, state: "open", at: new Date().toISOString() }];
        }
        // New words are a new wish: the note is open again.
        const again = old.note !== said.note || old.path !== said.path;
        fresh = again && old.state === "done";
        const next = { ...old, ...said, ...(again && { state: "open" }) };
        if (again) delete next.after;
        return rows.map((r) => (r === old ? next : r));
      });
      if (fresh) {
        dropPictures(root, said.id, "after");
        before(said);
      }
    } else if (op.state) {
      need(isId(op.state.id) && ["open", "hold"].includes(op.state.state));
      updateNotes(root, (rows) => rows.map((r) => {
        if (r.id !== op.state.id) return r;
        const { after, ...rest } = r;
        return { ...rest, state: op.state.state };
      }));
    } else {
      need(isId(op.del));
      updateNotes(root, (rows) => rows.filter((r) => r.id !== op.del));
      dropPictures(root, op.del, "before", "after");
    }
  };

  /** The file behind an address, when it lies inside a folder that is served. */
  const fileAt = (p) => {
    const shot = p.match(/^\/notes\/([a-z0-9]{4,40})-(before|after)\.png$/u);
    if (shot) return pictureOf(root, shot[1], shot[2]);
    if (p === "/notes.js") return SCRIPT;
    const folder = ["out", "css", "assets"].find((f) => p.startsWith(`/${f}/`));
    need(folder && !p.includes("\0"), 404);
    const file = realpathSync(path.join(root, p));
    need(file.startsWith(path.join(realpathSync(path.join(root, folder)), path.sep)), 404);
    return file;
  };

  const answer = async (req, res) => {
    const send = (status, body = "", headers = {}) => res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin", ...headers }).end(req.method === "HEAD" ? "" : body);
    try {
      need(hosts.includes(req.headers.host), 403);
      need(req.headers.origin === undefined || hosts.some((h) => req.headers.origin === `http://${h}`), 403);
      const [raw, query = ""] = req.url.split("?");
      let p;
      try {
        p = decodeURIComponent(raw);
      } catch {
        throw new Refused(400);
      }
      if (p === "/notes" && req.method === "POST") {
        apply(await readBody(req));
        return send(200);
      }
      need(req.method === "GET" || req.method === "HEAD", 405);
      if (p === "/notes") return send(200, JSON.stringify(readNotes(root)), { "Content-Type": "application/json" });
      if (p === "/") return send(302, "", { Location: "/out/index.html?feedback" });
      const file = fileAt(p);
      const stat = statSync(file);
      need(stat.isFile(), 404);
      const type = MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
      if (p === "/out/index.html" && new URLSearchParams(query).has("feedback")) {
        const labels = JSON.stringify(Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v.label]))).replace(/[&"]/gu, (c) => (c === "&" ? "&amp;" : "&quot;"));
        return send(200, readFileSync(file, "utf8").replace(/<\/body>/u, () => `<script src="/notes.js" data-deck="${mark}" data-types="${labels}"></script>\n</body>`), { "Content-Type": type });
      }
      // A film is asked for in pieces.
      const range = /^bytes=(\d+)-(\d*)$/u.exec(req.headers.range ?? "");
      const from = range ? Number(range[1]) : 0;
      const to = Math.min(range?.[2] ? Number(range[2]) : Infinity, stat.size - 1);
      if (range && from > to) return send(416, "", { "Content-Range": `bytes */${stat.size}` });
      res.writeHead(range ? 206 : 200, { "Content-Type": type, "Content-Length": to - from + 1, "Accept-Ranges": "bytes", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin", ...(range && { "Content-Range": `bytes ${from}-${to}/${stat.size}` }) });
      if (req.method === "HEAD" || !stat.size) return res.end();
      return createReadStream(file, { start: from, end: to }).on("error", () => res.destroy()).pipe(res);
    } catch (error) {
      if (res.headersSent) return res.destroy();
      if (error instanceof Refused) return send(error.status);
      if (error.code === "ENOENT" || error.code === "ENOTDIR") return send(404);
      console.error(error.message);
      return send(500);
    }
  };

  const server = createServer(answer);
  const listen = (port) => new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve();
    });
  });
  try {
    await listen(49152 + (parseInt(mark.slice(0, 8), 16) % 16000));
  } catch (error) {
    if (error.code !== "EADDRINUSE" && error.code !== "EACCES") throw error;
    await listen(0);
  }
  const { port } = server.address();
  hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  const close = async () => {
    server.closeAllConnections();
    await new Promise((resolve) => { server.close(resolve); });
    await shots;
  };
  return { server, port, url: `http://127.0.0.1:${port}/out/index.html?feedback`, close };
}
