"""The job `scene-run.mjs probe` runs: boot.py writes probe.json before any job, so this job only reports it."""
ctx.check("probe", "pass", f"Blender {ctx.probe['blender']}, {len(ctx.probe['devices'])} render devices")  # noqa: F821
