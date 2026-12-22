# Asset rebuild, first pass ("v1"): report

Frozen on 2026-12-22. This folder is a complete copy of the first pass: the modelling kit (`kit/`), every
model's source (`models/`), the game-ready GLBs and shared palette textures (`out/`), the sheet renders
(`renders/`) and the review sheet (`sheet/`, `serve.mjs`). Nothing from it is in the game.

View it: `PORT=5191 node assets-v1/serve.mjs` from the repo root, then http://127.0.0.1:5191/.

## Owner's verdict

A clear step up from the current kit models, but still reads as a cartoon / prototype: flat colour,
chunky toy proportions and pixel lettering. The owner wants a second pass that aims at realism, with
proper textures. That pass continues in `assets-next/`.

## What v1 is

**Look.** A hand-built toy town: chunky shapes, tiled roof courses, shutters and flower boxes, small
story details on every side. Colour comes from one shared 512 × 1024 palette atlas (240 gradient swatches,
each with its own roughness and metalness, plus an emissive atlas for what glows at night). Contact
shading (ambient occlusion) is baked into vertex colours. One mesh and one material per model.

**Pipeline.** Models are JavaScript modules run through Baku (`ba`, a scripted Blender 5.3): `kit/mesh.js`
builds polygon soup from primitives, `kit/build.js` bakes the occlusion and removes every face no game
camera can see, `kit/studio.js` renders the sheet views and exports, `kit/pack.mjs` writes the final GLBs
and `out/manifest.json`. `GUIDE.md` is the brief the modellers worked from. Every model rebuilds from its
script.

## Numbers

123 rebuilt models cover all 125 models the game uses today; every one fits its footprint.

| Category | Models | Triangles, v1 | Triangles, today |
| --- | --- | --- | --- |
| Homes | 12 | 31,637 | 15,306 |
| Shops | 4 | 18,477 | 4,929 |
| Civic (church, cinema, stadium) | 3 | 22,428 | 3,965 |
| Roads, parking, paths | 42 | 7,654 | 4,796 |
| Street furniture | 6 | 2,273 | 4,280 |
| Cars | 4 | 3,958 | not in the model catalog |
| Trees | 4 | 2,021 | 696 |
| Plants | 8 | 823 | 2,054 |
| Pond | 27 | 2,275 | 1,865 |
| Garden | 13 | 5,595 | 5,614 |
| **Total** | **123** | **97,141** | **43,505** |

GLBs total 5.55 MiB (today: 3.7 MiB), plus three shared palette textures of about 30 kB together.

## Performance probe

Run in Chrome on an Apple M2 Max (well above average hardware), shadows redrawn every frame (the game
redraws them only on change), device pixel ratio 2, canvas 2696 × 1026.

| Set | Copies of each model | Triangles drawn | Draw calls | Render, median | Render, 95th percentile |
| --- | --- | --- | --- | --- | --- |
| v1 | 8 | 1.55M | 247 | 8.2 ms | 12.6 ms |
| Today's | 8 | 0.65M | 325 | 7.0 ms | 10.4 ms |
| v1 | 20 | 3.89M | 247 | 9.8 ms | 14.1 ms |
| Today's | 20 | 1.63M | 325 | 7.9 ms | 11.0 ms |

Both sets held 120 fps there. Not measured on an average laptop.

## Open points per category (as reported by the modellers)

- **Homes.** All 6-13 % taller than today's (chimneys). The bungalow's door and front windows are mostly
  hidden under its veranda roof from the game's steep camera. Driveways and paths of the suburban and big
  houses stop 0.04 inside the lot's front edge. Suburban B carries a fixed house number "24". Porch
  lanterns, pier lamps and the lodge's fire ring glow at night. A row of townhouses shows a 0.09 gap.
- **Shops.** The corner shop's door faces diagonally on a cut corner. Each shop brings partial paving of
  its own. Sign names (TINY MART, CORNER SHOP, DONUTS...) were the modeller's choice.
- **Civic.** The cinema lights up at night (today's stays dark) and its size is set by the 0.48 × 0.64
  poster frames; poster centres (x, z): (−1.04, 1.13), (−0.46, 1.13), (0.46, 1.13), (1.04, 1.13). The
  stadium has no penalty or corner arcs and its scoreboard is on the west rim.
- **Roads.** Built to the game code's lane offset (0.18). Junction corners are rounded, the roundabout has
  a brick apron and raised splitters, left-hand traffic is baked into the markings. Several tiles exceed
  the 120-triangle target (ceiling 180). The walkway arm is 0.5 long; the game draws arms 0.125 long.
- **Street furniture and cars.** Four street pieces exceed the 350 target (ceiling 500). The taxi's roof
  sign glows. The postbox's seven royal cyphers need re-fitting to its flat front. Pole-at-origin pieces
  need a catalog offset or `nativeOrigin`.
- **Trees and plants.** The oak is 1.54 tall (today 1.74). The pine is built at its full 1.8 and needs no
  stretch; it stands on a brown needle patch.
- **Pond.** Shore seams verified against the plain edge's section; waterline limits hold. One swatch
  (`pondSandWet`) was added to the palette. Extras: a frog, a dragonfly, a pennant, driftwood.
- **Garden.** The hedge is the plainest piece (120-triangle budget). The low fence is 0.16 tall. Edge
  pieces leave a small notch at outside corners, as today.

## Known kit limits found in v1

- Occlusion splitting adds roughly 20-45 % triangles on models with big flat walls.
- Bevelled boxes cost 44 triangles; several modellers wrote plain equivalents of `door` and `chimney`.
- Raised `pixelText` costs about one box per pixel run.
- Twisted quads can be removed by the hidden-face pass; emit them as triangles.
- The exporter prints an "omitted tangents" warning for meshes with n-gons (harmless: no normal maps).
