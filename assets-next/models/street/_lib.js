// Shared parts for the street furniture, at true scale (1 unit = 8 m).

const RAD = Math.PI / 180;

/**
 * A signal visor of outer radius r round a lens that faces −y, centred on the origin of the current frame:
 * a cowl over the top 230°, long over the lens and cut back down the sides. Its inside is a second skin
 * far enough in not to flicker through the outside, joined to it by a lip round the front edge.
 */
export function hood(m, r, len, { c = 'metalBlack', segs = 6 } = {}) {
  const ring = [];
  for (let i = 0; i <= segs; i++) {
    const a = (-25 + (230 * i) / segs) * RAD;
    ring.push({ x: Math.cos(a), z: Math.sin(a), l: len * (0.55 + 0.45 * Math.max(0, Math.sin(a))) });
  }
  // Facets of the two skins lie 0.004 apart or more.
  const ri = r - 0.0043;
  for (let i = 0; i < segs; i++) {
    const a = ring[i], b = ring[i + 1];
    const na = [a.x, 0, a.z], nb = [b.x, 0, b.z];
    m.poly([[b.x * r, -b.l, b.z * r], [a.x * r, -a.l, a.z * r], [a.x * r, 0, a.z * r], [b.x * r, 0, b.z * r]], { c, n: [nb, na, na, nb], g: [0.5, 1] });
    const ia = [-a.x, 0, -a.z], ib = [-b.x, 0, -b.z];
    m.poly([[a.x * ri, -a.l, a.z * ri], [b.x * ri, -b.l, b.z * ri], [b.x * ri, 0, b.z * ri], [a.x * ri, 0, a.z * ri]], { c, n: [ia, ib, ib, ia], g: 0.2 });
    m.poly([[a.x * r, -a.l, a.z * r], [b.x * r, -b.l, b.z * r], [b.x * ri, -b.l, b.z * ri], [a.x * ri, -a.l, a.z * ri]], { c, g: 0.6 });
  }
}

/**
 * A three-aspect signal head, 0.138 tall (1.1 m): the back of the housing on y = 0, its bottom on z = 0,
 * lenses facing −y, red over amber over green. board: the border swatch of a backing board, or null.
 */
export function signalHead(m, { board = 'paintWhite' } = {}) {
  const W = 0.046, D = 0.03, H = 0.138;
  m.box(W, D, H, { c: 'metalBlack', at: [0, -D / 2, 0], g: [0.3, 1] });
  if (board) {
    const BW = 0.08, BH = 0.172, E = 0.006, ch = 0.008, z0 = -(BH - H) / 2, y = -0.008;
    const outline = [[-BW / 2 + ch, 0], [BW / 2 - ch, 0], [BW / 2, ch], [BW / 2, BH - ch], [BW / 2 - ch, BH], [-BW / 2 + ch, BH], [-BW / 2, BH - ch], [-BW / 2, ch]];
    m.sweep(outline, 0.004, { c: 'metalBlack', at: [0, y, z0], g: [0.35, 0.9] });
    const f = y - 0.002 - 0.004;
    m.panel(BW - 2 * ch, E, { c: board, at: [0, f, z0 + 0.003] });
    m.panel(BW - 2 * ch, E, { c: board, at: [0, f, z0 + BH - E - 0.003] });
    for (const s of [-1, 1]) m.panel(E, BH - 2 * ch, { c: board, at: [s * (BW / 2 - E / 2 - 0.003), f, z0 + ch] });
  }
  ['trafficGreen', 'trafficAmber', 'trafficRed'].forEach((c, i) => {
    const z = H / 6 + (i * H) / 3;
    m.group({ at: [0, -D, z] }, () => {
      m.lathe([[0.0145, 0], [0, 0.0035]], { c, sides: 10, smooth: 'all', rx: 90, capBottom: false });
      hood(m, 0.0188, 0.028);
    });
  });
  return H;
}

/** A pedestrian push-button unit on the −y side of a pole of radius r: a yellow box, a dark panel, a steel button. */
export function pushButton(m, r, z) {
  m.box(0.02, 0.012, 0.036, { c: 'signYellow', at: [0, -r - 0.004, z] });
  m.panel(0.013, 0.011, { c: 'black', at: [0, -r - 0.014, z + 0.02] });
  m.lathe([[0.0045, 0], [0, 0.003]], { c: 'chrome', sides: 6, smooth: 'all', at: [0, -r - 0.01, z + 0.009], rx: 90, capBottom: false });
}

/** A tuft of grass: n fine blades leaning out from the centre. */
export function tuft(m, { at = [0, 0, 0], n = 6, h = 0.03, r = 0.006, seed = 1, c = 'grassBlade' } = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360 + seed * 47 + ((i * 37) % 23);
    const lean = 6 + ((seed * 13 + i * 29) % 30);
    const hh = h * (0.55 + (((seed * 5 + i * 7) % 10) / 10) * 0.6);
    m.group({ at: [at[0] + Math.cos(a * RAD) * r, at[1] + Math.sin(a * RAD) * r, at[2]], rz: a }, () => {
      m.cone(0.0019, hh, { c, sides: 3, ry: lean, capBottom: false });
    });
  }
}
