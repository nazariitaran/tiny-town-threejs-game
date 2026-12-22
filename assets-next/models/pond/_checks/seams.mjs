import { models } from 'models/pond/shore.js';
const HALF = 0.125, WATER = 0.008, EPS = 1e-6;
const REP = { sand: 0.25, cobble: 0.0625 };
const r5 = (v) => Math.round(v * 1e5) / 1e5;
// the piece's edges that lie in a seam plane, as "d,z > d,z | material | tint | shades | normals" strings
// (normals in the seam's own frame: [towards the pond, along the seam, up])
function seam(m, on, dOf, axis) {
  const set = new Set();
  const N = (n) => [n[0] * axis[0] + n[1] * axis[1], -n[0] * axis[1] + n[1] * axis[0], n[2]].map((v) => (Math.round(v * 1e3) / 1e3 || 0)).join(',');
  for (const f of m.polys) f.p.forEach((p, k) => {
    const k2 = (k + 1) % f.p.length, q = f.p[k2];
    if (!on(p) || !on(q)) return;
    const ends = [[r5(dOf(p)), r5(p[2]), r5(f.t[k]), f.n ? N(f.n[k]) : 'flat'], [r5(dOf(q)), r5(q[2]), r5(f.t[k2]), f.n ? N(f.n[k2]) : 'flat']].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    set.add([ends.map((e) => e.join(' ')).join(' > '), f.sw, f.tint ? f.tint.map(r5).join(',') : '-'].join(' | '));
  });
  return [...set].sort();
}
const AX_N = [0, -1], AX_W = [1, 0];
const built = Object.fromEntries(models.map((d) => [d.id, d.build()]));
const ref = (id) => seam(built[id.endsWith('-lawn') ? 'pond-edge-a-lawn' : 'pond-edge-a'], (p) => Math.abs(p[0] + HALF) < EPS, (p) => HALF - p[1], AX_N);
let bad = 0;
const same = (id, name, got) => {
  const want = ref(id);
  const ok = want.length === got.length && want.every((v, i) => v === got[i]);
  if (!ok) { bad++; console.log('SEAM MISMATCH', id, name, '\n want', want, '\n got ', got); }
};
for (const d of models) {
  const m = built[d.id], id = d.id;
  let lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const f of m.polys) for (const p of f.p) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
  if (lo[0] < -HALF - EPS || hi[0] > HALF + EPS || lo[1] < -HALF - EPS || hi[1] > HALF + EPS || lo[2] < -EPS) { bad++; console.log('OUTSIDE QUARTER', id, lo, hi); }
  const W = (p) => Math.abs(p[0] + HALF) < EPS, E = (p) => Math.abs(p[0] - HALF) < EPS, S = (p) => Math.abs(p[1] + HALF) < EPS, N = (p) => Math.abs(p[1] - HALF) < EPS;
  const fromN = (p) => HALF - p[1], fromW = (p) => p[0] + HALF;
  // the land wall's vertices lie on the land boundary: leave them out of the seam of an inner piece
  if (id.includes('edge')) { same(id, 'west', seam(m, W, fromN, AX_N)); same(id, 'east', seam(m, E, fromN, AX_N)); }
  if (id.includes('outer')) { same(id, 'east', seam(m, E, fromN, AX_N)); same(id, 'south', seam(m, S, fromW, AX_W)); }
  if (id.includes('inner')) {
    const strip = (list) => list.filter((v) => !v.startsWith('0 '));
    const want = strip(ref(id));
    for (const [name, got] of [['west', strip(seam(m, W, fromN, AX_N))], ['north', strip(seam(m, N, fromW, AX_W))]]) {
      if (!(want.length === got.length && want.every((v, i) => v === got[i]))) { bad++; console.log('SEAM MISMATCH', id, name, want, got); }
    }
  }
  // textures projected straight down at the repeat that tiles
  for (const f of m.polys) {
    const rep = REP[f.sw];
    if (!rep) continue;
    f.p.forEach((p, k) => { if (Math.abs(f.uv[k][0] - p[0] / rep) > 1e-6 || Math.abs(f.uv[k][1] - p[1] / rep) > 1e-6) { bad++; console.log('UV not top-down', id, f.sw, p, f.uv[k]); } });
  }
  // waterline limits
  let reach = 0, near = 9;
  for (const f of m.polys) {
    const n = f.p.length;
    for (let k = 0; k < n; k++) {
      const a = f.p[k], b = f.p[(k + 1) % n];
      const pts = [];
      if (a[2] >= WATER) pts.push(a);
      if ((a[2] - WATER) * (b[2] - WATER) < 0) { const t = (WATER - a[2]) / (b[2] - a[2]); pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, WATER]); }
      for (const p of pts) { reach = Math.max(reach, HALF - p[1]); near = Math.min(near, Math.hypot(p[0] - HALF, p[1] + HALF)); }
    }
  }
  const tris = m.polys.reduce((a, f) => a + f.p.length - 2, 0);
  const mats = [...new Set(m.polys.map((f) => (REP[f.sw] || f.sw === 'stone' || f.sw === 'bark' ? f.sw : 'palette')))].join('+');
  let note = '';
  if (id.includes('edge')) { note = `waterline reach ${reach.toFixed(4)} (limit 0.11)`; if (reach > 0.11) { bad++; note += ' TOO FAR'; } }
  if (id.includes('outer')) { note = `nearest to cell centre ${near.toFixed(4)} (limit 0.10)`; if (near < 0.1) { bad++; note += ' TOO NEAR'; } }
  if (!id.endsWith('-lawn')) console.log(id.padEnd(14), String(tris).padStart(3), 'tris', `z ${lo[2].toFixed(3)}..${hi[2].toFixed(3)}`, mats.padEnd(28), note);
}
console.log(bad ? `${bad} PROBLEMS` : 'all seams, uvs and limits OK');
