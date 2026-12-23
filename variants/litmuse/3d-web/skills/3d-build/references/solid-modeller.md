# The external solid modeller

Some parts must be exact: a bracket with a 6.2 mm hole, a housing whose lid fits, a thread. Mesh booleans in Blender
can do this, but they fail quietly and drift. A CAD-style modeller that works on exact solids is the better tool, and
this plugin drives one when the user has installed it. It is never bundled; the user installs it and accepts its
licence.

## Finding it

`THREEDSCENES_SOLID` names the binary; otherwise `sculta` on `PATH`. When neither exists, `solid.mjs` prints
`solid: off` and exits 2: say in one line that exact solid modelling needs Sculta, then model the part in Blender with
the bevel and boolean helpers and validate every cut.

## Running it

```text
node P/skills/3d-build/scripts/solid.mjs --program work/bracket.sculta --out work/bracket.glb --root work --timeout 120 --unit mm --parts base,arm
```

- Strict mode is always on. The step fails on a non-zero exit (with the modeller's last error lines), a timeout, an
  output that is not a GLB, a GLB that says it used approximate booleans, or a part name the brief asked for that is
  missing.
- The program runs inside `--root`, so its file reads and writes stay in the work folder.
- Declare the unit the program uses (`--unit mm`); the GLB comes out in metres.

## After it

Name every part in the program, so the GLB carries one named node per part. Import the GLB in a Blender job (or load
it in three.js through 3d-web), then check sizes with `lib/checks/scale.mjs` against the brief before any look work.
Material factors travel; textures and shader detail are added on the look side.
