// What stands on the car parks, at true scale (1 unit = 8 m): signs, pay stations, wheel stops, hedges, planters, trolleys.
import { rng, V } from 'kit/mesh.js';
import { text } from 'kit/real.js';
import { leafMass } from 'kit/flora.js';
import { finish } from 'models/roads/_lib.js';

const LEAF_LIGHT = '#eef3cf', LEAF_DARK = '#7d9a66';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => hex(a).map((v, i) => v + (hex(b)[i] - v) * t);

/** The blue P on a galvanised post, 0.3 to its top (2.4 m), lettered on both faces. */
export function pSign(m, x, y, rz = 0) {
  m.group({ at: [x, y, 0.02], rz }, () => {
    // The post ends inside the plate's foot: it is thicker than the plate and would show through both faces.
    m.cyl(0.0045, 0.21, { c: 'metalLight', sides: 6, capTop: false, capBottom: false });
    m.box(0.074, 0.006, 0.074, { c: 'signBlue', at: [0, 0, 0.206] });
    for (const turn of [0, 180]) m.group({ rz: turn }, () => text(m, 'P', { h: 0.048, c: 'trimWhite', at: [0.002, -0.003, 0.219] }));
  });
}

/** A pay-and-display machine, 1.5 m tall: a dark cabinet on a concrete foot with a blue header, a screen, a coin panel and a solar panel on a stalk. */
export function payStation(m, x, y, rz = 0) {
  m.group({ at: [x, y, 0.02], rz }, () => {
    m.box(0.062, 0.052, 0.012, { ...finish('kerb'), open: 'b' });
    m.box(0.05, 0.04, 0.165, { c: 'metalDark', at: [0, 0, 0.012], open: 'b', g: [0.35, 0.8] });
    m.panel(0.044, 0.034, { c: 'signBlue', at: [0, -0.024, 0.138] });
    text(m, 'P', { h: 0.022, c: 'trimWhite', at: [0.001, -0.024, 0.144] });
    m.panel(0.03, 0.02, { c: 'glassDark', at: [0, -0.024, 0.11] });
    m.panel(0.03, 0.016, { c: 'metalLight', at: [0, -0.024, 0.088] });
    m.cyl(0.003, 0.04, { c: 'metalMid', sides: 4, at: [0, 0.008, 0.177], capTop: false, capBottom: false });
    m.box(0.058, 0.04, 0.004, { c: 'glassDark', at: [0, 0.006, 0.214], rx: 28 });
  });
}

/** A precast concrete wheel stop, 1.6 m long and 0.1 m high: a low ridge with sloped ends, along x or along y. */
export function wheelStop(m, x, y, alongY = false) {
  const w = 0.013, l = 0.1, r = 0.091, h = 0.0125, o = finish('kerb');
  m.group({ at: [x, y, 0.01], rz: alongY ? 90 : 0 }, () => {
    m.quad([-l, -w, 0], [l, -w, 0], [r, 0, h], [-r, 0, h], o);
    m.quad([l, w, 0], [-l, w, 0], [-r, 0, h], [r, 0, h], o);
    m.tri([l, -w, 0], [l, w, 0], [r, 0, h], o);
    m.tri([-l, w, 0], [-l, -w, 0], [-r, 0, h], o);
  });
}

/** One cut-out leaf spray centred on p, facing n; shrunk to fit `within` ([x0, y0, x1, y1]) and pushed back inside where it would overhang. */
function spray(m, p, n, size, cell, tint, rand, within) {
  let u = V.cross(n, [rand() - 0.5, rand() - 0.5, rand() - 0.5]);
  if (V.len(u) < 1e-3) u = V.cross(n, [1, 0, 0]);
  u = V.norm(u);
  const v = V.cross(n, u), s = size / 2;
  const card = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p[0] + (u[0] * a + v[0] * b) * s, p[1] + (u[1] * a + v[1] * b) * s, p[2] + (u[2] * a + v[2] * b) * s]);
  if (within) {
    const extent = (k) => Math.max(...card.map((q) => q[k])) - Math.min(...card.map((q) => q[k]));
    const fit = Math.min(1, ...[0, 1].map((k) => (within[k + 2] - within[k]) / extent(k)));
    if (fit < 1) for (const q of card) for (let k = 0; k < 3; k++) q[k] = p[k] + (q[k] - p[k]) * fit;
    for (const k of [0, 1]) {
      const lo = Math.min(...card.map((q) => q[k])), hi = Math.max(...card.map((q) => q[k]));
      const shift = Math.max(0, within[k] - lo) - Math.max(0, hi - within[k + 2]);
      for (const q of card) q[k] += shift;
    }
  }
  const soft = V.norm([n[0], n[1], n[2] + 0.4]);
  m.poly(card, { c: 'leafcard', uv: { fit: cell }, tint, n: [soft, soft, soft, soft], g: 1 });
}

/**
 * A clipped hedge from (x0, y0) to (x1, y1) on its long axis, standing on z: a battered block of foliage with
 * leaf sprays breaking its top and edges, one every `every` along it, none reaching outside `within`.
 */
export function hedge(m, x0, y0, x1, y1, { h = 0.105, z = 0.02, seed = 1, cell = 0, every = 0.09, within = null } = {}) {
  const alongY = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  const w = (alongY ? x1 - x0 : y1 - y0) / 2, len = alongY ? y1 - y0 : x1 - x0;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const rand = rng(seed * 31 + 7);
  m.sweep([[-w, 0], [w, 0], [w * 0.8, h], [-w * 0.8, h]], len, { c: 'leaves', tint: mix(LEAF_DARK, LEAF_LIGHT, 0.3), uv: { scale: 0.45 }, g: [0.2, 1], at: [cx, cy, z], rz: alongY ? 0 : 90 });
  const n = Math.max(3, Math.round(len / every));
  for (let i = 0; i < n; i++) {
    const along = -len / 2 + ((i + 0.3 + 0.4 * rand()) / n) * len;
    const side = i % 3 === 1 ? 0 : i % 3 === 0 ? 1 : -1;
    const across = side * w * 0.72, lean = side * 0.7 + (rand() - 0.5) * 0.4, drift = (rand() - 0.5) * 0.5;
    const p = alongY ? [cx + across, cy + along, 0] : [cx + along, cy + across, 0];
    p[2] = z + h * (side ? 0.86 : 1.0) + 0.004;
    const nrm = V.norm(alongY ? [lean, drift, 0.75] : [drift, lean, 0.75]);
    spray(m, p, nrm, 0.075 + 0.025 * rand(), cell, mix(LEAF_DARK, LEAF_LIGHT, 0.55 + 0.4 * rand()), rand, within);
  }
}

/** A low shrub: one leafy mass sitting on z. cell 0 evergreen, 3 in flower. */
export function shrub(m, x, y, r, { z = 0.02, cell = 0, seed = 1, cards = 7 } = {}) {
  leafMass(m, { at: [x, y, z + r * 0.72], r: [r * 1.1, r * 1.1, r * 0.85], cards, cell, size: r * 1.25, light: LEAF_LIGHT, dark: LEAF_DARK, seed, detail: 0 });
}

/** A raised planter with a concrete wall and a bed of soil; returns the level of the soil. */
export function planter(m, x0, y0, x1, y1, h = 0.045) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  m.box(x1 - x0, y1 - y0, h, { ...finish('edging'), at: [cx, cy, 0.02], open: 'b' });
  m.decal(x1 - x0 - 0.03, y1 - y0 - 0.03, { ...finish('bed'), at: [cx, cy, 0.02 + h + 0.004] });
  return 0.02 + h + 0.004;
}

/** A litter bin, 0.75 m tall: a dark drum under a lighter domed lid. */
export function bin(m, x, y) {
  m.cyl(0.021, 0.082, { c: 'metalDark', sides: 8, at: [x, y, 0.02], capBottom: false, capTop: false, g: [0.3, 0.8] });
  m.lathe([[0.024, 0], [0.024, 0.007], [0.012, 0.014], [0, 0.015]], { c: 'metalMid', sides: 8, at: [x, y, 0.102], capBottom: false });
}

/** A shopping trolley, 1 m long, pointing along +y: a wire basket tapering to the front, with a red handle. */
export function trolley(m) {
  m.sweep([[-0.027, 0.045], [0.027, 0.045], [0.033, 0.1], [-0.033, 0.1]], 0.1, { c: 'metalLight', at: [0, 0.006, 0], g: [0.4, 1] });
  m.box(0.07, 0.008, 0.008, { c: 'signRed', at: [0, -0.052, 0.108] });
}

/** A trolley bay: two hooped rails, a sign bar across the far end and a row of nested trolleys, along +x from (x, y). */
export function trolleyBay(m, x, y, len = 0.3, count = 3) {
  m.group({ at: [x, y, 0.02] }, () => {
    for (const side of [-0.055, 0.055]) {
      m.pipe([[0, side, 0], [0, side, 0.12], [len, side, 0.12], [len, side, 0]], 0.0045, { c: 'metalLight', sides: 4 });
    }
    m.box(0.008, 0.118, 0.03, { c: 'signBlue', at: [len, 0, 0.125] });
    for (let i = 0; i < count; i++) m.group({ at: [0.08 + i * 0.05, 0, 0], rz: -90 }, () => trolley(m));
  });
}
