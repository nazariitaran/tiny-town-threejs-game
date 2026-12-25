// What the robot can stand on and run into: level ground with upright boxes on it, each turned about the vertical,
// flat or ramped on top. Metres; x is the robot's left and z its front when it faces heading 0. No three.js in here.

/** What the tracks climb without a jump. Anything higher in their way is a wall. */
export const STEP = 0.25;

/** boxes: [{ x, z, w (along x), d (along z), h, h0 (height at the −z end of a ramp), bottom (open below it), turn }] */
export function createWorld(boxes = []) {
  const all = boxes.map((b) => ({ h0: b.h, bottom: 0, turn: 0, ...b, c: Math.cos(b.turn || 0), s: Math.sin(b.turn || 0), reach: Math.hypot(b.w, b.d) / 2 }));
  let near = all;
  const hit = { gap: 0, sx: 0, sz: 0, h: 0, step: false };
  const across = (b, x, z) => (x - b.x) * b.c - (z - b.z) * b.s;
  const along = (b, x, z) => (x - b.x) * b.s + (z - b.z) * b.c;
  const top = (b, lz) => b.h0 + (b.h - b.h0) * Math.min(1, Math.max(0, lz / b.d + 0.5));

  return {
    boxes: all,
    /** Limits the queries that follow to what lies within r of a point. */
    focus(x, z, r) {
      near = all.filter((b) => Math.hypot(b.x - x, b.z - z) < b.reach + r);
    },
    /** The highest surface under a point that is not above `limit`, and its slope. */
    ground(x, z, limit) {
      hit.h = hit.sx = hit.sz = 0;
      hit.step = false;
      for (const b of near) {
        const lx = across(b, x, z), lz = along(b, x, z);
        if (Math.abs(lx) > b.w / 2 || Math.abs(lz) > b.d / 2) continue;
        const h = top(b, lz);
        if (h <= hit.h || h > limit) continue;
        const slope = (b.h - b.h0) / b.d;
        hit.h = h;
        hit.sx = slope * b.s;
        hit.sz = slope * b.c;
      }
      return hit;
    },
    /**
     * How deep a wheel of radius r, its middle at (x, y, z), sits in the ground, looking only forward along (dx, dz):
     * a step is met by the rim, so it lifts the wheel gradually. `gap` is negative when it touches.
     */
    wheel(x, y, z, r, dx, dz, limit) {
      this.ground(x, z, limit);
      hit.gap = y - r - hit.h;
      for (const b of near) {
        const lx = across(b, x, z), lz = along(b, x, z);
        const vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c;
        let from = 0, to = r;
        for (const [p, v, half] of [[lx, vx, b.w / 2], [lz, vz, b.d / 2]]) {
          if (Math.abs(v) < 1e-9) {
            if (Math.abs(p) > half) from = Infinity;
            continue;
          }
          from = Math.max(from, Math.min((-half - p) / v, (half - p) / v));
          to = Math.min(to, Math.max((-half - p) / v, (half - p) / v));
        }
        if (from <= 0 || from >= to) continue;
        const h = top(b, lz + vz * from);
        if (h > limit) continue;
        const rim = Math.sqrt(r * r - from * from), gap = y - rim - h;
        if (gap >= hit.gap) continue;
        const slope = from / rim;
        hit.gap = gap;
        hit.step = true;
        hit.h = h;
        hit.sx = slope * dx;
        hit.sz = slope * dz;
      }
      return hit;
    },
    /**
     * Calls back for every box a turned rectangle overlaps on the plan: the way out (nx, nz), how far, the middle of the
     * touching corners, and the box's height there.
     */
    overlaps(x, z, heading, halfW, halfL, each) {
      const c = Math.cos(heading), s = Math.sin(heading);
      const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
      for (const b of near) {
        let depth = Infinity, nx = 0, nz = 0;
        for (const [ax, az] of [[c, -s], [s, c], [b.c, -b.s], [b.s, b.c]]) {
          const own = halfW * Math.abs(c * ax - s * az) + halfL * Math.abs(s * ax + c * az);
          const its = (b.w / 2) * Math.abs(b.c * ax - b.s * az) + (b.d / 2) * Math.abs(b.s * ax + b.c * az);
          const off = (x - b.x) * ax + (z - b.z) * az;
          const over = own + its - Math.abs(off);
          if (over < depth) {
            depth = over;
            nx = ax * Math.sign(off || 1);
            nz = az * Math.sign(off || 1);
          }
        }
        if (depth <= 0) continue;
        let px = 0, pz = 0, n = 0;
        const add = (qx, qz) => {
          px += qx;
          pz += qz;
          n++;
        };
        for (const [i, j] of corners) {
          const qx = x + i * halfW * c + j * halfL * s, qz = z - i * halfW * s + j * halfL * c;
          if (Math.abs(across(b, qx, qz)) <= b.w / 2 + 1e-3 && Math.abs(along(b, qx, qz)) <= b.d / 2 + 1e-3) add(qx, qz);
          const kx = b.x + (i * b.w * b.c + j * b.d * b.s) / 2, kz = b.z + (-i * b.w * b.s + j * b.d * b.c) / 2;
          if (Math.abs((kx - x) * c - (kz - z) * s) <= halfW + 1e-3 && Math.abs((kx - x) * s + (kz - z) * c) <= halfL + 1e-3) add(kx, kz);
        }
        if (!n) add(x - (nx * (halfW + halfL)) / 2, z - (nz * (halfW + halfL)) / 2);
        each({ nx, nz, depth, x: px / n, z: pz / n, h: top(b, along(b, px / n, pz / n)), bottom: b.bottom });
      }
    },
  };
}
