// Turns a kit Mesh into a finished game model in the open Baku scene:
// bakes ambient occlusion into vertex colours, removes faces no camera can see, uploads one mesh
// with the shared palette material, renders the sheet views and exports the GLB.
import { SWATCHES, COLS, ROWS, CELL, INSET } from './palette.gen.js';
import { V } from './mesh.js';

export const GROUND_Y = 0.02;
const AO_RAYS = 40;
const AO_REACH = 0.17;
const AO_FLOOR = 0.5;
// A ground hit darkens less than a wall would: the ground bounces light back up.
const AO_GROUND = 0.4;
// Big faces are split where the occlusion bends across them, so walls darken at the foot and under the eaves.
const AO_SPLIT_EDGE = 0.2;
const AO_SPLIT_BEND = 0.08;
const AO_SPLIT_DEPTH = 4;
// AO multiplies the base colour; shadowed corners lean slightly cool, as skylight does.
const AO_HUE = [1, 0.86, 0.98];

export function uvOf(sw, t) {
  const cell = SWATCHES[sw];
  if (!cell) throw new Error(`unknown swatch "${sw}" (see kit/palette.json)`);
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

async function upload(name, polys, corner) {
  const index = new Map();
  const pos = [];
  const fv = [], fs_ = [], uv = [], col = [];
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
    f.p.forEach((q, k) => {
      fv.push(vid(q));
      const [u, v] = uvOf(f.sw, f.t[k]);
      uv.push(u, v);
      const c = corner ? corner(f, k) : [1, 1, 1];
      col.push(c[0], c[1], c[2], 1);
      normals.push(f.n ? f.n[k] : f.fn);
    });
  }
  ensureObject(name);
  await bulk.mesh_upload({
    object: name,
    positions: new Float32Array(pos),
    face_vertices: new Int32Array(fv),
    face_sizes: new Int32Array(fs_),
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

/**
 * Finish a Mesh as the object `name` at the origin.
 *   ground: the model stands on the town's ground, which hides everything below 0.02 and shades its foot
 *           (default true; false for roads, shores, slabs and anything that is itself ground or floats).
 *   ao / cull: switch the bake or the hidden-face pass off (both default on).
 * Returns { tris, culled }.
 */
export async function finish(mesh, name, opts = {}) {
  const ground = opts.ground !== false;
  const polys = mesh.polys
    .map((f) => {
      const n = faceNormal(f.p);
      return { ...f, area: V.len(n) / 2, fn: V.norm(n) };
    })
    .filter((f) => f.area > 1e-10);
  if (!polys.length) throw new Error(`${name}: the mesh is empty`);

  const probe = '__tt_probe';
  await upload(probe, polys, null);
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
    const mid = (a, b) => V.lerp(a, b, 0.5);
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
              p: mid(f.p[a], f.p[b]),
              n: f.n ? V.norm(V.add(f.n[a], f.n[b])) : null,
              t: (f.t[a] + f.t[b]) / 2,
              ao: undefined,
            });
            const corner = (k) => ({ p: f.p[k], n: f.n ? f.n[k] : null, t: f.t[k], ao: f.ao[k] });
            const make = (cs) => ({
              p: cs.map((x) => x.p),
              n: f.n ? cs.map((x) => x.n) : null,
              t: cs.map((x) => x.t),
              ao: cs.map((x) => x.ao),
              sw: f.sw,
              fn: f.fn,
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
      const c = centroid(f.p);
      const pts = [c];
      for (let i = 0; i < f.p.length; i++) {
        pts.push(V.lerp(f.p[i], c, 0.12));
        pts.push(V.lerp(V.lerp(f.p[i], f.p[(i + 1) % f.p.length], 0.5), c, 0.08));
      }
      if (f.area > 0.01) {
        for (let i = 0; i < f.p.length; i++) {
          pts.push(V.lerp(f.p[i], c, 0.5));
          pts.push(V.lerp(V.lerp(f.p[i], f.p[(i + 1) % f.p.length], 0.5), c, 0.45));
        }
      }
      for (const q of pts) {
        if (ground && q[2] < GROUND_Y - 1e-4) continue;
        const o = V.add(q, V.mul(f.fn, 0.0006));
        for (const d of eyes) if (blocked(o, d) < 0) return true;
      }
      return false;
    });
  }
  D.objects.remove(ob, { do_unlink: true });

  const shade = (f, k) => {
    if (!f.ao) return [1, 1, 1];
    const a = Math.min(1, Math.max(0, f.ao[k]));
    const level = AO_FLOOR + (1 - AO_FLOOR) * a;
    return AO_HUE.map((h) => level * (h + (1 - h) * a));
  };
  const me = await upload(name, kept, shade);
  const mat = ensureMaterial();
  if (!me.materials.length) me.materials.append(mat);
  C.view_layer.update();
  const tris = kept.reduce((a, f) => a + f.p.length - 2, 0);
  return { tris, culled: work.reduce((a, f) => a + f.p.length - 2, 0) - tris, source: polys.reduce((a, f) => a + f.p.length - 2, 0) };
}

let atlasDir = null;
/** Where out/palette*.png live (absolute); call once per program before finish(). */
export function useAtlas(dir) {
  atlasDir = dir;
}

export function ensureMaterial() {
  let mat = D.materials.get('tt-palette');
  if (mat) {
    for (const n of mat.node_tree.nodes) if (n.bl_idname === 'ShaderNodeTexImage' && n.image) n.image.reload();
    return mat;
  }
  if (!atlasDir) throw new Error('call useAtlas(<abs path of out/>) first');
  mat = D.materials.new('tt-palette');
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
  const base = tex('palette.png', true);
  const orm = tex('palette-orm.png', false);
  const emi = tex('palette-emissive.png', true);
  const ao = nt.nodes.new('ShaderNodeVertexColor');
  ao.layer_name = 'Color';
  const mix = nt.nodes.new('ShaderNodeMix');
  mix.data_type = 'RGBA';
  mix.blend_type = 'MULTIPLY';
  mix.inputs.get('Factor').default_value = 1;
  nt.links.new(base.outputs.get('Color'), mix.inputs.get('A'));
  nt.links.new(ao.outputs.get('Color'), mix.inputs.get('B'));
  nt.links.new(mix.outputs.get('Result'), bsdf.inputs.get('Base Color'));
  const sep = nt.nodes.new('ShaderNodeSeparateColor');
  nt.links.new(orm.outputs.get('Color'), sep.inputs[0]);
  nt.links.new(sep.outputs.get('Green'), bsdf.inputs.get('Roughness'));
  nt.links.new(sep.outputs.get('Blue'), bsdf.inputs.get('Metallic'));
  nt.links.new(emi.outputs.get('Color'), bsdf.inputs.get('Emission Color'));
  bsdf.inputs.get('Emission Strength').default_value = 0;
  mat.use_backface_culling = false;
  return mat;
}
