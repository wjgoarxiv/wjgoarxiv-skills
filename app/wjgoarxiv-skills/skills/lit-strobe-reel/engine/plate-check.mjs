// node plate-check.mjs <plate.png|jpg> [...more plates] [--json]
// How a rendered Blender plate is composed, as numbers: how much of the frame the subject fills, which frame edges it
// touches, how far its centre sits from the frame's centre, how flat the ground around the frame's rim is, and how much of
// the frame is near black. The engine
// writes no mask for a shot, so the subject is whatever differs from the rim: the median grey of a thin band round the
// edge stands for the ground, and the largest connected patch of pixels that differ from it stands for the subject. It
// reports and gates nothing; `references/plate-composition.md` says how to read it. Needs only ffmpeg.
import { spawnSync } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
export const DEFAULTS = { w: 160, h: 90, rim: 0.05, diff: 0.1, flat: 0.9, centred: 0.15, minFill: 0.04, maxFill: 0.6, touch: 0.05 };
const r3 = v => Math.round(v * 1e3) / 1e3;

/** composition numbers of one grey plate (0 to 255, w*h values, row by row); information only */
export function plateStats(g, w = DEFAULTS.w, h = DEFAULTS.h, o = {}) {
  const k = { ...DEFAULTS, ...o }, band = Math.max(1, Math.round(Math.min(w, h) * k.rim)), N = w * h;
  const rim = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < band || y < band || x >= w - band || y >= h - band) rim.push(g[y * w + x]);
  const s = [...rim].sort((a, b) => a - b), ground = s[s.length >> 1], tol = k.diff * 255;
  const rimFlat = rim.filter(v => Math.abs(v - ground) <= tol).length / rim.length;
  const fg = new Uint8Array(N); let any = 0; for (let i = 0; i < N; i++) if (Math.abs(g[i] - ground) > tol) { fg[i] = 1; any++; }
  // largest 4-connected patch of differing pixels, by flood fill with an explicit stack
  const seen = new Uint8Array(N); let best = null;
  for (let i0 = 0; i0 < N; i0++) {
    if (!fg[i0] || seen[i0]) continue;
    const st = [i0]; seen[i0] = 1; let n = 0, sx = 0, sy = 0, x0 = w, x1 = -1, y0 = h, y1 = -1; const rim4 = { left: 0, right: 0, top: 0, bottom: 0 };
    while (st.length) {
      const i = st.pop(), x = i % w, y = (i - x) / w; n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x === 0) rim4.left++; if (x === w - 1) rim4.right++; if (y === 0) rim4.top++; if (y === h - 1) rim4.bottom++;
      if (x > 0 && fg[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; st.push(i - 1); } if (x < w - 1 && fg[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; st.push(i + 1); }
      if (y > 0 && fg[i - w] && !seen[i - w]) { seen[i - w] = 1; st.push(i - w); } if (y < h - 1 && fg[i + w] && !seen[i + w]) { seen[i + w] = 1; st.push(i + w); }
    }
    if (!best || n > best.n) best = { n, cx: sx / n, cy: sy / n, x0, x1, y0, y1, rim4 };
  }
  let dark = 0; for (let i = 0; i < N; i++) if (g[i] < 0.15 * 255) dark++;
  const out = { size: [w, h], ground: r3(ground / 255), rimFlat: r3(rimFlat), differing: r3(any / N), dark: r3(dark / N) };
  if (!best) return { ...out, subject: null, kind: "no subject: the whole frame matches its rim" };
  // an edge counts as touched when the subject covers a twentieth of it or more, so a glow that just reaches the rim does not
  const edges = Object.entries(best.rim4).filter(([e, c]) => c >= k.touch * (e === "left" || e === "right" ? h : w)).map(([e]) => e);
  const fill = best.n / N, offX = (best.cx / w - 0.5), offY = (best.cy / h - 0.5), off = Math.max(Math.abs(offX), Math.abs(offY));
  const slab = rimFlat >= k.flat && !edges.length && off <= k.centred && fill >= k.minFill && fill <= k.maxFill;
  return { ...out, subject: { fill: r3(fill), box: [r3(best.x0 / w), r3(best.y0 / h), r3((best.x1 + 1) / w), r3((best.y1 + 1) / h)], edges, offCentre: [r3(offX), r3(offY)] },
    kind: slab ? "centred object on flat ground" : "not a centred object on flat ground" };
}

/** one image as a grey w*h copy, through ffmpeg */
export function readPlate(file, w = DEFAULTS.w, h = DEFAULTS.h) {
  const p = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-vf", `scale=${w}:${h}:flags=area,format=gray`, "-frames:v", "1", "-f", "rawvideo", "-"], { maxBuffer: w * h * 4 });
  if (p.status !== 0 || p.stdout.length < w * h) throw new Error("ffmpeg could not read " + file + ": " + String(p.stderr).trim());
  return Uint8Array.from(p.stdout.subarray(0, w * h));
}

export function report(a, name) {
  const s = a.subject; if (!s) return `${name}  ${a.kind}; ${Math.round(a.dark * 100)}% of the frame near black`;
  const pc = v => Math.round(v * 100) + "%";
  return `${name}  subject fills ${pc(s.fill)} of the frame (box ${s.box.map(pc).join(" ")}); touches ${s.edges.join(", ") || "no edge"}; centre ${s.offCentre.map(v => (v >= 0 ? "+" : "") + Math.round(v * 100)).join(", ")}% from the middle; rim ${pc(a.rimFlat)} flat; ${pc(a.dark)} of the frame near black\n       ${a.kind}${a.rimFlat < 0.5 ? " (the rim is not plain ground, so the box is mostly the picture itself)" : ""}`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), files = args.filter(a => !a.startsWith("--"));
  if (!files.length) { console.error("usage: node plate-check.mjs <plate.png|jpg> [...more plates] [--json]"); process.exit(2); }
  try {
    const all = files.map(f => ({ file: path.basename(f), ...plateStats(readPlate(path.resolve(f))) }));
    console.log(args.includes("--json") ? JSON.stringify(all) : all.map(a => report(a, a.file)).join("\n"));
  } catch (e) { console.error("Error: " + e.message); process.exit(1); }
}
