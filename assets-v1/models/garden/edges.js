import { Mesh, V, hash } from 'kit/mesh.js';
import { face5, longBox } from 'models/garden/_lib.js';

// Edge pieces run along x from −0.25 to 0.25 with flat, identical ends, so runs and corners close up.
const L = 0.25;

export function hedge() {
  const m = new Mesh();
  const base = [[-0.045, 0], [-0.053, 0.08], [-0.043, 0.158], [0, 0.192], [0.043, 0.158], [0.053, 0.08], [0.045, 0]];
  const xs = [-L, -0.155, -0.06, 0.05, 0.15, L];
  const last = xs.length - 1;
  // Lumps: each inner station pushes its shoulders and crown in or out a little; the two ends stay on the base section.
  const rings = xs.map((x, i) => base.map(([y, z], j) => {
    if (i === 0 || i === last || z === 0) return [x, y, z];
    const k = 1 + 0.16 * (hash(i, j, 3) - 0.5) + (i % 2 ? 0.05 : -0.04);
    return [x + 0.02 * (hash(i, j, 9) - 0.5), y * k, z * (1 + (j === 3 ? 0.6 : 0.35) * (k - 1))];
  }));
  const nrm = (p) => V.norm([0, p[1], Math.max(0, p[2] - 0.07) * 0.9 + (Math.abs(p[1]) < 1e-6 ? 1 : 0)]);
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < base.length - 1; j++) {
      const q = [rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]];
      // The crown is this year's growth: a lighter green than the clipped sides.
      const crown = j === 2 || j === 3;
      m.poly(q, { c: crown ? 'leaf' : 'hedge', gz: crown ? [0.1, 0.2] : [0, 0.17], g: crown ? [0.2, 0.9] : [0, 1], n: q.map(nrm) });
    }
  }
  m.poly(rings[0], { c: 'hedge', gz: [0, 0.2], g: [0.05, 0.8] });
  m.poly(rings[last].slice().reverse(), { c: 'hedge', gz: [0, 0.2], g: [0.05, 0.8] });
  // New shoots the shears missed, along the crown.
  for (const [x, y, r, seed] of [[-0.17, 0.012, 0.03, 3], [-0.015, -0.02, 0.038, 5], [0.135, 0.016, 0.027, 8]]) {
    m.blob(r, { c: 'leafLight', detail: 0, jitter: 0.2, seed, at: [x, y, 0.178], s: [1.5, 1, 0.7] });
  }
  return m;
}

export function fenceLow() {
  const m = new Mesh();
  const pitch = (2 * L) / 7;
  // Shifted so the piece's bounds straddle the cell edge evenly.
  m.group({ at: [0, -0.0015, 0] }, () => {
    for (const z of [0.052, 0.114]) longBox(m, 2 * L, 0.012, 0.02, { c: 'woodWhite', at: [0, 0.006, z], g: [0.2, 0.75] });
    const picket = [[-0.024, 0], [0.024, 0], [0.024, 0.104], [0, 0.13], [-0.024, 0.104]];
    for (let k = 0; k < 7; k++) {
      const x = -L + pitch * (k + 0.5);
      if (k === 3) {
        m.box(0.036, 0.036, 0.152, { c: 'woodWhite', at: [x, 0, 0], open: 'b', g: [0.3, 1] });
        m.lathe([[0.027, 0.15], [0, 0.18]], { c: 'trimWhite', sides: 4, phase: 45, smooth: false, at: [x, 0, 0] });
      } else {
        m.sweep(picket, 0.012, { c: 'trimWhite', at: [x, -0.006, 0.03], g: [0.35, 1] });
      }
    }
    // Grass grown up against the post, well inside the piece.
    m.cone(0.012, 0.046, { c: 'grassBlade', sides: 3, at: [0.03, -0.022, 0.02], rx: -14 });
    m.cone(0.01, 0.034, { c: 'grassBlade', sides: 3, at: [0.044, -0.016, 0.02], ry: 16 });
    m.cone(0.011, 0.04, { c: 'grassBlade', sides: 3, at: [-0.034, 0.026, 0.02], rx: 12 });
  });
  return m;
}

export function fenceTall() {
  const m = new Mesh();
  const N = 8, pitch = (2 * L) / N, Z0 = 0.045, Z1 = 0.246, OUT = -0.017, IN = -0.008, BACK = 0.004;
  // Shifted so the piece's bounds straddle the cell edge evenly.
  m.group({ at: [0, -0.0065, 0] }, () => {
    // Feather-edge boards: each one laps over the next, so the face is a shallow sawtooth.
    for (let k = 0; k < N; k++) {
      const x0 = -L + k * pitch, x1 = x0 + pitch;
      const t = 0.3 * hash(k + 1, 5, 2);
      m.quad([x0, OUT, Z0], [x1, IN, Z0], [x1, IN, Z1], [x0, OUT, Z1], { c: 'woodMid', g: [0.15 + t, 0.7 + t] });
      if (k > 0) m.quad([x0, IN, Z0], [x0, OUT, Z0], [x0, OUT, Z1], [x0, IN, Z1], { c: 'woodMid', g: 0.05 });
    }
    face5(m, [L, BACK, Z0], [-L, BACK, Z0], [-L, BACK, Z1], [L, BACK, Z1], { c: 'woodMid', g: [0.1, 0.65] });
    m.quad([-L, BACK, Z0], [-L, OUT, Z0], [-L, OUT, Z1], [-L, BACK, Z1], { c: 'woodMid', g: [0.2, 0.7] });
    m.quad([L, IN, Z0], [L, BACK, Z0], [L, BACK, Z1], [L, IN, Z1], { c: 'woodMid', g: [0.2, 0.7] });
    longBox(m, 2 * L, 0.04, Z0, { c: 'woodDark', at: [0, -0.004, 0], g: [0.2, 0.8] });
    longBox(m, 2 * L, 0.046, 0.018, { c: 'woodDark', at: [0, -0.004, Z1 - 0.002], g: [0.5, 1] });
    // Back: two arris rails and one post, inside the piece.
    for (const z of [0.085, 0.19]) longBox(m, 2 * L, 0.014, 0.024, { c: 'woodDark', at: [0, BACK + 0.007, z], g: [0.4, 0.9] });
    m.box(0.044, 0.04, Z1 + 0.034, { c: 'woodDark', at: [0, BACK + 0.012, 0], open: 'b', g: [0.1, 0.8] });
    m.lathe([[0.034, Z1 + 0.034], [0, Z1 + 0.052]], { c: 'woodMid', sides: 4, phase: 45, smooth: false, at: [0, BACK + 0.012, 0] });
  });
  return m;
}

export const models = [
  {
    id: 'hedge',
    title: 'Hedge',
    category: 'garden',
    replaces: ['hedge'],
    footprint: null,
    order: 10,
    notes: 'A clipped box-hedge section, one cell edge long: a soft, slightly uneven top, lighter new growth in clumps, flat ends that close up in runs and at corners.',
    build: hedge,
  },
  {
    id: 'fence-low',
    title: 'Picket fence',
    category: 'garden',
    replaces: ['fence-low'],
    footprint: null,
    order: 11,
    notes: 'A white picket fence section: six pointed pickets on two rails that end flush, a capped post in the middle and grass grown up against it.',
    build: fenceLow,
  },
  {
    id: 'fence-tall',
    title: 'Close-board fence',
    category: 'garden',
    replaces: ['fence-tall'],
    footprint: null,
    order: 12,
    notes: 'A tall close-boarded timber fence section: lapped feather-edge boards on a gravel board under a capping rail; the back shows the arris rails and the post.',
    build: fenceTall,
  },
];
