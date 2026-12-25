/**
 * Drives the robot live: throttle, steering and jumps in, every joint out. `physics.ts` moves two masses on two belts;
 * here that state becomes a pose through the linkages of `rig.ts`.
 *
 * The physics works in metres. Positions, speeds and joints come in and out in world units and glTF axes: the robot
 * faces +z, its left is +x.
 */
import { axes, placeJoint, quat, restJoints, type PlacedJoint } from './joints';
import { ANKLE_UP, CROUCH_TIME, VECTOR, createPhysics, findThrust, type Foothold, type RobotInput, type RobotPhase, type Tuning } from './physics';
import * as R from './rig';
import type { Quat, Vec3 } from './rig';
import { World } from './world';

const { BODY, FOOT_LEN, PISTON, PISTON_REST, smooth } = R;
/** Metres in a world unit. */
export const METRES = 8;
/** How much of the drawn shake is left over what the springs do by themselves. */
const SHAKE = 0.35;
/** How wide the eyes are open. */
const WIDE = { crouch: 0.5, push: 0.5, air: 1.12, fall: 1.12, down: 0.4, rise: 1.15 };
/** Belts are drawn at their own speed up to EVEN and never faster than EVEN + MORE, in m/s: at 60 frames a second faster
 * ones would seem to run backwards. */
const EVEN = 1.9, MORE = 0.8;
const drawn = (v: number): number => Math.sign(v) * (Math.abs(v) < EVEN ? Math.abs(v) : EVEN + MORE * (1 - Math.exp((EVEN - Math.abs(v)) / MORE)));

const turnZ = ([x, y]: R.Vec2, a: number): R.Vec2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const mul = ([ax, ay, az, aw]: Quat, [bx, by, bz, bw]: Quat): Quat => [
  aw * bx + ax * bw + ay * bz - az * by,
  aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw,
  aw * bw - ax * bx - ay * by - az * bz,
];
const inverse = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w];
const rotate = (q: Quat, [vx, vy, vz]: Vec3): Vec3 => {
  const [x, y, z] = mul(mul(q, [vx, vy, vz, 0]), inverse(q));
  return [x, y, z];
};
const heading = (a: number): Quat => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];

/** One track link of the packed model, in world units. */
export const LINK_PITCH = 0.01352;

/** Its state in world units, one object that every update rewrites. */
export interface RobotState {
  x: number;
  y: number;
  z: number;
  heading: number;
  vx: number;
  vz: number;
  /** Belt run on each side. */
  tracks: R.Vec2;
  phase: RobotPhase;
  /** 0 to 1: how hard the last landing or wall was; and walls hit. */
  impact: number;
  bumps: number;
  /** Boosters, 0 to 1: thrust and fuel; whether the tank must fill before they light again; times lit. */
  burn: number;
  fuel: number;
  dry: boolean;
  lit: number;
}

/** Where a flame belongs: the joint, its direction in that joint's frame and its radius. */
export interface Jet {
  joint: string;
  dir: Vec3;
  radius: number;
}

interface PistonPose {
  back: number;
  aside: number;
  stroke: number;
  foot: number;
}
type Posture = Omit<R.Controls, 'links' | 'eyes' | 'burn' | 'recoil'>;

export type Driver = ReturnType<typeof createDriver>;

export function createDriver(world: World, tuning: Partial<Tuning> = {}) {
  const unit = LINK_PITCH / R.PITCH;
  /** Metres in one of the rig's pixels. */
  const px = unit * METRES;
  const joints = restJoints(R.BONES);
  const flat = new World();
  const physics = createPhysics(world, tuning);
  const { s, p } = physics;
  const found = new Map<number, number>();
  const thrust = (height: number): number => {
    let push = found.get(height);
    if (push === undefined) found.set(height, (push = findThrust(height, p, flat)));
    return push;
  };
  physics.useForces((long) => thrust(long ? p.leap : p.hop));
  thrust(p.hop);
  thrust(p.leap);

  const whip: R.Vec2[] = [[0, 0], [0, 0]];
  const shown = [0, 0];
  let eyes = 1, blink = 0, seen = 0, round = 0;
  /** Recoil of the pods, a spring: [push, speed]; and the lit count it has answered. */
  const kick = [0, 0];
  let lit = 0;
  /** The piston as it left the ground, and how long ago. */
  let left: PistonPose | null = null, since = 0;
  let lastFoot: PistonPose | null = null;
  const shownState: RobotState = { x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 0, tracks: [0, 0], phase: 'ground', impact: 0, bumps: 0, burn: 0, fuel: 1, dry: false, lit: 0 };

  /** The tracks' frame: where the point under its middle is, and its turn, without the heading. */
  function frame(): { x: number; y: number; z: number; ahead: number; aside: number; q: Quat } {
    const [x, y, z, ahead, aside] = physics.onPlate(0, 0, 0);
    return { x, y, z, ahead, aside, q: mul(quat(-s.tilt[0]), quat(0, -s.tilt[1])) };
  }
  /** The body over the tracks, as the rig wants it. */
  function posture(): Posture {
    const k = SHAKE * Math.min(1.2, (Math.abs(s.belt[0]) + Math.abs(s.belt[1])) / 2 / (R.RIDE_SPEED * px)) * (s.phase === 'ground' ? 1 : 0) * (1 + 0.8 * s.burn);
    const shake = R.rideShake(round);
    return {
      z: (s.body - s.plate) / px + shake.z * k,
      pitch: s.tilt[0] - s.lean[0] + shake.pitch * k,
      roll: s.tilt[1] - s.lean[1] + shake.roll * k,
      twist: s.twist,
      piston: PISTON_REST + (shake.piston - PISTON_REST) * k,
      stroke: shake.stroke * k,
      whip: R.whipBend(whip).map((x, i) => x + shake.whip[i] * k),
    };
  }

  /** The piston's lean back, its lean aside, its stroke and the foot's turn, all against the tracks' frame. */
  function piston(c: Posture): PistonPose {
    if (left) {
      const k = 1 - smooth(0, 0.4, since);
      const spring = Math.exp(-6 * since) * Math.cos(11 * since) * (1 - smooth(0.5, 0.8, since));
      return { back: PISTON_REST + (left.back - PISTON_REST) * k, aside: left.aside * k, stroke: left.stroke * spring, foot: left.foot * k };
    }
    const planted = s.phase === 'push', foot: Foothold = (planted ? s.foot : null) ?? physics.footing();
    const base = frame();
    // Into the tracks' frame: off with the heading, then with the tilt.
    const flatly = rotate(heading(-s.heading), [foot.x - base.x, foot.h + ANKLE_UP - base.y, foot.z - base.z]);
    const [x, up, ahead] = rotate(inverse(base.q), flatly).map((v) => v / px);
    const arm = R.rot([PISTON[0] - BODY[0], PISTON[1] - BODY[1]], c.pitch);
    const [mx, my] = turnZ([arm[1] * Math.sin(c.roll), arm[0]], c.twist);
    const d = [x - mx, -ahead - BODY[0] - my, up - (BODY[1] + c.z + arm[1] * Math.cos(c.roll))];
    const reach = Math.hypot(...d);
    const t = planted ? 1 : s.time / CROUCH_TIME;
    const aimed = smooth(0.1, 1, t);
    return {
      back: PISTON_REST + (Math.asin(d[1] / reach) - PISTON_REST) * aimed,
      aside: Math.atan2(-d[0], -d[2]) * aimed,
      stroke: (Math.min(reach, R.LAUNCH_REACH + 3) - FOOT_LEN) * smooth(0.2, 1, t),
      foot: (foot.heading - s.heading) * aimed,
    };
  }

  function pose(): { joints: PlacedJoint[]; belts: number[] } {
    const base = frame();
    const c = posture();
    const leg = s.phase === 'crouch' || s.phase === 'push' || left ? piston(c) : null;
    if (leg) c.stroke = leg.stroke;
    const links = shown.map((run) => run / px / R.PITCH);
    const ease = smooth(0, 1, s.spool);
    const { joints: j, belts } = R.solve({ ...c, links, eyes, burn: ease, recoil: kick[0] });
    // The flames point to the inside of a turn and push the tail out; the pods shiver while they burn.
    const steer = -VECTOR * s.vector;
    R.PODS.forEach(({ name }, i) => {
      const shiver = 0.012 * s.burn * Math.sin(97 * s.clock + 2.1 * i);
      j[name].q = mul(heading(steer + shiver), quat((j[name].rx ?? 0) + 0.7 * shiver));
    });
    // Where the tracks' frame stands is the page's business; what is left is its height, its tilt and what the tilt moves aside.
    j.root = { move: [base.aside / px, -base.ahead / px, base.y / px], q: base.q };
    const body = mul(heading(c.twist), quat(c.pitch, c.roll)), level = inverse(body);
    j.body.q = body;
    // The body leans over legs that stay upright, or they would come off the tracks' pivots.
    for (const side of ['L', 'R']) j[`thigh_${side}`].q = mul(level, quat((j[`thigh_${side}`].rx ?? 0) + c.pitch));
    if (leg) {
      const hung = quat(leg.back, leg.aside);
      j.piston.q = mul(level, hung);
      j.foot.q = mul(mul(inverse(hung), left ? [0, 0, 0, 1] : inverse(base.q)), heading(leg.foot));
    }
    return { joints: joints.map((joint) => placeJoint(joint, j[joint.name], unit)), belts };
  }

  function follow(dt: number): void {
    for (const k of [0, 1]) shown[k] += drawn(s.belt[k]) * dt;
    round += ((Math.abs(s.belt[0]) + Math.abs(s.belt[1])) / 2 / px / R.RIDE_TRAVEL) * dt;
    if (lastFoot && !s.foot && s.phase === 'air') {
      left = lastFoot;
      since = 0;
    } else if (left && (since += dt) > 0.8) left = null;
    if (s.phase === 'crouch') left = null;
    lastFoot = s.phase === 'push' ? piston(posture()) : null;

    if (s.landed + s.bumps !== seen) {
      if (s.impact > 0.35) blink = 0.14;
      seen = s.landed + s.bumps;
    }
    blink -= dt;
    if (s.lit !== lit) kick[1] += 420;
    lit = s.lit;
    kick[1] += (900 * (4 * s.burn - kick[0]) - 22 * kick[1]) * dt;
    kick[0] += kick[1] * dt;
    const wide = (WIDE as Partial<Record<RobotPhase, number>>)[s.phase] ?? 1 - 0.3 * s.burn;
    eyes += ((blink > 0 ? 0.12 : wide) - eyes) * (1 - Math.exp(-dt * (blink > 0 ? 45 : 18)));
    const n = Math.ceil(dt * 240);
    const felt = Math.max(-9000, Math.min(16000, s.heave / px)) + Math.max(-12, Math.min(12, s.surge)) * (4 / px);
    for (let i = 0; i < n; i++) R.stepWhip(whip, felt, dt / n);
  }

  return {
    update(dt: number, input: RobotInput): void {
      const n = Math.max(1, Math.ceil(dt * 120));
      for (let i = 0; i < n; i++) {
        physics.update(dt / n, input);
        follow(dt / n);
      }
    },
    /** Puts the robot at rest somewhere, in world units. */
    place(x: number, z: number, turn = 0): void {
      physics.place(x * METRES, z * METRES, turn);
      left = lastFoot = null;
      seen = s.landed + s.bumps;
    },
    pose,
    state(): Readonly<RobotState> {
      const out = shownState;
      out.x = s.x / METRES;
      out.y = s.plate / METRES;
      out.z = s.z / METRES;
      out.heading = s.heading;
      out.vx = s.v[0] / METRES;
      out.vz = s.v[1] / METRES;
      out.tracks[0] = s.run[0] / METRES;
      out.tracks[1] = s.run[1] / METRES;
      out.phase = s.phase;
      out.impact = s.impact;
      out.bumps = s.bumps;
      out.burn = s.burn;
      out.fuel = s.fuel;
      out.dry = s.dry;
      out.lit = s.lit;
      return out;
    },
    jets: R.PODS.map(({ nozzle, axis, size }): Jet => ({ joint: nozzle, dir: axes(axis), radius: 25 * size * unit })),
  };
}
