#!/usr/bin/env node
// Exposure judged by numbers. It reports luma percentiles and the clipped-highlight and crushed-shadow fractions, and
// judges them against the key the brief declares (high, normal or low). Light sources in frame can be masked out of
// the clipping count with an emitter mask. With a grey card patch it prints the card's level and the exposure change
// in stops that would bring the card to 18 % grey.
// Usage: exposure.mjs <frame.png> [--key high|normal|low] [--emitters mask.png] [--card x,y,w,h]   (card box relative 0..1)
// Exit 5 when the frame is outside its key.
import { luma, percentiles, r3, readFrame, toLinear } from './pixels.mjs';

export const KEYS = {
  high: { clip: 0.05, crush: 0.005, mid: [0.55, 0.85] },
  normal: { clip: 0.02, crush: 0.02, mid: [0.25, 0.65] },
  low: { clip: 0.01, crush: 0.15, mid: [0.06, 0.35] },
};

/** { stats, problems } for luma values; `skip` marks emitter pixels left out of the clip count. */
export function judge(y, key = 'normal', skip = null) {
  const k = KEYS[key];
  if (!k) throw new Error(`key must be ${Object.keys(KEYS).join(', ')}`);
  let clipped = 0; let crushed = 0; let counted = 0;
  for (let i = 0; i < y.length; i++) {
    if (skip && skip[i]) continue;
    counted++;
    if (y[i] >= 0.99) clipped++;
    if (y[i] <= 0.01) crushed++;
  }
  const p = percentiles(y, [1, 5, 50, 95, 99]);
  const stats = { ...p, clipped: clipped / Math.max(counted, 1), crushed: crushed / Math.max(counted, 1) };
  const problems = [];
  if (stats.clipped > k.clip) problems.push(`clipped ${r3(stats.clipped)} > ${k.clip}`);
  if (stats.crushed > k.crush) problems.push(`crushed ${r3(stats.crushed)} > ${k.crush}`);
  if (p.p50 < k.mid[0] || p.p50 > k.mid[1]) problems.push(`median ${r3(p.p50)} outside ${k.mid.join('-')}`);
  return { stats, problems };
}

/** Linear level of a relative patch and the stops that bring it to 18 % grey. */
export function card(frame, [x, y, w, h]) {
  let s = 0; let n = 0;
  for (let j = Math.floor(y * frame.height); j < Math.ceil((y + h) * frame.height); j++) {
    for (let i = Math.floor(x * frame.width); i < Math.ceil((x + w) * frame.width); i++) {
      const o = (j * frame.width + i) * 3;
      s += 0.2126 * toLinear(frame.data[o]) + 0.7152 * toLinear(frame.data[o + 1]) + 0.0722 * toLinear(frame.data[o + 2]);
      n++;
    }
  }
  const level = s / Math.max(n, 1);
  return { level, stops: level > 0 ? Math.log2(0.18 / level) : Infinity };
}

function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  const file = argv[0];
  if (!file || file.startsWith('--')) { console.error('usage: exposure.mjs <frame.png> [--key high|normal|low] [--emitters mask.png] [--card x,y,w,h]'); process.exit(2); }
  try {
    const frame = readFrame(file);
    const key = arg('--key') ?? 'normal';
    const skip = arg('--emitters') ? luma(readFrame(arg('--emitters'), { maxW: frame.width })).map((v) => (v > 0.5 ? 1 : 0)) : null;
    const { stats, problems } = judge(luma(frame), key, skip);
    console.log(`exposure: ${problems.length ? 'fail' : 'pass'} key ${key} · p1 ${r3(stats.p1)} p50 ${r3(stats.p50)} p99 ${r3(stats.p99)} · clipped ${r3(stats.clipped)} crushed ${r3(stats.crushed)}${problems.length ? ` · ${problems.join('; ')}` : ''}`);
    if (arg('--card')) {
      const c = card(frame, arg('--card').split(',').map(Number));
      console.log(`exposure: card at ${r3(c.level)} linear, change exposure by ${r3(c.stops)} stops for 18 % grey`);
    }
    process.exit(problems.length ? 5 : 0);
  } catch (e) {
    console.error(`exposure: ${e.message}`);
    process.exit(2);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
