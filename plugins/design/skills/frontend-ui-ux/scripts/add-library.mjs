#!/usr/bin/env node
// Puts one catalogue library into a page, pinned and checked. Nothing is installed and no package code is run.
//
//   add-library.mjs add <id> --dir <project>        plain page: the files the record names go to <project>/vendor/<id>/
//                                                   app with a package.json: prints the pinned install line, changes nothing
//   add-library.mjs inline <page.html> --out <new>  one HTML file: local scripts, styles, fonts and vendor modules inside it;
//                                                   refused when the page would still load from the network or import
//                                                   something one file cannot hold; images stay files and are listed
//
// `add` downloads the pinned package from the npm registry, compares its sha512 with the catalogue and only then writes.
// Exit 0 done, 2 refused (wrong hash, no network, target exists, not on npm, unclear licence): then nothing was written.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import net from "node:net";
import { dirname, extname, join, posix, relative, resolve, sep } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { loadCatalogue } from "./find-library.mjs";
import { realPlace } from "./interface-probe-live.mjs";

class Refused extends Error {}

const LICENCE_FILE = /^(?:licen[cs]e|copying|notice|unlicense)(?:[.-][\w.-]+)?$/iu;
const CSS_URL = /url\(\s*(["']?)(?!data:|https?:|\/\/|#|%23)([^"')]+)\1\s*\)/giu;
// An import or export-from with its address; `inline` rewrites the address, `add` follows it inside the package.
const IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\2/gu;
const CSS_URL_OR_COMMENT = new RegExp(`/\\*[\\s\\S]*?\\*/|${CSS_URL.source}`, "giu");
// What a style or a module script loads, read with the comments taken out.
const CSS_REMOTE = /url\(\s*["']?((?:https?:)?\/\/[^"')\s]+)/giu;
const CSS_IMPORT = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/giu;
// The third group is an import that may never run.
const MODULE_IMPORT = /\b(?:import|export)\b[^"'();]*?\bfrom\s*["']([^"'\n]+)["']|\bimport\s*["']([^"'\n]+)["']|\bimport\s*\(\s*["']([^"'\n]+)["']/gu;
// A package name; anything else between quotes is text of the code.
const PACKAGE_NAME = /^(?:@[\w.~-]+\/)?[\w.~-]+(?:\/[\w.~/-]*)?$/u;
const CODE_COMMENT = /\/\*[\s\S]*?\*\/|(?<=^|[\s;{}])\/\/.*$/gmu;
const LOADING_LINK = /^(?:stylesheet|preload|modulepreload|prefetch|icon|apple-touch-icon|manifest)$/iu;
const TYPES = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf" };

// Regular files of an npm tarball, as a map from path inside the package to bytes.
export function readTar(tgz) {
  const tar = gunzipSync(tgz);
  const files = new Map();
  const text = (from, to) => tar.toString("utf8", from, to).replace(/\0.*$/su, "");
  let longName = null;
  for (let at = 0; at + 512 <= tar.length && tar[at] !== 0;) {
    const size = Number.parseInt(text(at + 124, at + 136).trim() || "0", 8);
    const type = text(at + 156, at + 157) || "0";
    const body = tar.subarray(at + 512, at + 512 + size);
    const prefix = text(at + 257, at + 262) === "ustar" ? text(at + 345, at + 500) : "";
    const name = longName ?? (prefix ? `${prefix}/` : "") + text(at, at + 100);
    at += 512 + Math.ceil(size / 512) * 512;
    if (type === "x") { longName = /\d+ path=([^\n]+)\n/u.exec(body.toString("utf8"))?.[1] ?? null; continue; }
    if (type === "L") { longName = body.toString("utf8").replace(/\0.*$/su, ""); continue; }
    longName = null;
    if (type === "g") continue;
    if (name.startsWith("/") || name.includes("\\") || name.split("/").includes("..")) throw new Refused(`the package holds a path that leaves its folder: ${name}`);
    if (type === "0") files.set(name.split("/").slice(1).join("/"), body);
  }
  return files;
}

// Three tries: a slow line often drops the first one. Node gives each address 250 ms to answer, too short for a far registry.
export async function download(url) {
  net.setDefaultAutoSelectFamilyAttemptTimeout?.(5_000);
  for (let left = 2; ; left -= 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`${response.status} for ${url}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) { if (!left) throw error; }
  }
}

export const tarballUrl = ({ name, version }) => `https://registry.npmjs.org/${name}/-/${name.split("/").pop()}-${version}.tgz`;

// Downloads, checks the hash, and returns every file of the package.
export async function openPackage(npm, fetcher = download) {
  let tgz;
  try { tgz = await fetcher(tarballUrl(npm)); } catch (error) { throw new Refused(`could not download ${npm.name}@${npm.version}: ${error.message}`); }
  const hash = `sha512-${createHash("sha512").update(tgz).digest("base64")}`;
  if (hash !== npm.integrity) throw new Refused(`${npm.name}@${npm.version}: the download's hash is not the one in the catalogue; do not use it`);
  return readTar(tgz);
}

// The files a record names, plus the local files their styles point to and the modules their scripts import.
export function pickFiles(files, names) {
  const picked = new Map();
  const take = (name) => {
    if (picked.has(name)) return;
    if (!files.has(name)) throw new Refused(`the package has no file ${name}`);
    picked.set(name, files.get(name));
    const text = /\.(?:css|m?js)$/u.test(name) ? files.get(name).toString("utf8") : "";
    const found = name.endsWith(".css") ? [...text.matchAll(CSS_URL)].map((match) => match[2])
      : [...text.matchAll(IMPORT)].map((match) => match[3]).filter((address) => /^\.\.?\//u.test(address));
    for (const address of found) {
      const path = posix.join(posix.dirname(name), address.split(/[?#]/u)[0]);
      if (files.has(path)) take(path);
    }
  };
  names.forEach(take);
  return picked;
}

function installLine(dir, { name, version }) {
  const has = (file) => existsSync(join(dir, file));
  const spec = `--ignore-scripts --save-exact ${name}@${version}`;
  if (has("pnpm-lock.yaml")) return `pnpm add ${spec}`;
  if (has("yarn.lock")) return `yarn add --exact ${name}@${version}   (set ignore-scripts first: yarn config set ignore-scripts true, or enableScripts: false in .yarnrc.yml)`;
  if (has("bun.lock") || has("bun.lockb")) return `bun add --ignore-scripts --exact ${name}@${version}`;
  return `npm install ${spec}`;
}

async function add(id, dir, { write, records, fetcher }) {
  const record = records.find((item) => item.id === id);
  if (!record) throw new Refused(`no library "${id}" in the catalogue; find-library.mjs searches it`);
  const root = resolve(dir);
  if (!existsSync(root)) throw new Refused(`no folder ${root}`);
  if (record.terms.kind !== "free") write(`${record.licence || "no licence"}: ${record.terms.note}`);
  if (record.terms.kind === "unclear") throw new Refused(`the licence of ${id} is unclear; ask the user or choose another (${record.source})`);
  if (!record.npm) throw new Refused(`${id} is not on npm, so nothing is fetched. Its own page says how to get it: ${record.source} (${record.install})`);
  if (existsSync(join(root, "package.json"))) {
    write(`This project has a package manager. Run: ${installLine(root, record.npm)}`);
    return 0;
  }
  if (!record.npm.files) throw new Refused(`${id} has no tested file for a page without a build step; use it in an app, or see ${record.source}`);
  const target = join(root, "vendor", id);
  if (existsSync(target)) throw new Refused(`${target} already exists; remove it yourself if it may go`);
  if (realPlace(target) !== join(realpathSync(root), "vendor", id)) throw new Refused(`${join(root, "vendor")} is a link that leads elsewhere; nothing is written through it`);
  const files = await openPackage(record.npm, fetcher);
  const picked = pickFiles(files, record.npm.files);
  for (const name of files.keys()) if (LICENCE_FILE.test(name)) picked.set(name, files.get(name));
  for (const [name, body] of picked) {
    const file = join(target, name);
    if (!file.startsWith(target + sep)) throw new Refused(`${name} leaves ${target}`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  writeFileSync(join(target, "library.json"), `${JSON.stringify({ id, version: record.npm.version, licence: record.licence, source: record.source, files: record.npm.files }, null, 2)}\n`);
  write(`Added ${id} ${record.npm.version}:`);
  for (const name of record.npm.files) write(`  vendor/${id}/${name}`);
  return 0;
}

const attribute = (tag, name) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "iu").exec(tag)?.slice(1).find((value) => value !== undefined) ?? null;
const isRemote = (address) => /^(?:https?:)?\/\//iu.test(address);
const scriptSafe = (code) => code.replace(/<\/(script)/giu, "<\\/$1").replace(/<!--/gu, "<\\!--");

function inline(pagePath, outPath, { write }) {
  const page = resolve(pagePath);
  const out = resolve(outPath);
  if (!existsSync(page)) throw new Refused(`no file ${page}`);
  if (existsSync(out)) throw new Refused(`${out} already exists; --out must be a new file`);
  const root = dirname(page);
  const noted = new Set();
  const imports = {};
  const mappedIds = new Set();
  const outside = [];

  const named = new Set();
  const apart = new Set();
  const maybe = new Set();
  // An address as the browser reads it: a leading slash starts at the page's folder.
  const at = (from, address) => (/^\/(?!\/)/u.test(address) ? join(root, address) : resolve(from, address));

  // Only files that really are in the page's folder go into the new file, links followed.
  const inFolder = (file) => realPlace(file).startsWith(realpathSync(root) + sep);
  const local = (address) => {
    const file = at(root, decodeURI(address.split(/[?#]/u)[0]));
    if (!file.startsWith(root + sep) || !existsSync(file) || !inFolder(file)) throw new Refused(`${address} is not a file beside the page`);
    return file;
  };
  // vendor/<id>/... -> its library.json
  const libraryOf = (file) => {
    const [folder, id] = relative(root, file).split(sep);
    const about = join(root, "vendor", id ?? "", "library.json");
    return folder === "vendor" && existsSync(about) ? { ...JSON.parse(readFileSync(about, "utf8")), dir: dirname(about) } : null;
  };
  const mark = (library) => (library ? ` data-library="${library.id}@${library.version}"` : "");
  const notice = (library) => {
    if (!library || noted.has(library.id)) return "";
    noted.add(library.id);
    const texts = readdirSync(library.dir).filter((name) => LICENCE_FILE.test(name)).sort().map((name) => readFileSync(join(library.dir, name), "utf8").trim());
    const body = texts.join("\n\n") || `Licence: ${library.licence}`;
    return `<!-- ${library.id} ${library.version}, ${library.source}\n${body}`.replace(/--+(?!\s*$)/gu, (run, at) => (at < 4 ? run : "- ")).replace(/>/gu, "›").concat("\n-->\n");
  };
  const css = (text, from) => {
    const bare = text.replace(/\/\*[\s\S]*?\*\//gu, "");
    for (const [, address] of bare.matchAll(CSS_IMPORT)) {
      if (isRemote(address)) outside.push(address);
      else if (!address.startsWith("data:")) throw new Refused(`a style imports ${address}; link that file from the page instead`);
    }
    for (const [, address] of bare.replace(/@(?:namespace|import)[^;]*;?/giu, "").matchAll(CSS_REMOTE)) outside.push(address);
    return embed(text, from);
  };
  const embed = (text, from) => text.replace(CSS_URL_OR_COMMENT, (whole, _quote, target) => {
    if (target === undefined) return whole;
    const asset = at(from, target.split(/[?#]/u)[0]);
    if (!inFolder(asset)) throw new Refused(`a style uses ${target}, which is outside the page's folder`);
    if (!existsSync(asset)) { apart.add(`${target} (not found)`); return whole; }
    return `url("data:${TYPES[extname(asset).toLowerCase()] ?? "application/octet-stream"};base64,${readFileSync(asset).toString("base64")}")`;
  });
  // Imports of vendor files become names of an import map whose addresses are data: URLs, which work from a local file.
  const names = new Map();
  // Stops at an import that would still need the network, a missing file or a package name. Returns the files it saw.
  const checkImports = (code, from, where, within) => {
    const seen = new Set();
    for (const match of code.replace(CODE_COMMENT, "").matchAll(MODULE_IMPORT)) {
      const address = match[1] ?? match[2] ?? match[3];
      if (isRemote(address)) outside.push(address);
      else if (/^(?:data:|blob:|node:)/u.test(address) || named.has(address)) continue;
      else if (/^(?:\.{0,2}\/|vendor\/)/u.test(address)) {
        const file = at(from, address);
        if (!existsSync(file) || !file.startsWith(within + sep) || !inFolder(file)) throw new Refused(`${where} imports ${address}, which is not a file of ${within === root ? "the page's folder" : "that library"}`);
        seen.add(address);
      } else if (!PACKAGE_NAME.test(address)) continue;
      else if (match[3]) maybe.add(address);
      else throw new Refused(`${where} imports "${address}" by its package name, which a single file cannot find`);
    }
    return seen;
  };
  const mapModule = (file, library) => {
    if (names.has(file)) return names.get(file);
    const name = `${library.id}/${relative(library.dir, file).split(sep).join("/")}`;
    names.set(file, name);
    mappedIds.add(library);
    const source = readFileSync(file, "utf8");
    const seen = checkImports(source, dirname(file), name, library.dir);
    const code = source.replace(IMPORT, (whole, lead, quote, address) => {
      const next = at(dirname(file), address);
      return seen.has(address) ? `${lead}${quote}${mapModule(next, library)}${quote}` : whole;
    });
    imports[name] = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
    return name;
  };
  const moduleCode = (code, from) => {
    const seen = checkImports(code, from, "the page", root);
    return code.replace(IMPORT, (whole, lead, quote, address) => {
      if (!seen.has(address)) return whole; // in a comment, or not a file
      const file = at(from, address);
      const library = file.startsWith(root + sep) && existsSync(file) ? libraryOf(file) : null;
      if (!library) throw new Refused(`the page imports ${address}; put your own modules into one script first`);
      return `${lead}${quote}${mapModule(file, library)}${quote}`;
    });
  };
  // A map the page brings itself: its names count as known, and its addresses must already be inside.
  const readMap = (code) => {
    let map;
    try { map = JSON.parse(code); } catch { throw new Refused("the page's import map is not JSON"); }
    for (const [name, address] of [map.imports ?? {}, ...Object.values(map.scopes ?? {})].flatMap((set) => Object.entries(set))) {
      named.add(name);
      if (isRemote(address)) outside.push(address);
      else if (!address.startsWith("data:")) throw new Refused(`the page's import map points to ${address}; import that file by its path instead`);
    }
  };

  const deferred = [];
  const source = readFileSync(page, "utf8");
  // Every search for a tag steps over comments, and over the text of scripts.
  for (const [, attributes, code] of source.matchAll(/<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script>/giu)) if (/\btype\s*=\s*["']?importmap\b/iu.test(attributes)) readMap(code);
  let html = source.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|(<style\b[^>]*>)([\s\S]*?)(<\/style>)/giu, (all, open, text, close) => (open ? `${open}${css(text, root)}${close}` : all));
  html = html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<link\b[^>]*>/giu, (tag) => {
    if (!/^<link/iu.test(tag)) return tag;
    const href = attribute(tag, "href");
    const kinds = (attribute(tag, "rel") ?? "").split(/\s+/u);
    if (!href || !kinds.some((kind) => LOADING_LINK.test(kind))) return tag;
    if (isRemote(href)) { outside.push(href); return tag; }
    if (!kinds.some((kind) => /^stylesheet$/iu.test(kind))) { if (!href.startsWith("data:")) apart.add(href); return tag; }
    const file = local(href);
    const library = libraryOf(file);
    const media = attribute(tag, "media");
    return `${notice(library)}<style${mark(library)}${media ? ` media="${media}"` : ""}>\n${css(readFileSync(file, "utf8"), dirname(file)).replace(/<\/(style)/giu, "<\\/$1")}\n</style>`;
  });
  html = html.replace(/<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script>/giu, (tag, attributes, code) => {
    if (attributes === undefined) return tag;
    const src = attribute(`<script${attributes}>`, "src");
    const isModule = /\btype\s*=\s*["']?module\b/iu.test(attributes);
    if (src && isRemote(src)) { outside.push(src); return tag; }
    if (!src) return isModule ? `<script${attributes}>${moduleCode(code, root)}</script>` : tag;
    const file = local(src);
    const library = libraryOf(file);
    const kept = attributes.replace(/\s(?:src|integrity|crossorigin)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/giu, "").replace(/\s(?:defer|async)(?:\s*=\s*(?:""|''))?(?=\s|$)/giu, "");
    const body = readFileSync(file, "utf8");
    const made = `${notice(library)}<script${kept}${mark(library)}>\n${scriptSafe(isModule ? moduleCode(body, dirname(file)) : body)}\n</script>`;
    if (!isModule && /\sdefer\b/iu.test(attributes)) { deferred.push(made); return ""; }
    return made;
  });
  // Images and other media in the markup itself, not in comments or in the text of a script.
  const markup = html.replace(/<!--[\s\S]*?-->|(<script\b[^>]*>)[\s\S]*?<\/script>/giu, "$1");
  for (const [tag] of markup.matchAll(/<(?:img|source|video|audio|track|iframe|embed|object|input|image|use)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/giu)) {
    const sets = (attribute(tag, "srcset") ?? "").split(/,\s+|(?<=\s[\d.]+[wx]),/u).map((part) => part.trim().split(/\s+/u)[0]);
    for (const address of [...["src", "poster", "data", "href", "xlink:href"].map((name) => attribute(tag, name)), ...sets]) {
      if (!address || /^(?:data:|blob:|about:|#)/iu.test(address)) continue;
      if (isRemote(address)) outside.push(address); else apart.add(address);
    }
  }
  for (const [, double, single] of markup.matchAll(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/giu)) {
    const text = (double ?? single).replace(/&quot;|&#39;/gu, "'");
    for (const [, address] of text.matchAll(CSS_REMOTE)) outside.push(address);
    for (const [, , address] of text.matchAll(CSS_URL)) apart.add(address);
  }
  if (outside.length) throw new Refused(`the page still loads from the network: ${[...new Set(outside)].join(", ")}`);
  if (deferred.length) {
    const end = [...html.matchAll(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<\/body>/giu)].filter(([found]) => /^<\/body/iu.test(found)).at(-1)?.index ?? -1;
    html = end === -1 ? html + deferred.join("\n") : `${html.slice(0, end)}${deferred.join("\n")}\n${html.slice(end)}`;
  }
  if (mappedIds.size) {
    const libraries = [...new Map([...mappedIds].map((library) => [library.id, library])).values()];
    const map = `${libraries.map(notice).join("")}<script type="importmap" data-library="${libraries.map((library) => `${library.id}@${library.version}`).join(" ")}">${JSON.stringify({ imports })}</script>\n`;
    const first = [...html.matchAll(/<!--[\s\S]*?-->|<script\b/giu)].find(([found]) => !found.startsWith("<!--")).index;
    html = html.slice(0, first) + map + html.slice(first);
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  write(`Wrote ${out} (${Math.round(Buffer.byteLength(html) / 1024)} KB)${noted.size ? `, with ${[...noted].join(", ")} inside` : ""}.`);
  if (maybe.size) write(`Loads by name, which fails if that code ever runs in the page: ${[...maybe].join(", ")}`);
  if (apart.size) write(`Still separate files: ${[...apart].join(", ")}`);
  return 0;
}

export async function main(argv, { write = (line) => process.stdout.write(`${line}\n`), records = null, fetcher = download } = {}) {
  const [command, subject, flag, value] = argv;
  try {
    if (command === "add" && subject && flag === "--dir" && value) return await add(subject, value, { write, records: records ?? loadCatalogue(), fetcher });
    if (command === "inline" && subject && flag === "--out" && value) return inline(subject, value, { write });
    throw new Refused("usage: add-library.mjs add <id> --dir <project> | inline <page.html> --out <new file>");
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    write(`REFUSED: ${error.message}`);
    return 2;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exitCode = await main(process.argv.slice(2));
