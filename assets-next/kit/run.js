// Runner: params { root, mode: 'peek' | 'publish' | 'lineup', name, models: ['homes/cottage', 'pond/shore#pond-edge-a', ...] }.
// A model module exports `models`: [{ id, title, category, replaces, footprint, notes, ground?, build() → Mesh }].
import { finish, useAtlas } from 'kit/build.js';
import { writeRig } from 'kit/rig.js';
import { peek, publish, lineup } from 'kit/studio.js';

const { root, mode, models, name, tile } = params;
useAtlas(`${root}/out`);
const out = [];
for (const key of models) {
  const [file, only] = key.split('#');
  const mod = await import(`models/${file}.js`);
  for (const def of mod.models) {
    if (only && def.id !== only) continue;
    const { id, build, ground, cull, ao, rig, scale, ...meta } = def;
    const mesh = build();
    const onFaces = rig && mode === 'publish' ? (faces, colour) => writeRig(id, rig, scale || 1, faces, colour) : undefined;
    const stats = await finish(mesh, id, { ground, cull, ao, onFaces });
    // A model may be built at a size that suits the shading bake and shrunk to its own.
    const k = scale || 1;
    D.objects.get(id).scale = [k, k, k];
    C.view_layer.update();
    const row = { id, tris: stats.tris, culled: stats.culled };
    if (mode === 'publish') {
      const entry = await publish(id, root, { ...meta, source: `models/${file}.js`, stats }, { ground });
      row.size = entry.size;
      if (entry.fits === false) row.PROBLEM = 'outside its footprint';
    } else if (mode === 'lineup') {
      row.ground = ground;
    } else {
      row.sheet = await peek(id, `${root}/scratch/peek/${id}.png`, { ground, views: def.peekViews || null, tile: tile || 480 });
    }
    out.push(row);
  }
}
if (mode === 'lineup') {
  const path = await lineup(out.map((r) => r.id), `${root}/renders/_lineup/${name}.png`, { ground: out.every((r) => r.ground !== false) });
  return [{ lineup: path, models: out.length }];
}
return out;
