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
// The same all round, for parts that move: they can end up seen from below.
const EYES_ALL = [...EYES, ...EYES.map((d) => V.mul(d, -1))];
// The hidden-face test. A wall is also seen from head on, at these elevations. Points a hair inside the
// outline: how far inside, how far apart and at most how many along one edge. Lines across the face: how far
// apart the points on a line and the lines are, and at most how many of each.
const CULL_FRONT = [12, 35, 60];
const CULL_RIM = 0.0012;
const CULL_RIM_STEP = 0.02;
const CULL_RIM_MAX = 16;
const CULL_SCAN = 0.005;
const CULL_SCAN_MAX = 80;
const CULL_LINES = 0.04;
const CULL_LINES_MAX = 8;

// Two faces lying in one plane and facing the same way flicker where they overlap: no renderer can tell which
// is in front. Planes this close count as one; a smaller overlap than CUT_MIN is two faces that only touch.
const SAME_PLANE = 2e-5;
const CUT_MIN = 2e-7;
const CUT_EDGE = 1e-7;

const area2 = (q) => {
  let a = 0;
  for (let i = 0; i < q.length; i++) {
    const b = q[(i + 1) % q.length];
    a += q[i].x * b.y - b.x * q[i].y;
  }
  return a / 2;
};
const mix = (a, b, s) => (a === null || a === undefined ? a : a.map((x, i) => x + (b[i] - x) * s));
// The part of a 2D polygon on the left (keep > 0) or the right of the line a → b; corners carry their attributes.
function clipHalf(poly, a, b, keep) {
  const ex = b.x - a.x, ey = b.y - a.y, len = Math.hypot(ex, ey) || 1;
  const dist = poly.map((q) => (keep * (ex * (q.y - a.y) - ey * (q.x - a.x))) / len);
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    if (dist[i] >= -CUT_EDGE) out.push(poly[i]);
    if ((dist[i] > CUT_EDGE && dist[j] < -CUT_EDGE) || (dist[i] < -CUT_EDGE && dist[j] > CUT_EDGE)) {
      const t = dist[i] / (dist[i] - dist[j]), q = poly[i], r = poly[j];
      out.push({ x: q.x + (r.x - q.x) * t, y: q.y + (r.y - q.y) * t, p: mix(q.p, r.p, t), t: q.t + (r.t - q.t) * t, uv: mix(q.uv, r.uv, t), n: q.n ? V.norm(mix(q.n, r.n, t)) : null });
    }
  }
  return out;
}

// Two small flat-painted faces in one swatch, tint and shade look the same whichever wins (crossing glazing
// bars): cutting them would only add triangles. Larger ones are shaded differently enough to show.
const SAME_LOOK_AREA = 0.0015;
const mean = (t) => t.reduce((a, x) => a + x, 0) / t.length;
const sameLook = (f, g) => f.mat === PALETTE && f.sw === g.sw && Math.max(f.area, g.area) < SAME_LOOK_AREA && Math.abs(mean(f.t) - mean(g.t)) < 0.1 && (f.tint || []).join() === (g.tint || []).join();

/**
 * Where two faces lie in one plane facing the same way, the one built later stays whole and its outline is
 * cut out of the earlier one (a sill out of the floor of its opening, a step out of the plinth it lands on).
 * Returns the new list of faces and how many were cut.
 */
export function cutCoplanar(polys) {
  const takes = (f) => !(MATERIALS[f.mat] && MATERIALS[f.mat].cutout);
  // Faces by direction, on two staggered grids so that equal normals always share a cell of one of them.
  const cells = new Map();
  polys.forEach((f, i) => {
    if (!takes(f)) return;
    for (const shift of [0, 0.5]) {
      const key = `${shift}|${Math.floor(f.fn[0] * 50 + shift)},${Math.floor(f.fn[1] * 50 + shift)},${Math.floor(f.fn[2] * 50 + shift)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(i);
    }
  });
  const height = polys.map((f) => V.dot(f.fn, f.p[0]));
  const cutters = new Map();
  for (const list of cells.values()) {
    list.sort((a, b) => height[a] - height[b]);
    for (let x = 0; x < list.length; x++) {
      for (let y = x + 1; y < list.length && height[list[y]] - height[list[x]] <= 2 * SAME_PLANE; y++) {
        const i = Math.min(list[x], list[y]), j = Math.max(list[x], list[y]);
        // Parts on different joints move apart, so neither may cut the other.
        if (polys[i].bone !== polys[j].bone) continue;
        if (V.dot(polys[i].fn, polys[j].fn) < 1 - 1e-8 || sameLook(polys[i], polys[j])) continue;
        if (!cutters.has(i)) cutters.set(i, new Set());
        cutters.get(i).add(j);
      }
    }
  }
  if (!cutters.size) return { polys, cut: 0 };
  const out = [];
  let cut = 0;
  polys.forEach((f, i) => {
    if (!cutters.has(i)) {
      out.push(f);
      return;
    }
    const u = V.norm(V.cross(Math.abs(f.fn[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], f.fn)), v = V.cross(f.fn, u);
    const flat = (g) => g.p.map((q, k) => ({ x: V.dot(q, u), y: V.dot(q, v), p: q, t: g.t[k], uv: g.uv ? g.uv[k] : null, n: g.n ? g.n[k] : null }));
    let pieces = [flat(f)];
    let changed = false;
    for (const j of [...cutters.get(i)].sort((a, b) => a - b)) {
      const g = polys[j];
      if (g.p.some((q) => Math.abs(V.dot(f.fn, q) - height[i]) > SAME_PLANE)) continue;
      const knife = flat(g);
      // Only a convex outline can be cut out one edge at a time.
      if (knife.some((q, k) => { const a = knife[(k + 1) % knife.length], b = knife[(k + 2) % knife.length]; return (a.x - q.x) * (b.y - a.y) - (a.y - q.y) * (b.x - a.x) < -1e-12; })) continue;
      const next = [];
      for (const piece of pieces) {
        const off = [];
        let rest = piece;
        for (let k = 0; k < knife.length && rest.length >= 3; k++) {
          const a = knife[k], b = knife[(k + 1) % knife.length];
          const outside = clipHalf(rest, a, b, -1);
          if (outside.length >= 3 && area2(outside) > CUT_MIN / 50) off.push(outside);
          rest = clipHalf(rest, a, b, 1);
        }
        if (rest.length >= 3 && area2(rest) > CUT_MIN) {
          next.push(...off);
          changed = true;
        } else next.push(piece);
      }
      pieces = next;
    }
    if (!changed) {
      out.push(f);
      return;
    }
    cut += 1;
    // Faces with more than four corners are kept whole by the shading pass, and so are their pieces.
    const whole = f.whole || f.p.length > 4;
    for (const piece of pieces) {
      const fans = whole || piece.length <= 4 ? [piece] : piece.slice(1, -1).map((q, k) => [piece[0], q, piece[k + 2]]);
      for (const q of fans) {
        const g = { ...f, p: q.map((c) => c.p), t: q.map((c) => c.t), uv: f.uv ? q.map((c) => c.uv) : null, n: f.n ? q.map((c) => c.n) : null, whole };
        g.area = V.len(faceNormal(g.p)) / 2;
        if (g.area > 1e-10) out.push(g);
      }
    }
  });
  return { polys: out, cut };
}

/**
 * Finish a Mesh as the object `name` at the origin.
 *   ground: the model stands on the town's ground, which hides everything below 0.02 and shades its foot
 *           (default true; false for roads, shores, slabs and anything that is itself ground or floats).
 *   onFaces(faces, colour): called with the finished faces and their colour function (kit/rig.js).
 *   ao / cull: switch the bake or the hidden-face pass off (both default on); cull: 'parts' for a jointed model.
 * Returns { tris, culled, source, overlaps (faces that had a later coplanar face cut out of them), materials }.
 */
export async function finish(mesh, name, opts = {}) {
  const ground = opts.ground !== false;
  let polys = mesh.polys
    .map((f) => {
      const n = faceNormal(f.p);
      return { ...f, mat: MATERIALS[f.sw] ? f.sw : PALETTE, area: V.len(n) / 2, fn: V.norm(n) };
    })
    .filter((f) => f.area > 1e-10);
  if (!polys.length) throw new Error(`${name}: the mesh is empty`);
  const source = polys.reduce((a, f) => a + f.p.length - 2, 0);
  const flat = cutCoplanar(polys);
  polys = flat.polys;
  for (const f of polys) if (f.mat === PALETTE) uvOf(f.sw, 0);

  // Cut-out foliage cards are mostly holes: they neither shade nor hide what is behind them.
  const probe = '__tt_probe';
  const solid = polys.filter((f) => !(MATERIALS[f.mat] && MATERIALS[f.mat].cutout));
  await upload(probe, solid.length ? solid : polys, null, null);
  let ob = D.objects.get(probe);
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
      if ((c === 3 || c === 4) && !f.whole && f.depth < AO_SPLIT_DEPTH) {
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
    const all = opts.cull === 'parts' ? EYES_ALL : EYES;
    const visible = (f) => {
      const eyes = all.filter((d) => V.dot(d, f.fn) > 0.02);
      if (!eyes.length) return false;
      const origin = (q) => V.add(q, V.mul(f.fn, 0.0006));
      const from = (o) => eyes.some((d) => blocked(o, d) < 0);
      const below = (q) => ground && q[2] < GROUND_Y - 1e-4;
      const c = centroid(f.p), n = f.p.length;
      const first = [c];
      for (let i = 0; i < n; i++) first.push(V.lerp(f.p[i], c, 0.12), V.lerp(V.lerp(f.p[i], f.p[(i + 1) % n], 0.5), c, 0.08));
      for (const q of first) if (!below(q) && from(origin(q))) return true;

      // Most of the face is covered. A strip of it can still show: along an edge (a plinth's ledge under a
      // wall, the wall beside a shutter) or across it (the wall between a canopy and the sign above it).
      // So look a hair inside the outline all the way round, then along lines across the face; to afford
      // those, the eyes are tried only from a point with open air somewhere in front of it. A wall is also
      // looked at head on, which the ring of eyes misses by a few degrees.
      let e = 0, longest = 0;
      for (let i = 0; i < n; i++) {
        const l = V.len(V.sub(f.p[(i + 1) % n], f.p[i]));
        if (l > longest) {
          longest = l;
          e = i;
        }
      }
      const u = V.norm(V.sub(f.p[(e + 1) % n], f.p[e])), v = V.cross(f.fn, u);
      const probes = [f.fn, ...[0.8, -0.8, 2.5, -2.5].flatMap((k) => [u, v].map((t) => V.norm(V.add(f.fn, V.mul(t, k)))))];
      const level = Math.hypot(f.fn[0], f.fn[1]);
      if (level > 0.3) {
        for (const el of CULL_FRONT) {
          const a = (el * Math.PI) / 180, k = Math.cos(a) / level;
          const d = [f.fn[0] * k, f.fn[1] * k, Math.sin(a)];
          if (V.dot(d, f.fn) > 0.02) {
            probes.push(d);
            eyes.push(d);
          }
        }
      }
      const seen = (q) => {
        if (below(q)) return false;
        const o = origin(q);
        return probes.some((d) => blocked(o, d) < 0) && from(o);
      };
      for (let i = 0; i < n; i++) {
        const a = f.p[i], b = f.p[(i + 1) % n];
        const len = V.len(V.sub(b, a));
        if (len < 4 * CULL_RIM) continue;
        const inward = V.mul(V.norm(V.cross(f.fn, V.sub(b, a))), CULL_RIM);
        const steps = Math.min(CULL_RIM_MAX, Math.ceil(len / CULL_RIM_STEP));
        for (let j = 0; j < steps; j++) if (seen(V.add(V.lerp(a, b, (j + 0.5) / steps), inward))) return true;
      }
      const flat = f.p.map((q) => [V.dot(V.sub(q, c), u), V.dot(V.sub(q, c), v)]);
      const inside = (x, y) => {
        let odd = false;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          if (flat[i][1] > y !== flat[j][1] > y && x < flat[i][0] + ((flat[j][0] - flat[i][0]) * (y - flat[i][1])) / (flat[j][1] - flat[i][1])) odd = !odd;
        }
        return odd;
      };
      const lo = [0, 1].map((k) => Math.min(...flat.map((q) => q[k]))), size = [0, 1].map((k) => Math.max(...flat.map((q) => q[k])) - lo[k]);
      // Lines across the face both ways: close points along a line, the lines themselves further apart.
      for (const along of [0, 1]) {
        const lines = Math.min(CULL_LINES_MAX, Math.max(3, Math.ceil(size[1 - along] / CULL_LINES)));
        const steps = Math.min(CULL_SCAN_MAX, Math.ceil(size[along] / CULL_SCAN));
        for (let l = 0; l < lines; l++) {
          for (let k = 0; k < steps; k++) {
            const q = [0, 0];
            q[along] = lo[along] + ((k + 0.5) / steps) * size[along];
            q[1 - along] = lo[1 - along] + ((l + 0.5) / lines) * size[1 - along];
            if (inside(q[0], q[1]) && seen([c[0] + u[0] * q[0] + v[0] * q[1], c[1] + u[1] * q[0] + v[1] * q[1], c[2] + u[2] * q[0] + v[2] * q[1]])) return true;
          }
        }
      }
      return false;
    };
    if (opts.cull !== 'parts') kept = work.filter(visible);
    else {
      // A jointed model: a face may only go if its own part hides it, since the other parts move away.
      kept = [];
      for (const bone of new Set(work.map((f) => f.bone))) {
        const own = work.filter((f) => f.bone === bone);
        await upload(probe, own, null, null);
        ob = D.objects.get(probe);
        C.view_layer.update();
        for (const f of own) if (visible(f)) kept.push(f);
      }
    }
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
  opts.onFaces?.(kept, shade);
  const me = await upload(name, kept, shade, slots);
  if (me.materials.length !== slots.length) throw new Error(`${name}: material slots were lost on upload`);
  C.view_layer.update();
  const tris = kept.reduce((a, f) => a + f.p.length - 2, 0);
  return { tris, culled: work.reduce((a, f) => a + f.p.length - 2, 0) - tris, source, overlaps: flat.cut, materials: slots };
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
