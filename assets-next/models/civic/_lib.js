// Parts shared by the civic models. Wall parts are drawn in a wall frame (m.side): x along the wall,
// z up, −y out of the wall, +y into it.

/** Dressed stone: sills, copings, string courses, the reveals of openings in rubble walls. */
export const ASHLAR = { c: 'concrete', tint: '#d9cfb9' };

const uniq = (list) => [...new Set(list.map((v) => Math.round(v * 1e5) / 1e5))].sort((a, b) => a - b);

// A pointed arch w wide whose apex is `rise` above its springing (rise >= w / 2): each side is an arc of
// radius R about a centre c beyond the middle, on the springing line.
function arcOf(w, rise) {
  const c = Math.max(0, (rise * rise - (w * w) / 4) / w);
  return { c, R: w / 2 + c, a1: Math.atan2(rise, c) };
}

/** The head of a pointed arch about x = 0 with its springing on z = 0: from the right foot over the apex to the left. */
export function archHead(w, rise, n = 4) {
  const { c, R, a1 } = arcOf(w, rise);
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push([-c + R * Math.cos((a1 * i) / n), R * Math.sin((a1 * i) / n)]);
  for (let i = n - 1; i >= 0; i--) pts.push([c - R * Math.cos((a1 * i) / n), R * Math.sin((a1 * i) / n)]);
  return pts;
}

/** An opening's outline [[x, z], ...], counter-clockwise from its bottom left. p: { x, z, w, h, rise? }. */
export function outlineOf(p, n = 4) {
  const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2;
  if (!p.rise) return [[x0, p.z], [x1, p.z], [x1, p.z + p.h], [x0, p.z + p.h]];
  const zs = p.z + p.h - p.rise;
  return [[x0, p.z], [x1, p.z], ...archHead(p.w, p.rise, n).map(([x, z]) => [p.x + x, zs + z])];
}

/** Half the clear width of an opening at height z. */
export function halfAt(p, z) {
  const zs = p.z + p.h - (p.rise || 0);
  if (z <= zs || !p.rise) return p.w / 2;
  const { c, R } = arcOf(p.w, p.rise);
  return Math.max(0, -c + Math.sqrt(Math.max(0, R * R - (z - zs) ** 2)));
}

/** A flat polygon in the wall plane at depth y, facing out of the wall whichever way its points wind. */
export function flat(m, pts, y, o) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const list = area < 0 ? pts.slice().reverse() : pts;
  m.poly(list.map(([x, z]) => [x, y, z]), o);
}

/** A flat band `width` wide along a polyline [[x, z], ...] in the wall plane at depth y. */
export function strip(m, pts, width, y, o) {
  const nrm = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(-(b[1] - a[1]) / l) * (width / 2), ((b[0] - a[0]) / l) * (width / 2)];
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], na = nrm[i], nb = nrm[i + 1];
    flat(m, [[a[0] - na[0], a[1] - na[1]], [b[0] - nb[0], b[1] - nb[1]], [b[0] + nb[0], b[1] + nb[1]], [a[0] + na[0], a[1] + na[1]]], y, o);
  }
}

/**
 * A wall panel w × h (x from −w/2 to w/2, z from 0 to h) with openings cut through it, each with reveals
 * `depth` deep: openings = [{ x, z, w, h, rise?, depth? }], rise > 0 gives the opening a pointed-arch head.
 * o.gable: the wall rises by that much to a peak at x = 0. o.reveal: { c, tint } of the reveals.
 */
export function wallA(m, w, h, openings, o = {}) {
  const depth = o.depth === undefined ? 0.024 : o.depth;
  const gable = o.gable || 0, n = o.n || 4;
  const top = (x) => h + gable * Math.max(0, 1 - Math.abs(x) / (w / 2));
  const spr = (p) => p.z + p.h - (p.rise || 0);
  const capOf = (p) => (p.rise ? Math.min(h, p.z + p.h + 0.012) : p.z + p.h);
  const xs = uniq([-w / 2, w / 2, ...(gable ? [0] : []), ...openings.flatMap((p) => [p.x - p.w / 2, p.x + p.w / 2])]);
  const zs = uniq([0, h, ...openings.flatMap((p) => [p.z, spr(p), capOf(p)])]);
  const hole = (x, z) => openings.some((p) => x > p.x - p.w / 2 && x < p.x + p.w / 2 && z > p.z && z < capOf(p));
  const face = { c: o.c, tint: o.tint, uv: o.uv, g: o.g, gz: o.gz || [0, h + gable] };
  const P = (x, z) => [x, 0, z];
  for (let j = 0; j < zs.length - 1; j++) {
    const z0 = zs[j], z1 = zs[j + 1], sloped = gable && j === zs.length - 2;
    let start = null;
    for (let i = 0; i <= xs.length - 1; i++) {
      const open = i === xs.length - 1 || hole((xs[i] + xs[i + 1]) / 2, (z0 + z1) / 2);
      if (sloped) {
        if (!open) m.poly([P(xs[i], z0), P(xs[i + 1], z0), P(xs[i + 1], top(xs[i + 1])), P(xs[i], top(xs[i]))], face);
        continue;
      }
      if (!open && start === null) start = xs[i];
      if (open && start !== null) {
        m.quad(P(start, z0), P(xs[i], z0), P(xs[i], z1), P(start, z1), face);
        start = null;
      }
    }
  }
  const rv = { ...face, ...(o.reveal || {}), g: 0.4, gz: undefined };
  for (const p of openings) {
    const out = outlineOf(p, n), d = p.depth === undefined ? depth : p.depth;
    out.forEach((a, i) => {
      if (i === 0 && p.z < 0.001) return;
      const b = out[(i + 1) % out.length];
      m.quad([a[0], d, a[1]], [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], d, b[1]], rv);
    });
    if (!p.rise) continue;
    // The wall between the arch and the rectangle it was cut from: two fans from the upper corners.
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, cap = capOf(p);
    const tz = (x) => (cap >= h - 1e-9 ? top(x) : cap);
    const head = out.slice(2), mid = [p.x, tz(p.x)];
    const left = [...head.slice(n).reverse(), mid], right = [mid, ...head.slice(0, n + 1).reverse()];
    const cl = [x0, tz(x0)], cr = [x1, tz(x1)];
    for (let i = 0; i < left.length - 1; i++) m.tri(P(...cl), P(...left[i]), P(...left[i + 1]), face);
    for (let i = 0; i < right.length - 1; i++) m.tri(P(...cr), P(...right[i]), P(...right[i + 1]), face);
  }
}

/**
 * A traceried window in an arched opening cut by wallA (the same p): dark glazing, stone mullions that
 * branch into intersecting tracery in the head, tinted glass in the eyes and a sloping sill.
 */
export function lancet(m, p, { depth = 0.024, lights = 2, glass = 'glassDark', eye = { c: 'glassTint', tint: '#b9c7e6' }, quarry = null, bar = 0.008, stone = ASHLAR, sill = true, n = 4 } = {}) {
  const out = outlineOf(p, n), gy = depth - 0.004, ty = gy - 0.008;
  const x0 = p.x - p.w / 2, zs = p.z + p.h - p.rise;
  const { c, R } = arcOf(p.w, p.rise);
  flat(m, out, gy, { c: glass });
  if (eye && lights > 1) flat(m, out.slice(2), gy - 0.004, eye);
  const st = { ...stone, g: 0.95 };
  for (let k = 1; k < lights; k++) {
    const xm = x0 + (k * p.w) / lights;
    const my = ty - k * 0.002;
    strip(m, [[xm, p.z], [xm, zs]], bar, my, st);
    // Each mullion throws two branches with the curve of the main arch, up to where they meet it.
    for (const s of [-1, 1]) {
      const cx = xm + s * R, main = p.x - s * c, xe = (main + cx) / 2;
      const a1 = Math.acos(Math.min(1, Math.abs(cx - xe) / R));
      const pts = [];
      for (let i = 0; i <= 3; i++) pts.push([cx - s * R * Math.cos((a1 * i) / 3), zs + R * Math.sin((a1 * i) / 3)]);
      strip(m, pts, bar, my, st);
    }
  }
  if (quarry) {
    // Coloured panels in each light.
    const lw = p.w / lights;
    for (let k = 0; k < lights; k++) {
      const xc = x0 + (k + 0.5) * lw, q = quarry[k % quarry.length];
      flat(m, [[xc - lw * 0.26, p.z + (zs - p.z) * 0.3], [xc + lw * 0.26, p.z + (zs - p.z) * 0.3], [xc + lw * 0.26, p.z + (zs - p.z) * 0.82], [xc - lw * 0.26, p.z + (zs - p.z) * 0.82]], gy - 0.004, q);
    }
  }
  if (sill) m.sweep([[0.004, 0], [depth, 0.012], [depth, -0.004], [0.004, -0.012], [-0.008, -0.012], [-0.008, -0.004]], p.w + 0.012, { ...stone, at: [p.x, 0, p.z], rz: 90 });
}

/** Timber louvres in an arched opening cut by wallA: slats tilted to shed rain, darkness behind them. */
export function louvre(m, p, { depth = 0.024, c = 'woodGrey', tint = '#b9b3a6', pitch = 0.026, n = 4 } = {}) {
  flat(m, outlineOf(p, n), depth - 0.003, { c: 'black' });
  for (let z = p.z + 0.006; z < p.z + p.h - 0.012; z += pitch) {
    const hw = halfAt(p, z + pitch * 0.85) - 0.001;
    if (hw < 0.008) break;
    m.quad([p.x - hw, 0.005, z], [p.x + hw, 0.005, z], [p.x + hw, depth - 0.006, z + pitch * 0.85], [p.x - hw, depth - 0.006, z + pitch * 0.85], { c, tint, g: 0.8 });
  }
}

/** A boarded double door in an arched opening cut by wallA, with strap hinges and ring handles. */
export function archDoor(m, p, { depth = 0.024, tint = '#7d5b3f', iron = 'metalBlack', n = 4 } = {}) {
  const gy = depth - 0.004, zs = p.z + p.h - p.rise;
  flat(m, outlineOf(p, n), gy, { c: 'planks', tint, uv: { rot: 90, scale: 0.35 } });
  strip(m, [[p.x, p.z], [p.x, p.z + p.h - 0.004]], 0.004, gy - 0.004, { c: iron });
  for (const s of [-1, 1]) {
    for (const t of [0.2, 0.78]) strip(m, [[p.x + s * (p.w / 2 - 0.004), p.z + (zs - p.z) * t], [p.x + s * p.w * 0.1, p.z + (zs - p.z) * t]], 0.007, gy - 0.004, { c: iron });
    m.box(0.008, 0.005, 0.012, { c: iron, at: [p.x + s * 0.014, gy - 0.005, p.z + (zs - p.z) * 0.5] });
  }
  m.box(p.w + 0.05, 0.04, 0.012, { ...ASHLAR, at: [p.x, -0.012, p.z - 0.012] });
}

/** A stepped buttress against the wall at x, its foot on z: rubble with dressed weatherings. */
export function buttress(m, x, z, { w = 0.05, out = 0.055, h = 0.4, stone = { c: 'stone' } } = {}) {
  const o1 = out, o2 = out * 0.6, h1 = h * 0.42, s1 = out * 0.55, h2 = h * 0.86;
  m.sweep([[-0.01, 0], [o1, 0], [o1, h1], [o2, h1 + s1], [o2, h2], [-0.01, h]], w, { ...stone, at: [x, 0, z], rz: -90 });
  const cap = (a, b) => m.bar([x, -a[0], z + a[1]], [x, -b[0], z + b[1]], w + 0.008, { ...ASHLAR, d: 0.008 });
  cap([o1 + 0.004, h1 - 0.002], [o2 - 0.002, h1 + s1 + 0.004]);
  cap([o2 + 0.004, h2 - 0.002], [-0.004, h + 0.004]);
}

/** A raised stone coping on a gable: w wide at the eaves, `rise` to the peak, standing `up` above z(x) = rise − k|x|. */
export function gableCoping(m, w, rise, { th = 0.045, up = 0.03, down = 0.03, over = 0.02, at = [0, 0, 0], stone = ASHLAR } = {}) {
  const a = w / 2, k = rise / a, E = a + over, z = (x) => rise - k * Math.abs(x);
  m.sweep([[-E, z(E) - down], [0, z(0) - down], [E, z(E) - down], [E, z(E) + up], [0, z(0) + up], [-E, z(E) + up]], th, { ...stone, at });
}
