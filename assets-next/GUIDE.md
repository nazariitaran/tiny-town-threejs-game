# Tiny Town asset rebuild, realistic pass: modeller's guide

These are the models of Tiny Town's default look (a browser city-builder, three.js). A first pass ("v1") is
frozen in `assets-v1/`. The owner's verdict on it: a clear step up, but it **still reads as a cartoon and a
prototype: chunky toy shapes, flat colour, pixel lettering; it needs realism, with proper textures.** This
pass ("v2") delivers that and is what the game ships. A model is built, rendered and published to a model
sheet the owner reviews, then packed into the game.

The approved v2 pilots set the bar: read `models/homes/cottage.js` and `models/trees/oak.js`, and look at
`renders/cottage/hero.png`, `renders/cottage/low.png`, `renders/oak/hero.png`.

If a model has a v1 version, that is your reference for **what it is and what is on it** (the
compositions and the small story details were liked): `assets-v1/models/<category>/` for the source,
`assets-v1/renders/<id>/hero.png` to look at. Rebuild it for realism; reuse its ideas, not its shapes.

## The look

**A believable small town, modelled like a good architectural miniature or a modern city-builder
(Cities: Skylines, SimCity), seen from above.** If a model could pass for a photograph of a careful scale
model, it is right. If it looks like a toy or an icon, it is wrong.

- **True proportions.** 1 unit = 8 m (a grid cell is 4 m). Use the table below, not your eye for "cute".
  No oversized doors, windows, chimneys, trims or flowers. Slender things are slender.
- **Real materials.** Every large surface uses a textured material (brick, plaster, boards, tiles, slate,
  stone, concrete, asphalt, bark, leaves...). They tile at a fixed real-world scale by themselves and carry
  normal maps, so walls and roofs have grain without geometry. Flat palette colour is for what is
  genuinely flat-painted and small: joinery, doors, metalwork, signs, cars, plastic.
- **Natural colour.** Building colours you would see on a real street: warm brick, cream, stone, white
  boards, slate, clay tile, weathered timber, with a few confident accents (a painted door, an awning, a
  shop fascia). Tints are how you colour the neutral textures: pick them from real paint and material
  colours, slightly muted. No candy colours, no pure saturated primaries on large areas.
- **Real construction.** Windows and doors sit **in** openings cut into the wall, with reveals, frames,
  sills and glazing bars. Roofs have eaves, fascias, gutters, downpipes, ridges, flashing, vents. Shops
  have fascia signs in a real typeface. Ground floors have plinths, steps, thresholds, meters, vents,
  lights. Roads have kerbs, gutters, wear. This construction detail replaces v1's toy detail.
- **Curves are round, organic things are organic.** 10-16 sides on anything round that is seen close;
  soft-shaded. Trees and shrubs are bark and leaf sprays (cut-out cards), never balls.
- **Still a town people like.** Tidy, sunlit, lived in: a bike, bins, a washing line, a parasol. Keep the
  good story details of v1, at true size.
- **Not** grimy, not derelict, not photo-scanned noise. Clean and well kept.

### Scale (1 unit = 8 m)

| Thing | Size in units |
| --- | --- |
| Storey (floor to floor) | 0.36 (ground floor of a shop 0.42-0.48) |
| Front door | 0.115 wide × 0.265 tall |
| Window | 0.12-0.16 wide × 0.15-0.19 tall, sill 0.10-0.12 above the floor |
| Wall reveal (how deep a window sits) | 0.024 |
| Plinth / base course | 0.03-0.05 |
| Eaves overhang | 0.04-0.06 |
| Roof pitch | 30°-45° for tiles and slate, 5°-15° for metal, flat with a parapet for commercial |
| Chimney stack | 0.07 × 0.09 |
| Garage door | 0.30 wide × 0.27 tall |
| Fence | 0.12 (low) to 0.22 (tall) high |
| Person, for reference | 0.22 tall |
| Car | 0.43-0.49 long, 0.21-0.23 wide, 0.17-0.19 tall (van 0.26): fixed by the game's lanes |
| Lamppost | 0.68 |
| Mature tree | 1.3-1.8 |

Footprints are fixed by the game (your brief lists them). True scale makes most buildings lower than
today's and v1's: that is intended. Use the freed space on the lot for real garden and yard.
Don't pave the front: the player lays tarmac or slabs there, so stand its props straight on the ground.

## Hard rules (the game depends on them)

- **Frame.** Author in Blender's frame: x right (east), y back (north), **z up**. A model's **front
  faces −y**.
- **Origin = the centre of the footprint, z = 0 at the bottom.** A model with `footprint: [cx, cz]`
  cells must stay inside ±cx·0.25 in x and ±cz·0.25 in y (publish checks it; `PROBLEM` means fix it).
  Leave about 0.03 clear of the lot edge unless the piece is meant to join its neighbour.
- **Ground.** The town's ground is at **z = 0.02** and hides everything below it. Start bases at 0 and let
  them poke up; lay paths, paving and beds at 0.026-0.035, never at exactly 0.02.
- **Nothing coplanar.** Two faces in the same plane flicker. Offset overlays by at least 0.004 (see
  Clearances and the audit).
- **One mesh.** Materials only from the kit (below). No textures of your own.
- **Triangles** (after culling; `kit/tt` prints the number). Textures now carry the surface detail, so
  spend geometry on silhouette, openings and construction:

  | Kind | Target | Ceiling |
  | --- | --- | --- |
  | Home | 1,300-2,400 | 3,000 |
  | Shop / civic building | 2,500-5,000 | 6,500 |
  | Stadium | 9,000-14,000 | 16,000 |
  | Tree | 600-1,100 | 1,300 |
  | Shrub, plant, small prop, street furniture | 40-400 | 500 |
  | Car | 800-1,300 | 1,500 |
  | Road tile (1 × 1) | 20-120 | 160 |
  | Pond shore piece | 10-60 | 80 |
  | Jointed character, one of a kind | 15,000-20,000 | 24,000 |

  Things placed by the hundred (grass tufts, flowers, shore pieces, road tiles, fences, hedges) stay at
  the low end.
- **Night.** These light up at night in the game: the `window` material (homes), and the palette swatches
  `lampGlass`, `trafficRed/Amber/Green`, `headlight`, `taillight`, `indicator`, `floodlight`,
  `screenAmber`, `glassShopLit`, `neon*`, `ember`. Use them only where light should come from. Shops,
  the church and the cinema stay dark at night: glaze them with the palette swatches `glassShop` /
  `glassDark` (`win(..., { glass: 'glassShop' })`), not with `window`.

## Workflow

Everything runs through Baku (`ba`), an agent-driven Blender 5.3 scripted in **JavaScript** (bpy-identical
names, no Python). You rarely need `ba` directly: the kit wraps it.

```bash
cd assets-next
export TT_SESSION=tt-<your-name>     # your own Blender; never use or shut down another agent's session
kit/tt init                          # once
kit/tt peek homes/townhouse          # build + a 4-view check sheet → scratch/peek/<id>.png   (LOOK at it)
kit/tt peek pond/shore#pond-edge-b   # one model of a multi-model file
TT_TILE=640 kit/tt peek civic/church # bigger views when you need to check fine detail (default 480 px)
kit/tt publish homes/townhouse ...   # final: 8 sheet renders + GLB + manifest entry
kit/tt lineup homes-a homes/cottage homes/townhouse   # a family photo → renders/_lineup/<name>.png
```

A published model reaches the game only through the game pack: `node kit/pack-game.mjs` rebuilds
`public/assets/looks/town/` and `src/catalog/models.town.ts`. Run `npm run test:unit` from the repo root
afterwards: it checks lots, road and pond seams, parking stalls and the cars' routes against the new files.

The loop for every model: write `models/<category>/<file>.js` → `peek` → **read the PNG** → fix → repeat
until it meets the checklist → `publish` → read `renders/<id>/hero.png` and `low.png` once more. Expect
3-6 rounds per model. A model you have not looked at is not done.

A model file is an ES module that exports `models`:

```js
import { Mesh } from 'kit/mesh.js';
import { wall, win, door, roof, chimney, downpipe, text } from 'kit/real.js';
import { leafMass, limb } from 'kit/flora.js';

function townhouse() {
  const m = new Mesh();
  // ...build...
  return m;
}

export const models = [
  {
    id: 'townhouse',            // = the current catalog model id it replaces (see your brief)
    title: 'Townhouse',
    category: 'homes',          // homes | shops | civic | roads | street | vehicles | trees | plants | pond | garden
    replaces: ['townhouse'],    // current model ids (src/catalog/models.ts), for the old-vs-new comparison
    footprint: [3, 4],          // cells [x, z] at rotation 0, or null for pieces without a lot
    order: 20,                  // sort order inside the category on the sheet
    notes: 'What it is and what is on it, in one or two sentences.',
    ground: true,               // false for ground pieces (roads, shores, slabs) and things that float
    build: townhouse,
  },
];
```

Imports are always written from the `assets-next/` root (`'kit/mesh.js'`, `'models/homes/_a.js'`).
Share code between your models in a `_lib.js` next to them. **Do not edit `kit/`** (many agents share
it); if something in it blocks you, work around it in your own files and say so in your report.

## Materials

Every primitive takes `c`: either a **textured material** or a **palette swatch**.

### Textured materials (`kit/textures.mjs`; look at `out/tex/<name>_albedo.png`)

They repeat at a fixed real size and get their UVs automatically (level courses on walls, tiles running
up a roof slope, wrapped round lathes and pipes). Most are near-white detail maps: **`tint: '#rrggbb'`
colours them** (it multiplies, so a tint can only darken: pick the colour you want the surface to be).

| Material | What it is | Typical tints |
| --- | --- | --- |
| `plaster` | smooth render / stucco with faint weathering | `#efe3c8` cream, `#e9e6dd` white, `#d9c9a8` sand, `#c9d3c0` sage, `#d8b9a0` terracotta wash |
| `brick`, `brickBuff`, `brickDark` | red, buff-yellow and dark brown brickwork (colour is in the texture; tint only to nudge) | none, or `#e8e0d8` to soften |
| `siding` | painted horizontal weatherboards | `#f2f0ea` white, `#a9c3d6` blue-grey, `#d9d2b8`, `#8f9f8a` |
| `planks` | timber boards with grain (turn with `uv: { rot: 90 }` for vertical boards) | `#b98b5e` oak, `#8a6244` dark, `#d9c7a6` pale, `#6f5a48` weathered |
| `rooftile` | clay roof tiles | `#c2603f` terracotta, `#a34a36` red, `#8a5a44` brown, `#6f7168` weathered grey |
| `slate` | roof slates | `#6f7a8c` blue slate, `#5a5f68` dark, `#7d7f76` green-grey |
| `shingle` | asphalt shingles / roofing felt | `#6b6259`, `#4f5258`, `#7a4f44` |
| `seam` | standing-seam metal roofing and cladding | `#8a9299` zinc, `#3f6a5a` green, `#7a2f2a` oxide red, `#d8dadb` |
| `stone` | coursed rubble masonry (warm grey in the texture) | none, `#d9d0c0` |
| `concrete` | cast concrete, also kerbs, sills, lintels, copings | `#d9d4c8`, `#bdb7aa` |
| `asphalt` | road surface | `#6a6e78` road, `#565962` fresh, `#7c7f86` worn |
| `tarmac` | footways: finer and plainer than the road's | `#9b9a98` |
| `paving` | paving slabs | `#d9d0bf`, `#c2bdb2` |
| `cobble`, `gravel`, `soil`, `sand` | setts, loose stone, earth and mulch, sand | as needed |
| `paint` | enamel on machinery: hairline scratches and a few chips | any |
| `metal` | brushed / galvanised metal sheet | `#c9ced6`, `#6f7680` |
| `fabric` | canvas (awnings, parasols, tents) | awning colours |
| `pooltile` | small glazed tiles | `#e6f1f4`, `#6fb6d6` |
| `water` | water surface with ripples | `#7fc4e6` pond, `#86d6ec` pool |
| `bark` | tree bark (brown in the texture) | none, `#e9e6dc` + palette marks for birch |
| `leaves` | a mass of foliage, for the inside of crowns and for clipped hedges | none, `#b9d4a0` |
| `grass` | mown grass | none |
| `leafcard` | **cut-out leaf sprays**: one cell per card with `uv: { fit: n }`: 0 broad leaves, 1 small hanging leaves, 2 conifer needles, 3 flowering shrub | light / dark greens via `leafMass` |
| `window` | **glazing with a room behind it**, glows at night: `uv: { fit: n }`: 0 curtains, 1 blind, 2 plant on the sill, 3 net curtains | no tint |
| `feathers` | plumage: rows of small feathers, tips towards −v | the bird's colours |
| `falls` | falling water; the game animates it (`src/render/movingWater.ts`), so use it through `flow` in `models/garden/water.js` | none |

Options on textured faces: `tint`; `uv: { scale: 1.5 }` (bigger pattern), `uv: { rot: 90 }`,
`uv: { off: [u, v] }` to slide it, `uv: { fit: n }` to stretch one cell of a sheet material over a
four-cornered face. `g: [bottom, top]` still shades a part darker at the bottom (default on).

### Palette swatches (`kit/palette.json`, 240 flat swatches with their own roughness / metalness)

For joinery (`trimWhite`, `trimCream`, `trimDark`), doors (`door*`), shutters, metalwork (`metal*`,
`chrome`, `brass`), glass that stays dark (`glassShop`, `glassDark`, `carGlass`), lights (see Night), car
paint, plastics, signs, road paint, the game's flat ground colours (`grassField`, `grassLawn`). A swatch
can take a `tint` too. Avoid the saturated wall and roof swatches (`wall*`, `roof*`) on buildings: those
are v1's flat look; use a tinted texture instead. If you truly need a flat colour that is missing, add up
to 8 in your own `kit/palette-extra/<your-name>.json` (`{ "slot": N, "swatches": [["name", "#top",
"#bottom", roughness, metalness]] }`, slot in your brief) and run `node kit/make-atlas.mjs`.

## The kit

### `kit/mesh.js`: `new Mesh()`

Every primitive takes `{ c, tint, uv, at, rz, ry, rx, s, g, gz }`.

| Call | Makes |
| --- | --- |
| `m.box(w, d, h, o)` | a box centred in x/y, standing on z = 0. `bevel: 0.008` chamfers it with a soft highlight |
| `m.cyl(r, h, o)` | a cylinder on z = 0; `r2` top radius, `sides` (default 12), `bevel` on the top rim |
| `m.cone(r, h, o)` | a cone |
| `m.lathe([[r, z], ...], o)` | a turned shape from a profile, bottom to top; `smooth: 'around'` (default), `'all'` or `false` |
| `m.sphere(r, o)` | a ball centred on the origin; `seg`, `rings`; squash with `s` |
| `m.blob(r, o)` | a lumpy soft ball (rocks, the inside of crowns); `detail` 0/1/2 = 20/80/320 tris, `jitter`, `seed`, `flat` |
| `m.extrude([[x, y], ...], h, o)` | a 2D outline (concave is fine) pushed up from z = 0; `walls: false` keeps only the caps; `smooth` rounds the walls |
| `m.sweep([[x, z], ...], len, o)` | a cross-section drawn from the front, swept along y (add `rz: 90` to run along x): kerbs, beams, copings, car bodies |
| `m.bar(a, b, w, o)` / `m.rod(a, b, r, o)` | a box beam / round rod between two 3D points |
| `m.pipe([p0, p1, ...], r, o)` | a soft round tube along a polyline (rails, arms, hoses) |
| `m.frame(w, h, bar, depth, o)` | a picture frame in the x-z plane facing −y, bottom on z = 0; `outer: false` when it sits in an opening |
| `m.panel(w, h, o)` / `m.decal(w, d, o)` | a flat rectangle standing (facing −y) / lying (facing up); 0.004 or more off what is behind it |
| `m.poly(pts, o)`, `m.quad(a, b, c, d, o)`, `m.tri(a, b, c, o)` | raw faces, counter-clockwise seen from outside |
| `m.group({ at, rz, ... }, () => { ... })` | a transform scope; `s: [-1, 1, 1]` mirrors |
| `m.side('s' \| 'n' \| 'e' \| 'w', w, d, () => { ... })` | a wall frame on a w × d block: x along the wall, z up, −y out of the wall, +y into it |
| `m.add(otherMesh, { at, rz, ... })` | stamp a sub-mesh built once |

Also exported: `V` (vector maths), `rng(seed)`, `hash(a, b, c)`. **Never `Math.random()`.**
**Winding matters:** a face seen from its back is treated as hidden and removed; for `poly/quad/tri`
list the corners counter-clockwise as seen from outside. A missing face usually means a reversed one.

### `kit/real.js`: construction at true scale

- `wall(m, w, h, openings, { c, tint, depth })`: a wall panel with rectangular openings cut through it and
  reveals; `openings = [{ x, z, w, h }]`. Build a house from four of these inside `m.side(...)`.
- `win(m, x, z, w, h, { cell, glass, bars, frame, sill, lintel, shutters })`: a window set in an opening.
- `door(m, x, z, w, h, { c, light, panels, step, handle })`: a door set in an opening.
- `roof(m, { type: 'gable' | 'hip', w, d, rise, c, tint, over, overEnd, trim, gutter })`: the covering
  plus fascia, soffit, ridge and hip tiles and gutters. For other roofs (lean-to, mansard, flat with a
  parapet, dormers, porches) build the planes yourself with `quad` in a roofing material.
- `chimney(m, { w, d, h, c, pots })`, `downpipe(m, x, z0, z1)`.
- `text(m, 'BAKERY', { h, depth, c })`: **lettering in a real typeface** (flat or solid). Use it for every
  sign. Do not use v1's `pixelText`.

### `kit/flora.js`: plants

- `leafMass(m, { at, r, cards, cell, size, light, dark, seed })`: one leafy mass: a dark inner blob wrapped
  in cut-out leaf sprays. A crown is several of them on the ends of limbs; a shrub is one or two; a hedge
  is a `leaves` box with a few sprays breaking its edges.
- `limb(m, points, r0, r1)`: a tapering bark limb through points.

`kit/arch.js` still holds v1's helpers; `awning` is still useful (give it `fabric`-like palette colours),
the stepped `gableRoof`, the toy `win` / `door` and `pixelText` are not.

### Finishing (automatic)

`kit/tt` calls `finish()` for you. It cuts a face out of an earlier one lying in the same plane (see
Clearances and the audit), bakes ambient occlusion (and your tints) into vertex colours, **removes every
face no game camera can see** (the camera never goes below 9° above the horizon), and uploads one mesh
with one slot per material. So overlap parts freely and close shapes properly; do not hand-optimise hidden
faces. `ground: false` on a model tells it the model **is** ground or floats.

### Pieces that tile

Road tiles, pavement, shore banks, grass fillers and anything that butts against a copy of itself: set
`ao: false`, end the piece flush on its boundary, **cut markings into the surface as adjacent faces**
(never laid over it), and keep the texture seamless across copies: a textured face's repeat size
(`scale` in `out/tex/materials.json` × your `uv.scale`) must divide the piece's size, so `asphalt`, `tarmac` and
`paving` (0.5) are right for 1 × 1 and 0.5 × 0.5 tiles as they are.

## Clearances and the audit

Every material is double sided and the game's camera zooms far out, so three things show up as defects in
the live viewer even when a render looks fine: surfaces too close to tell apart, slits between parts, and
the inside of a model seen through a gap.

- **Coplanar faces must go.** Two overlapping faces in one plane flicker, whichever way they face. Cut the
  lower one out, shrink it, or move the upper one. The finish step does the first for you in one case only:
  where two faces lie in exactly one plane **and face the same way**, the one built later stays whole and
  its outline is cut out of the earlier one (a sill out of the floor of its opening, a step out of the plinth
  it lands on). So build the base first and what lies in it afterwards (`wall` before `win` and `door`).
  It does nothing for faces that are back to back (a panel against the back of a box, both in view) or a
  hair apart: those are yours to fix.
- **Parallel faces that overlap in view stay 0.004 or more apart**: decals, signs, panels on a door, glazing
  bars over glass, a cap over a shaft. 0.003 is not enough.
- **Parts that should join share an edge or run 0.002 or more into each other.** Never leave a slit, and
  never rely on two edges that only happen to meet.
- **Close what the camera can look into.** A face seen from behind means a gap or a missing face: give
  parapets an inner face, boxes their far sides, open roofs a ceiling.
- **On grass, nothing lies at 0.02.** Bases start at 0 and poke up; overlays start at 0.026.

The kit's parts keep these clearances between themselves (`win` over `wall`, `door` and its step, `roof`
and its gutters, `chimney`, `text`). The finish step keeps any face of which a strip shows, however thin,
so a ledge 0.01 wide under a wall survives. Each cut-out adds a few triangles to the count `kit/tt` prints.

`kit/audit.mjs` checks the published GLBs from the game camera's angles (elevations 12°, 20°, 35° and 60°,
eight directions, and straight down):

```bash
node kit/audit.mjs                       # every model in out/
node kit/audit.mjs cottage oak --png     # two models, with marked views in scratch/audit/<id>-<azimuth>-<elevation>.png
node kit/audit.mjs --json scratch/audit.json > scratch/audit.txt
```

| Line | Meaning | In the picture |
| --- | --- | --- |
| `inside` | a face seen from behind: the camera looks into the model | red |
| `flicker` | two parallel surfaces of different appearance under 0.003 apart; `gap 0.0000` is coplanar | orange (coplanar), yellow |
| `crack` | a slit 1-3 pixels wide between two wall panels | magenta |
| `ground` | up-facing faces at the terrain height 0.02: right for tiles, a defect for things on grass | |

Each line gives the material(s), the area, a position in the GLB's axes (x east, y up, z = −north, so
your y is its −z) and the view that shows it best as `azimuth/elevation` (0 = from the front, 90 = from the
right). A `flicker` line adds up every pair of faces in those two materials and prints the smallest gap
among them, so one line can be several places. "(title pose only)" shows at 12° alone and matters least. Publish, run the audit on your models and
fix what it lists; if a line is not a defect, say which and why in your report rather than bending the
model.

## Jointed models

`models/robots/robot.js` is the example. A model that moves tags every face with the joint that carries it
(`bone`), and its entry adds:

- `rig: { bones, clips, unit, pitch, linkShift }`: joints as `[name, parent, rest position, turn about x]`, and clips whose
  `pose(t)` returns each joint's place. Keep the linkages in a file without geometry (`_rig.js`), so they can be
  checked on their own.
- `cull: 'parts'`: a face is dropped only when its own part hides it, because the other parts move away.
- `scale`: build at about a house's size, where the shading bake is tuned, and shrink to the real one.

Faces that also carry `link` belong to a running belt: they become a mesh with two morph targets (half a link on, a
whole link on). A game can drive each belt by its distance, without a clip:
`f = (distance / linkPitch) % 1`, then the weights are `[2f, 0]` up to a half and `[2 - 2f, 2f - 1]` after it.

An entry may also name a `drive` module that poses the model live, for moves whose shape depends on speed (turning,
braking, jumping on the move). It exports `TUNING` and `createDriver({ linkPitch, obstacles, tuning })`, which returns
`update(dt, { drive, turn, jump, boost })`, `pose()` (each joint's translation, rotation and scale in glTF axes, plus the two
belts' places), `state()` (where the model is and what it is doing), `tune(changes)` and `place(x, z, turn)`. It has no
three.js, so a game can use it as it is. The robot's is in three files:

- `_physics.js`: two masses on two belts, in metres. Grip, springs, the piston's push, bumps, falls and ledges.
  Tipped past its balance it becomes one loose body that rolls and slides on its shell, then kicks itself upright.
- `_world.js`: what it drives on. Boxes with a turn, an optional sloping top (`h0`) and an optional open underside
  (`bottom`); a few of them describe a car or a bus shelter. A game would hand over the boxes of what stands nearby.
- `_drive.js`: turns the physics into joints through the clips' own linkages.

The driver also says where its boosters' flames belong (`jets`) and, in `state()`, how hard they burn and how much fuel is
left. What that looks like is the page's: `sheet/js/boosters.js` draws flames, glow, light and smoke.

`sheet/js/chase-camera.js` follows it from behind, from `state()` alone. On textured grass `sheet/js/lawn.js` gives the
ground a fine texture and grows real blades in front of the camera: one draw call of a fixed set of clumps, which wrap
round as it moves, and a map of when
the tracks pressed them (`RECOVER` is how long that shows).

The sheet's Drive button plays it, with obstacles from `sheet/js/playground.js`, sliders over `TUNING` and the sounds in
`out/audio/<id>/` (`sounds.json` lists the loops and the one-shots; `python3 assets-next/audio/build-robot.py` from the
repo root makes the robot's, all synthesised). `kit/joints.js` holds the change of axes the driver shares with the packer.

`publish` writes a skinned GLB through `kit/pack-rig.mjs`; a clip's ground speed, jump height and event times are in
its `extras` and in the manifest. The sheet plays the clips. `kit/pack-game.mjs` leaves jointed models out: the game's
batches are static.

## Checklist before you publish a model

- [ ] From the hero view it could be a photograph of a scale model. Nothing is toy-sized or icon-like.
- [ ] Proportions match the scale table; it sits right beside the pilot cottage and oak in a `lineup`.
- [ ] Every large surface is a textured material with a believable tint; palette colour only on small
      painted or manufactured parts.
- [ ] Openings are cut into walls; roofs have their edges; round things are round.
- [ ] Something worth finding on every side, at true size.
- [ ] No missing faces, gaps, floating or interpenetrating parts; nothing coplanar; ground overlays ≥ 0.026.
      `node kit/audit.mjs <id>` lists nothing you cannot explain.
- [ ] Inside the footprint, origin at its centre, front on −y. Triangles within the table.
- [ ] Glow materials only on real light sources. Signs use `text`.
- [ ] `notes` says what it is; the file has no leftover experiments.

## Report back (your final message)

A compact table: model id, triangles, footprint fit, height (and v1's), what is distinctive. Then:
anything you could not finish, any kit problem you worked around, anything in the game contract you were
unsure about. No file dumps.
