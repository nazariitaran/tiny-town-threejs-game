// Turns a kit Mesh into a finished game model in the open Baku scene:
// bakes ambient occlusion (and each face's tint) into vertex colours, removes faces no camera can see,
// uploads one mesh with one slot per material used, renders the sheet views and exports the GLB.
import { SWATCHES, COLS, ROWS, CELL, INSET } from './palette.gen.js';
import { MATERIALS } from './materials.gen.js';
import { V } from './mesh.js';

export const GROUND_Y = 0.02;
export const PALETTE = 'tt-palette';
const AO_RAYS = 40;
const AO_REACH = 0.17;
const AO_FLOOR = 0.5;
// A ground hit darkens less than a wall would: the ground bounces light back up.
const AO_GROUND = 0.4;
// Big faces are split where the occlusion bends across them, so walls darken at the foot and under the eaves.
const AO_SPLIT_EDGE = 0.2;
const AO_SPLIT_BEND = 0.08;
const AO_SPLIT_DEPTH = 4;
// AO multiplies the base colour; shadowed corners lean slightly warm-violet rather than grey.
const AO_HUE = [1, 0.86, 0.98];
// A textured face's own bottom-to-top shading (the palette swatches carry theirs in the atlas).
const TEX_SHADE = [0.84, 1];

export function uvOf(sw, t) {
  const cell = SWATCHES[sw];
  if (!cell) throw new Error(`unknown swatch or material "${sw}" (see kit/palette.json and kit/textures.mjs)`);
  const y = cell[1] * CELL + INSET + 0.5 + (1 - t) * (CELL - 1 - 2 * INSET);
  return [(cell[0] + 0.5) / COLS, 1 - y / (ROWS * CELL)];
}

const faceNormal = (p) => {
  let n = [0, 0, 0];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
};
const centroid = (p) => V.mul(p.reduce((a, q) => V.add(a, q), [0, 0, 0]), 1 / p.length);

function ensureObject(name) {
  let ob = D.objects.get(name);
  if (!ob) {
    ob = D.objects.new(name, D.meshes.new(name));
    C.scene.collection.objects.link(ob);
  }
  return ob;
}

async function upload(name, polys, corner, slots) {
  const index = new Map();
  const pos = [];
  const fv = [], fs_ = [], uv = [], col = [], mi = [];
  const vid = (q) => {
    const k = `${Math.round(q[0] * 1e5)},${Math.round(q[1] * 1e5)},${Math.round(q[2] * 1e5)}`;
    let i = index.get(k);
    if (i === undefined) {
      i = pos.length / 3;
      index.set(k, i);
      pos.push(q[0], q[1], q[2]);
    }
    return i;
  };
  const normals = [];
  for (const f of polys) {
    fs_.push(f.p.length);
    mi.push(slots ? slots.indexOf(f.mat) : 0);
    f.p.forEach((q, k) => {
      fv.push(vid(q));
      const [u, v] = f.uv ? f.uv[k] : uvOf(f.sw, f.t[k]);
      uv.push(u, v);
      const c = corner ? corner(f, k) : [1, 1, 1];
      col.push(c[0], c[1], c[2], 1);
      normals.push(f.n ? f.n[k] : f.fn);
    });
  }
  // The material slots must exist before the upload, or every face lands in slot 0.
  const slotData = ensureObject(name).data;
  slotData.materials.clear();
  for (const s of slots || []) slotData.materials.append(ensureMaterial(s));
  await bulk.mesh_upload({
    object: name,
    positions: new Float32Array(pos),
    face_vertices: new Int32Array(fv),
    face_sizes: new Int32Array(fs_),
    material_indices: new Int32Array(mi),
    uvs: new Float32Array(uv),
    colors: new Float32Array(col),
    smooth: true,
  });
  const me = D.objects.get(name).data;
  me.normals_split_custom_set(normals);
  return me;
}

function hemisphere(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, phi = i * 2.399963229728653;
    const r = Math.sqrt(u);
    out.push([r * Math.cos(phi), r * Math.sin(phi), Math.sqrt(1 - u)]);
  }
  return out;
}
const HEMI = hemisphere(AO_RAYS);

// Directions a game camera can look from: the orbit stays 12°..60° above the horizon (78°..30° polar).
const EYES = [];
for (const [el, count] of [[9, 16], [20, 16], [34, 12], [48, 10], [62, 8], [78, 4]]) {
  for (let i = 0; i < count; i++) {
    const a = ((i + (el % 2 ? 0.5 : 0)) / count) * 2 * Math.PI, e = (el * Math.PI) / 180;
    EYES.push([Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)]);
  }
}
// The hidden-face test: elevations a wall is also seen from head on; how far inside a face's outline it
// looks, how far apart and at most how often along one edge; the spacing and size of the grid over its inside;
// how close over a point a covering part counts as lying on it.
const CULL_FRONT = [12, 35, 60];
const CULL_RIM = 0.0012;
const CULL_STEP = 0.012;
const CULL_MAX = 24;
const CULL_GRID = 0.03;
const CULL_GRID_MAX = 10;
const CULL_LID = 0.0015;

/**
 * Finish a Mesh as the object `name` at the origin.
 *   ground: the model stands on the town's ground, which hides everything below 0.02 and shades its foot
 *           (default true; false for roads, shores, slabs and anything that is itself ground or floats).
 *   ao / cull: switch the bake or the hidden-face pass off (both default on).
 * Returns { tris, culled, source, materials }.
 */
export async function finish(mesh, name, opts = {}) {
  const ground = opts.ground !== false;
  const polys = mesh.polys
    .map((f) => {
      const n = faceNormal(f.p);
      return { ...f, mat: MATERIALS[f.sw] ? f.sw : PALETTE, area: V.len(n) / 2, fn: V.norm(n) };
    })
    .filter((f) => f.area > 1e-10);
  if (!polys.length) throw new Error(`${name}: the mesh is empty`);
  for (const f of polys) if (f.mat === PALETTE) uvOf(f.sw, 0);

  // Cut-out foliage cards are mostly holes: they neither shade nor hide what is behind them.
  const probe = '__tt_probe';
  const solid = polys.filter((f) => !(MATERIALS[f.mat] && MATERIALS[f.mat].cutout));
  await upload(probe, solid.length ? solid : polys, null, null);
  const ob = D.objects.get(probe);
  C.view_layer.update();
  const blocked = (o, d, reach) => {
    const r = reach === undefined ? ob.ray_cast(o, d) : ob.ray_cast(o, d, { distance: reach });
    if (!r[0]) return -1;
    const l = r[1];
    return Math.hypot(l[0] - o[0], l[1] - o[1], l[2] - o[2]);
  };

  // --- ambient occlusion per corner ---------------------------------------
  const cache = new Map();
  const aoAt = (p, n) => {
    const key = `${Math.round(p[0] * 2e3)},${Math.round(p[1] * 2e3)},${Math.round(p[2] * 2e3)}|${Math.round(n[0] * 8)},${Math.round(n[1] * 8)},${Math.round(n[2] * 8)}`;
    let v = cache.get(key);
    if (v !== undefined) return v;
    const tx = V.norm(V.cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n));
    const ty = V.cross(n, tx);
    const o = V.add(p, V.mul(n, 0.004));
    let occ = 0;
    for (const h of HEMI) {
      const d = [tx[0] * h[0] + ty[0] * h[1] + n[0] * h[2], tx[1] * h[0] + ty[1] * h[1] + n[1] * h[2], tx[2] * h[0] + ty[2] * h[1] + n[2] * h[2]];
      let dist = blocked(o, d, AO_REACH);
      let weight = 1;
      if (ground && d[2] < -1e-4) {
        const g = Math.max(0, o[2] - GROUND_Y) / -d[2];
        if (g < AO_REACH && (dist < 0 || g < dist)) {
          dist = g;
          weight = AO_GROUND;
        }
      }
      if (dist >= 0) occ += weight * (1 - (dist / AO_REACH) ** 2);
    }
    v = 1 - occ / HEMI.length;
    cache.set(key, v);
    return v;
  };
  let work = polys;
  if (opts.ao !== false) {
    work = [];
    const todo = polys.map((f) => ({ ...f, depth: 0 }));
    while (todo.length) {
      const f = todo.pop();
      const nAt = (k) => (f.n ? f.n[k] : f.fn);
      const mid0 = centroid(f.p);
      if (!f.ao) f.ao = f.p.map(() => undefined);
      // A corner buried in a neighbouring part would read fully dark and smear over the whole face:
      // such a corner takes the occlusion a little way into the face instead.
      f.ao = f.ao.map((a, k) => {
        if (a !== undefined) return a;
        let v = aoAt(f.p[k], nAt(k));
        if (v < 0.45) v = Math.max(v, aoAt(V.lerp(f.p[k], mid0, 0.2), nAt(k)));
        if (v < 0.45) v = Math.max(v, aoAt(V.lerp(f.p[k], mid0, 0.45), nAt(k)));
        return v;
      });
      const c = f.p.length;
      if ((c === 3 || c === 4) && f.depth < AO_SPLIT_DEPTH) {
        let e = 0, longest = 0;
        for (let i = 0; i < c; i++) {
          const l = V.len(V.sub(f.p[(i + 1) % c], f.p[i]));
          if (l > longest) {
            longest = l;
            e = i;
          }
        }
        if (longest > AO_SPLIT_EDGE) {
          const centre = aoAt(mid0, f.n ? V.norm(f.n.reduce((a, q) => V.add(a, q), [0, 0, 0])) : f.fn);
          if (Math.abs(centre - f.ao.reduce((a, x) => a + x, 0) / c) > AO_SPLIT_BEND) {
            const i0 = e, i1 = (e + 1) % c, i2 = (e + 2) % c, i3 = (e + 3) % c;
            const cut = (a, b) => ({
              p: V.lerp(f.p[a], f.p[b], 0.5),
              n: f.n ? V.norm(V.add(f.n[a], f.n[b])) : null,
              t: (f.t[a] + f.t[b]) / 2,
              uv: f.uv ? [(f.uv[a][0] + f.uv[b][0]) / 2, (f.uv[a][1] + f.uv[b][1]) / 2] : null,
              ao: undefined,
            });
            const corner = (k) => ({ p: f.p[k], n: f.n ? f.n[k] : null, t: f.t[k], uv: f.uv ? f.uv[k] : null, ao: f.ao[k] });
            const make = (cs) => ({
              ...f,
              p: cs.map((x) => x.p),
              n: f.n ? cs.map((x) => x.n) : null,
              t: cs.map((x) => x.t),
              uv: f.uv ? cs.map((x) => x.uv) : null,
              ao: cs.map((x) => x.ao),
              depth: f.depth + 1,
            });
            const a = cut(i0, i1);
            if (c === 4) {
              const b = cut(i2, i3);
              todo.push(make([corner(i0), a, b, corner(i3)]), make([a, corner(i1), corner(i2), b]));
            } else {
              todo.push(make([corner(i0), a, corner(i2)]), make([a, corner(i1), corner(i2)]));
            }
            continue;
          }
        }
      }
      f.area = V.len(faceNormal(f.p)) / 2;
      work.push(f);
    }
  }

  // --- drop what no camera can see -----------------------------------------
  let kept = work;
  if (opts.cull !== false) {
    kept = work.filter((f) => {
      const eyes = EYES.filter((d) => V.dot(d, f.fn) > 0.02);
      if (!eyes.length) return false;
      // A wall is also looked at straight on, which the ring of eyes can miss by a few degrees.
      const flat = Math.hypot(f.fn[0], f.fn[1]);
      if (flat > 0.3) {
        for (const el of CULL_FRONT) {
          const e = (el * Math.PI) / 180, k = Math.cos(e) / flat;
          const d = [f.fn[0] * k, f.fn[1] * k, Math.sin(e)];
          if (V.dot(d, f.fn) > 0.02) eyes.push(d);
        }
      }
      const seen = (q) => {
        if (ground && q[2] < GROUND_Y - 1e-4) return false;
        const o = V.add(q, V.mul(f.fn, 0.0006));
        // Something lies on the face here: no need to try every eye.
        if (blocked(o, f.fn, CULL_LID) >= 0) return false;
        for (const d of eyes) if (blocked(o, d) < 0) return true;
        return false;
      };
      const c = centroid(f.p), n = f.p.length;
      if (seen(c)) return true;
      for (let i = 0; i < n; i++) {
        if (seen(V.lerp(f.p[i], c, 0.12)) || seen(V.lerp(V.lerp(f.p[i], f.p[(i + 1) % n], 0.5), c, 0.08))) return true;
      }
      // A face that parts lie on can still show as a strip along its edge (a plinth's ledge under a wall, the
      // wall beside a shutter): look a hair inside the outline all the way round.
      for (let i = 0; i < n; i++) {
        const a = f.p[i], b = f.p[(i + 1) % n];
        const len = V.len(V.sub(b, a));
        if (len < 4 * CULL_RIM) continue;
        const inward = V.mul(V.norm(V.cross(f.fn, V.sub(b, a))), CULL_RIM);
        const steps = Math.min(CULL_MAX, Math.ceil(len / CULL_STEP));
        for (let j = 0; j < steps; j++) if (seen(V.add(V.lerp(a, b, (j + 0.5) / steps), inward))) return true;
      }
      // Or through an opening in what covers it (a floor behind a doorway): a grid over the inside.
      for (let i = 0; i < n; i++) {
        const a = f.p[i], b = f.p[(i + 1) % n];
        const steps = Math.min(CULL_GRID_MAX, Math.ceil(Math.max(V.len(V.sub(b, a)), V.len(V.sub(a, c)), V.len(V.sub(b, c))) / CULL_GRID));
        for (let u = 0; u < steps; u++) {
          for (let v = 0; u + v < steps; v++) {
            const wa = (u + 1 / 3) / steps, wb = (v + 1 / 3) / steps;
            if (seen([c[0] + (a[0] - c[0]) * wa + (b[0] - c[0]) * wb, c[1] + (a[1] - c[1]) * wa + (b[1] - c[1]) * wb, c[2] + (a[2] - c[2]) * wa + (b[2] - c[2]) * wb])) return true;
          }
        }
      }
      return false;
    });
  }
  D.objects.remove(ob, { do_unlink: true });

  const shade = (f, k) => {
    let c = [1, 1, 1];
    if (f.ao) {
      const a = Math.min(1, Math.max(0, f.ao[k]));
      const level = AO_FLOOR + (1 - AO_FLOOR) * a;
      c = AO_HUE.map((h) => level * (h + (1 - h) * a));
    }
    if (f.mat !== PALETTE) {
      const s = TEX_SHADE[0] + (TEX_SHADE[1] - TEX_SHADE[0]) * f.t[k];
      c = c.map((x) => x * s);
    }
    if (f.tint) c = c.map((x, i) => x * f.tint[i]);
    return c;
  };
  const slots = [...new Set(kept.map((f) => f.mat))].sort();
  const me = await upload(name, kept, shade, slots);
  if (me.materials.length !== slots.length) throw new Error(`${name}: material slots were lost on upload`);
  C.view_layer.update();
  const tris = kept.reduce((a, f) => a + f.p.length - 2, 0);
  return { tris, culled: work.reduce((a, f) => a + f.p.length - 2, 0) - tris, source: polys.reduce((a, f) => a + f.p.length - 2, 0), materials: slots };
}

let atlasDir = null;
/** Where out/palette*.png and out/tex/ live (absolute); call once per program before finish(). */
export function useAtlas(dir) {
  atlasDir = dir;
  // Textures regenerated since this Blender loaded them must be re-read, or the next render is refused.
  for (const img of D.images) if (img.source === 'FILE') img.reload();
}

/** The shared Blender material for the palette ('tt-palette') or for one textured material ('brick', ...). */
export function ensureMaterial(name = PALETTE) {
  let mat = D.materials.get(name);
  if (mat) {
    for (const n of mat.node_tree.nodes) if (n.bl_idname === 'ShaderNodeTexImage' && n.image) n.image.reload();
    return mat;
  }
  if (!atlasDir) throw new Error('call useAtlas(<abs path of out/>) first');
  mat = D.materials.new(name);
  mat.use_nodes = true;
  const nt = mat.node_tree;
  const bsdf = [...nt.nodes].find((n) => n.bl_idname === 'ShaderNodeBsdfPrincipled');
  const tex = (file, colour) => {
    const node = nt.nodes.new('ShaderNodeTexImage');
    const img = D.images.load(`${atlasDir}/${file}`, { check_existing: true });
    if (!colour) img.colorspace_settings.name = 'Non-Color';
    node.image = img;
    node.interpolation = 'Linear';
    return node;
  };
  const spec = MATERIALS[name];
  const base = tex(spec ? `tex/${name}_albedo.png` : 'palette.png', true);
  const ao = nt.nodes.new('ShaderNodeVertexColor');
  ao.layer_name = 'Color';
  const mix = nt.nodes.new('ShaderNodeMix');
  mix.data_type = 'RGBA';
  mix.blend_type = 'MULTIPLY';
  mix.inputs.get('Factor').default_value = 1;
  nt.links.new(base.outputs.get('Color'), mix.inputs.get('A'));
  nt.links.new(ao.outputs.get('Color'), mix.inputs.get('B'));
  nt.links.new(mix.outputs.get('Result'), bsdf.inputs.get('Base Color'));
  if (spec && spec.cutout) {
    const cut = nt.nodes.new('ShaderNodeMath');
    cut.operation = 'GREATER_THAN';
    cut.inputs[1].default_value = 0.4;
    nt.links.new(base.outputs.get('Alpha'), cut.inputs[0]);
    nt.links.new(cut.outputs[0], bsdf.inputs.get('Alpha'));
  }
  if (!spec || spec.orm) {
    const orm = tex(spec ? `tex/${name}_orm.png` : 'palette-orm.png', false);
    const sep = nt.nodes.new('ShaderNodeSeparateColor');
    nt.links.new(orm.outputs.get('Color'), sep.inputs[0]);
    nt.links.new(sep.outputs.get('Green'), bsdf.inputs.get('Roughness'));
    nt.links.new(sep.outputs.get('Blue'), bsdf.inputs.get('Metallic'));
  } else {
    bsdf.inputs.get('Roughness').default_value = spec.rough;
    bsdf.inputs.get('Metallic').default_value = spec.metal;
  }
  if (spec && spec.normal) {
    const nrm = tex(`tex/${name}_normal.png`, false);
    const map = nt.nodes.new('ShaderNodeNormalMap');
    nt.links.new(nrm.outputs.get('Color'), map.inputs.get('Color'));
    nt.links.new(map.outputs.get('Normal'), bsdf.inputs.get('Normal'));
  }
  if (!spec || spec.emissive) {
    const emi = tex(spec ? `tex/${name}_emissive.png` : 'palette-emissive.png', true);
    nt.links.new(emi.outputs.get('Color'), bsdf.inputs.get('Emission Color'));
  }
  bsdf.inputs.get('Emission Strength').default_value = 0;
  mat.use_backface_culling = false;
  return mat;
}
