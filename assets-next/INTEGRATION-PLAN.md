# Putting the rebuilt look in the game: plan

Status: approved, with the recommended answer to every open question. All steps are done. Numbers come from the manifest, the sources, the model sheet or arithmetic, except those in steps 3 to 7, which were measured in the game.

## Decided
- The rebuilt look becomes the default; today's look stays available as an opt-in.
- The player switches in the settings; the switch reloads through the loading screen, so only the chosen look's assets are downloaded.
- The work stays on its own branch until approved.

## Approach
The look is a boot-time choice, like the material family today: `settings.look`, a `?look=` override for tests, fixed until reload. A `LookDef` (pure data) names the model table, styles, cars, ground, lighting and icon folder. The classic look is today's `MODELS` and code paths, untouched.

For drawing, the packer merges each model into one opaque primitive plus one cut-out primitive for `leafcard`, with a per-vertex texture layer index. One shared material samples texture arrays. `InstancePool` and `TownRenderer` keep their structure and draw calls stay near today's level.

## Draw-call options
| Option | Draw calls | Verdict |
| --- | --- | --- |
| (a) one InstancedMesh per model × material | about 400 (408 measured in the sheet) | Nearly free: `ModelLibrary` already groups by material (`src/render/ModelLibrary.ts:141-156`). Fails the ≤ 150 budget. First step and fallback. |
| (b) merged geometry + texture arrays | about one per model, two for the 32 models with leaf cards; estimate 115–130 for the sample town (92 today) | Recommended. |
| (c) per-model baked atlases | one per model | Rejected: tiling detail needs about 1024² per model per map; too much memory and download. |
| (d) one `BatchedMesh` per material | about 35–60 | Stock shaders, but needs `WEBGL_multi_draw`, a second pool type and a private path for the stadium. Second choice if the (b) spike fails. |

Notes on (b):
- three r184 is WebGL2-only, so `sampler2DArray` is always available; mipmaps and anisotropy work on array textures and layers never bleed.
- The palette atlas is 512 × 1024 and clamped, so it stays a separate `sampler2D` in the same shader.
- Each WebP is decoded through `createImageBitmap` → canvas → `getImageData` into the array buffer. Decode time is not measured.
- Low preset: a Lambert variant with no normal or ORM arrays, so those files are never downloaded on Low.
- Leaf-card shadows need a `customDepthMaterial` that samples the leaf layer.
- The array patch must compose with the night-glow and wind-sway shader patches (`src/render/nightGlow.ts:209`, `src/fx/windSway.ts:72`), which skip silently when their include is gone; it runs last and gets a unit test.

## Steps
Each step leaves the game working. The default stays `classic` until the last one.

1. **Look plumbing, no visual change.** Done. New `src/catalog/looks.ts` (`LookId`, `DEFAULT_LOOK`, `isLookId`, `LookDef`); `GameSettings.look` in `src/persistence/SaveStore.ts` (settings are not the save format, so no migration); `?look=` beside the graphics override in `src/game/Game.ts`; the look passed to `ModelLibrary`, `LifeSystem`, `Environment`, `IconStudio`; model styles and heights read through the look. `MODELS` and `ModelId` are not renamed. New events `intent:set-look`, `look:changed`. Check: `npm run verify`, full e2e, baselines with zero diffs.
2. **Game pack.** Done: 123 models and 27 materials, 8.95 MiB before step 7; the cinema's posters are split out and both looks pass the model tests. `assets-next/kit/pack-game.mjs` writes `public/assets/looks/town/{models,tex,look.json}` and a generated `src/catalog/models.town.ts`. GLBs carry material names only. `look.json` carries layer order, glow kind per palette cell and anchors (lamp head, mast heads). Check: `catalog.test.ts`, `roadModels.test.ts`, `parkingLayout.test.ts`, `splashSurface.glb.test.ts` run per look; failures become the modelling backlog.
3. **New look in the game with option (a), day only, behind `?look=town`.** Done: `src/render/lookMaterials.ts` builds the materials from `look.json`. Measured in the game, M2 Max, 1280 × 720, Medium, classic → town (draw calls / triangles / textures):
   - sample town 113 / 186k / 30 → 330 / 410k / 65;
   - asset gallery 111 / 163k / 30 → 353 / 398k / 65;
   - stress town 33 / 331k / 30 → 151 / 902k / 67. About 310k of every town total lies outside the town, mostly the background ring (120k in classic).
   - Every state held the screen's 120 fps. First load from the dev server 1.3 s against 0.4 s (one run each).
   - Low downloads none of the normal and ORM maps (2.2 of the pack's 8.9 MiB).
4. **Ground, lighting, depth (new look only).** Done. World-mapped materials for field, lawns, paths, water and the surrounding meadow (`src/render/groundMaterial.ts`); the model sheet's sky lighting, blended over the existing day keyframes; the near plane runs from 0.2 to 2. No shot flagged for flicker in 108 (distances 6 to 60). The plot's kerb and soil sides are still flat colour. As planned: one grass material with world-space UVs for terrain, lawns and grass fillers; lighting per look in `Environment`; camera near plane follows distance (0.2–2). Check: z-fight sweep, dawn/day/dusk/night shots, classic baselines unchanged.
5. **Option (b).** Done; the spike held, so option (d) is not needed. Three things differ from the plan: models are merged when they load (`ModelLibrary`), not in the packer, so the GLBs and the tests that read them are unchanged; leaf cards keep a plain material, so no custom shadow material is needed; images go straight to the GPU instead of through a canvas, which would lose the colour under transparent leaf texels. Measured on the M2 Max, 1280 × 720, Medium, before → after:
   - draw calls: sample town 353 → 120, asset gallery 362 → 119; textures 67 → 13; triangles the same;
   - pictures by day: at most 0.17 % of pixels differ visibly, almost all single pixels in foliage (at night the lamp glows also moved into the lamp heads); load time the same (0.56 s from the dev server);
   - frame time uncapped: no real change (6.3 → 6.6 ms sample town, 14.8 → 14.2 ms stress town). With the processor slowed 6×, script time per frame 1.6 → 0.6 ms and 1.0 → 0.4 ms;
   - GPU texture memory is unchanged, about 86 MB by arithmetic, until step 7.

   Light anchors (step 6) came along, because merging broke the search for lamp cells. As planned: a spike first, then the packer merge and `src/render/townMaterial.ts` (Standard, Lambert, depth and ghost variants). Check: pixel diff against step 3, sample town ≤ 150 draw calls, frame time, GPU memory. The riskiest step.
6. **Night and convention features** (table below). Done.
   - Glow comes from the palette's own swatches: a level per kind in the shared material, no mask textures. Levels chosen: shop signs 2.0 and fires 1.6, both switching on with the street lamps.
   - The background ring has its own oak (520 triangles against 1,121) and pine (416 against 900): sample town 410k → 262k triangles, inside the 400k budget.
   - The five specs pass in both looks; `LOOK=town` before the Playwright command picks the look.
   - Still as in the classic look: all three traffic lenses glow at once, and shop windows are dark.

   As planned: Check: glow tests for the new look; `daynight`, `stadium-match`, `weather`, `pond`, `parking-cars` specs with `?look=town`.
7. **Download.** Done. The pack goes from 9.02 to 3.40 MiB: models 6.4 → 2.3, textures 2.6 → 1.1.
   - Production preview, up to the title plus sounds: town 4.98 MB (Low 4.35), classic 5.26.
   - Models round to a shared grid and unpack to plain floats, so the game needs only the decoder (`src/render/modelLoader.ts`), from the new runtime dependency `meshoptimizer`.
   - First load from the dev server 0.56 → 0.47 s. By eye, only grass seen close is slightly softer.

   As planned: quantisation and meshopt in the packer; normal and ORM maps at 256². Check: preview download ≤ 8 MB (estimate about 5 MB).
8. **UI and icons.** Done. "Style: New / Classic" sits above Quality and shares its reload notice; the default stays Classic. The new look has 59 icons of its own (`public/assets/looks/town/icons/`), lit by its sky, with small pond plants and wildflowers framed closer. The loading screen has a line for textures, shown only in the new look. As planned: a "Style" choice above Quality in Menu → Graphics, reusing the reload block; a `materials` load stage; `render-icons.mjs --look town` into its own icon folder.
9. **Model fixes** found in the game, in parallel from step 3. Done for what is known:
   - church: lanterns on the gate piers and a larger porch lamp, so its lights show from the build camera;
   - barbecue: a wider bed of coals, its glow 2.0 instead of 1.6;
   - pine: drawn at 90 % (13 m), so the tallest stays under the church tower; the background ring keeps its size;
   - birch: marks and cracks follow the trunk and run into the bark; the audit finds nothing see-through any more.
10. **Tests, baselines, docs.** Done; the new-look project runs the six specs that depend on how the town is drawn. As planned: The existing e2e suite pinned to `look=classic`, plus a new-look project with its own baselines. Docs: `architecture.md`, `assets.md`, `release.md` budgets per look, `CHANGELOG.md`, `CREDITS.md`, a `mobile-backlog.md` entry.
11. **Flip `DEFAULT_LOOK`.** Done, with the one-time notice for players whose town is older than the choice.

Only the integrator edits the shared-contract files (`src/catalog/{models,objects,tools,looks}.ts`, `src/game/{events,config,graphics}.ts`, `src/vite-env.d.ts`, the `dayCycle` exports) and the `Game.ts` wiring. The packer, the material, ground and lighting, test parametrisation, modelling and UI can run in parallel.

## Features tied to today's conventions
| Feature | Reads today | New look |
| --- | --- | --- |
| Night glow | swatch masks on the atlas (`src/render/nightGlow.ts:44-66`) | Palette emissive × a level per kind from `palette.json`; `window` emissive with the stagger patch. Levels for the new kinds (`shop`, `neon`, `ember`) are a decision. |
| Lamp head, masts, scoreboard | UV census of lamp cells (`src/render/NightLights.ts:440-515`) | Anchors from `look.json`; the floodlight patch on a private clone of the stadium's material. |
| Cinema posters | named slot meshes | The packer splits the new cinema's four panels into the same slots. |
| Postbox cyphers | seven GLBs | Seven models, the cyphers retraced finer by `kit/cyphers.py` and folded round the pillar. |
| Wind sway | a private clone per model | Sway variants of the shared material; the patch is unchanged. |
| Ducks, floating props | `offset` 0.009 | Lily pads and the duck house need a per-look lift. |
| Lanes, parking, roundabout | constants plus GLB tests | Pass for both looks. The back strip of the larger car parks must stay flat across the aisle: cars back out over it. |
| Pond seam | `src/catalog/catalog.test.ts` | Passes for both looks. |
| Pavement doubling, fence and bush scales | `src/render/modelStyles.ts` | Empty styles for the new look. |
| Road verges | flat grass swatch, instance tint | Must take the ground grass material. |
| Rain splash heights | `src/weather/splashSurface.ts` | Per-look tables (`LookDef.splash`), checked against the models. |
| Background trees | 150 oaks + 120 pines | About 276k triangles with the new trees against 86k today: needs low-poly ring trees. |

## Open questions (all answered as recommended)
1. Returning players: switch them to the new look at the flip, with a one-time hint that the old one is in the menu? Recommended: yes.
2. Menu labels. Recommended: "New" / "Classic".
3. Budget: ≤ 8 MB per look, with the build holding both (about 11 MB)? Recommended: yes.
4. Do porch and marquee lamps on the church and cinema light with the street lamps, windows staying dark? Recommended: yes.
5. Ship the new look without postbox cyphers at first? Recommended: yes.

## Risks
- Shader composition in option (b) and its Lambert variant: spike before committing; (d) is the fallback.
- Triangles: a stress town has 100 homes at about 2,000 triangles each plus the ring; it does exceed 400k: 902k measured, 590k of it the town and most of the rest the background ring.
- Lighting: only day and night values exist; dawn, dusk and rain need tuning by eye.
- GPU memory: about 58 MB on Medium with 256² normals, by arithmetic.
- Safari and Firefox are untested.
- Classic regressions from step 1's plumbing: the gate is zero-diff baselines.
- Performance has only been measured on an Apple M2 Max.
