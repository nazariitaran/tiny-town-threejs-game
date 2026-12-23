import { Mesh } from 'kit/mesh.js';
import { roof } from 'kit/real.js';
import { block, keepWhole, gable, dormer, lantern, pad, shrub, conifer, post, GROUND } from 'models/homes/_b.js';

const BOARDS = '#6b4d3a', SHINGLE = '#5d5753', P = 0.045, H1 = 0.36, BAND = 0.14, H = H1 + BAND, RISE = 0.38;
const JOIN = { frame: 'trimCream', sill: { c: 'planks', tint: '#5f4636' } };

function lodge() {
  const m = new Mesh();
  const stone = { c: 'stone', tint: '#c4baa8' }, boards = { c: 'planks', tint: BOARDS, uv: { scale: 0.45 } };
  const g = { z: 0.1, w: 0.15, h: 0.18, bars: [1, 1], ...JOIN };
  const cover = { c: 'shingle', tint: SHINGLE, trim: 'woodDark', gutter: null, over: 0.06, overEnd: 0.06 };

  // Main range, ridge along the street: stone below, a band of dark boards under the eaves.
  const W = 1.2, D = 0.72, MX = 0.25, MY = 0.26, FY = MY - D / 2;
  m.box(W + 0.02, D + 0.02, P, { c: 'stone', tint: '#a89f90', at: [MX, MY, 0], open: 'b' });
  block(m, {
    w: W, d: D, h: H1, at: [MX, MY, P], mat: stone, skip: 'w',
    sides: {
      s: [
        { t: 'door', x: -0.44, z: 0, w: 0.12, h: 0.265, c: 'doorGreen', frame: 'trimCream', light: 2 },
        { x: -0.1, z: 0.1, w: 0.22, h: 0.18, bars: [2, 1], cell: 0, ...JOIN }, { x: 0.3, z: 0.1, w: 0.22, h: 0.18, bars: [2, 1], cell: 3, ...JOIN },
        { fn: () => lantern(m, -0.34, 0.2) },
      ],
      e: [{ ...g, x: -0.23, cell: 2 }, { ...g, x: 0.23, cell: 1 }],
      n: [
        { t: 'door', x: 0.36, z: 0, w: 0.105, h: 0.255, c: 'doorWood', frame: 'trimCream', light: null },
        { ...g, x: -0.3, cell: 0 }, { x: 0.05, z: 0.14, w: 0.18, h: 0.14, bars: [1, 0], cell: 2, ...JOIN },
      ],
    },
  });
  block(m, {
    w: W, d: D, h: BAND, at: [MX, MY, P + H1], mat: boards, skip: 'w',
    sides: { e: [{ fn: () => m.group({ at: [0, 0, BAND] }, () => gable(m, D, RISE, boards)) }] },
  });
  m.box(W + 0.014, D + 0.014, 0.014, { c: 'woodDark', at: [MX, MY, P + H1 - 0.007] });
  // The ridge stops under the cross wing's ridge tiles: any further and its end shows through the wing's far slope.
  roof(m, { type: 'gable', w: D, d: 1.442, rise: RISE, at: [0.129, MY, P + H], rz: 90, ...cover });
  dormer(m, { at: [0.5, FY + 0.12, P + H + 0.115], w: 0.15, h: 0.11, d: 0.22, rise: 0.065, mat: boards, cover: 'shingle', tint: SHINGLE, cheek: boards, trim: 'woodDark', frame: 'trimCream', cell: 1 });
  dormer(m, { at: [0.0, FY + 0.12, P + H + 0.115], w: 0.15, h: 0.11, d: 0.22, rise: 0.065, mat: boards, cover: 'shingle', tint: SHINGLE, cheek: boards, trim: 'woodDark', frame: 'trimCream', cell: 3 });

  m.group({ at: [0.3, MY + D / 2 - 0.12, P + H + 0.115], rz: 180 }, () => dormer(m, { at: [0, 0, 0], w: 0.15, h: 0.11, d: 0.22, rise: 0.065, mat: boards, cover: 'shingle', tint: SHINGLE, cheek: boards, trim: 'woodDark', frame: 'trimCream', cell: 0 }));

  // Cross wing with the big trussed gable to the street.
  const VW = 0.6, VD = 1.1, VX = -0.65, VY = 0.15;
  m.box(VW + 0.02, VD + 0.02, P, { c: 'stone', tint: '#a89f90', at: [VX, VY, 0], open: 'b' });
  block(m, {
    w: VW, d: VD, h: H1, at: [VX, VY, P], mat: stone,
    sides: {
      s: [{ t: 'ribbon', x: 0, z: 0.1, w: 0.33, h: 0.19, n: 3, cells: [0, 2, 3], bars: [0, 1], ...JOIN }],
      w: [{ ...g, x: -0.3, cell: 1 }, { ...g, x: 0.3, cell: 0 }],
      n: [{ ...g, x: 0, w: 0.18, cell: 3, bars: [2, 1] }],
      e: [{ ...g, x: -0.42, cell: 2 }],
    },
  });
  const attic = { z: 0.005, w: 0.14, h: 0.17, bars: [1, 1], ...JOIN };
  block(m, {
    w: VW, d: VD, h: BAND, at: [VX, VY, P + H1], mat: boards,
    sides: {
      s: [{ fn: () => m.group({ at: [0, 0, BAND] }, () => gable(m, VW, RISE, boards, { ...attic, cell: 0 })) }],
      n: [{ fn: () => m.group({ at: [0, 0, BAND] }, () => gable(m, VW, RISE, boards, { ...attic, cell: 1 })) }],
    },
  });
  m.box(VW + 0.014, VD + 0.014, 0.014, { c: 'woodDark', at: [VX, VY, P + H1 - 0.007] });
  roof(m, { type: 'gable', w: VW, d: VD, rise: RISE, at: [VX, VY, P + H], ...cover });
  // King-post truss under the street gable, a planted box under the big window.
  const TY = VY - VD / 2 - 0.05, TZ = P + H;
  m.bar([VX - 0.17, TY, TZ + 0.16], [VX + 0.17, TY, TZ + 0.16], 0.016, { c: 'woodDark' });
  m.bar([VX, TY, TZ + 0.16], [VX, TY, TZ + RISE - 0.01], 0.016, { c: 'woodDark' });
  for (const s of [-1, 1]) m.bar([VX + s * (VW / 2 + 0.03), TY, TZ - 0.03], [VX + s * (VW / 2 - 0.01), VY - VD / 2, TZ - 0.11], 0.014, { c: 'woodDark' });
  m.box(0.34, 0.035, 0.03, { c: 'woodDark', at: [VX, VY - VD / 2 - 0.02, P + 0.065] });
  for (const dx of [-0.11, 0, 0.11]) shrub(m, VX + dx, VY - VD / 2 - 0.02, 0.03, { cell: 3, seed: 20 + dx * 30, cards: 4, z: P + 0.085, tall: 0.7 });

  // River-stone chimney up the east gable.
  m.sweep([[-0.115, 0], [0.115, 0], [0.115, 0.42], [0.065, 0.56], [0.065, 1.06], [-0.065, 1.06], [-0.065, 0.56], [-0.115, 0.42]], 0.13, { c: 'stone', tint: '#b9b0a0', uv: { scale: 0.7 }, at: [MX + W / 2 + 0.05, MY, 0], rz: 90 });
  m.box(0.15, 0.15, 0.014, { c: 'concrete', tint: '#a9a397', at: [MX + W / 2 + 0.05, MY, 1.06] });
  m.cyl(0.02, 0.05, { c: 'metalBlack', sides: 8, at: [MX + W / 2 + 0.05, MY, 1.074] });

  // Deck along the front with a railing, a gabled porch over the door and two red chairs.
  const DX0 = VX + VW / 2, DX1 = MX + W / 2, DY0 = FY - 0.32, DZ = 0.052, SX = MX - 0.44;
  m.box(DX1 - DX0, 0.32, DZ, { c: 'planks', tint: '#a8845f', uv: { rot: 90, scale: 0.4 }, at: [(DX0 + DX1) / 2, FY - 0.16, 0], open: 'b' });
  m.box(0.2, 0.06, DZ - 0.022, { c: 'planks', tint: '#a8845f', uv: { scale: 0.4 }, at: [SX, DY0 - 0.02, 0], open: 'b' });
  const rail = { c: 'planks', tint: '#8a6a4f' };
  const posts = [SX + 0.12, 0.22, 0.52, DX1 - 0.01];
  for (const x of posts) post(m, x, DY0 + 0.012, DZ, DZ + 0.12, { ...rail, w: 0.016 });
  post(m, DX1 - 0.01, FY - 0.008, DZ, DZ + 0.12, { ...rail, w: 0.016 });
  for (const z of [0.065, 0.118]) {
    m.bar([SX + 0.12, DY0 + 0.012, DZ + z], [DX1 - 0.01, DY0 + 0.012, DZ + z], 0.01, rail);
    m.bar([DX1 - 0.01, DY0 + 0.012, DZ + z], [DX1 - 0.01, FY + 0.002, DZ + z], 0.01, rail);
  }
  for (const s of [-1, 1]) post(m, SX + s * 0.13, DY0 + 0.02, DZ, P + 0.291, { ...rail, w: 0.022 });
  roof(m, { type: 'gable', w: 0.3, d: 0.32, rise: 0.11, at: [SX, FY - 0.16, P + 0.31], ...cover, over: 0.03, overEnd: 0.02 });
  m.bar([SX - 0.15, DY0 + 0.02, P + 0.3], [SX + 0.15, DY0 + 0.02, P + 0.3], 0.018, { c: 'woodDark' });
  m.bar([SX, DY0 + 0.02, P + 0.309], [SX, DY0 + 0.02, P + 0.41], 0.014, { c: 'woodDark' });
  for (const [x, rz] of [[0.36, 12], [0.6, -14]]) {
    m.group({ at: [x, FY - 0.13, DZ], rz }, () => {
      m.box(0.055, 0.06, 0.008, { c: 'woodRed', at: [0, 0, 0.035], rx: -10 });
      m.box(0.055, 0.008, 0.09, { c: 'woodRed', at: [0, 0.035, 0.03], rx: -18 });
      for (const s of [-1, 1]) m.box(0.008, 0.07, 0.04, { c: 'woodRed', at: [s * 0.031, 0, 0] });
    });
  }

  // Front: a gravel path, a fire ring with log seats, an upturned canoe, firs.
  pad(m, SX - 0.07, -1, SX + 0.07, DY0 - 0.05, { c: 'gravel', tint: '#cfc4a8' }, -0.002);
  m.group({ at: [0.42, -0.72, 0] }, () => {
    m.cyl(0.1, GROUND - 0.004, { c: 'gravel', tint: '#b9ae98', sides: 10, capBottom: false });
    m.lathe([[0.062, 0.02], [0.066, 0.05], [0.046, 0.05], [0.042, 0.02]], { c: 'stone', tint: '#cfc8ba', sides: 9, uv: { scale: 0.5 }, capTop: false, capBottom: false });
    m.cyl(0.04, 0.008, { c: 'ember', sides: 7, at: [0, 0, 0.024] });
    for (const a of [20, 140, 260]) m.rod([Math.cos((a * Math.PI) / 180) * 0.04, Math.sin((a * Math.PI) / 180) * 0.04, 0.03], [Math.cos(((a + 180) * Math.PI) / 180) * 0.012, Math.sin(((a + 180) * Math.PI) / 180) * 0.012, 0.075], 0.008, { c: 'bark', sides: 5 });
    for (const a of [60, 185, 300]) {
      const x = Math.cos((a * Math.PI) / 180) * 0.15, y = Math.sin((a * Math.PI) / 180) * 0.15;
      m.cyl(0.026, 0.045, { c: 'bark', sides: 7, at: [x, y, GROUND - 0.008], capTop: false });
      m.cyl(0.026, 0.002, { c: 'woodLight', sides: 7, at: [x, y, GROUND + 0.037] });
    }
  });
  canoe(m, -0.66, -0.68, 8);
  conifer(m, -1.02, -0.78, 0.62, { seed: 1, r: 0.11, tiers: 5, cards: 8 });
  conifer(m, 1.02, -0.46, 0.74, { seed: 2, r: 0.115, tiers: 5, cards: 8 });
  conifer(m, 0.84, -0.8, 0.4, { seed: 3, r: 0.085, tiers: 4, cards: 7 });
  conifer(m, 1.04, 0.7, 0.56, { seed: 4, r: 0.1, tiers: 5, cards: 8 });

  // Back: a barrel hot tub on a small deck and a log store.
  m.box(0.4, 0.31, 0.04, { c: 'planks', tint: '#a8845f', uv: { scale: 0.4 }, at: [0.56, MY + D / 2 + 0.155, 0], open: 'b' });
  m.group({ at: [0.6, MY + D / 2 + 0.16, 0.04] }, () => {
    m.cyl(0.105, 0.11, { c: 'planks', tint: '#9a7452', sides: 12, uv: { rot: 90, scale: 0.3 }, capTop: false, capBottom: false });
    m.lathe([[0.105, 0.11], [0.09, 0.11], [0.09, 0.095]], { c: 'woodDark', sides: 12, capTop: false, capBottom: false });
    m.cyl(0.09, 0.002, { c: 'water', tint: '#86d6ec', sides: 12, at: [0, 0, 0.094], uv: { scale: 0.3 } });
    for (const z of [0.03, 0.08]) m.lathe([[0.1085, z], [0.1085, z + 0.008], [0.101, z + 0.008]], { c: 'metalDark', sides: 12, capTop: false, capBottom: false });
  });
  m.group({ at: [0.17, MY + D / 2 + 0.05, GROUND - 0.005] }, () => {
    m.box(0.3, 0.075, 0.12, { c: 'bark', tint: '#c9b79d', uv: { scale: 0.3 }, open: 'b' });
    m.quad([-0.17, -0.055, 0.135], [0.17, -0.055, 0.135], [0.17, 0.045, 0.155], [-0.17, 0.045, 0.155], { c: 'shingle', tint: SHINGLE });
    for (const s of [-1, 1]) post(m, s * 0.152, -0.036, 0, 0.133, { c: 'woodDark', w: 0.012 });
  });
  return keepWhole(m);
}

/** An upturned canoe about 0.56 long resting on two logs, lying along x. */
function canoe(m, x, y, rz) {
  m.group({ at: [x, y, GROUND], rz }, () => {
    const st = [[-0.28, 0.004, 0.05], [-0.17, 0.04, 0.085], [0, 0.052, 0.095], [0.17, 0.04, 0.085], [0.28, 0.004, 0.05]];
    for (let i = 0; i < st.length - 1; i++) {
      const [x0, w0, k0] = st[i], [x1, w1, k1] = st[i + 1];
      const side = (s) => [0, s * 0.8, 0.6], keel = [0, 0, 1];
      m.poly([[x0, -w0, 0.03], [x1, -w1, 0.03], [x1, 0, k1], [x0, 0, k0]], { c: 'carRed', n: [side(-1), side(-1), keel, keel], g: [0.3, 1] });
      m.poly([[x1, w1, 0.03], [x0, w0, 0.03], [x0, 0, k0], [x1, 0, k1]], { c: 'carRed', n: [side(1), side(1), keel, keel], g: [0.3, 1] });
    }
    for (const lx of [-0.15, 0.15]) m.rod([lx, -0.07, 0.014], [lx, 0.07, 0.014], 0.016, { c: 'bark', sides: 5 });
  });
}

export const models = [
  {
    id: 'big-house-n',
    title: 'Big house (lodge)',
    category: 'homes',
    replaces: ['big-house-n'],
    footprint: [5, 4],
    order: 61,
    notes: 'A timber-and-stone lodge: rubble-stone ground floor, dark boards above, a long range and a cross wing with a trussed gable under dark shingles, dormers, a river-stone chimney up the gable end, and a wide railed deck with a gabled porch and two red chairs. Gravel path, a fire ring with log seats, an upturned canoe and firs in front; a barrel hot tub and a log store behind.',
    build: lodge,
  },
];
