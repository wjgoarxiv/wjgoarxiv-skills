# Sources and hosts

Every host 3d-assets contacts, what it is used for, and the licence of what comes back. The client
(`scripts/client.mjs`) refuses any other host or path.

| Host | Paths | Used for | Licence of assets | Wired |
| --- | --- | --- | --- | --- |
| api.polyhaven.com | /assets, /info, /files, /search, /categories | Search and file lists | CC0 | yes |
| dl.polyhaven.org | /file/... (links from /files) | Downloads, md5 published | CC0 | yes |
| ambientcg.com | /api/v3/assets, /get?file= (links from the API) | Search and zip downloads, no checksum published | CC0 | yes |
| huggingface.co | /api/datasets/allenai/objaverse, /datasets/allenai/objaverse/resolve/main/... | Objaverse index, metadata and GLBs | Per object (CC0, CC-BY, BY-SA, BY-NC, BY-NC-SA, ND) | yes |
| huggingface.co | /api/datasets/nvidia/simready-assets, /datasets/nvidia/simready-assets/resolve/main/... | NVIDIA SimReady folder index, file lists with SHA-256, USD files and textures | CC-BY 4.0 | yes |
| api.sketchfab.com | /v3/search, /v3/models | Search (public), download links (user's token) | Per model | yes, token required |
| sketchfab-prod-media.s3.amazonaws.com | links from the download endpoint | Model files | Per model | yes, token required |
| commons.wikimedia.org, upload.wikimedia.org, thumb.wikimedia.org | /w/api.php, /wikipedia/commons/thumb/ | Photos of real things, to look at only | CC0, CC BY, CC BY-SA, public domain; others are filtered out | search only |
| api.si.edu | /openaccess/api/v1.0/search | Smithsonian Open Access search; CC0 rows only | CC0 | search only |

Notes:

- Poly Haven asks every API caller for a unique User-Agent naming the software; the client sends
  `3dscenes/<version> (+repository URL)`. Its API is free for any use; assets are CC0.
- ambientCG publishes everything as CC0 and asks for nothing in return; its API is run by one person, so keep requests
  few and cached.
- Smithsonian search needs an api.data.gov key in `SI_API_KEY`; without one the public `DEMO_KEY` allows only a few
  requests per hour. The path to 3D files in its records was not confirmed against live data, so the search prints
  any `.glb`, `.gltf`, `.obj` or `.zip` links it finds for the user to open; downloading them is not wired.
- Objaverse objects are Sketchfab uploads redistributed on Hugging Face; the licence slug in each object's metadata
  decides whether it may be used in the brief's mode, and credits name the original author and model page.
- NVIDIA SimReady needs no login or token. Each asset folder holds every texture twice (`Textures/` and `source_assets/`);
  only the first copy is fetched, with the USD files. MDL shaders are skipped because Blender reads the UsdPreviewSurface
  materials beside them.
- Fab and Quixel Megascans forbid automated access: never scripted.
- CC0 kits that are good to point users to for manual download: Kenney (kenney.nl), Quaternius (quaternius.com),
  KayKit (kaylousberg.com). The plugin does not download them.
