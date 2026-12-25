// lit-scientific-visualization: a plot at its size on the slide, in the deck's colours, with the frame closed.
// Python comes from LIT_PLOT_PYTHON, else the first python3 on the PATH that imports matplotlib.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const scripts = resolve('plugins/figures/skills/lit-scientific-visualization/scripts');
const candidates = process.env.LIT_PLOT_PYTHON ? [process.env.LIT_PLOT_PYTHON] : (process.env.PATH ?? '').split(delimiter).map((d) => join(d, 'python3')).filter(existsSync);
const python = candidates.find((p) => spawnSync(p, ['-c', 'import matplotlib']).status === 0);
const skip = python ? false : 'no python3 with matplotlib; set LIT_PLOT_PYTHON';
const work = mkdtempSync(join(tmpdir(), 'slide-plot-'));
after(() => rmSync(work, { recursive: true, force: true }));

const color = { ground: '#ffffff', ink: '#1b2a2a', muted: '#55625f', line: '#cdd6d4', accent: '#0b7a75', accent2: '#c4572a' };
writeFileSync(join(work, 'tokens.json'), JSON.stringify({ color, font: { body: 'DejaVu Sans' } }));
writeFileSync(join(work, 'bad.json'), JSON.stringify({ color: { ...color, ink: 'black' }, font: { body: 'DejaVu Sans' } }));
writeFileSync(join(work, 'table-2.csv'), 'time_h,level_mm\n0,0\n1,4\n2,7\n3,9\n');
const run = (body) => spawnSync(python, ['-'], {
  cwd: work, encoding: 'utf8', env: { ...process.env, MPLBACKEND: 'Agg', PYTHONDONTWRITEBYTECODE: '1' },
  input: `import sys, json\nsys.path.insert(0, ${JSON.stringify(scripts)})\nimport matplotlib as mpl, matplotlib.pyplot as plt\nimport slide_style as s\nt = s.slide(600, 420, tokens="tokens.json")\nfig, ax = plt.subplots()\nlines = [ax.plot([0, 1, 2, 3], [k, 4 + k, 7 + k, 9 + k], label=f"S{k}")[0] for k in range(4)]\nax.set(xlabel="Time (h)", ylabel="Level (mm)")\n${body}\n`,
});
const ok = (r) => { assert.equal(r.status, 0, r.stderr); return r.stdout; };

test('600 px plot: 16 pt text, four spines with ticks, token colours, real size', { skip }, () => {
  const out = JSON.parse(ok(run(`ax.legend()
s.save(fig, "a.png", "a.svg")
from matplotlib.text import Text
print(json.dumps({"small": min(x.get_fontsize() for x in fig.findobj(Text) if x.get_text().strip()), "colours": [mpl.colors.to_hex(l.get_color()) for l in lines],
  "dashes": len({l.get_linestyle() for l in lines}), "spines": [x.get_visible() for x in ax.spines.values()],
  "ticks": [bool(k.tick1line.get_visible() and k.tick2line.get_visible()) for a in (ax.xaxis, ax.yaxis) for k in a.get_major_ticks()], "edge": mpl.colors.to_hex(ax.spines["top"].get_edgecolor())}))`)).trim().split('\n').at(-1));
  assert.equal(out.small, 16);
  assert.deepEqual(out.colours, [color.accent, color.accent2, color.muted, color.ink]);
  assert.equal(out.dashes, 4);
  assert.deepEqual(out.spines, [true, true, true, true]);
  assert.ok(out.ticks.length && out.ticks.every(Boolean));
  assert.equal(out.edge, color.ink);
  const png = readFileSync(join(work, 'a.png'));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1875, Math.floor(420 / 96 * 300)]);
  assert.match(readFileSync(join(work, 'a.svg'), 'utf8'), /width="450pt" height="315pt"/u);
});

test('small text, an open frame, one-sided ticks, crowded numbers and cut labels stop the export', { skip }, () => {
  for (const [body, code] of [
    ['ax.text(1, 1, "small", fontsize=11)', 'SMALL_TEXT 11 pt'],
    ['ax.spines["top"].set_visible(False)', 'OPEN_FRAME'],
    ['ax.tick_params(right=False)', 'TICKS_ON_ONE_SIDE on the y axis'],
    ['ax.set_xticks([k / 20 for k in range(60)])', 'TICK_LABELS_OVERLAP on the x axis'],
    ['fig.text(0.9, 0.5, "a long label at the edge")', 'CUT_TEXT'],
  ]) {
    const r = run(`${body}\ns.save(fig, "refused.png")`);
    assert.notEqual(r.status, 0, code);
    assert.ok(r.stderr.includes(code), `${code}: ${r.stderr.slice(-300)}`);
    assert.equal(existsSync(join(work, 'refused.png')), false);
  }
});

test('a redrawn table names its source on the figure and needs its data file', { skip }, () => {
  const said = ok(run('n = s.redrawn(fig, "Kim 2021", "Table 2", "table-2.csv")\nsys.stdout.reconfigure(encoding="utf-8")\nprint(n.get_text(), n.get_fontsize())'));
  assert.match(said, /출처: Kim 2021, Table 2, 다시 그림 16/u);
  assert.match(run('s.redrawn(fig, "Kim 2021", "Table 2", "missing.csv")').stderr, /FileNotFoundError: missing\.csv/u);
  assert.match(run('s.redrawn(fig, "Kim 2021", "Table", "table-2.csv")').stderr, /number of its table/u);
  assert.match(run('s.read_tokens("bad.json")').stderr, /color\.ink must be a colour/u);
});

test('the vendor folder is as committed', () => {
  const r = spawnSync('git', ['status', '--porcelain', '--', 'plugins/figures/vendor'], { encoding: 'utf8' });
  assert.equal(r.stdout, '');
});
