// Static checks for the interactive cutaway page (the HTML that renderInteractive writes).
//
//   node qa.mjs page.html --page            exit 1 on any FAIL (a tuning copy passes when its panel is whole)
//   node qa.mjs page.html --page --final    the delivery check: also exit 1 when any trace of the panel remains
//
// PAGE.OFFLINE   the page fetches nothing: no http(s) address other than the SVG namespaces.
// PAGE.CONTROLS  a tuning copy (it carries the live control panel) has the whole panel: createControls with at least one group,
//                presets and before/after. A page with no panel at all is a final page and passes.
// PAGE.FINAL     only with --final: the page carries no trace of the panel (createControls(, mountPanel(, data-live-controls,
//                live-controls.js, live-panel.js, a live-controls:start marker, __liveControls). A page handed to
//                the user must pass this; the panel is a production tool and the static SVG, PDF and PNG never carry it.

export const PAGE_CODES = {
  "PAGE.OFFLINE": "The page refers to an http(s) address other than the SVG namespaces: it would fetch something.",
  "PAGE.CONTROLS": "The page has part of the live control panel but not all of it (createControls with a group, presets and before/after).",
  "PAGE.FINAL": "With --final: the page still carries a trace of the live control panel. Build it again without tune (or freeze it) before handing it over.",
};

// Each pattern is one kind of trace; the check names the ones it finds.
export const PANEL_TRACES = [
  ["createControls(", /\bcreateControls\s*\(/u],
  ["mountPanel(", /\bmountPanel\s*\(/u],
  ["data-live-controls", /data-live-controls/u],
  ["live-controls.js", /live-controls\.js/u],
  ["live-panel.js", /live-panel\.js/u],
  ["live-controls:start marker", /live-controls:start/u],
  ["__liveControls", /__liveControls/u],
];

const NAMESPACES = new Set(["http://www.w3.org/2000/svg", "http://www.w3.org/1999/xlink", "http://www.w3.org/XML/1998/namespace"]);

export function checkPage(html, { final = false } = {}) {
  const findings = [];
  const add = (code, message) => findings.push({ code, level: "FAIL", message });
  const external = [...new Set((html.match(/https?:\/\/[^\s"'<>)]+/gu) ?? []).filter((u) => !NAMESPACES.has(u)))];
  if (external.length) add("PAGE.OFFLINE", `the page names ${external.slice(0, 3).join(", ")}${external.length > 3 ? ` and ${external.length - 3} more` : ""}`);
  const traces = PANEL_TRACES.filter(([, re]) => re.test(html)).map(([name]) => name);
  const tuning = traces.length > 0;
  if (final) {
    for (const name of traces) add("PAGE.FINAL", `the page still carries ${name}`);
  } else if (tuning) {
    const creates = /\b(?:LiveControls\.)?createControls\s*\(\s*\{/u.test(html);
    const groups = /groups\s*:\s*\[\s*\{\s*name\s*:/u.test(html);
    const features = /presets\s*:\s*true/u.test(html) && /compare\s*:\s*true/u.test(html) && /__liveControls/u.test(html);
    if (!creates) add("PAGE.CONTROLS", "no createControls({ ... }) call: the panel is only partly there");
    else if (!groups) add("PAGE.CONTROLS", "createControls is called without a first group { name, params }");
    else if (!features) add("PAGE.CONTROLS", "the panel module lacks presets, before/after or window.__liveControls");
  }
  const fails = findings.length;
  return { verdict: fails ? "FAIL" : "PASS", fails, controls: tuning ? "tuning copy" : "none", findings };
}

export function formatPageReport(result, file) {
  const lines = result.findings.map((f) => `  ${f.level} ${f.code}: ${f.message}`);
  return [`${result.verdict === "PASS" ? "PAGE PASS" : "PAGE FAIL"} ${file} (live controls: ${result.controls})`, ...lines].join("\n");
}
