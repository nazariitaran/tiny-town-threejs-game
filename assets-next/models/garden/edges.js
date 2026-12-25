import { Mesh, hash } from 'kit/mesh.js';
import { face5, longBox, spray, centredOnEdge } from 'models/garden/_lib.js';

// Edge pieces run along x from −0.25 to 0.25 with flat, identical ends, so runs and corners close up.
const L = 0.25;

export function hedge() {
  const m = new Mesh();
  // A clipped section, a little wider at the foot, with eased shoulders: (y, z) and the soft normal there.
  const sec = [[-0.045, 0], [-0.043, 0.134], [-0.03, 0.165], [0.03, 0.165], [0.043, 0.134], [0.045, 0]];
  const nrm = [[0, -1, 0.05], [0, -0.95, 0.3], [0, -0.6, 0.8], [0, 0.6, 0.8], [0, 0.95, 0.3], [0, 1, 0.05]];
  const N = 6;
  // The shears leave the faces slightly uneven; the two ends stay on the plain section.
  const rings = Array.from({ length: N + 1 }, (_, i) => sec.map(([y, z], j) => {
    const x = -L + (i * 2 * L) / N;
    if (i === 0 || i === N || z === 0) return [x, y, z];
    return [x, y * (1 + 0.1 * (hash(i, j, 3) - 0.5)), z + 0.007 * (hash(i, j, 8) - 0.5)];
  }));
  const tints = ['#66805f', '#728d69', '#86a078', '#728d69', '#66805f'];
  const uv = { scale: 0.25 / 0.55 };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < sec.length - 1; j++) {
      m.poly([rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]], { c: 'leaves', tint: tints[j], uv, gz: [0, 0.17], n: [nrm[j], nrm[j], nrm[j + 1], nrm[j + 1]] });
    }
  }
  m.poly(rings[0], { c: 'leaves', tint: '#73906a', uv, gz: [0, 0.17] });
  m.poly(rings[N].slice().reverse(), { c: 'leaves', tint: '#73906a', uv, gz: [0, 0.17] });
  // New growth the shears missed: sprays lying along the top edges, their inner side in the hedge and the
  // outer side lifting over the edge, and a few on the faces. All of them stay inside the piece.
  for (let k = 0; k < 18; k++) {
    const x = -0.205 + (0.41 * (k + 0.5)) / 18 + 0.03 * (hash(k, 2, 5) - 0.5);
    const s = hash(k, 3, 9) > 0.5 ? 1 : -1;
    const edge = k % 6 !== 2;
    const p = edge ? [x, s * (0.006 + 0.03 * hash(k, 6, 3)), 0.1705 + 0.0015 * hash(k, 7, 7)] : [x, s * 0.0465, 0.05 + 0.07 * hash(k, 4, 1)];
    const n = edge ? [0.06 * (hash(k, 1, 1) - 0.5), -s * 0.12 + 0.06 * (hash(k, 5, 2) - 0.5), 1] : [0.2 * (hash(k, 1, 1) - 0.5), s, 0.12];
    spray(m, p, n, 0.032 + 0.022 * hash(k, 9, 2), { cell: 0, tint: edge ? '#a3c08c' : '#819d74', seed: k + 1, soft: edge ? [0, 0, 1] : null });
  }
  return centredOnEdge(m);
}

export function fenceLow() {
  const m = new Mesh();
  const WHITE = 'trimWhite';
  // Two rails that end flush, pickets nailed to their front, one post in the middle of the piece.
  for (const z of [0.044, 0.09]) longBox(m, 2 * L, 0.005, 0.009, { c: WHITE, at: [0, 0, z], g: [0.3, 0.85] });
  // Each picket is a closed board 0.004 thick whose back lies on the face of the rails.
  const N = 20, pitch = (2 * L) / N, w = 0.0056, Z0 = 0.027, ZS = 0.104, ZT = 0.114, F = -0.0065, B = -0.0025;
  for (let k = 0; k < N; k++) {
    const x = -L + pitch * (k + 0.5);
    const pts = (y) => [[x - w, y, Z0], [x + w, y, Z0], [x + w, y, ZS], [x, y, ZT], [x - w, y, ZS]];
    const f = pts(F), b = pts(B);
    m.poly(f, { c: WHITE, gz: [0.02, 0.12] });
    m.poly(b.slice().reverse(), { c: WHITE, gz: [0.02, 0.12], g: [0, 0.8] });
    for (let i = 1; i < 5; i++) {
      const j = (i + 1) % 5;
      m.quad(f[i], b[i], b[j], f[j], { c: WHITE, gz: [0.02, 0.12], g: [0.1, 0.9] });
    }
  }
  m.box(0.0125, 0.0125, 0.117, { c: WHITE, at: [0, 0, 0], open: 'b', g: [0.2, 0.95] });
  m.lathe([[0.0098, 0.117], [0, 0.125]], { c: WHITE, sides: 4, phase: 45, smooth: false, capBottom: false });
  return centredOnEdge(m);
}

export function fenceTall() {
  const m = new Mesh();
  const TIMBER = '#a98660', DARK = '#8c6c4c';
  const boards = { c: 'planks', tint: TIMBER, uv: { rot: 90, scale: 0.25 } };
  const Z0 = 0.039, Z1 = 0.212, T = 0.002;
  // Close boards on a concrete gravel board, under a capping rail. The boarding lies on the cell edge itself
  // (the post straddles it), so two pieces close up at a corner.
  face5(m, [-L, -T, Z0], [L, -T, Z0], [L, -T, Z1], [-L, -T, Z1], boards);
  face5(m, [L, T, Z0], [-L, T, Z0], [-L, T, Z1], [L, T, Z1], { ...boards, tint: DARK, uv: { rot: 90, scale: 0.25, off: [0.37, 0] } });
  m.quad([-L, T, Z0], [-L, -T, Z0], [-L, -T, Z1], [-L, T, Z1], boards);
  m.quad([L, -T, Z0], [L, T, Z0], [L, T, Z1], [L, -T, Z1], boards);
  longBox(m, 2 * L, 0.0056, Z0, { c: 'concrete', tint: '#c9c4b8', at: [0, 0, 0] });
  longBox(m, 2 * L, 0.0105, 0.0045, { c: 'planks', tint: DARK, uv: { scale: 0.5 }, at: [0, 0, Z1] });
  // The back: three arris rails. The post shows on both faces, 0.004 proud of the gravel board.
  for (const z of [0.062, 0.122, 0.184]) longBox(m, 2 * L, 0.0056, 0.0085, { c: 'planks', tint: DARK, uv: { scale: 0.5 }, at: [0, T + 0.0028, z] });
  m.box(0.0136, 0.0136, 0.222, { c: 'planks', tint: DARK, uv: { rot: 90, scale: 0.5 }, at: [0, 0, 0], open: 'b' });
  m.box(0.0176, 0.0176, 0.003, { c: 'planks', tint: '#7d6248', at: [0, 0, 0.222] });
  return centredOnEdge(m);
}

/** Three pieces in a row and two more round a cell corner: how a piece meets its copies. Never published. */
export function edgeRun(piece) {
  const m = new Mesh();
  const one = piece();
  for (const x of [-0.5, 0, 0.5]) m.add(one, { at: [x, 0, 0] });
  for (const y of [0.25, 0.75]) m.add(one, { at: [0.75, y, 0], rz: 90 });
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
    notes: 'A clipped hedge section, one cell edge (4 m) long and 1.35 m tall: a dense leafy mass with slightly uneven faces, small sprays of new growth breaking the top edges, flat ends that close up in runs and at corners.',
    build: hedge,
  },
  {
    id: 'fence-low',
    title: 'Picket fence',
    category: 'garden',
    replaces: ['fence-low'],
    footprint: null,
    order: 11,
    notes: 'A white-painted picket fence section, just under a metre tall: twenty slender pointed pickets on two rails that end flush, and one capped post in the middle of the piece.',
    build: fenceLow,
  },
  {
    id: 'fence-tall',
    title: 'Close-board fence',
    category: 'garden',
    replaces: ['fence-tall'],
    footprint: null,
    order: 12,
    notes: 'A 1.75 m close-boarded timber fence section: vertical boards on a concrete gravel board under a capping rail; three arris rails on the back, and a capped post that shows on both faces.',
    build: fenceTall,
  },
];
