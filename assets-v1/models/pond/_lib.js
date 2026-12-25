import { V, hash } from 'kit/mesh.js';

export const TAU = Math.PI * 2;
const UP = [0, 0, 1];

const newell = (p) => {
  const n = [0, 0, 0];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
};
const mean = (pts) => V.mul(pts.reduce((a, q) => V.add(a, q), [0, 0, 0]), 1 / pts.length);

/**
 * One face wound so it looks along `want` (default: the sky). normals: one per corner, or null for a flat face.
 * The material is double-sided, so a thin leaf needs only this one face.
 */
export function face(m, pts, o, normals = null, want = UP) {
  if (V.dot(newell(pts), want) < 0) {
    pts = pts.slice().reverse();
    if (normals) normals = normals.slice().reverse();
  }
  return m.poly(pts, normals ? { ...o, n: normals } : o);
}

/**
 * Skins consecutive closed rings of 3D points (equal counts) as one soft surface.
 * o.c: a swatch, or (band, side) => swatch; o.caps: [start, end], each a swatch or null;
 * o.gz: gradient heights (default: the whole loft); o.flatCaps keeps the caps' edges crisp.
 */
export function loft(m, rings, o) {
  const n = rings[0].length;
  const zs = rings.flat().map((p) => p[2]);
  const gz = o.gz || [Math.min(...zs), Math.max(...zs)];
  const centre = mean(rings.flat());
  const acc = rings.map((r) => r.map(() => [0, 0, 0]));
  const faces = [];
  const add = (corners, sw, away, soft) => {
    let ids = corners;
    let pts = ids.map(([j, i]) => rings[j][i]);
    let nrm = newell(pts);
    if (V.len(nrm) < 1e-14) return;
    if (V.dot(nrm, V.sub(mean(pts), away)) < 0) {
      ids = ids.slice().reverse();
      pts = pts.slice().reverse();
      nrm = V.mul(nrm, -1);
    }
    if (soft) for (const [j, i] of ids) acc[j][i] = V.add(acc[j][i], nrm);
    faces.push({ ids, pts, sw, soft });
  };
  for (let j = 0; j < rings.length - 1; j++) {
    const mid = mean([...rings[j], ...rings[j + 1]]);
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const ids = [[j, i], [j, k], [j + 1, k], [j + 1, i]].filter(([a, b], q, all) => {
        const nx = all[(q + 1) % all.length];
        return V.len(V.sub(rings[a][b], rings[nx[0]][nx[1]])) > 1e-7;
      });
      if (ids.length < 3) continue;
      add(ids, typeof o.c === 'function' ? o.c(j, i) : o.c, mid, true);
    }
  }
  const caps = o.caps || [null, null];
  if (caps[0]) add(rings[0].map((_, i) => [0, i]), caps[0], centre, !o.flatCaps);
  if (caps[1]) add(rings[rings.length - 1].map((_, i) => [rings.length - 1, i]), caps[1], centre, !o.flatCaps);
  for (const f of faces) {
    m.poly(f.pts, { c: f.sw, g: o.g, gz, n: f.soft ? f.ids.map(([j, i]) => V.norm(acc[j][i])) : undefined });
  }
  return m;
}

/**
 * A water-worn stone at [x, y]: stacked rings that shrink towards a tipped cap, soft all over.
 * o.r, o.h, o.z0 (base height), o.sides, o.profile [[radius share, height share], ...] bottom to top,
 * o.squash (y against x), o.turn degrees, o.tilt [rise per unit x, y] of the cap, o.jitter, o.seed, o.c.
 */
export function stone(m, x, y, o) {
  const sides = o.sides || 5;
  const profile = o.profile || [[1, 0], [0.56, 1]];
  const turn = ((o.turn || 0) * Math.PI) / 180;
  const jit = o.jitter === undefined ? 0.14 : o.jitter;
  const tilt = o.tilt || [0, 0];
  const z0 = o.z0 || 0;
  const rings = profile.map(([rs, hs]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = turn + (i / sides) * TAU;
      const r = o.r * rs * (1 + jit * (hash(i + 1, (o.seed || 1) * 3.7, 5) * 2 - 1));
      const px = Math.cos(a) * r, py = Math.sin(a) * r * (o.squash || 1);
      return [x + px, y + py, z0 + o.h * hs + (px * tilt[0] + py * tilt[1]) * hs];
    }),
  );
  return loft(m, rings, { c: o.c || 'rock', g: o.g, caps: [null, o.cTop || o.c || 'rock'] });
}

// The underside of a leaf: square to its width and its run, on the side it leans to.
function under(side, t, lean) {
  const back = V.norm(V.cross(side, t));
  return V.dot(back, [lean[0], lean[1], 0]) < 0 ? V.mul(back, -1) : back;
}

/**
 * A blade with body: a flattened three-sided section swept along `path` (bottom to tip), crisp along its
 * edges and soft along its length. widths: full width at each path point (0 closes the tip);
 * o.side: the blade's width axis (default: square to its lean); o.keel: depth of the back ridge as a share of the width.
 */
export function blade(m, path, widths, o) {
  const keel = o.keel === undefined ? 0.5 : o.keel;
  const zs = path.map((p) => p[2]);
  const opt = { c: o.c, g: o.g, gz: o.gz || [Math.min(...zs), Math.max(...zs)] };
  const lean = V.sub(path[path.length - 1], path[0]);
  let side = o.side || V.cross(UP, [lean[0], lean[1], 0]);
  if (V.len(side) < 1e-6) side = [1, 0, 0];
  side = V.norm(side);
  const rows = path.map((p, i) => {
    const t = V.norm(V.sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
    const back = under(side, t, lean);
    const w = widths[i] / 2;
    return [V.sub(p, V.mul(side, w)), V.add(p, V.mul(side, w)), V.add(p, V.mul(back, w * 2 * keel))];
  });
  for (let s = 0; s < 3; s++) {
    const t = (s + 1) % 3, other = (s + 2) % 3;
    const nrm = rows.map((_, i) => {
      const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)];
      let n = V.cross(V.sub(b[s], a[s]), V.sub(rows[i][t], rows[i][s]));
      if (V.len(n) < 1e-14) n = V.cross(V.sub(b[s], a[s]), V.sub(a[t], a[s]));
      if (V.dot(n, V.sub(rows[Math.max(0, i - 1)][other], rows[Math.max(0, i - 1)][s])) > 0) n = V.mul(n, -1);
      return V.norm(n);
    });
    for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[i], b = rows[i + 1];
      const tip = widths[i + 1] < 1e-7;
      const pts = tip ? [a[s], a[t], b[s]] : [a[s], a[t], b[t], b[s]];
      const ns = tip ? [nrm[i], nrm[i], nrm[i + 1]] : [nrm[i], nrm[i], nrm[i + 1], nrm[i + 1]];
      face(m, pts, opt, ns, nrm[i]);
    }
  }
  return m;
}

/**
 * A thin leaf folded along its midrib, two faces per segment (one at the tip): for tufts and small growth.
 * widths: half-width at each path point; o.fold: depth of the crease as a share of the width.
 */
export function ribbon(m, path, widths, o) {
  const fold = o.fold === undefined ? 0.4 : o.fold;
  const zs = path.map((p) => p[2]);
  const opt = { c: o.c, g: o.g, gz: o.gz || [Math.min(...zs), Math.max(...zs)] };
  const lean = V.sub(path[path.length - 1], path[0]);
  let side = o.side || V.cross(UP, [lean[0], lean[1], 0]);
  if (V.len(side) < 1e-6) side = [1, 0, 0];
  side = V.norm(side);
  const rows = path.map((p, i) => {
    const t = V.norm(V.sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
    const back = under(side, t, lean);
    const w = widths[i];
    return { l: V.sub(p, V.mul(side, w)), r: V.add(p, V.mul(side, w)), mid: V.add(p, V.mul(back, w * fold)), up: V.mul(back, -1) };
  });
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    const tip = widths[i + 1] < 1e-7;
    for (const [p, q] of [['l', 'mid'], ['mid', 'r']]) {
      const pts = tip ? [a[p], a[q], b.mid] : [a[p], a[q], b[q], b[p]];
      let n = V.norm(newell(pts));
      if (V.dot(n, a.up) < 0) n = V.mul(n, -1);
      const soft = V.norm(V.add(n, V.mul(UP, 0.5)));
      face(m, pts, opt, pts.map(() => soft), a.up);
    }
  }
  return m;
}

/** Sunflower-seed positions for a clump: [x, y, outward angle, 0 at the centre .. 1 at the rim]. */
export function clump(count, spread, start = 0) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const t = Math.sqrt((i + 0.5) / count), a = start + i * golden;
    return [Math.cos(a) * spread * t, Math.sin(a) * spread * t, a, t];
  });
}
