// Shared parts for the street furniture.

const RAD = Math.PI / 180;

/** A thick arc of radius r in the x-z plane, from angle a0 to a1 (degrees, 0 = +x, 90 = up), as a sweep section. */
export function arcBand(r, th, a0, a1, segs) {
  const outer = [], inner = [];
  for (let i = 0; i <= segs; i++) {
    const a = (a0 + ((a1 - a0) * i) / segs) * RAD;
    outer.push([Math.cos(a) * (r + th), Math.sin(a) * (r + th)]);
    inner.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return [...outer, ...inner.reverse()];
}

/**
 * A three-lens signal head: bottom centre on the origin, lenses facing −y. 0.2 tall.
 * board: a backboard with a pale border behind the housing.
 */
export function signalHead(m, { board = true } = {}) {
  const W = 0.072, D = 0.05, H = 0.2;
  m.box(W, D, H, { c: 'metalBlack', bevel: 0.008, g: [0.25, 1] });
  if (board) {
    const BW = 0.112, BH = 0.232, E = 0.01, y = D / 2 - 0.0035;
    m.box(BW, 0.008, BH, { c: 'trimDark', at: [0, D / 2 + 0.004, -0.016] });
    m.panel(BW, E, { c: 'paintWhite', at: [0, y, -0.016] });
    m.panel(BW, E, { c: 'paintWhite', at: [0, y, -0.016 + BH - E] });
    for (const s of [-1, 1]) m.panel(E, BH - 2 * E, { c: 'paintWhite', at: [(s * (BW - E)) / 2, y, -0.016 + E] });
  }
  const lenses = ['trafficGreen', 'trafficAmber', 'trafficRed'];
  lenses.forEach((c, i) => {
    const z = 0.04 + i * 0.06;
    m.lathe([[0.021, 0], [0, 0.006]], { c, sides: 8, smooth: 'all', at: [0, -D / 2 - 0.001, z], rx: 90 });
    m.sweep(arcBand(0.023, 0.005, -20, 200, 4), 0.034, { c: 'metalBlack', at: [0, -D / 2 - 0.015, z], g: [0.4, 1] });
  });
}

/** A cast pole base with a square plate, standing on the ground of the current frame. Returns the top height. */
export function poleBase(m, { c = 'metalDark', r = 0.016, h = 0.1 } = {}) {
  m.box(0.092, 0.092, 0.036, { c, bevel: 0.007, open: 'b' });
  m.lathe([[r + 0.018, 0.03], [r + 0.013, 0.052], [r + 0.005, h - 0.012], [r, h]], { c, sides: 8, capTop: false, capBottom: false });
  return h;
}

/** A tuft of grass: n tapering blades leaning out from the centre. */
export function tuft(m, { at = [0, 0, 0], n = 5, h = 0.045, r = 0.012, seed = 1, c = 'grassBlade' } = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360 + seed * 47;
    const lean = 12 + ((seed * 13 + i * 29) % 18);
    const hh = h * (0.7 + (((seed * 5 + i * 7) % 10) / 10) * 0.5);
    m.group({ at: [at[0] + Math.cos(a * RAD) * r, at[1] + Math.sin(a * RAD) * r, at[2]], rz: a }, () => {
      m.cone(0.0075, hh, { c, sides: 3, ry: lean });
    });
  }
}
