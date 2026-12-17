// The single-file pages in assets/: a template with one `__DATA__` slot, filled with inline JSON.
import { readFileSync } from "node:fs";

const ESC = { "<": "\\u003c", ">": "\\u003e", "&": "\\u0026", "\u2028": "\\u2028", "\u2029": "\\u2029" };

export function loadTemplate(name) {
  return readFileSync(new URL(`../assets/${name}`, import.meta.url), "utf8");
}

/** JSON that cannot close a script tag or start markup: `<`, `>`, `&` and the line separators are escaped. */
export function inlineJson(data) {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/gu, (c) => ESC[c]);
}

export function fillTemplate(template, data) {
  if (template.split("__DATA__").length !== 2) throw new Error("a page template has exactly one __DATA__ slot");
  return template.replace("__DATA__", () => inlineJson(data));
}
