/**
 * What the robot can stand on and run into: a floor with upright boxes on it, each turned about the vertical, flat or
 * ramped on top. Metres; x is the robot's left and z its front when it faces heading 0.
 */

/** What the tracks climb without a jump. Anything higher in their way is a wall. */
export const STEP = 0.25;

export interface Box {
  x: number;
  z: number;
  /** Along its own x and z. */
  w: number;
  d: number;
  h: number;
  /** Height at the −z end of a ramp. */
  h0?: number;
  /** Open below this height. */
  bottom?: number;
  turn?: number;
}

export interface Solid extends Required<Box> {
  c: number;
  s: number;
  reach: number;
}

/** A shared scratch: read it before the next query. */
export interface Hit {
  gap: number;
  sx: number;
  sz: number;
  h: number;
  step: boolean;
}

/** The way out of a box (nx, nz), how far, the middle of the touching corners and the box's height there; a shared scratch. */
export interface Overlap {
  nx: number;
  nz: number;
  depth: number;
  x: number;
  z: number;
  h: number;
  bottom: number;
}

const BUCKET = 4;
const bucketKey = (i: number, k: number): number => (i + 4096) * 8192 + k + 4096;

export function solid(box: Box): Solid {
  const turn = box.turn ?? 0;
  return { h0: box.h, bottom: 0, ...box, turn, c: Math.cos(turn), s: Math.sin(turn), reach: Math.hypot(box.w, box.d) / 2 };
}

const across = (b: Solid, x: number, z: number): number => (x - b.x) * b.c - (z - b.z) * b.s;
const along = (b: Solid, x: number, z: number): number => (x - b.x) * b.s + (z - b.z) * b.c;
const top = (b: Solid, lz: number): number => b.h0 + (b.h - b.h0) * Math.min(1, Math.max(0, lz / b.d + 0.5));

export class World {
  /** Boxes that move; they always count. */
  readonly moving: Solid[] = [];
  readonly boxes: readonly Solid[];
  private readonly buckets = new Map<number, number[]>();
  private readonly seen: Uint32Array;
  private query = 0;
  private near: Solid[] = [];
  private readonly hit: Hit = { gap: 0, sx: 0, sz: 0, h: 0, step: false };
  private readonly over: Overlap = { nx: 0, nz: 0, depth: 0, x: 0, z: 0, h: 0, bottom: 0 };
  private readonly span = { from: 0, to: 0 };

  /** `floor`: the height of the bare ground at a point. */
  constructor(boxes: readonly Box[] = [], private readonly floor: (x: number, z: number) => number = () => 0) {
    this.boxes = boxes.map(solid);
    this.seen = new Uint32Array(this.boxes.length);
    this.boxes.forEach((b, index) => {
      const wide = (Math.abs(b.c) * b.w + Math.abs(b.s) * b.d) / 2;
      const deep = (Math.abs(b.s) * b.w + Math.abs(b.c) * b.d) / 2;
      for (let i = Math.floor((b.x - wide) / BUCKET); i <= Math.floor((b.x + wide) / BUCKET); i += 1) {
        for (let k = Math.floor((b.z - deep) / BUCKET); k <= Math.floor((b.z + deep) / BUCKET); k += 1) {
          const key = bucketKey(i, k);
          const bucket = this.buckets.get(key);
          if (bucket) bucket.push(index);
          else this.buckets.set(key, [index]);
        }
      }
    });
  }

  /** Fills `out` with what lies within `r` of a point, moving boxes included. */
  collect(x: number, z: number, r: number, out: Solid[]): Solid[] {
    out.length = 0;
    this.query += 1;
    for (let i = Math.floor((x - r) / BUCKET); i <= Math.floor((x + r) / BUCKET); i += 1) {
      for (let k = Math.floor((z - r) / BUCKET); k <= Math.floor((z + r) / BUCKET); k += 1) {
        const bucket = this.buckets.get(bucketKey(i, k));
        if (!bucket) continue;
        for (const index of bucket) {
          if (this.seen[index] === this.query) continue;
          this.seen[index] = this.query;
          const b = this.boxes[index];
          if (Math.hypot(b.x - x, b.z - z) < b.reach + r) out.push(b);
        }
      }
    }
    for (const b of this.moving) if (Math.hypot(b.x - x, b.z - z) < b.reach + r) out.push(b);
    return out;
  }

  /** Limits the queries that follow to what lies within `r` of a point. */
  focus(x: number, z: number, r: number): void {
    this.collect(x, z, r, this.near);
  }

  /** The highest surface under a point that is not above `limit`, and its slope. */
  ground(x: number, z: number, limit: number): Hit {
    const hit = this.hit;
    hit.h = this.floor(x, z);
    hit.sx = hit.sz = 0;
    hit.step = false;
    for (const b of this.near) {
      const lz = along(b, x, z);
      if (Math.abs(lz) > b.d / 2 || Math.abs(across(b, x, z)) > b.w / 2) continue;
      const h = top(b, lz);
      if (h <= hit.h || h > limit) continue;
      const slope = (b.h - b.h0) / b.d;
      hit.h = h;
      hit.sx = slope * b.s;
      hit.sz = slope * b.c;
    }
    return hit;
  }

  /**
   * How deep a wheel of radius `r`, its middle at (x, y, z), sits in the ground, looking only forward along (dx, dz):
   * a step is met by the rim, so it lifts the wheel gradually. `gap` is negative when it touches.
   */
  wheel(x: number, y: number, z: number, r: number, dx: number, dz: number, limit: number): Hit {
    const hit = this.ground(x, z, limit);
    const span = this.span;
    hit.gap = y - r - hit.h;
    for (const b of this.near) {
      const lx = across(b, x, z);
      const lz = along(b, x, z);
      if (Math.abs(lx) > b.w / 2 + r || Math.abs(lz) > b.d / 2 + r) continue;
      const vz = dx * b.s + dz * b.c;
      span.from = 0;
      span.to = r;
      this.clip(lx, dx * b.c - dz * b.s, b.w / 2);
      this.clip(lz, vz, b.d / 2);
      const from = span.from;
      if (from <= 0 || from >= span.to) continue;
      const h = top(b, lz + vz * from);
      if (h > limit) continue;
      const rim = Math.sqrt(r * r - from * from);
      const gap = y - rim - h;
      if (gap >= hit.gap) continue;
      const slope = from / rim;
      hit.gap = gap;
      hit.step = true;
      hit.h = h;
      hit.sx = slope * dx;
      hit.sz = slope * dz;
    }
    return hit;
  }

  /** Calls back for every box a turned rectangle overlaps on the plan. */
  overlaps(x: number, z: number, heading: number, halfW: number, halfL: number, each: (o: Overlap) => void): void {
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    const reach = Math.hypot(halfW, halfL);
    const out = this.over;
    for (const b of this.near) {
      if (Math.hypot(b.x - x, b.z - z) > b.reach + reach) continue;
      let depth = Infinity;
      let nx = 0;
      let nz = 0;
      for (let i = 0; i < 4; i += 1) {
        const ax = i === 0 ? c : i === 1 ? s : i === 2 ? b.c : b.s;
        const az = i === 0 ? -s : i === 1 ? c : i === 2 ? -b.s : b.c;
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
      let px = 0;
      let pz = 0;
      let n = 0;
      for (let corner = 0; corner < 4; corner += 1) {
        const i = corner < 2 ? 1 : -1;
        const j = corner === 0 || corner === 3 ? 1 : -1;
        const qx = x + i * halfW * c + j * halfL * s;
        const qz = z - i * halfW * s + j * halfL * c;
        if (Math.abs(across(b, qx, qz)) <= b.w / 2 + 1e-3 && Math.abs(along(b, qx, qz)) <= b.d / 2 + 1e-3) {
          px += qx;
          pz += qz;
          n += 1;
        }
        const kx = b.x + (i * b.w * b.c + j * b.d * b.s) / 2;
        const kz = b.z + (-i * b.w * b.s + j * b.d * b.c) / 2;
        if (Math.abs((kx - x) * c - (kz - z) * s) <= halfW + 1e-3 && Math.abs((kx - x) * s + (kz - z) * c) <= halfL + 1e-3) {
          px += kx;
          pz += kz;
          n += 1;
        }
      }
      if (n === 0) {
        px = x - (nx * (halfW + halfL)) / 2;
        pz = z - (nz * (halfW + halfL)) / 2;
        n = 1;
      }
      out.nx = nx;
      out.nz = nz;
      out.depth = depth;
      out.x = px / n;
      out.z = pz / n;
      out.h = top(b, along(b, out.x, out.z));
      out.bottom = b.bottom;
      each(out);
    }
  }

  private clip(p: number, v: number, half: number): void {
    const span = this.span;
    if (Math.abs(v) < 1e-9) {
      if (Math.abs(p) > half) span.from = Infinity;
      return;
    }
    const a = (-half - p) / v;
    const b = (half - p) / v;
    span.from = Math.max(span.from, Math.min(a, b));
    span.to = Math.min(span.to, Math.max(a, b));
  }
}

/** How much of the way from a to b is free of `walls`, 0 to 1, keeping `clear` away from them. Starting inside one, there is nothing to stop short of. */
export function clearWay(walls: readonly Solid[], ax: number, ay: number, az: number, bx: number, by: number, bz: number, clear: number): number {
  let free = 1;
  for (const box of walls) {
    let enter = 0;
    let leave = 1;
    for (let i = 0; i < 3 && enter < leave; i += 1) {
      const from = i === 0 ? across(box, ax, az) : i === 1 ? ay : along(box, ax, az);
      const to = i === 0 ? across(box, bx, bz) : i === 1 ? by : along(box, bx, bz);
      const low = (i === 0 ? -box.w / 2 : i === 1 ? box.bottom || -8 : -box.d / 2) - clear;
      const high = (i === 0 ? box.w / 2 : i === 1 ? Math.max(box.h, box.h0) : box.d / 2) + clear;
      const way = to - from;
      if (Math.abs(way) < 1e-9) {
        if (from < low || from > high) leave = -1;
        continue;
      }
      const t0 = (low - from) / way;
      const t1 = (high - from) / way;
      enter = Math.max(enter, Math.min(t0, t1));
      leave = Math.min(leave, Math.max(t0, t1));
    }
    if (enter > 0 && enter < leave) free = Math.min(free, enter);
  }
  return free;
}
