import { Mesh } from 'kit/mesh.js';
import { door, win, awning, pixelText } from 'kit/arch.js';

// The bowl: an octagonal ring (a rectangle with cut corners) round the arena floor, centred on (0, CY).
const CY = 0.1, IX = 2.235, IY = 1.515, CUT = 0.2;
const Z0 = 0.06; // arena floor
const LOW = { rows: 5, run: 0.075, rise: 0.05, z: 0.2 };
const WALK = 0.1, UPPER_Z = 0.62;
const UP = { rows: 6, run: 0.07, rise: 0.115 };
const RIM = 1.36, RIM_W = 0.07;
const DEPTH = LOW.rows * LOW.run + WALK + UP.rows * UP.run + RIM_W;
const T22 = Math.tan(Math.PI / 8);

// Pitch.
const PL = 1.9, PW = 1.2, LINE = 0.028, STRIPE = PL / 5, RX = 1.99, RY = 1.29;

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
  to(0, LOW.z, 'hoarding');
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
  for (const [z1, kind] of [[1.25, 'band'], [0.8, 'wallHi'], [0.66, 'glass'], [0.16, 'wallLo'], [0.02, 'base']]) to(d, z1, kind);
  return segs;
}

// Seat blocks and aisles along a straight; the cut corners are one white block each.
function blocks(L, n) {
  if (!n) return [{ s0: -Infinity, s1: Infinity, type: 'corner', idx: 0 }];
  const aw = 0.09, e = 0.045, bw = (L - 2 * e - (n - 1) * aw) / n;
  const out = [{ s0: -Infinity, s1: -L / 2 + e, type: 'aisle', idx: 0 }];
  let s = -L / 2 + e;
  for (let i = 0; i < n; i++) {
    out.push({ s0: s, s1: s + bw, type: 'seat', idx: i });
    s += bw;
    out.push({ s0: s, s1: i < n - 1 ? s + aw : Infinity, type: 'aisle', idx: i + 1 });
    s += aw;
  }
  return out;
}

const ADS = ['signBlue', 'trimWhite', 'signYellow', 'seatRed', 'trimWhite', 'signGreen', 'signBlue'];
function paint(kind, row, type, idx) {
  const seat = type === 'seat', aisle = type === 'aisle';
  // A white band of seats runs through the upper tier (red through the white corner blocks).
  const banded = row === 13;
  const cSeat = seat === banded ? 'seatWhite' : 'seatRed';
  switch (kind) {
    case 'hoarding': return aisle ? ['concrete', 0.5] : seat ? [ADS[idx % ADS.length], [0.2, 1]] : ['seatRed', [0.2, 1]];
    case 'tread': return aisle ? ['concrete', 0.95] : [cSeat, 0.95];
    case 'riser': return aisle ? ['concrete', 0.35] : [cSeat, 0.2];
    case 'walk': return ['concrete', 0.8];
    case 'fascia': return aisle ? ['trimDark', 0.2] : ['wallWhite', [0.3, 1]];
    case 'rimIn': return ['concrete', [0.3, 0.9]];
    case 'rimTop': return ['plaster', 1];
    case 'band': return ['seatRed', [0.2, 1]];
    case 'wallHi': return ['concrete', [0.5, 1]];
    case 'glass': return ['glassDark', [0, 1]];
    case 'wallLo': return ['concrete', [0, 0.6]];
    default: return ['concreteDark', [0, 1]];
  }
}

function bowl(m) {
  const segs = profile();
  EDGES.forEach((e, i) => {
    const list = blocks(e.L, i % 2 ? 0 : e.L > 3 ? 5 : 3);
    const P = (s, d, z) => {
      const lim = e.L / 2 + d * T22, c = Math.max(-lim, Math.min(lim, s));
      return [e.mid[0] + e.t[0] * c + e.n[0] * d, e.mid[1] + e.t[1] * c + e.n[1] * d, z];
    };
    for (const sg of segs) {
      // Outside, the wall is one face per band; inside, one per block.
      const inside = sg.a[0] < DEPTH - 1e-6 || sg.b[0] < DEPTH - 1e-6;
      for (const b of inside ? list : [{ s0: -Infinity, s1: Infinity, type: 'wall', idx: 0 }]) {
        const [c, g] = paint(sg.kind, sg.row, b.type, b.idx);
        m.poly([P(b.s0, sg.a[0], sg.a[1]), P(b.s0, sg.b[0], sg.b[1]), P(b.s1, sg.b[0], sg.b[1]), P(b.s1, sg.a[0], sg.a[1])], { c, g });
      }
    }
    // Ribs on the outer wall.
    const n = Math.max(2, Math.round((e.L + 2 * DEPTH * T22) / 0.47));
    const span = e.L + 2 * DEPTH * T22 - 0.16;
    for (let k = 0; k < n; k++) {
      const s = -span / 2 + (span * k) / (n - 1);
      if (i === 0 && Math.abs(s) < 1.2) continue;
      onEdge(m, e, s, () => m.box(0.08, 0.1, 1.23, { c: 'plaster', at: [0, 0, 0.02], open: 'b' }));
    }
  });
}

// The arena floor: mown stripes with the markings cut in, on one level with the track round them.
function floor(m) {
  const PB = 0.62, BW = 0.76, SB = 0.21, SW6 = 0.35, HC = STRIPE;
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
    R(s * (PL - 0.44), s * (PL - 0.4), -0.02, 0.02);
  }
  const uniq = (list) => [...new Set(list.map((v) => Math.round(v * 1e5) / 1e5))].sort((a, b) => a - b);
  const xs = uniq([-RX, RX, -HC, HC, ...Array.from({ length: 11 }, (_, k) => (k - 5) * STRIPE), ...rects.flatMap((r) => [r[0], r[1]])]);
  const ys = uniq([-RY, RY, -HC, HC, ...rects.flatMap((r) => [r[2], r[3]])]);
  const stripe = (x) => (Math.max(-5, Math.min(4, Math.floor(x / STRIPE))) & 1 ? 'pitchB' : 'pitchA');
  const colour = (x, y) => {
    if (Math.abs(x) < HC && Math.abs(y) < HC) return null;
    for (const r of rects) if (x > r[0] && x < r[1] && y > r[2] && y < r[3]) return 'paintWhite';
    return stripe(x);
  };
  let open = new Map();
  const flush = (q) => m.poly([[q.x0, q.y0, Z0], [q.x1, q.y0, Z0], [q.x1, q.y1, Z0], [q.x0, q.y1, Z0]], { c: q.c, g: 0.5 });
  for (let j = 0; j < ys.length - 1; j++) {
    const row = new Map();
    let i = 0;
    while (i < xs.length - 1) {
      const c = colour((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2);
      let k = i + 1;
      while (k < xs.length - 1 && colour((xs[k] + xs[k + 1]) / 2, (ys[j] + ys[j + 1]) / 2) === c && (c === 'paintWhite' || c === null || stripe((xs[k] + xs[k + 1]) / 2) === c)) k++;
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

  // Centre circle and spot, inside the two middle stripes.
  const R0 = 0.35, ro = R0 + LINE / 2, ri = R0 - LINE / 2, rs = 0.036, N = 8, h = LINE / 2;
  const half = (r, n) => {
    const a = Math.acos(h / r);
    return Array.from({ length: n + 1 }, (_, k) => [r * Math.cos(-a + (2 * a * k) / n), r * Math.sin(-a + (2 * a * k) / n)]);
  };
  const flat = (pts, c) => m.extrude(pts, Z0, { c, walls: false, capBottom: false, g: 0.5 });
  const side = (c) => {
    const o = half(ro, N), i = half(ri, N), sp = half(rs, 3);
    for (let k = 0; k < N; k++) m.poly([i[k], o[k], o[k + 1], i[k + 1]].map(([x, y]) => [x, y, Z0]), { c: 'paintWhite', g: 0.5 });
    flat([...i, ...sp.slice().reverse()], c);
    flat([[h, -HC], [HC, -HC], [HC, HC], [h, HC], ...o.slice().reverse()], c);
  };
  side(stripe(0.1));
  m.group({ s: [-1, 1, 1] }, () => side(stripe(-0.1)));
  const spR = half(rs, 3), spL = spR.map(([x, y]) => [-x, y]).reverse();
  flat([[-h, -HC], [h, -HC], ...spR, [h, HC], [-h, HC], ...spL], 'paintWhite');

  // Running track: bands between the grass rectangle and the arena's edge, with two lane lines.
  const rect8 = [[-RX, -RY], [RX, -RY], [RX, -RY], [RX, RY], [RX, RY], [-RX, RY], [-RX, RY], [-RX, -RY]];
  const at = (i, t) => {
    const a = rect8[i % 8], b = EDGES[i % 8].a;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Z0];
  };
  const bands = [[0, 0.3, 'trackRed'], [0.3, 0.38, 'paintWhite'], [0.38, 0.62, 'trackRed'], [0.62, 0.7, 'paintWhite'], [0.7, 1, 'trackRed']];
  for (const [t0, t1, c] of bands) for (let i = 0; i < 8; i++) m.poly([at(i, t0), at(i + 1, t0), at(i + 1, t1), at(i, t1)].reverse(), { c, g: 0.5 });
}

function goal(m) {
  // At the origin, mouth towards −x, on the goal line.
  const w = 0.3, h = 0.13, d = 0.1, r = 0.009, c = 'metalWhite';
  for (const s of [-1, 1]) {
    m.rod([0, s * w / 2, Z0], [0, s * w / 2, Z0 + h], r, { c, sides: 5 });
    m.rod([0, s * w / 2, Z0 + h], [d, s * w / 2, Z0 + 0.01], r * 0.8, { c, sides: 4 });
  }
  m.rod([0, -w / 2 - r, Z0 + h], [0, w / 2 + r, Z0 + h], r, { c, sides: 5 });
  m.rod([d, -w / 2, Z0 + 0.012], [d, w / 2, Z0 + 0.012], r * 0.8, { c, sides: 4 });
  // The net, as two slatted panels.
  for (let k = 1; k < 4; k++) m.rod([(d * k) / 4, -w / 2, Z0 + h - ((h - 0.012) * k) / 4], [(d * k) / 4, w / 2, Z0 + h - ((h - 0.012) * k) / 4], 0.004, { c: 'greyLight', sides: 3 });
}

function dugout(m) {
  // Opens towards −y.
  m.box(0.42, 0.02, 0.13, { c: 'metalWhite', at: [0, 0.05, Z0] });
  for (const s of [-1, 1]) m.box(0.02, 0.11, 0.13, { c: 'glassTint', at: [s * 0.2, 0, Z0] });
  m.sweep([[-0.07, 0.115], [0.065, 0.135], [0.065, 0.155], [-0.07, 0.135], [-0.085, 0.12]], 0.46, { c: 'seatRed', at: [0, 0, Z0], rz: 90 });
  m.box(0.36, 0.045, 0.04, { c: 'seatBlue', at: [0, 0.015, Z0] });
}

function mainStand(m) {
  // In the back edge's frame: y = 0 is the outer wall, the pitch lies towards +y.
  const RW = 4.84, Y0 = -0.09, Y1 = DEPTH + 0.14, ZB = 1.84, ZF = 2.1, TH = 0.045;
  const zt = (y) => ZB + ((ZF - ZB) * (y - Y0)) / (Y1 - Y0) + TH;
  m.box(RW, RIM_W, ZB - RIM + 0.02, { c: 'concrete', at: [0, RIM_W / 2, RIM], open: 'b' });
  m.box(RW + 0.012, 0.012, 0.1, { c: 'seatRed', at: [0, -0.006, ZB - 0.13] });
  // Hospitality boxes look over the pitch; a strip window faces the street.
  m.box(RW - 0.4, 0.014, 0.2, { c: 'glassShop', at: [0, RIM_W + 0.007, RIM + 0.08] });
  m.box(RW - 0.4, 0.012, 0.13, { c: 'glassDark', at: [0, -0.006, RIM + 0.12] });
  m.sweep([[Y0, ZB], [Y1, ZF], [Y1, ZF + TH], [Y0, ZB + TH]], RW, { c: 'roofWhite', rz: 90, g: [0.3, 1] });
  m.sweep([[Y1, ZF - 0.035], [Y1 + 0.035, ZF - 0.035], [Y1 + 0.035, ZF + TH + 0.02], [Y1, ZF + TH + 0.02]], RW + 0.03, { c: 'seatRed', rz: 90 });
  const n = 11;
  for (let k = 0; k < n; k++) {
    const x = (-(n - 1) / 2 + k) * ((RW - 0.1) / (n - 1));
    m.sweep([[Y0, zt(Y0) - 0.004], [Y1, zt(Y1) - 0.004], [Y1, zt(Y1) + 0.025], [0.1, zt(0.1) + 0.14], [Y0, zt(Y0) + 0.14]], 0.05, { c: 'metalLight', at: [x, 0, 0], rz: 90 });
    m.box(0.06, RIM_W + 0.05, ZB - RIM + 0.02, { c: 'plaster', at: [x, RIM_W / 2, RIM] });
  }
  // A camera gantry hangs under the roof.
  m.box(0.5, 0.12, 0.1, { c: 'metalDark', at: [0, 0.58, 1.72] });
  for (const s of [-1, 1]) m.rod([s * 0.22, 0.58, 1.8], [s * 0.22, 0.58, zt(0.58) - TH + 0.004], 0.01, { c: 'metalDark', sides: 4 });
}

function scoreboard(m) {
  // On the rim, in an edge frame; the screen faces the pitch (+y).
  for (const s of [-1, 1]) m.box(0.06, 0.06, 0.16, { c: 'metalDark', at: [s * 0.32, RIM_W / 2, RIM] });
  m.box(1.0, 0.1, 0.46, { c: 'metalDark', at: [0, RIM_W / 2, RIM + 0.14], bevel: 0.012 });
  m.group({ at: [0, RIM_W / 2 + 0.05, RIM + 0.14], rz: 180 }, () => {
    m.box(0.92, 0.008, 0.38, { c: 'black', at: [0, -0.004, 0.04] });
    pixelText(m, '2-1', { px: 0.036, depth: 0.006, c: 'screenAmber', at: [0, -0.008, 0.075] });
    m.box(0.09, 0.006, 0.09, { c: 'seatRed', at: [-0.37, -0.011, 0.26] });
    m.box(0.09, 0.006, 0.09, { c: 'seatBlue', at: [0.37, -0.011, 0.26] });
  });
  for (const s of [-1, 1]) m.bar([s * 0.3, 0, RIM + 0.02], [s * 0.3, -0.02, RIM + 0.4], 0.03, { c: 'metalDark' });
}

function gate(m) {
  // In the front edge's frame: y = 0 is the bowl's outer wall, −y the street.
  const GW = 1.7, GD = 0.2, GH = 0.8, Z = 0.02;
  m.box(GW, GD + 0.04, GH, { c: 'plaster', at: [0, -GD / 2 + 0.02, Z], open: 'b' });
  m.box(GW + 0.02, GD + 0.06, 0.05, { c: 'seatRed', at: [0, -GD / 2 + 0.02, Z + GH - 0.01] });
  m.box(1.44, 0.08, 0.3, { c: 'seatRed', at: [0, -GD / 2, Z + GH + 0.04], bevel: 0.012 });
  pixelText(m, 'STADIUM', { px: 0.03, depth: 0.014, c: 'trimWhite', at: [0, -GD / 2 - 0.04, Z + GH + 0.085] });
  for (const s of [-1, 1]) {
    m.group({ at: [s * 0.98, -0.11, Z] }, () => {
      m.box(0.26, 0.28, 1.26, { c: 'plaster', open: 'b' });
      m.box(0.3, 0.32, 0.05, { c: 'seatRed', at: [0, 0, 1.26] });
      m.box(0.2, 0.22, 0.05, { c: 'plaster', at: [0, 0, 1.31] });
      m.side('s', 0.26, 0.28, () => {
        m.panel(0.06, 0.52, { c: 'glassDark', at: [0, -0.004, 0.62] });
        win(m, 0, 0.2, 0.16, 0.15, { frame: 'metalDark', glass: 'glassDark', mull: [0, 0], sill: 'metalLight' });
        awning(m, 0, 0.47, 0.22, { out: 0.08, drop: 0.04, stripes: 4, c: ['awnRed', 'awnWhite'], valance: 0.02 });
      });
    });
  }
  m.group({ at: [0, -GD, Z] }, () => {
    for (const s of [-1, 1]) door(m, s * 0.125, 0.03, 0.23, 0.4, { c: 'doorRed', frame: 'metalLight', light: null, panels: 2, step: null, knob: 'metalLight' });
    for (const x of [-0.66, -0.43, 0.43, 0.66]) {
      m.panel(0.17, 0.36, { c: 'black', at: [x, -0.004, 0.03] });
      m.frame(0.21, 0.4, 0.02, 0.014, { c: 'metalLight', at: [x, 0, 0.01] });
      m.box(0.02, 0.02, 0.17, { c: 'metalMid', at: [x, -0.04, 0.03] });
      for (const a of [-40, 40]) m.rod([x, -0.04, 0.17], [x + 0.07 * Math.sin((a * Math.PI) / 180), -0.04 - 0.07 * Math.cos((a * Math.PI) / 180), 0.15], 0.006, { c: 'chrome', sides: 4 });
      m.box(0.13, 0.012, 0.04, { c: x * x > 0.3 ? 'signBlue' : 'signYellow', at: [x, -0.006, 0.45] });
    }
    m.box(GW + 0.04, 0.15, 0.03, { c: 'trimWhite', at: [0, -0.06, 0.55] });
    m.box(GW + 0.06, 0.02, 0.05, { c: 'seatRed', at: [0, -0.145, 0.54] });
    m.box(GW + 0.3, 0.14, 0.03, { c: 'stone', at: [0, -0.07, 0], bevel: 0.008, open: 'b' });
  });
}

function exitDoors(m) {
  m.group({ at: [0, 0, 0.02] }, () => {
    for (const s of [-1, 1]) door(m, s * 0.105, 0.03, 0.19, 0.36, { c: 'doorRed', frame: 'metalLight', light: null, panels: 2, step: null, knob: 'metalLight' });
    m.box(0.56, 0.12, 0.03, { c: 'stone', at: [0, -0.06, 0], bevel: 0.008, open: 'b' });
    m.box(0.56, 0.13, 0.025, { c: 'trimWhite', at: [0, -0.065, 0.46] });
    m.box(0.58, 0.02, 0.045, { c: 'seatRed', at: [0, -0.14, 0.45] });
    m.box(0.14, 0.012, 0.045, { c: 'signGreen', at: [0, -0.006, 0.53] });
  });
}

function turret(m) {
  // A stair tower on a cut corner, in that edge's frame.
  m.box(0.5, 0.2, 1.5, { c: 'plaster', at: [0, -0.06, 0.02], open: 'b' });
  m.box(0.54, 0.24, 0.05, { c: 'seatRed', at: [0, -0.06, 1.52] });
  m.box(0.42, 0.14, 0.04, { c: 'plaster', at: [0, -0.06, 1.57] });
  for (let k = 0; k < 3; k++) m.box(0.1, 0.012, 0.2, { c: 'glassDark', at: [-0.13 + k * 0.13, -0.166, 0.5 + k * 0.28] });
  door(m, 0.1, 0.05, 0.14, 0.26, { c: 'doorRed', frame: 'metalLight', light: null, panels: 1, step: null, knob: 'metalLight' });
}

function statue(m) {
  // The club's hero, mid-kick, on a plinth.
  m.box(0.2, 0.2, 0.05, { c: 'stone', bevel: 0.012, open: 'b' });
  m.box(0.15, 0.15, 0.14, { c: 'stone', at: [0, 0, 0.05], bevel: 0.01 });
  m.panel(0.09, 0.05, { c: 'brass', at: [0, -0.0755, 0.1] });
  const c = 'brass', z = 0.19;
  m.bar([-0.02, 0, z], [-0.016, 0, z + 0.085], 0.024, { c });
  m.bar([0.02, 0, z + 0.085], [0.05, -0.05, z + 0.035], 0.022, { c });
  m.box(0.07, 0.04, 0.085, { c, at: [0, 0, z + 0.08], bevel: 0.008 });
  m.sphere(0.022, { c, seg: 6, rings: 4, at: [0, 0, z + 0.19] });
  m.bar([-0.035, 0, z + 0.155], [-0.075, 0.02, z + 0.2], 0.016, { c });
  m.bar([0.035, 0, z + 0.155], [0.07, 0.03, z + 0.11], 0.016, { c });
  m.sphere(0.017, { c, seg: 6, rings: 4, at: [0.062, -0.07, z + 0.025] });
}

function kiosk(m) {
  // A snack stand, counter towards −y.
  m.box(0.4, 0.24, 0.3, { c: 'wallCream', bevel: 0.008, open: 'b' });
  m.box(0.44, 0.28, 0.03, { c: 'seatRed', at: [0, 0, 0.3] });
  m.side('s', 0.4, 0.24, () => {
    m.panel(0.3, 0.11, { c: 'trimDark', at: [0, -0.004, 0.14] });
    m.box(0.34, 0.05, 0.016, { c: 'woodLight', at: [0, -0.02, 0.125] });
    awning(m, 0, 0.3, 0.4, { out: 0.11, drop: 0.045, stripes: 5, c: ['awnRed', 'awnWhite'], valance: 0.02 });
    m.box(0.03, 0.03, 0.05, { c: 'tomato', at: [-0.1, -0.03, 0.141] });
    m.box(0.03, 0.03, 0.05, { c: 'cheese', at: [-0.05, -0.03, 0.141] });
  });
  m.cyl(0.07, 0.035, { c: 'bunDough', sides: 8, at: [0, 0, 0.33], bevel: 0.012 });
  m.cyl(0.074, 0.012, { c: 'patty', sides: 8, at: [0, 0, 0.365] });
  m.cyl(0.07, 0.04, { c: 'bunDough', sides: 8, at: [0, 0, 0.377], bevel: 0.025 });
}

function planterTree(m, seed) {
  m.box(0.2, 0.2, 0.08, { c: 'stone', bevel: 0.012, open: 'b' });
  m.box(0.16, 0.16, 0.006, { c: 'soil', at: [0, 0, 0.078] });
  m.cyl(0.018, 0.16, { c: 'trunk', sides: 5, at: [0, 0, 0.08] });
  m.blob(0.115, { c: seed % 2 ? 'leaf' : 'leafDark', seed, at: [0, 0, 0.3], s: [1, 1, 0.95] });
}

function bench(m) {
  for (const x of [-0.09, 0.09]) m.box(0.02, 0.07, 0.05, { c: 'metalDark', at: [x, 0, 0] });
  m.box(0.24, 0.08, 0.016, { c: 'woodMid', at: [0, 0, 0.05] });
  m.box(0.24, 0.016, 0.06, { c: 'woodMid', at: [0, 0.04, 0.066], rx: 12 });
}

function mower(m) {
  m.box(0.1, 0.065, 0.035, { c: 'playRed', at: [0, 0, 0.018], bevel: 0.008 });
  m.box(0.04, 0.05, 0.03, { c: 'trimDark', at: [-0.025, 0, 0.05] });
  m.rod([0.02, 0, 0.05], [0.03, 0, 0.085], 0.005, { c: 'metalDark', sides: 4 });
  m.box(0.07, 0.085, 0.014, { c: 'metalMid', at: [0.07, 0, 0.006] });
  for (const x of [-0.035, 0.035]) for (const y of [-1, 1]) m.cyl(x < 0 ? 0.02 : 0.014, 0.014, { c: 'tyre', sides: 6, at: [x, y * 0.04, x < 0 ? 0.02 : 0.014], rx: 90 * y });
}

function mast(m, x, y) {
  const dx = -x, dy = CY - y, rz = (Math.atan2(dx, -dy) * 180) / Math.PI;
  m.group({ at: [x, y, 0.02] }, () => {
    m.box(0.24, 0.24, 0.1, { c: 'concrete', bevel: 0.02, open: 'b' });
    m.box(0.12, 0.08, 0.16, { c: 'metalGreen', at: [-Math.sign(x) * 0.02, -Math.sign(y) * 0.2, 0], bevel: 0.008, open: 'b' });
    m.cyl(0.055, 2.44, { c: 'metalMid', r2: 0.03, sides: 8, at: [0, 0, 0.08] });
    m.cyl(0.07, 0.04, { c: 'metalDark', sides: 8, at: [0, 0, 0.1] });
    m.cyl(0.11, 0.02, { c: 'metalDark', sides: 8, at: [0, 0, 2.3] });
    m.group({ at: [0, 0, 2.62], rz }, () => {
      m.bar([0, 0, -0.2], [0, -0.06, 0], 0.035, { c: 'metalDark' });
      // ONE bank of lamps, tilted at the pitch.
      m.group({ at: [0, -0.07, 0], rx: 28 }, () => {
        m.box(0.52, 0.05, 0.36, { c: 'metalDark', at: [0, 0.025, -0.18] });
        m.box(0.56, 0.12, 0.016, { c: 'metalDark', at: [0, -0.02, 0.18] });
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) m.box(0.1, 0.016, 0.085, { c: 'floodlight', at: [(i - 1.5) * 0.124, -0.008, -0.155 + j * 0.112] });
      });
    });
  });
}

function flag(m, c, h = 0.36) {
  m.rod([0, 0, 0], [0, 0, h], 0.008, { c: 'metalLight', sides: 4 });
  m.box(0.09, 0.008, 0.1, { c, at: [0.045, 0, h - 0.11], rz: 14 });
  m.box(0.08, 0.008, 0.1, { c, at: [0.125, 0.018, h - 0.115], rz: -10, g: [0, 0.7] });
}

function stadium() {
  const m = new Mesh();
  // The slab fills the lot; its top is the ground level.
  const HX = 3.5, HY = 2.75, K = 0.07;
  m.box(2 * HX, 2 * HY, 0.02, { c: 'kerb', open: 't' });
  const top = (x0, x1, y0, y1, c) => m.poly([[x0, y0, 0.02], [x1, y0, 0.02], [x1, y1, 0.02], [x0, y1, 0.02]], { c, g: 0.5 });
  top(-HX, HX, -HY, -HY + K, 'kerb');
  top(-HX, HX, HY - K, HY, 'kerb');
  top(-HX, -HX + K, -HY + K, HY - K, 'kerb');
  top(HX - K, HX, -HY + K, HY - K, 'kerb');
  top(-HX + K, HX - K, -HY + K, HY - K, 'pavement');

  m.group({ at: [0, CY, 0] }, () => {
    bowl(m);
    floor(m);
    for (const s of [-1, 1]) {
      m.group({ at: [s * PL, 0, 0], s: [s, 1, 1] }, () => goal(m));
      m.group({ at: [s * 0.5, IY - 0.075, 0] }, () => dugout(m));
      for (const t of [-1, 1]) {
        m.rod([s * PL, t * PW, Z0], [s * PL, t * PW, Z0 + 0.09], 0.005, { c: 'metalWhite', sides: 4 });
        m.box(0.035, 0.006, 0.026, { c: 'flowerYellow', at: [s * (PL - 0.018), t * PW, Z0 + 0.064] });
      }
    }
    m.sphere(0.02, { c: 'white', seg: 6, rings: 4, at: [0.05, -0.03, Z0 + 0.02] });
    // Players' tunnel through the lower tier of the main stand.
    m.group({ at: [0, IY, 0] }, () => {
      m.box(0.3, 0.4, 0.42, { c: 'wallWhite', at: [0, 0.19, Z0] });
      m.box(0.2, 0.01, 0.19, { c: 'black', at: [0, -0.012, Z0] });
      m.box(0.34, 0.1, 0.03, { c: 'seatRed', at: [0, -0.03, Z0 + 0.21] });
    });
    onEdge(m, BACK, 0, () => mainStand(m));
    onEdge(m, WEST, 0, () => scoreboard(m));
    onEdge(m, FRONT, 0, () => gate(m));
    onEdge(m, EAST, 0, () => exitDoors(m));
    onEdge(m, WEST, 0, () => exitDoors(m));
    onEdge(m, BACK, 0, () => exitDoors(m));
    for (const i of [1, 3, 5, 7]) onEdge(m, EDGES[i], 0, () => turret(m));
    m.group({ at: [-1.6, -1.42, Z0], rz: 20 }, () => mower(m));
    const colours = ['seatRed', 'flowerYellow', 'seatWhite', 'flowerYellow', 'seatRed'];
    colours.forEach((c, k) => onEdge(m, FRONT, (k - 2) * 1.02, () => m.group({ at: [0, RIM_W / 2, RIM] }, () => flag(m, c)), DEPTH));
    for (const s of [-1, 1]) onEdge(m, EAST, s * 0.9, () => m.group({ at: [0, RIM_W / 2, RIM] }, () => flag(m, s > 0 ? 'seatRed' : 'seatWhite')), DEPTH);
  });

  for (const sx of [-1, 1]) for (const sy of [-1, 1]) mast(m, sx * 3.2, sy * 2.45);

  // Forecourt: a snack stand, the club statue, benches and trees in planters.
  const G = 0.02, FY = -2.58;
  m.group({ at: [-1.72, FY + 0.08, G] }, () => kiosk(m));
  m.group({ at: [1.72, FY, G] }, () => statue(m));
  [-2.3, -1.28, 1.3, 2.25].forEach((x, i) => m.group({ at: [x, FY, G] }, () => planterTree(m, i + 3)));
  for (const x of [-2.02, 2.0]) m.group({ at: [x, FY + 0.06, G], rz: 180 }, () => bench(m));
  for (const s of [-1, 1]) {
    for (const y of [-0.95, 1.15]) m.group({ at: [s * 3.36, y, G] }, () => planterTree(m, y > 0 ? 6 : 9));
    m.group({ at: [s * 3.4, 0.1 + s * 0.6, G], rz: s * 90 + 180 }, () => bench(m));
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
      'Football ground on a paved slab that fills its lot (top at 0.02): an eight-sided bowl of two tiers, red seat blocks with a white stripe, white corner blocks, aisles and vomitories, round a striped pitch with cut-in markings, two goals, corner flags, dugouts, a players\' tunnel and a lane-marked running track behind advertising boards. A main stand at the back under a deep ribbed cantilever roof with hospitality boxes and a camera gantry; a gate at the front with red doors, four turnstiles, ticket windows and a STADIUM sign; stair towers on the corners, exit doors on the other sides, a scoreboard on the west rim (digits in screenAmber), flags on the rim, a snack stand, a statue, benches and planters outside. Four floodlight masts, one in each corner, each with one bank of twelve lamps in the floodlight swatch tilted at the pitch; floodlight and screenAmber are used nowhere else.',
    ground: false,
    peekViews: [['hero', 38, 30], ['front', 0, 14], ['back-left', 215, 28], ['top', 0, 89]],
    build: stadium,
  },
];
