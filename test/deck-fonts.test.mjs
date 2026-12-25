import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

// PowerPoint draws with an embedded font only when it stands in an EOT header. Needs the office runtime; without it the tests skip.
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const runtime = at('../plugins/decks/lib/office-runtime.mjs');
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 120000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const state = JSON.parse(run(process.execPath, [runtime, 'status', '--json']).stdout || '{}');
const skip = state.python?.ready ? false : `needs the office runtime: node ${runtime} ensure`;
const python = skip ? '' : run(process.execPath, [runtime, 'python']).stdout.trim();
const tmp = mkdtempSync(join(tmpdir(), 'deck-fonts-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
const py = (code) => {
  // A file, because the plugin starts its own Python again with the same script.
  writeFileSync(join(tmp, 'try.py'), `import sys; sys.path.insert(0, sys.argv[1])\nimport embed_fonts as E, os, struct, json\n${code}`);
  const r = run(python, [join(tmp, 'try.py'), at('../plugins/decks/skills/lit-pptx/scripts')]);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').at(-1));
};

for (const [file, family, weight] of [['pretendard/Pretendard-Regular.otf', 'Pretendard', 400], ['pretendard/Pretendard-Bold.otf', 'Pretendard', 700], ['jetbrains-mono/JetBrainsMono-Regular.ttf', 'JetBrains Mono', 400]]) {
  test(`the EOT header of ${file} holds the font's own values and the whole font`, { skip }, () => {
    const r = py(`
font = open(os.path.join(E.ROOT, "fonts", ${JSON.stringify(file)}), "rb").read()
e = E.eot(font)
total, size, version, flags = struct.unpack("<4I", e[:16])
weight, fs, magic = struct.unpack("<IHH", e[28:36])
n = struct.unpack("<H", e[82:84])[0]
print(json.dumps({"total": total == len(e), "size": size == len(font), "tail": e.endswith(font), "version": version, "flags": flags, "weight": weight, "magic": magic, "family": e[84:84 + n].decode("utf-16-le")}))`);
    assert.deepEqual(r, { total: true, size: true, tail: true, version: 0x00020001, flags: 0, weight, magic: 0x504c, family });
  });
}

test('a font whose licence forbids embedding is refused', { skip }, () => {
  assert.equal(py(`
font = bytearray(open(os.path.join(E.ROOT, "fonts/pretendard/Pretendard-Regular.otf"), "rb").read())
at = next(struct.unpack(">I", font[i + 8:i + 12])[0] for i in range(12, 400, 16) if font[i:i + 4] == b"OS/2")
font[at + 8:at + 10] = struct.pack(">H", 2)
try:
    E.eot(bytes(font)); print("false")
except ValueError:
    print("true")`), true);
});

test('the package holds one EOT part per weight in use', { skip }, () => {
  const r = py(`
import contextlib, io, tempfile, zipfile
from pptx import Presentation
prs = Presentation()
run = prs.slides.add_slide(prs.slide_layouts[6]).shapes.add_textbox(0, 0, 9, 9).text_frame.paragraphs[0].add_run()
run.text, run.font.name = "글", "Pretendard"
with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, "a.pptx"); prs.save(f)
    with contextlib.redirect_stdout(io.StringIO()):
        E.embed(f)
    with zipfile.ZipFile(f) as z:
        parts = [n for n in z.namelist() if n.startswith("ppt/fonts/")]
        print(json.dumps([len(parts), all(z.read(n)[34:36] == b"LP" for n in parts)]))`);
  assert.deepEqual(r, [2, true]);
});
