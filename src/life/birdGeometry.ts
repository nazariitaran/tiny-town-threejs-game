/**
 * Detailed flying birds, one shape for each species, in the simple bird's frame (BirdSystem.createBirdGeometry):
 * wingspan 0.36 units, beak towards +Z, back up, +X = its left wing. `color` is the plumage, `aWing` the part
 * (0 body, 1 inner wing, 2 outer wing). The wings lie level at the two hinges, where the shader folds them.
 */
import * as THREE from 'three';
import type { BirdSpecies } from './FlockSim';

/** Where the wings fold (|x|): the shoulder and the wrist; and the height of both. */
export const INNER_HINGE = 0.028;
export const OUTER_HINGE = 0.1;
export const HINGE_Y = 0.012;

type Point = readonly [x: number, y: number, z: number];

/** A cross-section of the body, from the tail to the beak: place along z, middle height, half width and half height, colours above and below. */
type Section = readonly [z: number, y: number, w: number, h: number, back: number, belly: number];

interface Plumage {
  body: readonly Section[];
  beak: { length: number; w: number; color: number };
  wing: {
    /** Leading and trailing edge (z) at the shoulder and the wrist. */
    root: readonly [lead: number, trail: number];
    wrist: readonly [lead: number, trail: number];
    /** The wing's tip, and how far its long feathers stand apart (0 a pointed wing, 1 spread fingers). */
    tip: readonly [x: number, z: number];
    fingers: number;
    coverts: number;
    secondaries: number;
    /** The outer third of each inner feather. */
    trailing: number;
    primaries: number;
    tips: number;
    /** A dark bar across the inner feathers. */
    bar?: number;
  };
  tail: { length: number; spread: number; feathers: number; color: number; band: number };
}

const PLUMAGE: Readonly<Record<BirdSpecies, Plumage>> = {
  pigeon: {
    body: [
      [-0.085, 0.012, 0.013, 0.007, 0xb9c0cc, 0xaeb6c4], [-0.06, 0.01, 0.022, 0.015, 0xdfe3e8, 0xa3abb9], [-0.025, 0.007, 0.031, 0.025, 0x98a1b1, 0x9aa3b3],
      [0.015, 0.006, 0.034, 0.029, 0x8d96a7, 0x8f98a9], [0.045, 0.009, 0.029, 0.026, 0x77808f, 0x83808f], [0.066, 0.015, 0.019, 0.019, 0x3f6f64, 0x6b4f78],
      [0.08, 0.021, 0.0145, 0.015, 0x3d5f68, 0x4d5a70], [0.094, 0.024, 0.0145, 0.0145, 0x56606f, 0x5c6676], [0.106, 0.023, 0.0095, 0.0095, 0x596373, 0x5c6676],
    ],
    beak: { length: 0.014, w: 0.0045, color: 0x3a3a40 },
    wing: { root: [0.042, -0.04], wrist: [0.05, -0.034], tip: [0.18, -0.034], fingers: 0.3, coverts: 0x9aa3b3, secondaries: 0xa7afbd, trailing: 0x4a505c, primaries: 0x6b7382, tips: 0x3f444f, bar: 0x353942 },
    tail: { length: 0.06, spread: 0.5, feathers: 7, color: 0x8b94a5, band: 0x383d47 },
  },
  starling: {
    body: [
      [-0.075, 0.012, 0.011, 0.007, 0x2c3036, 0x2c3036], [-0.045, 0.009, 0.022, 0.018, 0x2f3b3c, 0x33343c], [-0.01, 0.007, 0.03, 0.026, 0x2e4040, 0x3a3548],
      [0.03, 0.009, 0.029, 0.026, 0x33304a, 0x3b3350], [0.058, 0.013, 0.021, 0.02, 0x2d4a48, 0x3d3354], [0.078, 0.017, 0.016, 0.016, 0x2b3f45, 0x33304a], [0.094, 0.018, 0.0105, 0.0105, 0x2b3138, 0x2f2f3c],
    ],
    beak: { length: 0.028, w: 0.0045, color: 0xe0b23c },
    wing: { root: [0.036, -0.034], wrist: [0.036, -0.036], tip: [0.18, -0.046], fingers: 0, coverts: 0x3a4650, secondaries: 0x3f4148, trailing: 0x6b5f52, primaries: 0x3b3a40, tips: 0x2a292e },
    tail: { length: 0.04, spread: 0.34, feathers: 5, color: 0x34353b, band: 0x25262b },
  },
  goose: {
    body: [
      [-0.1, 0.012, 0.012, 0.007, 0xf0eee8, 0xf4f2ec], [-0.075, 0.009, 0.022, 0.016, 0x6d5c4b, 0xf1eee6], [-0.035, 0.005, 0.032, 0.027, 0x7d6a56, 0xc9b9a2],
      [0.01, 0.004, 0.034, 0.03, 0x826f5a, 0xc4b196], [0.045, 0.007, 0.027, 0.024, 0x8a7861, 0xd6c8b0], [0.066, 0.011, 0.015, 0.015, 0x5b4d40, 0xc9bba4],
      [0.074, 0.013, 0.0105, 0.011, 0x24221f, 0x2a2724], [0.11, 0.017, 0.0085, 0.009, 0x201f1d, 0x23211f], [0.143, 0.02, 0.0095, 0.0105, 0x201f1d, 0xece8df],
      [0.158, 0.021, 0.011, 0.012, 0x201f1d, 0xf0ece3], [0.171, 0.02, 0.0085, 0.009, 0x201f1d, 0x23211f],
    ],
    beak: { length: 0.021, w: 0.0062, color: 0x26241f },
    wing: { root: [0.05, -0.045], wrist: [0.046, -0.042], tip: [0.18, -0.03], fingers: 1, coverts: 0x8c7963, secondaries: 0x6f6051, trailing: 0x54483d, primaries: 0x4d4339, tips: 0x2c2723 },
    tail: { length: 0.036, spread: 0.55, feathers: 7, color: 0x2b2825, band: 0x24211f },
  },
  gull: {
    body: [
      [-0.08, 0.012, 0.012, 0.007, 0xf6f6f3, 0xf6f6f3], [-0.05, 0.009, 0.021, 0.016, 0xeff0ef, 0xf6f6f3], [-0.01, 0.007, 0.028, 0.024, 0xb7bfc8, 0xf6f6f3],
      [0.03, 0.009, 0.028, 0.025, 0xc6ccd3, 0xf6f6f3], [0.06, 0.014, 0.019, 0.019, 0xf5f5f2, 0xf6f6f3], [0.08, 0.018, 0.0155, 0.0155, 0xf6f6f3, 0xf6f6f3], [0.097, 0.018, 0.0105, 0.0105, 0xf4f4f1, 0xf4f4f1],
    ],
    beak: { length: 0.023, w: 0.0048, color: 0xe9b833 },
    wing: { root: [0.03, -0.032], wrist: [0.044, -0.02], tip: [0.18, -0.058], fingers: 0.1, coverts: 0xaeb7c1, secondaries: 0xb6bec7, trailing: 0xf7f7f4, primaries: 0xa7b0ba, tips: 0x26282c },
    tail: { length: 0.038, spread: 0.6, feathers: 7, color: 0xf6f6f3, band: 0xf6f6f3 },
  },
};

const SIDES = 10;
const SECONDARIES = 7;
const PRIMARIES = 8;

export function createDetailedBird(species: BirdSpecies): THREE.BufferGeometry {
  const bird = new Builder();
  const { body, beak, wing, tail } = PLUMAGE[species];
  buildBody(bird, body, beak);
  buildTail(bird, body[0], tail);
  for (const side of [1, -1]) buildWing(bird, side, wing);
  return bird.finish();
}

function buildBody(bird: Builder, body: readonly Section[], beak: Plumage['beak']): void {
  const rings = body.map(([z, y, w, h, back, belly]) =>
    Array.from({ length: SIDES }, (_, i) => {
      const a = (i / SIDES) * Math.PI * 2;
      const up = Math.sin(a);
      return bird.vertex([Math.cos(a) * w, y + up * h, z], mix(belly, back, smoothstep(-0.35, 0.25, up)), 0);
    }),
  );
  for (let r = 0; r + 1 < rings.length; r += 1) {
    for (let i = 0; i < SIDES; i += 1) {
      const j = (i + 1) % SIDES;
      bird.quad(rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]);
    }
  }
  const [tz, ty, , , back] = body[0];
  const rear = bird.vertex([0, ty, tz - 0.006], colour(back), 0);
  for (let i = 0; i < SIDES; i += 1) bird.triangle(rear, rings[0][(i + 1) % SIDES], rings[0][i]);

  const [hz, hy, , , , face] = body[body.length - 1];
  const nose = bird.vertex([0, hy, hz + 0.006], colour(face), 0);
  const front = rings[rings.length - 1];
  for (let i = 0; i < SIDES; i += 1) bird.triangle(nose, front[i], front[(i + 1) % SIDES]);
  const paint = colour(beak.color);
  const base = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2;
    return bird.vertex([Math.cos(a) * beak.w, hy - 0.001 + Math.sin(a) * beak.w * 0.9, hz + 0.003], paint, 0);
  });
  const tip = bird.vertex([0, hy - 0.003, hz + 0.004 + beak.length], paint, 0);
  for (let i = 0; i < 4; i += 1) bird.triangle(tip, base[i], base[(i + 1) % 4]);
  // Eyes stand a little off the head, on its widest section.
  const [ez, ey, ew, eh] = body[body.length - 2];
  for (const s of [1, -1]) {
    const x = s * ew * 0.93;
    const eye = [[0.0028, 0], [0, 0.0028], [-0.0028, 0], [0, -0.0028]].map(([dz, dy]) => bird.vertex([x + s * 0.0012, ey + eh * 0.32 + dy, ez + 0.002 + dz], colour(0x15161a), 0));
    bird.quad(eye[0], eye[1], eye[2], eye[3]);
  }
}

function buildTail(bird: Builder, end: Section, tail: Plumage['tail']): void {
  const [z, y] = end;
  for (let i = 0; i < tail.feathers; i += 1) {
    const t = (i / (tail.feathers - 1)) * 2 - 1;
    const a = t * tail.spread;
    const root: Point = [t * 0.007, y - Math.abs(t) * 0.002, z + 0.012];
    const tip: Point = [Math.sin(a) * tail.length + t * 0.007, y - Math.abs(t) * 0.004, z - Math.cos(a) * tail.length];
    feather(bird, root, tip, 0.0125, tail.color, tail.band, 0);
  }
}

function buildWing(bird: Builder, side: number, wing: Plumage['wing']): void {
  /** z of the leading edge, the line where the long feathers start, and the trailing edge; `t` 0 at the shoulder, 1 at the wrist. */
  const lead = (t: number) => lerp(wing.root[0], wing.wrist[0], t) + 0.006 * Math.sin(Math.PI * t);
  const trail = (t: number) => lerp(wing.root[1], wing.wrist[1], t);
  const middle = (t: number) => lerp(lead(t), trail(t), 0.52);
  const x = (t: number) => side * lerp(INNER_HINGE, OUTER_HINGE, t);
  // The arm bulges between the hinges and lies level at both.
  const swell = (t: number) => HINGE_Y + 0.007 * Math.sin(Math.PI * t);

  const covert = colour(wing.coverts);
  const pale = mix(wing.coverts, wing.secondaries, 0.7);
  const steps = 4;
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const thick = 0.004 * Math.sin(Math.PI * Math.min(1, t + 0.15));
    return [
      bird.vertex([x(t), swell(t), lead(t)], covert, 1),
      bird.vertex([x(t), swell(t) + (t < 1 ? thick : 0), lerp(lead(t), middle(t), 0.45)], covert, 1),
      bird.vertex([x(t), swell(t), middle(t) - 0.004], pale, 1),
    ];
  });
  for (let i = 0; i < steps; i += 1) {
    for (let k = 0; k < 2; k += 1) bird.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1], true);
  }
  for (let i = 0; i < SECONDARIES; i += 1) {
    const t0 = i / SECONDARIES;
    const t1 = (i + 1) / SECONDARIES;
    const tm = (t0 + t1) / 2;
    const y = (t: number) => swell(t) - 0.0012;
    const plain = feathered(wing.secondaries, i);
    const bar = wing.bar === undefined ? plain : colour(wing.bar);
    const edge = feathered(wing.trailing, i);
    const cross = (k: number, c: THREE.Color) => [t0, t1].map((t) => bird.vertex([x(t), y(t), lerp(middle(t), trail(t), k)], c, 1));
    // Repeated rows make the bar's edges crisp.
    const bands = [cross(0, plain), cross(0.3, plain), cross(0.3, bar), cross(0.48, bar), cross(0.48, plain), cross(0.7, edge), cross(0.92, edge)];
    for (let k = 0; k + 1 < bands.length; k += 1) if (k !== 1 && k !== 3) bird.quad(bands[k][0], bands[k][1], bands[k + 1][1], bands[k + 1][0], true);
    const end = bird.vertex([x(tm), y(tm), trail(tm) - 0.004], edge, 1);
    bird.triangle(bands[6][0], bands[6][1], end, true);
  }

  // The hand: small feathers from the wrist outwards, over the roots of the long ones.
  const [tipX, tipZ] = wing.tip;
  const wristLead = wing.wrist[0];
  const wristTrail = wing.wrist[1];
  const handZ = lerp(wristLead, tipZ, 0.3);
  const hand = [
    bird.vertex([side * OUTER_HINGE, HINGE_Y, lead(1)], covert, 2),
    bird.vertex([side * 0.128, HINGE_Y + 0.001, lerp(wristLead, handZ, 0.45) + 0.004], covert, 2),
    bird.vertex([side * 0.146, HINGE_Y + 0.001, handZ], colour(wing.primaries), 2),
    bird.vertex([side * 0.128, HINGE_Y, lerp(wristLead, handZ, 0.8) - 0.016], pale, 2),
    bird.vertex([side * OUTER_HINGE, HINGE_Y, middle(1) - 0.004], pale, 2),
  ];
  for (let i = 1; i < 4; i += 1) bird.triangle(hand[0], hand[i], hand[i + 1], true);
  for (let i = 0; i < PRIMARIES; i += 1) {
    const t = i / (PRIMARIES - 1);
    const root: Point = [side * lerp(OUTER_HINGE + 0.004, 0.141, t), HINGE_Y - 0.001 - 0.0005 * i, lerp(middle(1), handZ, t)];
    // Tips run from the trailing edge out to the wing's tip along a curve that a pointed wing pulls straight.
    const bow = Math.sin(Math.PI * t) * lerp(0.002, 0.014, wing.fingers);
    const tip: Point = [
      side * (lerp(OUTER_HINGE + 0.008, tipX, t ** lerp(1.15, 0.85, wing.fingers)) + bow * 0.4),
      HINGE_Y + 0.004 * t * t - 0.0005 * i,
      lerp(wristTrail, tipZ, t) - bow + (wing.fingers * 0.012 * (t - 0.5) * t),
    ];
    feather(bird, root, tip, lerp(0.0165, 0.0095, t * wing.fingers), wing.primaries, t > 0.35 || wing.fingers > 0.5 ? wing.tips : wing.trailing, 2);
  }
}

/** One long feather lying level: a blade that widens to its middle, a rounded end in the second colour. */
function feather(bird: Builder, root: Point, tip: Point, width: number, base: number, end: number, part: number): void {
  const dx = tip[0] - root[0];
  const dz = tip[2] - root[2];
  const length = Math.hypot(dx, dz) || 1;
  const nx = (-dz / length) * (width / 2);
  const nz = (dx / length) * (width / 2);
  const row = (t: number, k: number, c: THREE.Color) =>
    [1, -1].map((s) => bird.vertex([lerp(root[0], tip[0], t) + nx * k * s, lerp(root[1], tip[1], t), lerp(root[2], tip[2], t) + nz * k * s], c, part));
  const rows = [row(0, 0.55, colour(base)), row(0.6, 1, colour(base)), row(0.72, 1, colour(end)), row(0.92, 0.72, colour(end))];
  for (let i = 0; i + 1 < rows.length; i += 1) bird.quad(rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0], true);
  bird.triangle(rows[3][0], rows[3][1], bird.vertex(tip, colour(end), part), true);
}

class Builder {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly parts: number[] = [];
  private readonly index: number[] = [];

  vertex(p: Point, c: THREE.Color, part: number): number {
    this.positions.push(...p);
    this.colours.push(c.r, c.g, c.b);
    this.parts.push(part);
    return this.parts.length - 1;
  }

  /** `level`: wound so that it is seen from above. */
  triangle(a: number, b: number, c: number, level = false): void {
    if (level && this.facesDown(a, b, c)) this.index.push(a, c, b);
    else this.index.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number, level = false): void {
    this.triangle(a, b, c, level);
    this.triangle(a, c, d, level);
  }

  finish(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute('aWing', new THREE.Float32BufferAttribute(this.parts, 1));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private facesDown(a: number, b: number, c: number): boolean {
    const p = this.positions;
    const [ax, az, bx, bz, cx, cz] = [p[a * 3], p[a * 3 + 2], p[b * 3], p[b * 3 + 2], p[c * 3], p[c * 3 + 2]];
    return (bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0;
  }
}

function colour(hex: number): THREE.Color {
  return new THREE.Color(hex);
}

/** Every other feather is a shade darker, so that neighbours stand apart. */
function feathered(hex: number, i: number): THREE.Color {
  return colour(hex).multiplyScalar(i % 2 ? 0.82 : 1);
}

function mix(a: number, b: number, t: number): THREE.Color {
  return colour(a).lerp(colour(b), t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
