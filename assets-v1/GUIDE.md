# Tiny Town asset rebuild: modeller's guide

We are rebuilding every model of Tiny Town (a browser city-builder, three.js) from scratch, so the game
stops looking like a prototype assembled from free kits and starts looking like a finished, authored game.
Nothing here goes into the game yet: each model is built, rendered and published to a **model sheet** the
owner reviews. `models/homes/cottage.js` is the approved pilot: read it first, it sets the bar.

## The look

**A hand-built toy town: chunky, warm, generous with small true-to-life detail.** Think of a premium
indie city-builder (Townscaper, Islanders, Dorfromantik, Two Point), not a low-poly asset pack.

- **Silhouette first.** At the default zoom a house is 50-150 px wide. Big readable shapes, steep roofs,
  thick trims, oversized doors and windows. Then a second layer that rewards zooming in (the camera goes
  6× closer): sills, shutters, flower boxes, a lantern, roof courses, a chimney pot, a doormat.
- **Every model tells a small story.** A back door, a wood pile, a satellite dish, a bike rack, a
  delivery hatch, a bird on a ridge. Something on every side: the camera orbits all the way round.
- **One palette, real materials.** Colours come only from the shared atlas (`kit/palette.json`): each
  swatch is a soft vertical gradient with its own roughness and metalness, so glass glints, metal reads
  as metal and walls stay matt. No pure flat fills of one colour over a big area: break it with a plinth,
  a band, a trim, a second material.
- **Grounded.** Buildings stand on a plinth or base course, never straight out of the grass. Contact
  shading (ambient occlusion) is baked for you at finish.
- **Soft where it is soft, crisp where it is built.** Foliage, water, cushions: soft-shaded blobs and
  lathes. Architecture: crisp faces; a chamfer (`bevel`) only where it will read (0.012 or more, on big
  or free-standing shapes).
- **Not** flat-shaded low-poly, not realistic, not grimy. Bright, clean, slightly idealised.

## Hard rules (the game depends on them)

- **Frame.** Author in Blender's frame: x right (east), y back (north), **z up**. A model's **front
  faces −y**. The exporter turns this into the game's y-up frame with the front on +Z.
- **Units.** Game units: a road tile is 1 × 1, a grid **cell is 0.5**. Toy scale: a car is 0.45 long and
  0.2 tall, a door about 0.3 tall, a storey about 0.5, a lamppost 0.68.
- **Origin = the centre of the footprint, z = 0 at the bottom.** A model with `footprint: [cx, cz]`
  cells must stay inside ±cx·0.25 in x and ±cz·0.25 in y (publish checks it; `PROBLEM` means fix it).
  Leave about 0.03 clear of the lot edge unless the piece is meant to join its neighbour.
- **Ground.** The town's ground is at **z = 0.02** and hides everything below it. So a standing model
  shows nothing below 0.02: start bases at 0 and let them poke up; lay paths, mats and decals at
  0.026-0.035, never at exactly 0.02 (they would flicker against the ground).
- **Nothing coplanar.** Two faces in the same plane flicker. Offset overlays by at least 0.003
  (the helpers already do).
- **One mesh, one material.** No textures of your own, no extra materials, no transparency.
- **Triangles** (after culling; `kit/tt` prints the number):

  | Kind | Target | Ceiling |
  | --- | --- | --- |
  | Home | 1,800-2,800 | 3,200 |
  | Shop / civic building | 2,500-5,000 | 6,500 |
  | Stadium | 9,000-14,000 | 16,000 |
  | Tree | 250-550 | 700 |
  | Small prop, plant, street furniture | 60-350 | 500 |
  | Car | 700-1,100 | 1,300 |
  | Road tile (1 × 1) | 30-120 | 180 |
  | Pond shore piece | 10-60 | 80 |

  Things placed by the hundred (grass tufts, flowers, shore pieces, road tiles, fences, hedges) stay at
  the low end. Spend triangles where the eye lands; the finish step removes whatever no camera can see.
- **Night.** These swatches light up at night in the game: `glassHome` (home windows), `lampGlass`,
  `trafficRed/Amber/Green`, `headlight`, `taillight`, `indicator`, `floodlight`, `screenAmber`,
  `glassShopLit`, `neon*`, `ember`. Use them only where light should come from. Shops and the church stay
  dark at night (`glassShop`, `glassDark`), homes glow (`glassHome`).

## Workflow

Everything runs through Baku (`ba`), an agent-driven Blender 5.3 scripted in **JavaScript** (bpy-identical
names, no Python). You rarely need `ba` directly: the kit wraps it. `ba guide` has the full reference.

```bash
cd assets-next
export TT_SESSION=tt-<your-name>     # your own Blender; never use or shut down another agent's session
kit/tt init                          # once
kit/tt peek homes/townhouse          # build + a 4-view check sheet → scratch/peek/<id>.png   (LOOK at it)
kit/tt peek pond/shore#pond-edge-b   # one model of a multi-model file
TT_TILE=640 kit/tt peek civic/church # bigger views when you need to check fine detail (default 480 px)
kit/tt publish homes/townhouse ...   # final: 8 sheet renders + GLB + manifest entry (runs node kit/pack.mjs)
kit/tt lineup homes-a homes/townhouse homes/bungalow   # a family photo → renders/_lineup/<name>.png
```

The loop for every model: write `models/<category>/<file>.js` → `peek` → **read the PNG** → fix → repeat
until it meets the checklist below → `publish` → read `renders/<id>/hero.png` and `low.png` once more.
Expect 3-6 rounds per model. A model you have not looked at is not done.

A model file is an ES module that exports `models`:

```js
import { Mesh } from 'kit/mesh.js';
import { gableRoof, win, door, chimney, shrub } from 'kit/arch.js';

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
    ground: true,               // false for ground pieces (roads, shores, slabs) and things that float: see finish()
    build: townhouse,
  },
];
```

Imports are always written from the `assets-next/` root (`'kit/mesh.js'`, `'models/homes/_shared.js'`).
Share code between your models in a `_lib.js` next to them. **Do not edit `kit/`** (nine agents share
it); if something in it blocks you, work around it in your own files and say so in your report.

## The kit

### `kit/mesh.js`: `new Mesh()`

Every primitive takes `{ c, at, rz, ry, rx, s, g, gz }`: swatch name (required), translation, rotations
in degrees, scale (number or `[sx, sy, sz]`), and the gradient controls below.

| Call | Makes |
| --- | --- |
| `m.box(w, d, h, o)` | a box centred in x/y, standing on z = 0. `bevel: 0.012` chamfers it with a soft highlight |
| `m.cyl(r, h, o)` | a cylinder on z = 0; `r2` top radius (cone/frustum), `sides` (default 12), `bevel` on the top rim |
| `m.cone(r, h, o)` | a cone |
| `m.lathe([[r, z], ...], o)` | a turned shape from a profile, bottom to top; `smooth: 'around'` (default), `'all'` or `false` |
| `m.sphere(r, o)` | a ball centred on the origin; `seg`, `rings`; squash with `s` |
| `m.blob(r, o)` | a lumpy soft ball (foliage, rocks, clouds); `detail` 0/1/2 = 20/80/320 tris, `jitter`, `seed`, `flat` for facets, `centre` to shade a clump as one volume |
| `m.extrude([[x, y], ...], h, o)` | a 2D outline (concave is fine) pushed up from z = 0; `walls: false` keeps only the caps |
| `m.sweep([[x, z], ...], len, o)` | a cross-section drawn from the front, swept along y (add `rz: 90` to run along x): roofs, kerbs, beams, gutters |
| `m.bar(a, b, w, o)` / `m.rod(a, b, r, o)` | a box beam / round rod between two 3D points |
| `m.pipe([p0, p1, ...], r, o)` | a soft round tube along a polyline (lamp arms, railings, hoses) |
| `m.frame(w, h, bar, depth, o)` | a picture frame in the x-z plane facing −y, bottom on z = 0 |
| `m.panel(w, h, o)` / `m.decal(w, d, o)` | a flat rectangle standing (facing −y) / lying (facing up) |
| `m.poly(pts, o)`, `m.quad(a, b, c, d, o)`, `m.tri(a, b, c, o)` | raw faces, counter-clockwise seen from outside |
| `m.group({ at, rz, ... }, () => { ... })` | a transform scope; `s: [-1, 1, 1]` mirrors |
| `m.side('s' \| 'n' \| 'e' \| 'w', w, d, () => { ... })` | a wall frame on a w × d block: x along the wall, z up, −y out of the wall |
| `m.add(otherMesh, { at, rz, ... })` | stamp a sub-mesh built once (a window, a seat, a wheel) |

Also exported: `V` (vector maths), `rng(seed)`, `hash(a, b, c)`. **Never `Math.random()`**: models must
rebuild identically.

**Gradient.** A swatch is light at the top and darker at the bottom. Each primitive spreads it over its
own height: `g: [bottom, top]` picks the range (default `[0, 1]`), a single number makes it flat
(`g: 0.2` = the dark end), and a reversed range (`g: [1, 0.4]`) puts the light at the bottom: that is how
roof courses, steps and planks get their shading for free. `gz: [z0, z1]` runs one gradient across
several primitives (a wall built from parts).

**Winding matters.** A face seen from its back is treated as hidden and removed. Primitives get it right;
for `poly/quad/tri` list the corners counter-clockwise as seen from outside. A missing face in the peek
image usually means a reversed one.

### `kit/arch.js`: building parts

`gableRoof`, `hipRoof` (tiled courses, eaves, bargeboards, ridge), `win` (frame, glass, mullions, sill,
lintel, shutters, flower box), `door`, `chimney`, `shrub`, `awning` (striped), `pixelText` (5 × 7 pixel
lettering for signs, flat or raised). Read the file: each has a short doc comment. They are starting
points; build your own parts when a model needs something else (bay windows, dormers, porches, balconies,
parapets, pergolas, signs, AC units, vents, gutters...).

### Finishing (automatic)

`kit/tt` calls `finish()` for you. It:
1. bakes **ambient occlusion** into vertex colours (and splits big faces where the shading bends);
2. **removes every face no game camera can see** (the camera never goes below 9° above the horizon):
   undersides, buried faces, anything hidden behind other parts. So do not hand-optimise hidden faces:
   overlap parts freely, sink bases into the ground, close shapes properly;
3. uploads one mesh with the shared material and exports it.

`ground: false` on a model tells it the model **is** ground or floats (road tiles, kerbs, shore pieces,
slabs that fill their lot, lily pads): then nothing is treated as hidden below 0.02 and no ground shading
is added.

### Pieces that tile

Road tiles, pavement, shore banks, grass fillers and anything else that lies flush with the game's ground
or butts against a copy of itself: set `ao: false` on the model (so neighbours match exactly and a flat
`grassField` / `grassLawn` / `pavement` face keeps the game's ground colour), end the piece flush on its
boundary with no overlap, and **cut markings into the surface as adjacent faces** (strips, rings, cells)
instead of laying one face over another: a road is seen from far away, where even a 0.003 gap flickers.

### Palette

`kit/palette.json` lists the swatches: walls, roofs, trims, doors, glass, metals, woods, foliage, stone,
water, road, signals, car paints, fabrics, food. Prefer them. If you truly need a colour that is not
there, add up to 8 in **your own** `kit/palette-extra/<your-name>.json`:

```json
{ "slot": 3, "swatches": [["myTeal", "#3fa8ac", "#2e8689"], ["myGlow", "#fff", "#eee", 0.3, 0, "#ffcc66", "shop"]] }
```

(`[name, top, bottom, roughness = 0.85, metalness = 0, emissive, glowKind]`; your slot number is in your
brief), then run `node kit/make-atlas.mjs`. Never edit `palette.json`.

## Checklist before you publish a model

- [ ] Reads at a glance from the hero view, and has something worth finding from the back and sides.
- [ ] Proportions are chunky and toy-like, and its size sits right next to the pilot cottage, a car
      (0.45 long) and a door (0.3 tall). Use `lineup` with `homes/cottage` when unsure.
- [ ] No missing faces, no see-through gaps, no parts floating or poking through where they should not.
- [ ] No flicker candidates: nothing coplanar, overlays offset by ≥ 0.003, ground decals at ≥ 0.026.
- [ ] Inside the footprint, origin at its centre, front on −y.
- [ ] Triangles within the table above.
- [ ] Colours from the palette, with at least three materials/colour families and no large flat area.
- [ ] Glow swatches only on real light sources.
- [ ] `notes` says what it is; the file has no leftover experiments.

## Report back (your final message)

A compact table: model id, triangles, footprint fit, what is distinctive about it. Then: anything you
could not finish, any kit problem you worked around, and anything in the game contract you were unsure
about. No file dumps.
