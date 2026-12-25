// The visible text of a PPTX, slide by slide in playing order. Read only; nothing in the file is run or followed.
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";
import { DeckError } from "./stage.mjs";

const MAX_FILE = 500 * 2 ** 20;
const MAX_PART = 30 * 2 ** 20;

function unzip(file) {
  const end = file.lastIndexOf(Buffer.from("504b0506", "hex"));
  if (end < 0) throw new DeckError("this is not a PowerPoint file");
  const parts = new Map();
  let at = file.readUInt32LE(end + 16);
  for (let n = file.readUInt16LE(end + 10); n > 0; n--) {
    const [method, packed, nameSize] = [file.readUInt16LE(at + 10), file.readUInt32LE(at + 20), file.readUInt16LE(at + 28)];
    const start = file.readUInt32LE(at + 42);
    parts.set(file.toString("utf8", at + 46, at + 46 + nameSize), { method, packed, start });
    at += 46 + nameSize + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
  }
  return (name) => {
    const p = parts.get(name);
    if (!p) throw new DeckError(`the PowerPoint file has no ${name}`);
    const from = p.start + 30 + file.readUInt16LE(p.start + 26) + file.readUInt16LE(p.start + 28);
    const data = file.subarray(from, from + p.packed);
    return (p.method ? inflateRawSync(data, { maxOutputLength: MAX_PART }) : data).toString("utf8");
  };
}

const plain = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/giu, (_, h, d, n) => (n ? { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[n] : String.fromCodePoint(parseInt(h ?? d, h ? 16 : 10))));

export function pptxTexts(file) {
  if (!existsSync(file)) throw new DeckError(`there is no file ${file}`);
  if (statSync(file).size > MAX_FILE) throw new DeckError(`${path.basename(file)} is larger than 500 MB`);
  try {
    const read = unzip(readFileSync(file));
    const links = new Map([...read("ppt/_rels/presentation.xml.rels").matchAll(/<Relationship\b[^>]*>/gu)].map(([tag]) => [tag.match(/\bId="([^"]+)"/u)?.[1], tag.match(/\bTarget="([^"]+)"/u)?.[1]]));
    return [...read("ppt/presentation.xml").matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/gu)].map(([, id], i) => {
      const target = links.get(id) ?? "";
      const xml = read(target.startsWith("/") ? target.slice(1) : `ppt/${target}`);
      const texts = [...xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/gu)]
        .map(([, p]) => plain([...p.matchAll(/<a:t>([^<]*)<\/a:t>|<a:br\b/gu)].map((m) => m[1] ?? " ").join("")).replace(/\s+/gu, " ").trim()).filter(Boolean);
      return { page: String(i + 1), texts };
    });
  } catch (error) {
    if (error instanceof DeckError) throw error;
    throw new DeckError(`${path.basename(file)} cannot be read: ${error.message}`);
  }
}
