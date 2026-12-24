import { Mesh } from 'kit/mesh.js';
import { door, win, text } from 'kit/real.js';
import { leafMass, limb } from 'kit/flora.js';
import { wallA } from 'models/civic/_lib.js';

// The bowl: an eight-sided ring (a rectangle with cut corners) round the arena floor, centred on (0, CY).
const CY = 0.13, IX = 2.1, IY = 1.4, CUT = 0.28;
const Z0 = 0.05; // arena floor
const WALL0 = 0.17; // top of the pitch wall
const LOW = { rows: 6, run: 0.075, rise: 0.04 };
const WALK = 0.1, WALK_Z = WALL0 + LOW.rows * LOW.rise, UPPER_Z = 0.62;
const UP = { rows: 7, run: 0.072, rise: 0.058 };
const RIM = 1.1, RIM_W = 0.05;
const FASCIA_D = LOW.rows * LOW.run + WALK;
const DEPTH = FASCIA_D + UP.rows * UP.run + RIM_W;
const T22 = Math.tan(Math.PI / 8);
const BRICK_Z = [0.05, 0.52];

// Pitch.
const PL = 1.9, PW = 1.2, LINE = 0.02, STRIPE = PL / 5, RX = 1.97, RY = 1.27;

const CONC = { c: 'concrete', tint: '#cfcbc0' }, CONC_D = { c: 'concrete', tint: '#aeaaa0' }, CONC_L = { c: 'concrete', tint: '#dedad0' };
const BRICK = { c: 'brick', tint: '#d6ccc4', uv: { scale: 0.7 } };
const CLAD = { c: 'seam', tint: '#d0d4d6' }, CLAD_RED = { c: 'seam', tint: '#a5483f' }, ROOF = { c: 'seam', tint: '#a9b1b7' };
const RED = { c: 'seatRed', tint: '#dcc4c4' }, WHITE = { c: 'seatWhite', tint: '#e4e4e4' };
const STEEL = { c: 'metalWhite', tint: '#d9dcdf' };
// The pavement tile's footway tarmac.
const PAVE = { c: 'tarmac', tint: '#9b9a98' };
const GRASS_A = { c: 'grass', tint: '#b9cf9e', g: 1 }, GRASS_B = { c: 'grass', tint: '#a3bd8a', g: 1 }, PAINT = { c: 'paintWhite', g: 0.5 };
const TRACK = { c: 'asphalt', tint: '#c07860', g: 1 };

const EDGES = (() => {
  const a = IX - CUT, b = IY - CUT;
  const v = [[-a, -IY], [a, -IY], [IX, -b], [IX, b], [a, IY], [-a, IY], [-IX, b], [-IX, -b]];
  return v.map((p, i) => {
    const q = v[(i + 1) % 8], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const t = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    return { a: p, mid: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], t, n: [t[1], -t[0]], L, rz: (Math.atan2(t[1], t[0]) * 180) / Math.PI };
  });
})();
const [FRONT, , EAST, , BACK, , WEST] = EDGES;
const outerLen = (e) => e.L + 2 * DEPTH * T22;

/** A wall frame on the bowl's outer wall (or `d` out from the arena edge): x along the edge, −y outwards. */
function onEdge(m, e, s, fn, d = DEPTH) {
  return m.group({ at: [e.mid[0] + e.t[0] * s + e.n[0] * d, e.mid[1] + e.t[1] * s + e.n[1] * d, 0], rz: e.rz }, fn);
}

function profile() {
  const segs = [];
  let d = 0, z = Z0;
  const to = (d1, z1, kind, row = 0) => {
    segs.push({ a: [d, z], b: [d1, z1], kind, row });
    d = d1;
    z = z1;
  };
  to(0, WALL0, 'hoarding');
  for (let k = 0; k < LOW.rows; k++) {
    to(d + LOW.run, z, 'tread', k);
    to(d, z + LOW.rise, 'riser', k);
  }
  to(d + WALK, z, 'walk');
  to(d, UPPER_Z, 'fascia');
  for (let k = 0; k < UP.rows; k++) {
    to(d + UP.run, z, 'tread', 10 + k);
    if (k < UP.rows - 1) to(d, z + UP.rise, 'riser', 10 + k);
  }
  to(d, RIM, 'rimIn');
  to(d + RIM_W, RIM, 'rimTop');
  for (const [z1, kind] of [[0.97, 'band'], [0.76, 'clad'], [0.62, 'glass'], [BRICK_Z[1], 'beam']]) to(d, z1, kind);
  return segs;
}

// Seat blocks and aisles along a straight; a cut corner is one block.
function blocks(L, n) {
  if (!n) return [{ s0: -Infinity, s1: Infinity, type: 'corner', idx: 0 }];
  const aw = 0.09, e = 0.045, bw = (L - 2 * e - (n - 1) * aw) / n;
  const out = [{ s0: -Infinity, s1: -L / 2 + e, type: 'aisle', idx: 0 }];
  let s = -L / 2 + e;
  for (let i = 0; i < n; i++) {
    out.push({ s0: s, s1: s + bw, type: 'seat', idx: i });
    s += bw;
    out.push({ s0: s, s1: i < n - 1 ? s + aw : Infinity, type: 'aisle', idx: i + 1, portal: i < n - 1 });
    s += aw;
  }
  return out;
}

const ADS = [{ c: 'trimWhite' }, { c: 'signBlue', tint: '#b3b3c9' }, { c: 'trimWhite' }, { c: 'signYellow', tint: '#d9d2b8' }, { c: 'trimDark' }, { c: 'trimWhite' }, { c: 'signGreen', tint: '#a9c2ae' }];
function paint(kind, row, b, main) {
  const seat = b.type === 'seat', aisle = b.type === 'aisle';
  // A white band of seats runs right round the upper tier.
  const cSeat = row === 13 ? WHITE : RED;
  switch (kind) {
    case 'hoarding': return aisle ? { ...CONC, g: 0.6 } : seat ? { ...ADS[(b.idx + (main ? 3 : 0)) % ADS.length], g: [0.3, 1] } : { c: 'trimWhite', g: [0.3, 1] };
    case 'tread': return aisle ? CONC : { ...cSeat, g: 0.95 };
    case 'foot': return CONC;
    case 'riser': return aisle ? { ...CONC_D, g: 0.5 } : { ...cSeat, g: 0.3 };
    case 'walk': return CONC;
    case 'fascia': return main && seat ? { c: 'glassDark' } : CONC_L;
    case 'rimIn': return { ...CONC, g: [0.5, 1] };
    case 'rimTop': return CONC_L;
    case 'band': return CLAD_RED;
    case 'clad': return CLAD;
    case 'glass': return { c: 'glassDark' };
    default: return CONC;
  }
}

function bowl(m) {
  const segs = profile();
  EDGES.forEach((e, i) => {
    const list = blocks(e.L, i % 2 ? 0 : e.L > 3 ? 5 : 3), main = e === BACK;
    const P = (s, d, z) => {
      const lim = e.L / 2 + d * T22, c = Math.max(-lim, Math.min(lim, s));
      return [e.mid[0] + e.t[0] * c + e.n[0] * d, e.mid[1] + e.t[1] * c + e.n[1] * d, z];
    };
    const face = (s0, s1, a, b, o) => m.poly([P(s0, a[0], a[1]), P(s0, b[0], b[1]), P(s1, b[0], b[1]), P(s1, a[0], a[1])], o);
    for (const sg of segs) {
      // Outside, the wall is one face per band; inside, one per block.
      const inside = sg.a[0] < DEPTH - 1e-6 || sg.b[0] < DEPTH - 1e-6;
      for (const b of inside ? list : [{ s0: -Infinity, s1: Infinity, type: 'wall', idx: 0 }]) {
        if (sg.kind === 'tread' && b.type !== 'aisle') {
          // The front of each step is bare concrete; the seats stand on the back of it.
          const mid = [sg.a[0] + (sg.b[0] - sg.a[0]) * 0.36, sg.a[1]];
          face(b.s0, b.s1, sg.a, mid, paint('foot', sg.row, b, main));
          face(b.s0, b.s1, mid, sg.b, paint('tread', sg.row, b, main));
        } else if (sg.kind === 'fascia' && b.portal) {
          // A vomitory: a doorway from the concourse onto the walkway.
          const sa = b.s0 + 0.012, sb = b.s1 - 0.012, zd = WALK_Z + 0.165, dF = FASCIA_D, dB = dF + 0.04, o = paint('fascia', 0, b, false);
          const V = (s0, s1, z0, z1, d, oo) => m.poly([P(s0, d, z0), P(s0, d, z1), P(s1, d, z1), P(s1, d, z0)], oo);
          V(b.s0, sa, WALK_Z, UPPER_Z, dF, o);
          V(sb, b.s1, WALK_Z, UPPER_Z, dF, o);
          V(sa, sb, zd, UPPER_Z, dF, o);
          V(sa, sb, WALK_Z, zd, dB, { c: 'black' });
          m.poly([P(sa, dF, WALK_Z), P(sa, dF, zd), P(sa, dB, zd), P(sa, dB, WALK_Z)], { ...CONC_D, g: 0.5 });
          m.poly([P(sb, dB, WALK_Z), P(sb, dB, zd), P(sb, dF, zd), P(sb, dF, WALK_Z)], { ...CONC_D, g: 0.5 });
          m.poly([P(sa, dF, WALK_Z), P(sa, dB, WALK_Z), P(sb, dB, WALK_Z), P(sb, dF, WALK_Z)], CONC_D);
        } else face(b.s0, b.s1, sg.a, sg.b, paint(sg.kind, sg.row, b, main));
      }
    }
    // The foot of the outer wall is brick, with the gates cut into it; concrete columns carry the tier.
    const L = outerLen(e), gates = e === EAST || e === WEST || e === BACK ? [{ x: 0, z: 0, w: 0.3, h: 0.25 }] : [];
    onEdge(m, e, 0, () => {
      m.group({ at: [0, 0, BRICK_Z[0]] }, () => {
        wallA(m, L, BRICK_Z[1] - BRICK_Z[0], gates, BRICK);
        for (const g of gates) {
          for (const s of [-1, 1]) door(m, g.x + s * 0.075, 0, 0.15, 0.25, { c: 'metalRed', frame: 'metalDark', light: null, handle: 'metalLight', panels: [1, 2], step: null, fw: 0.008 });
          m.box(0.08, 0.008, 0.024, { c: 'signGreen', at: [g.x, -0.004, 0.275] });
          m.box(0.4, 0.09, 0.012, { ...STEEL, at: [g.x, -0.045, 0.3] });
        }
      });
      m.box(L + 0.02 * T22, 0.012, BRICK_Z[0] - 0.02, { ...CONC_D, at: [0, -0.004, 0.02] });
      const n = Math.max(2, Math.round(L / 0.5)), span = L - 0.1;
      for (let k = 0; k < n; k++) {
        const s = -span / 2 + (span * k) / (n - 1);
        if (i === 0 && Math.abs(s) < 1.0) continue;
        m.box(0.06, 0.05, 0.95, { ...CONC, at: [s, -0.019, 0.02], open: 'b' });
      }
    });
    // A rail along the front of the upper tier, on posts that end under it; one post stands on each corner.
    const zr = UPPER_Z + 0.045, dr = FASCIA_D + 0.004, lim = e.L / 2 + dr * T22;
    m.bar(P(-lim, dr, zr), P(lim, dr, zr), 0.008, STEEL);
    const posts = Math.max(1, Math.round((2 * lim) / 0.8));
    for (let k = 0; k < posts; k++) {
      m.group({ at: P(-lim + (2 * lim * k) / posts, dr, UPPER_Z - 0.002), rz: e.rz }, () => m.box(0.008, 0.008, zr - 0.002 - UPPER_Z, { ...STEEL, open: 'tb' }));
    }
  });
}

// The arena floor: mown stripes with every marking cut in, on one level with the track round them.
function floor(m) {
  const PB = 0.6, BW = 0.71, SB = 0.2, SW6 = 0.323, HC = STRIPE, SPOT = 0.398, R0 = 0.33;
  const DX0 = 1.15, DX1 = PL - PB, DY = 0.3, Q = 0.11;
  const rects = [];
  const R = (xa, xb, y0, y1) => rects.push([Math.min(xa, xb), Math.max(xa, xb), y0, y1]);
  R(-PL, PL, -PW, -PW + LINE);
  R(-PL, PL, PW - LINE, PW);
  R(-LINE / 2, LINE / 2, -PW, PW);
  for (const s of [-1, 1]) {
    R(s * PL, s * (PL - LINE), -PW, PW);
    for (const [dep, hw] of [[PB, BW], [SB, SW6]]) {
      R(s * (PL - dep), s * (PL - dep + LINE), -hw, hw);
      R(s * (PL - dep), s * PL, hw - LINE, hw);
      R(s * (PL - dep), s * PL, -hw, -hw + LINE);
    }
    R(s * (PL - SPOT - 0.014), s * (PL - SPOT + 0.014), -0.014, 0.014);
  }
  const uniq = (list) => [...new Set(list.map((v) => Math.round(v * 1e5) / 1e5))].sort((a, b) => a - b);
  const pm = (v) => [-v, v];
  const xs = uniq([...pm(RX), ...pm(HC), ...pm(DX0), ...pm(DX1), ...pm(PL - Q), ...pm(PL - LINE), ...Array.from({ length: 11 }, (_, k) => (k - 5) * STRIPE), ...rects.flatMap((r) => [r[0], r[1]])]);
  const ys = uniq([...pm(RY), ...pm(HC), ...pm(DY), ...pm(PW - Q), ...pm(PW - LINE), ...rects.flatMap((r) => [r[2], r[3]])]);
  const stripe = (x) => (Math.max(-5, Math.min(4, Math.floor(x / STRIPE))) & 1 ? 'B' : 'A');
  const MAT = { A: GRASS_A, B: GRASS_B, W: PAINT };
  const special = (x, y) => {
    const ax = Math.abs(x), ay = Math.abs(y);
    return (ax < HC && ay < HC) || (ax > DX0 && ax < DX1 && ay < DY) || (ax > PL - Q && ax < PL - LINE && ay > PW - Q && ay < PW - LINE);
  };
  const colour = (x, y) => {
    if (special(x, y)) return null;
    for (const r of rects) if (x > r[0] && x < r[1] && y > r[2] && y < r[3]) return 'W';
    return stripe(x);
  };
  let open = new Map();
  const flush = (q) => m.poly([[q.x0, q.y0, Z0], [q.x1, q.y0, Z0], [q.x1, q.y1, Z0], [q.x0, q.y1, Z0]], MAT[q.c]);
  for (let j = 0; j < ys.length - 1; j++) {
    const row = new Map(), y = (ys[j] + ys[j + 1]) / 2;
    let i = 0;
    while (i < xs.length - 1) {
      const c = colour((xs[i] + xs[i + 1]) / 2, y);
      let k = i + 1;
      while (k < xs.length - 1 && colour((xs[k] + xs[k + 1]) / 2, y) === c && (c === 'W' || c === null || stripe((xs[k] + xs[k + 1]) / 2) === c)) k++;
      if (c) {
        const key = `${xs[i]}|${xs[k]}|${c}`, prev = open.get(key);
        if (prev) {
          prev.y1 = ys[j + 1];
          row.set(key, prev);
          open.delete(key);
        } else row.set(key, { x0: xs[i], x1: xs[k], y0: ys[j], y1: ys[j + 1], c });
      }
      i = k;
    }
    for (const q of open.values()) flush(q);
    open = row;
  }
  for (const q of open.values()) flush(q);
  const flat = (pts, mat) => m.extrude(pts, Z0, { ...mat, walls: false, capBottom: false });
  const ring = (o, i) => {
    for (let k = 0; k < o.length - 1; k++) flat([i[k], o[k], o[k + 1], i[k + 1]], PAINT);
  };

  // Centre circle and spot, inside the two middle stripes.
  const h = LINE / 2, N = 10;
  const half = (r, n) => {
    const a = Math.acos(h / r);
    return Array.from({ length: n + 1 }, (_, k) => [r * Math.cos(-a + (2 * a * k) / n), r * Math.sin(-a + (2 * a * k) / n)]);
  };
  const centre = (mat) => {
    const o = half(R0 + h, N), i = half(R0 - h, N), sp = half(0.03, 3);
    ring(o, i);
    flat([...i, ...sp.slice().reverse()], mat);
    flat([[h, -HC], [HC, -HC], [HC, HC], [h, HC], ...o.slice().reverse()], mat);
  };
  centre(MAT[stripe(0.1)]);
  m.group({ s: [-1, 1, 1] }, () => centre(MAT[stripe(-0.1)]));
  const spR = half(0.03, 3), spL = spR.map(([x, y]) => [-x, y]).reverse();
  flat([[-h, -HC], [h, -HC], ...spR, [h, HC], [-h, HC], ...spL], PAINT);

  // The penalty arcs, and the quarter circles at the corner flags.
  const arc = (r, n) => {
    const a = Math.acos((PB - SPOT) / r);
    return Array.from({ length: n + 1 }, (_, k) => [PL - SPOT - r * Math.cos(-a + (2 * a * k) / n), r * Math.sin(-a + (2 * a * k) / n)]);
  };
  const quarter = (r, n) => Array.from({ length: n + 1 }, (_, k) => [PL - LINE - r * Math.cos((k * Math.PI) / 2 / n), PW - LINE - r * Math.sin((k * Math.PI) / 2 / n)]);
  for (const sx of [-1, 1]) {
    const mat = MAT[stripe(sx * 1.2)], end = MAT[stripe(sx * 1.85)];
    m.group({ s: [sx, 1, 1] }, () => {
      const o = arc(R0 + h, 6), i = arc(R0 - h, 6);
      ring(o, i);
      flat(i, mat);
      flat([[DX0, -DY], [DX1, -DY], ...o, [DX1, DY], [DX0, DY]], mat);
    });
    for (const sy of [-1, 1]) {
      m.group({ s: [sx, sy, 1] }, () => {
        const o = quarter(0.07, 4), i = quarter(0.05, 4);
        ring(o, i);
        flat([[PL - LINE, PW - LINE], ...i], end);
        flat([[PL - Q, PW - LINE], ...o, [PL - LINE, PW - Q], [PL - Q, PW - Q]], end);
      });
    }
  }

  // The perimeter track between the grass and the pitch wall, with one lane line.
  const rect8 = [[-RX, -RY], [RX, -RY], [RX, -RY], [RX, RY], [RX, RY], [-RX, RY], [-RX, RY], [-RX, -RY]];
  const at = (i, t) => {
    const a = rect8[i % 8], b = EDGES[i % 8].a;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Z0];
  };
  for (const [t0, t1, mat] of [[0, 0.44, TRACK], [0.44, 0.56, PAINT], [0.56, 1, TRACK]]) {
    for (let i = 0; i < 8; i++) m.poly([at(i, t0), at(i + 1, t0), at(i + 1, t1), at(i, t1)].reverse(), mat);
  }
}

function goal(m) {
  // At the origin, mouth towards −x, on the goal line.
  const w = 0.27, h = 0.1, d = 0.09, r = 0.006, c = 'metalWhite';
  for (const s of [-1, 1]) {
    m.rod([0, s * w / 2, Z0], [0, s * w / 2, Z0 + h], r, { c, sides: 6 });
    m.rod([0, s * w / 2, Z0 + h], [d, s * w / 2, Z0 + 0.006], r * 0.6, { c, sides: 4 });
  }
  m.rod([0, -w / 2 - r, Z0 + h], [0, w / 2 + r, Z0 + h], r, { c, sides: 6 });
  m.rod([d, -w / 2, Z0 + 0.006], [d, w / 2, Z0 + 0.006], r * 0.6, { c, sides: 4 });
  // The net, as a few cords.
  for (let k = 1; k < 4; k++) m.rod([(d * k) / 4, -w / 2, Z0 + h - ((h - 0.006) * k) / 4], [(d * k) / 4, w / 2, Z0 + h - ((h - 0.006) * k) / 4], 0.002, { c: 'greyLight', sides: 3 });
  for (const y of [-0.068, 0, 0.068]) m.rod([0, y, Z0 + h], [d, y, Z0 + 0.006], 0.002, { c: 'greyLight', sides: 3 });
}

function dugout(m) {
  // A perspex shelter over a bench, open towards −y.
  const w = 0.36;
  m.sweep([[-0.05, 0], [-0.05, 0.085], [-0.03, 0.11], [0.045, 0.118], [0.045, 0.11], [-0.026, 0.103], [-0.042, 0.083], [-0.042, 0]], w, { c: 'glassShop', tint: '#aab6c0', at: [0, 0, Z0], rz: -90 });
  for (const s of [-1, 1]) m.box(0.008, 0.1, 0.012, { ...STEEL, at: [s * w / 2, 0, Z0 + 0.105], rx: 4 });
  m.box(w - 0.03, 0.03, 0.03, { c: 'seatRed', tint: '#b9a9a9', at: [0, 0.015, Z0] });
}

function mainStand(m) {
  // In the back edge's frame: y = 0 is the outer wall, the pitch lies towards +y.
  const RW = 4.5, Y0 = -0.07, Y1 = DEPTH + 0.04, ZB = 1.6, ZF = 1.9, TH = 0.03;
  const zt = (y) => ZB + ((ZF - ZB) * (y - Y0)) / (Y1 - Y0) + TH;
  // The stand's back wall carries on up to the roof: cladding, and a strip of windows for the press room.
  m.box(RW, RIM_W, ZB - RIM + 0.03, { ...CLAD, at: [0, RIM_W / 2, RIM], open: 'b' });
  m.box(RW - 0.3, 0.008, 0.12, { c: 'glassDark', at: [0, -0.004, RIM + 0.14] });
  m.box(RW - 0.3, 0.008, 0.16, { c: 'glassDark', at: [0, RIM_W + 0.004, RIM + 0.1] });
  m.box(RW + 0.01, 0.01, 0.07, { ...CLAD_RED, at: [0, -0.005, ZB - 0.08] });
  for (const s of [-1, 1]) {
    // Clad wind screens close the ends under the roof.
    m.sweep([[0, RIM], [0.62, RIM], [0.62, zt(0.62) - TH + 0.002], [0, zt(0) - TH + 0.002]], 0.008, { ...CLAD, at: [s * (RW / 2 - 0.01), 0, 0], rz: 90 });
  }
  // The roof sheet, its fascia, and a gutter at the back.
  m.sweep([[Y0, ZB], [Y1, ZF], [Y1, ZF + TH], [Y0, ZB + TH]], RW, { ...ROOF, rz: 90 });
  m.sweep([[Y1, ZF - 0.03], [Y1 + 0.02, ZF - 0.03], [Y1 + 0.02, ZF + TH + 0.012], [Y1, ZF + TH + 0.012]], RW + 0.02, { c: 'seatRed', tint: '#c9b3b3', rz: 90 });
  m.box(RW, 0.033, 0.02, { c: 'metalDark', at: [0, Y0 - 0.0105, ZB - 0.004] });
  // Cantilever trusses over the roof: a post on the back wall, a top chord down to the front edge, struts between.
  const n = 9, yp = 0.06, hp = 0.3;
  for (let k = 0; k < n; k++) {
    const x = (-(n - 1) / 2 + k) * ((RW - 0.12) / (n - 1));
    const top = [x, yp, zt(yp) + hp], tip = [x, Y1 - 0.02, zt(Y1 - 0.02) + 0.012];
    m.box(0.028, 0.028, hp + 0.02, { ...STEEL, at: [x, yp, zt(yp) - 0.02] });
    m.bar(top, tip, 0.02, STEEL);
    m.bar(top, [x, Y0 + 0.01, zt(Y0 + 0.01)], 0.014, STEEL);
    for (const [ya, yb] of [[0.4, yp], [0.4, 0.72], [0.72, 0.72]]) {
      const za = zt(ya), tb = (yb - yp) / (Y1 - 0.02 - yp), zb = top[2] + (tip[2] - top[2]) * tb;
      const a = [x, ya, za], b = [x, yb, yb === yp ? top[2] - 0.02 : zb];
      m.bar(a, b, 0.01, STEEL);
    }
    m.box(0.07, RIM_W + 0.04, ZB - RIM + 0.03, { ...CONC, at: [x, RIM_W / 2, RIM] });
  }
  // A camera gantry hangs under the roof.
  m.box(0.4, 0.09, 0.07, { c: 'metalDark', at: [0, 0.62, 1.48] });
  for (const s of [-1, 1]) m.rod([s * 0.18, 0.62, 1.55], [s * 0.18, 0.62, zt(0.62) - TH + 0.004], 0.006, { c: 'metalDark', sides: 4 });
}

function scoreboard(m) {
  // On the rim, in an edge frame; the screen faces the pitch (+y).
  for (const s of [-1, 1]) {
    m.box(0.03, 0.03, 0.2, { c: 'metalDark', at: [s * 0.3, RIM_W / 2, RIM] });
    m.bar([s * 0.3, 0, RIM + 0.02], [s * 0.3, -0.03, RIM + 0.36], 0.016, { c: 'metalDark' });
  }
  m.box(0.9, 0.06, 0.4, { c: 'metalDark', at: [0, RIM_W / 2, RIM + 0.16] });
  m.group({ at: [0, RIM_W / 2 + 0.03, RIM + 0.16], rz: 180 }, () => {
    m.box(0.84, 0.006, 0.34, { c: 'black', at: [0, -0.003, 0.03] });
    text(m, '2 - 1', { h: 0.13, c: 'screenAmber', at: [0, -0.006, 0.09] });
    text(m, "74'", { h: 0.045, c: 'screenAmber', at: [0, -0.006, 0.29] });
    m.box(0.07, 0.004, 0.07, { ...RED, at: [-0.33, -0.008, 0.12] });
    m.box(0.07, 0.004, 0.07, { c: 'seatBlue', at: [0.33, -0.008, 0.12] });
  });
}

function gate(m) {
  // The club building on the street side, in the front edge's frame: y = 0 is the bowl's outer wall.
  const GW = 1.9, GD = 0.22, H = 0.68, Z = 0.02, WH = H - 0.05;
  m.group({ at: [0, -GD / 2, Z] }, () => {
    m.side('s', GW, GD, () => {
      const stiles = [0.4, 0.51, 0.62, 0.73].flatMap((x) => [-x, x]).map((x) => ({ x, z: 0, w: 0.065, h: 0.2, depth: 0.04 }));
      const upper = [-0.62, 0.62].map((x) => ({ x, z: 0.4, w: 0.5, h: 0.13 }));
      const ent = { x: 0, z: 0, w: 0.46, h: 0.26, depth: 0.05 };
      wallA(m, GW, WH, [ent, ...stiles, ...upper], BRICK);
      // Glazed doors under a canopy.
      m.panel(0.46, 0.26, { c: 'glassDark', at: [0, 0.046, 0] });
      for (const x of [-0.225, -0.115, 0, 0.115, 0.225]) m.box(0.01, 0.006, 0.26, { ...STEEL, at: [x, 0.039, 0] });
      m.box(0.46, 0.006, 0.012, { ...STEEL, at: [0, 0.039, 0.2] });
      m.box(0.6, 0.12, 0.018, { ...STEEL, at: [0, -0.06, 0.285] });
      m.box(0.61, 0.006, 0.03, { ...RED, at: [0, -0.123, 0.279] });
      // Turnstiles: a dark doorway each, a rotating gate, a number plate over it.
      for (const p of stiles) {
        m.panel(p.w, p.h, { c: 'black', at: [p.x, p.depth - 0.004, 0] });
        m.box(0.006, 0.006, 0.1, { c: 'chrome', at: [p.x, 0.012, 0] });
        m.box(0.05, 0.006, 0.006, { c: 'chrome', at: [p.x, 0.012, 0.09] });
        m.panel(0.04, 0.02, { c: 'signBlue', at: [p.x, -0.004, 0.22] });
      }
      for (const p of upper) win(m, p.x, p.z, p.w, p.h, { glass: 'glassDark', frame: 'metalWhite', bars: [4, 0], sill: CONC_L, fw: 0.008 });
      m.box(GW + 0.008, 0.01, 0.025, { ...CONC_L, at: [0, -0.005, 0.33] });
      // The sign.
      m.box(0.66, 0.012, 0.15, { ...RED, at: [0, -0.006, 0.395] });
      text(m, 'STADIUM', { h: 0.085, c: 'trimWhite', at: [0, -0.012, 0.427] });
    });
    for (const s of ['e', 'w']) m.side(s, GW, GD, () => wallA(m, GD, WH, [], BRICK));
    m.box(GW + 0.008, GD + 0.004, 0.05, { ...BRICK, at: [0, -0.002, WH] });
    m.box(GW + 0.024, GD + 0.016, 0.012, { ...CONC_L, at: [0, -0.002, H] });
    for (const [k, c] of [[-1, RED], [0, WHITE], [1, RED]]) {
      m.rod([k * 0.5, 0, H], [k * 0.5, 0, H + 0.34], 0.005, { c: 'metalLight', sides: 5 });
      m.box(0.11, 0.004, 0.07, { c: 'fabric', tint: c === RED ? '#b8463f' : '#e9e6dc', at: [k * 0.5 + 0.06, 0, H + 0.26], rz: 10 });
    }
  });
}

function core(m) {
  // A stair core on a cut corner, in that edge's frame.
  // It stands 0.004 into the bowl, so that its back wall closes it where it rises over the rim.
  const w = 0.5, d = 0.164, h = 1.22;
  m.group({ at: [0, 0.004 - d / 2, 0.02] }, () => {
    m.side('s', w, d, () => {
      const dr = { x: 0.13, z: 0, w: 0.1, h: 0.25 }, slot = { x: -0.1, z: 0.14, w: 0.07, h: 0.9 };
      wallA(m, w, h, [dr, slot], CONC);
      door(m, dr.x, 0, dr.w, dr.h, { c: 'metalRed', frame: 'metalDark', light: null, handle: 'metalLight', panels: [1, 2], step: null, fw: 0.008 });
      win(m, slot.x, slot.z, slot.w, slot.h, { glass: 'glassDark', frame: 'metalDark', bars: [0, 5], sill: null, fw: 0.008 });
    });
    for (const s of ['e', 'w']) m.side(s, w, d, () => wallA(m, d, h, [], CONC));
    m.side('n', w, d, () => m.quad([-w / 2, 0, RIM - 0.024], [w / 2, 0, RIM - 0.024], [w / 2, 0, h], [-w / 2, 0, h], CONC));
    m.box(w + 0.012, d + 0.012, 0.06, { ...CLAD_RED, at: [0, 0, h - 0.06], open: 'b' });
    m.box(w - 0.02, d - 0.02, 0.004, { c: 'asphalt', tint: '#74767c', at: [0, 0, h] });
  });
}

function statue(m) {
  // The club's hero, mid-kick, on a plinth.
  m.box(0.13, 0.13, 0.11, { ...CONC_L, open: 'b', bevel: 0.006 });
  m.panel(0.07, 0.035, { c: 'brass', at: [0, -0.07, 0.045] });
  const c = 'copper', o = { c, tint: '#9a8f80' }, z = 0.11;
  m.bar([-0.012, 0, z], [-0.01, 0, z + 0.1], 0.016, o);
  m.bar([0.012, 0, z + 0.1], [0.04, -0.045, z + 0.05], 0.014, o);
  m.box(0.045, 0.028, 0.075, { ...o, at: [0, 0, z + 0.1], bevel: 0.006 });
  m.sphere(0.016, { ...o, seg: 6, rings: 4, at: [0, 0, z + 0.195] });
  m.bar([-0.024, 0, z + 0.165], [-0.06, 0.02, z + 0.2], 0.011, o);
  m.bar([0.024, 0, z + 0.165], [0.055, 0.02, z + 0.12], 0.011, o);
  m.sphere(0.012, { c: 'white', seg: 6, rings: 4, at: [0.052, -0.07, z + 0.045] });
}

function kiosk(m) {
  // A snack stand, counter towards −y.
  const w = 0.32, d = 0.2, h = 0.3;
  m.side('s', w, d, () => {
    const hatch = { x: 0, z: 0.11, w: 0.22, h: 0.11 };
    wallA(m, w, h, [hatch], { c: 'siding', tint: '#e9e6dc' });
    m.panel(hatch.w, hatch.h, { c: 'trimDark', at: [0, 0.02, hatch.z] });
    m.box(0.26, 0.04, 0.008, { c: 'planks', tint: '#b98b5e', at: [0, -0.012, hatch.z - 0.008] });
    m.quad([-w / 2, -0.11, h - 0.075], [w / 2, -0.11, h - 0.075], [w / 2, 0, h - 0.02], [-w / 2, 0, h - 0.02], { c: 'fabric', tint: '#b8463f' });
    m.quad([-w / 2, -0.11, h - 0.095], [w / 2, -0.11, h - 0.095], [w / 2, -0.11, h - 0.075], [-w / 2, -0.11, h - 0.075], { c: 'fabric', tint: '#e9e6dc' });
  });
  for (const s of ['e', 'w', 'n']) m.side(s, w, d, () => wallA(m, s === 'n' ? w : d, h, [], { c: 'siding', tint: '#e9e6dc' }));
  m.box(w + 0.03, d + 0.03, 0.014, { c: 'seam', tint: '#8a9299', at: [0, 0, h] });
}

function tree(m, seed, h = 0.5) {
  m.box(0.16, 0.16, 0.05, { ...CONC_L, open: 'b', bevel: 0.006 });
  m.box(0.13, 0.13, 0.006, { c: 'soil', tint: '#7a5e48', at: [0, 0, 0.048] });
  limb(m, [[0, 0, 0.04], [0, 0, h * 0.72]], 0.016, 0.009, { sides: 5 });
  leafMass(m, { at: [0, 0, h * 0.8], r: [0.085, 0.085, 0.15], cards: 12, cell: seed % 2, size: 0.1, seed, detail: 0, dark: '#7f9a6c', light: '#eef3d2' });
}

function bench(m) {
  for (const x of [-0.07, 0.07]) m.box(0.008, 0.05, 0.05, { c: 'metalBlack', at: [x, 0, 0] });
  m.box(0.17, 0.05, 0.008, { c: 'planks', tint: '#9a7652', at: [0, 0, 0.05] });
  m.box(0.17, 0.008, 0.052, { c: 'planks', tint: '#9a7652', at: [0, 0.026, 0.055], rx: -10 });
}

function mast(m, x, y) {
  const dx = -x, dy = CY - y, rz = (Math.atan2(dx, -dy) * 180) / Math.PI;
  m.group({ at: [x, y, 0.02] }, () => {
    m.box(0.2, 0.2, 0.06, { ...CONC, bevel: 0.012, open: 'b' });
    m.box(0.08, 0.05, 0.13, { c: 'metalGreen', at: [-Math.sign(x) * 0.02, -Math.sign(y) * 0.17, 0], open: 'b' });
    m.lathe([[0.05, 0.05], [0.026, 2.5]], { c: 'metal', tint: '#b4bac0', sides: 10 });
    m.cyl(0.062, 0.03, { c: 'metalDark', sides: 10, at: [0, 0, 0.06] });
    m.cyl(0.085, 0.012, { c: 'metalDark', sides: 10, at: [0, 0, 2.28] });
    m.group({ at: [0, 0, 2.62], rz }, () => {
      m.bar([0, 0, -0.16], [0, -0.05, 0], 0.026, { c: 'metalDark' });
      // ONE bank of lamps, tilted at the pitch. The lamps lie in the housing's face, which is cut out round them.
      m.group({ at: [0, -0.06, 0], rx: 28 }, () => {
        m.box(0.5, 0.035, 0.3, { c: 'metalDark', at: [0, 0.0175, -0.15] });
        m.box(0.53, 0.09, 0.012, { c: 'metalDark', at: [0, -0.015, 0.15] });
        for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) m.panel(0.078, 0.076, { c: 'floodlight', at: [(i - 2) * 0.096, 0, -0.14 + j * 0.096] });
      });
    });
  });
}

function stadium() {
  const m = new Mesh();
  // The slab fills the lot; its top is the ground level: a kerb round the edge, tarmac up to the bowl.
  const HX = 3.5, HY = 2.75, K = 0.06, X = HX - K, Y = HY - K;
  m.box(2 * HX, 2 * HY, 0.02, { ...CONC, open: 'tb' });
  const top = (x0, x1, y0, y1) => m.poly([[x0, y0, 0.02], [x1, y0, 0.02], [x1, y1, 0.02], [x0, y1, 0.02]], CONC_L);
  top(-HX, HX, -HY, -Y);
  top(-HX, HX, Y, HY);
  top(-HX, -X, -Y, Y);
  top(X, HX, -Y, Y);
  const out = EDGES.map((e) => {
    const s = -outerLen(e) / 2;
    return [e.mid[0] + e.t[0] * s + e.n[0] * DEPTH, e.mid[1] + e.t[1] * s + e.n[1] * DEPTH + CY, 0.02];
  });
  const rect8 = [[-X, -Y], [X, -Y], [X, -Y], [X, Y], [X, Y], [-X, Y], [-X, Y], [-X, -Y]].map(([x, y]) => [x, y, 0.02]);
  for (let i = 0; i < 8; i++) m.poly([rect8[i], rect8[(i + 1) % 8], out[(i + 1) % 8], out[i]], PAVE);

  m.group({ at: [0, CY, 0] }, () => {
    bowl(m);
    floor(m);
    for (const s of [-1, 1]) {
      m.group({ at: [s * PL, 0, 0], s: [s, 1, 1] }, () => goal(m));
      m.group({ at: [s * 0.42, IY - 0.06, 0] }, () => dugout(m));
      for (const t of [-1, 1]) {
        m.rod([s * PL, t * PW, Z0], [s * PL, t * PW, Z0 + 0.07], 0.003, { c: 'metalWhite', sides: 4 });
        m.box(0.026, 0.004, 0.018, { c: 'flowerYellow', at: [s * (PL - 0.013 - 0.003 * Math.SQRT1_2), t * PW, Z0 + 0.052] });
      }
    }
    m.sphere(0.01, { c: 'white', seg: 6, rings: 4, at: [0.04, -0.02, Z0 + 0.01] });
    // The players' tunnel through the lower tier of the main stand.
    m.group({ at: [0, IY, 0] }, () => {
      m.box(0.2, 0.36, 0.2, { ...CONC_L, at: [0, 0.14, Z0] });
      m.box(0.15, 0.008, 0.15, { c: 'black', at: [0, -0.042, Z0] });
      m.box(0.22, 0.05, 0.016, { ...RED, at: [0, -0.02, Z0 + 0.2] });
    });
    onEdge(m, BACK, 0, () => mainStand(m));
    onEdge(m, WEST, 0, () => scoreboard(m));
    onEdge(m, FRONT, 0, () => gate(m));
    for (const i of [1, 3, 5, 7]) onEdge(m, EDGES[i], 0, () => core(m));
    // The groundsman's mower, parked on the track.
    m.group({ at: [-1.75, -1.3, Z0], rz: 20 }, () => {
      m.box(0.06, 0.04, 0.026, { c: 'playRed', tint: '#c9a9a9', at: [0, 0, 0.01] });
      m.box(0.028, 0.03, 0.02, { c: 'trimDark', at: [-0.014, 0, 0.036] });
      m.box(0.0385, 0.05, 0.008, { c: 'metalMid', at: [0.04325, 0, 0.004] });
    });
  });

  for (const sx of [-1, 1]) for (const sy of [-1, 1]) mast(m, sx * 3.22, sy * 2.47);

  // Forecourt and concourse: a snack stand, the club statue, benches and trees in planters.
  const G = 0.02, FY = -2.57;
  m.group({ at: [-1.55, FY + 0.07, G] }, () => kiosk(m));
  m.group({ at: [1.5, FY, G] }, () => statue(m));
  [-2.35, -1.2, 1.2, 2.3].forEach((x, i) => m.group({ at: [x, FY, G] }, () => tree(m, i + 3)));
  for (const x of [-1.95, 1.9]) m.group({ at: [x, FY, G], rz: 180 }, () => bench(m));
  for (const s of [-1, 1]) {
    for (const y of [-0.85, 1.1]) m.group({ at: [s * 3.352, y, G] }, () => tree(m, y > 0 ? 6 : 9, 0.56));
    m.group({ at: [s * 3.38, 0.13 + s * 0.55, G], rz: s * 90 + 180 }, () => bench(m));
  }
  return m;
}

export const models = [
  {
    id: 'stadium',
    title: 'Stadium',
    category: 'civic',
    replaces: ['stadium'],
    footprint: [14, 11],
    order: 30,
    notes:
      'A football ground on a tarmac slab that fills its lot (top at 0.02, a concrete kerb round the edge): an eight-sided bowl of two tiers in stepped concrete, rows of red seats with a white band, aisles, vomitory doorways onto the mid walkway and a rail on the upper tier, round a pitch in two tints of mown grass with every marking cut into the surface (centre circle and spot, penalty and six-yard boxes, penalty spots and arcs, corner arcs), goals with nets, corner flags, dugouts, the players\' tunnel, advertising boards and a terracotta perimeter track with a lane line. The main stand at the back has glazed boxes between the tiers, a clad rear wall with a press-room window strip, and a deep standing-seam roof hung from nine steel cantilever trusses, with a camera gantry under it. Outside: a brick base with concrete columns, seam cladding, a window band and a red rim; exit gates under canopies on three sides, stair cores on the corners, and on the street side (-y) the brick club building with eight turnstiles, glazed doors under a canopy, office windows, STADIUM lettered on a red fascia and three flags; a snack kiosk, the club statue, benches and trees in planters. A scoreboard stands on the west rim (digits in screenAmber, used nowhere else). Four tubular floodlight masts, one per corner, each with ONE bank of fifteen lamps in the floodlight swatch (used nowhere else) tilted at the pitch.',
    ground: false,
    peekViews: [['hero', 38, 30], ['front', 0, 14], ['back-left', 215, 28], ['top', 0, 89]],
    build: stadium,
  },
];
