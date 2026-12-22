# Blender API names that moved

Blender's Python API changed a lot between 3.x and 5.x, and model memory mixes the versions. Before writing a job,
read `probe.json` in the scene root (the launcher writes it on the first call). When a job fails with an
`AttributeError`, `KeyError` on a socket name or an unknown enum value, look the name up here and in `probe.json`
before changing anything else. `lib/lint-bpy.mjs` warns about every row below.

Checked against Blender 5.1.2 on 2026-12-21.

| Old name | Gone since | Use instead |
| --- | --- | --- |
| `mesh.use_auto_smooth`, `mesh.auto_smooth_angle` | 4.1 | `bpy.ops.object.shade_auto_smooth()` or a Smooth by Angle modifier |
| Principled `Subsurface` | 4.0 | `Subsurface Weight` (plus `Subsurface Radius`, `Subsurface Scale`) |
| Principled `Specular` | 4.0 | `Specular IOR Level` (and `Specular Tint` is now a colour) |
| Principled `Transmission` | 4.0 | `Transmission Weight` |
| Principled `Clearcoat`, `Clearcoat Roughness` | 4.0 | `Coat Weight`, `Coat Roughness` (plus `Coat IOR`, `Coat Tint`, `Coat Normal`) |
| Principled `Sheen` | 4.0 | `Sheen Weight` (plus `Sheen Roughness`, `Sheen Tint`) |
| Principled `Emission` | 4.0 | `Emission Color` with `Emission Strength` |
| Engine id `BLENDER_EEVEE_NEXT` | 5.0 | `BLENDER_EEVEE` (take the id from `probe.json` `engines`) |
| `import bgl` | 5.0 | the `gpu` module |
| `sequence_editor.sequences`, `.sequences_all` | 5.0 | `.strips`, `.strips_all` |
| `scene.node_tree` for the compositor | 5.0 | `scene.compositing_node_group` (a node group you create and assign) |

## Names that still work in 5.1.2 (no need to avoid)

- Light `shadow_soft_size` (the light's radius or size), and light `temperature` with `use_temperature`, so a light's
  colour can be set in kelvin directly.
- Cycles `use_adaptive_sampling`, `adaptive_threshold`, `max_bounces`, `transmission_bounces`, `transparent_max_bounces`,
  `volume_bounces`, `blur_glossy`, `sample_clamp_direct`, `sample_clamp_indirect`, `denoiser`, `seed`.
- Camera `dof.use_dof`, `dof.aperture_fstop`, `dof.focus_distance`, `dof.focus_object`, `dof.aperture_blades`.
- View transforms: `Standard`, `AgX`, `Khronos PBR Neutral`, `ACES 1.3`, `ACES 2.0`, `Filmic`, `Raw`.

## How to resolve a name at run time

- Engine ids, view transforms and GPU backends come from `probe.json`; never hard-code `METAL`, `OPTIX` or `CUDA`.
  Call `ctx.use_gpu()` in a job and it picks what the probe found.
- After setting a node's mode or data type, read socket names from the live node (`[s.name for s in node.inputs]`)
  instead of assuming them.
- Viewport operators (`bpy.ops.view3d.*`, `bpy.ops.sculpt.*`, `bpy.ops.paint.*`) need a window and fail in a headless
  job. Use the data API and modifiers.
