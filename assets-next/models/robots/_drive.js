// Drives the robot live: throttle, steering and jumps in, every joint out. _physics.js moves two masses on two belts;
// here that state becomes a pose through the clips' own linkages. No three.js in here.
//
// The physics works in metres. Positions, sizes of obstacles, speeds and joints come in and out in game units and glTF
// axes: the robot faces +z, its left is +x.
import { axes, placeJoint, quat, restJoints } from '../../kit/joints.js';
import { ANKLE_UP, CROUCH_TIME, TUNING, VECTOR, createPhysics, findThrust } from './_physics.js';
import * as R from './_rig.js';
import { createWorld } from './_world.js';

export { TUNING };
const { BODY, FOOT_LEN, PISTON, PISTON_REST, smooth } = R;
/** Metres in a game unit. */
export const METRES = 8;
/** How much of the ride clip's shake is left over what the springs do by themselves. */
const SHAKE = 0.35;
/** Belts are drawn at their own speed up to EVEN and never faster than EVEN + MORE, in m/s: at 60 frames a second faster
 * ones would seem to run backwards. */
const EVEN = 1.9, MORE = 0.8;
const drawn = (v) => Math.sign(v) * (Math.abs(v) < EVEN ? Math.abs(v) : EVEN + MORE * (1 - Math.exp((EVEN - Math.abs(v)) / MORE)));

const turnZ = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const mul = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by,
  aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw,
  aw * bw - ax * bx - ay * by - az * bz,
];
const inverse = ([x, y, z, w]) => [-x, -y, -z, w];
const rotate = (q, v) => mul(mul(q, [...v, 0]), inverse(q)).slice(0, 3);
const heading = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];

/**
 * linkPitch: one track link in game units, as the manifest gives it.
 * obstacles: [{ x, z, w, d, h, h0, bottom, turn }] in game units, see _world.js.
 */
export function createDriver({ linkPitch, obstacles = [], tuning = {} }) {
  const unit = linkPitch / R.PITCH;
  /** Metres in one of the rig's pixels. */
  const px = unit * METRES;
  const joints = restJoints(R.BONES);
  const world = createWorld(obstacles.map((b) => ({ ...b, x: b.x * METRES, z: b.z * METRES, w: b.w * METRES, d: b.d * METRES, h: b.h * METRES, h0: (b.h0 ?? b.h) * METRES, bottom: (b.bottom || 0) * METRES })));
  const flat = createWorld();
  const physics = createPhysics(world, tuning);
  const { s, p } = physics;
  let found = {};
  const thrust = (height) => (found[height] ??= findThrust(height, p, flat));
  physics.useForces((long) => thrust(long ? p.leap : p.hop));
  thrust(p.hop);
  thrust(p.leap);

  const whip = [[0, 0], [0, 0]];
  const shown = [0, 0];
  let eyes = 1, blink = 0, seen = 0, round = 0;
  /** Recoil of the pods, a spring: [push, speed]; and the lit count it has answered. */
  const kick = [0, 0];
  let lit = 0;
  /** The piston as it left the ground, and how long ago. */
  let left = null, since = 0;
  let lastFoot = null;

  /** The tracks' frame: where the point under its middle is, and its turn, without the heading. */
  function frame() {
    const [x, y, z, ahead, aside] = physics.onPlate(0, 0, 0);
    return { x, y, z, ahead, aside, q: mul(quat(-s.tilt[0]), quat(0, -s.tilt[1])) };
  }
  /** The body over the tracks, as the rig wants it. */
  function posture() {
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
  function piston(c) {
    if (left) {
      const k = 1 - smooth(0, 0.4, since);
      const spring = Math.exp(-6 * since) * Math.cos(11 * since) * (1 - smooth(0.5, 0.8, since));
      return { back: PISTON_REST + (left.back - PISTON_REST) * k, aside: left.aside * k, stroke: left.stroke * spring, foot: left.foot * k };
    }
    const planted = s.phase === 'push', foot = planted ? s.foot : physics.footing();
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

  function pose() {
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
      j[name].q = mul(heading(steer + shiver), quat(j[name].rx + 0.7 * shiver));
    });
    // Where the tracks' frame stands is the page's business; what is left is its height, its tilt and what the tilt moves aside.
    j.root = { move: [base.aside / px, -base.ahead / px, base.y / px], q: base.q };
    const body = mul(heading(c.twist), quat(c.pitch, c.roll)), level = inverse(body);
    j.body.q = body;
    // The body leans over legs that stay upright, or they would come off the tracks' pivots.
    for (const side of ['L', 'R']) j[`thigh_${side}`].q = mul(level, quat(j[`thigh_${side}`].rx + c.pitch));
    if (leg) {
      const hung = quat(leg.back, leg.aside);
      j.piston.q = mul(level, hung);
      j.foot.q = mul(mul(inverse(hung), left ? [0, 0, 0, 1] : inverse(base.q)), heading(leg.foot));
    }
    return { joints: joints.map((joint) => ({ name: joint.name, ...placeJoint(joint, j[joint.name], unit) })), belts };
  }

  function follow(dt) {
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
    const wide = { crouch: 0.5, push: 0.5, air: 1.12, fall: 1.12, down: 0.4, rise: 1.15 }[s.phase] || 1 - 0.3 * s.burn;
    eyes += ((blink > 0 ? 0.12 : wide) - eyes) * (1 - Math.exp(-dt * (blink > 0 ? 45 : 18)));
    const n = Math.ceil(dt * 240);
    const felt = Math.max(-9000, Math.min(16000, s.heave / px)) + Math.max(-12, Math.min(12, s.surge)) * (4 / px);
    for (let i = 0; i < n; i++) R.stepWhip(whip, felt, dt / n);
  }

  return {
    /** The physics' numbers, live: change one with tune(). */
    tuning: p,
    tune(changes) {
      Object.assign(p, changes);
      // The push for a height depends on the springs.
      if ('bounce' in changes || 'damping' in changes) found = {};
      thrust(p.hop);
      thrust(p.leap);
    },
    /** input: { drive, turn: −1 to 1, left is positive, jump, boost: held or not }. A short jump hops, a long one leaps. */
    update(dt, input) {
      const n = Math.max(1, Math.ceil(dt * 120));
      for (let i = 0; i < n; i++) {
        physics.update(dt / n, input);
        follow(dt / n);
      }
    },
    /** Puts the robot at rest somewhere: x, z in game units. */
    place(x, z, turn = 0) {
      physics.place(x * METRES, z * METRES, turn);
    },
    /** { joints: [{ name, translation, rotation, scale }], belts: [left, right] }, belts as solve() gives them. */
    pose,
    /** Its place on the ground, its turn about the up axis and what it is doing. */
    state: () => ({
      x: s.x / METRES, z: s.z / METRES, y: s.plate / METRES, heading: s.heading,
      vx: s.v[0] / METRES, vz: s.v[1] / METRES,
      speed: (s.v[0] * Math.sin(s.heading) + s.v[1] * Math.cos(s.heading)) / METRES, turn: s.turn,
      aside: (s.v[0] * Math.cos(s.heading) - s.v[1] * Math.sin(s.heading)) / METRES,
      /** Belt run on each side, and one link of it. */
      tracks: s.run.map((run) => run / METRES), link: linkPitch,
      /** 'ground', 'crouch', 'push' (the foot is down), 'air' after a jump, 'fall' off an edge, 'down' on its side, 'rise' getting up. */
      phase: s.phase,
      /** 0 to 1: how hard the motors pull, how much the rubber slides, how hard the last landing or wall was; and walls hit. */
      load: s.load, slip: s.slip, impact: s.impact, bumps: s.bumps,
      tilt: [...s.tilt], lean: [...s.lean],
      /** Boosters, 0 to 1: lined up, thrust and fuel; whether the tank must fill before they light again; times lit. */
      spool: s.spool, burn: s.burn, fuel: s.fuel, dry: s.dry, lit: s.lit,
    }),
    /** Where flames belong: the joint, the mouth's place and direction in that joint's frame, and its radius. */
    jets: R.PODS.map(({ nozzle, axis, size }) => ({ joint: nozzle, at: [0, 0, 0], dir: axes(axis), radius: 25 * size * unit })),
  };
}
