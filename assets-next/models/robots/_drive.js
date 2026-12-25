// Drives the robot live: throttle, steering and jumps in, every joint out. The clips' linkages and timings with the
// fixed parts replaced by the robot's own speed, so any mix of moves works. No three.js in here.
//
// Inside, lengths are the rig's pixels with y pointing back; positions, speeds and joints come out in game units
// and glTF axes (the robot faces +z, its left is +x).
import { quat, placeJoint, restJoints } from '../../kit/joints.js';
import * as R from './_rig.js';

const { BODY, FOOT_H, FOOT_LEN, PISTON, PISTON_REST, smooth } = R;

/** Game units and radians per second. */
export const TUNING = {
  forward: 0.3, back: 0.16,
  /** The fastest a belt may run: at 60 frames a second much more would seem to run backwards. */
  track: 0.36,
  /** Turn rate on the spot and at full speed. */
  spin: 2.4, turn: 1.4,
  gather: 0.38, coast: 0.5, brake: 0.7, steer: 9,
};
/** Body lean per pixel/s² of acceleration, and the spring that carries it. */
const LEAN = 7e-5, LEAN_W = 10, LEAN_ZETA = 0.35;
/** The foot stands this share of its time on the ground ahead of the piston's mount, so both ends slant alike. */
const LEAD = 0.36;
/** How long the planted foot waits before the push, standing and at full speed. */
const HOLD = [0.12, 0.06];
/** A second jump may start this long after a landing. */
const AGAIN = 0.5;
const TRACK = (R.TRACK_X[0] + R.TRACK_X[1]) / 2;
const STEP = 1 / 120;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const turnZ = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const mul = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by,
  aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw,
  aw * bw - ax * bx - ay * by - az * bz,
];
const inverse = ([x, y, z, w]) => [-x, -y, -z, w];
const heading = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];

/** The piston's mount in the robot's frame. */
function mountAt(z, pitch, roll) {
  const arm = R.rot([PISTON[0] - BODY[0], PISTON[1] - BODY[1]], pitch);
  return [arm[1] * Math.sin(roll), BODY[0] + arm[0], BODY[1] + z + arm[1] * Math.cos(roll)];
}
/** The ground covered in t seconds, in the frame the robot starts from. */
function arc(v, w, t) {
  return { move: turnZ([0, -v * t], (w * t) / 2), turn: w * t };
}
/** Where the foot should land, in the robot's frame, when it stays down for `span` seconds. */
function footing(v, w, span) {
  const { move, turn } = arc(v, w, LEAD * span);
  const under = turnZ([0, PISTON[0]], turn);
  return { at: [move[0] + under[0], move[1] + under[1]], turn };
}
/** The jump that suits a speed: the faster, the shorter the foot stays, and the more height its slant costs. */
function planAt(v, w, top) {
  const hold = HOLD[0] + (HOLD[1] - HOLD[0]) * Math.min(1, Math.abs(v) / top);
  let plan = R.planJump({ hold });
  for (let i = 0; i < 3; i++) {
    const span = plan.times.launch - plan.times.plant;
    const foot = footing(v, w, span), gone = arc(v, w, span);
    const left = turnZ([foot.at[0] - gone.move[0], foot.at[1] - gone.move[1]], -gone.turn);
    const slant = Math.hypot(left[0], left[1] - mountAt(0, R.LAUNCH_PITCH, 0)[1]);
    plan = R.planJump({ hold, drop: R.LAUNCH_REACH - Math.sqrt(R.LAUNCH_REACH ** 2 - slant ** 2) });
  }
  return plan;
}

/** linkPitch: one track link in game units, as the manifest gives it. */
export function createDriver({ linkPitch }) {
  const unit = linkPitch / R.PITCH;
  const T = Object.fromEntries(Object.entries(TUNING).map(([k, v]) => [k, ['spin', 'turn', 'steer'].includes(k) ? v : v / unit]));
  const joints = restJoints(R.BONES);
  const at = [0, 0];
  let facing = 0, v = 0, w = 0;
  let links = [0, 0], round = 0, rumble = 0;
  /** [value, speed] */
  const pitch = [0, 0], roll = [0, 0], whip = [[0, 0], [0, 0]];
  /** { t, plan, foot: the planted foot in the world, left: the piston as it left the ground } */
  let jump = null, last = null;

  const airborne = () => !!jump && jump.t >= jump.plan.times.launch && jump.t < jump.plan.times.land;
  const planted = () => !!jump && jump.t >= jump.plan.times.plant && jump.t < jump.plan.times.launch;

  function swing(state, target, h) {
    state[1] += h * (LEAN_W ** 2 * (target - state[0]) - 2 * LEAN_ZETA * LEAN_W * state[1]);
    state[0] += h * state[1];
  }

  function step(h, input) {
    let push = 0;
    // A foot on the ground grips it and nothing grips in the air: either way the robot keeps its speed and turn.
    if (!planted() && !airborne()) {
      const wantW = input.turn * (T.spin + (T.turn - T.spin) * Math.min(1, Math.abs(v) / T.forward));
      w += (wantW - w) * (1 - Math.exp(-T.steer * h));
      const spare = T.track - Math.abs(w) * TRACK;
      const wantV = input.drive * Math.min(input.drive > 0 ? T.forward : T.back, spare);
      const limit = !input.drive ? T.coast : wantV * v < 0 ? T.brake : Math.abs(wantV) > Math.abs(v) ? T.gather : T.brake;
      push = clamp((wantV - v) * 9, -limit, limit);
      v += push * h;
    }
    const mid = facing + (w * h) / 2;
    at[0] += Math.sin(mid) * v * h;
    at[1] -= Math.cos(mid) * v * h;
    facing += w * h;
    const belts = [v - w * TRACK, v + w * TRACK];
    links = links.map((n, i) => n + (belts[i] * h) / R.PITCH);
    const pace = (Math.abs(belts[0]) + Math.abs(belts[1])) / 2;
    round += (pace * h) / R.RIDE_TRAVEL;
    rumble = Math.min(1.2, pace / R.RIDE_SPEED);

    swing(pitch, -push * LEAN, h);
    swing(roll, planted() || airborne() ? 0 : -v * w * LEAN, h);
    R.stepWhip(whip, (jump ? jump.plan.heave(jump.t) : 0) + push * 4, h);

    if (last && (last.t += h) >= last.plan.times.end) last = null;
    if (jump) {
      const { plant, launch, end } = jump.plan.times;
      const before = jump.t;
      jump.t += h;
      if (before < plant && jump.t >= plant) {
        jump.plan = planAt(v, w, T.forward);
        const foot = footing(v, w, jump.plan.times.launch - plant), reach = turnZ(foot.at, facing);
        jump.foot = { at: [at[0] + reach[0], at[1] + reach[1]], turn: facing + foot.turn };
      } else if (before < launch && jump.t >= launch) jump.left = piston(launch);
      if (jump.t >= end) jump = null;
    }
    if (input.jump && (!jump || jump.t > jump.plan.times.land + AGAIN)) {
      last = jump;
      jump = { t: 0, plan: planAt(v, w, T.forward), foot: null, left: null };
    }
  }

  /** Everything but the piston at `t` of the jump. */
  function controls(t = jump?.t) {
    const shake = R.rideShake(round);
    const c = { lift: 0, z: 0, pitch: 0, bogie: 0, eyes: 1 };
    let calm = 1, loose = 1;
    for (const [other, time] of [[last, last?.t], [jump, t]]) {
      if (!other) continue;
      const { land } = other.plan.times;
      const own = other.plan.controls(time);
      c.z += own.z;
      c.pitch += own.pitch;
      c.lift += own.lift;
      c.bogie += own.bogie;
      c.eyes = last && jump ? Math.min(c.eyes, own.eyes) : own.eyes;
      calm = Math.min(calm, Math.max(1 - smooth(0, 0.28, time), smooth(land + 0.1, land + 0.7, time)));
      loose = Math.min(loose, Math.max(1 - smooth(0, 0.28, time), smooth(land, land + 0.3, time)));
    }
    const k = rumble * calm;
    c.z += shake.z * k;
    c.pitch += shake.pitch * k + pitch[0] * loose;
    c.roll = shake.roll * k + roll[0] * loose;
    c.piston = PISTON_REST + (shake.piston - PISTON_REST) * k;
    c.stroke = shake.stroke * k;
    c.whip = whipOf(shake, k);
    return c;
  }
  const whipOf = (shake, k) => R.whipBend(whip).map((x, i) => x + shake.whip[i] * k);

  /** The piston's lean back, its lean aside, its stroke and the foot's turn against the robot. */
  function piston(t = jump.t) {
    const { plant, launch } = jump.plan.times;
    if (t > launch && jump.left) {
      const k = 1 - smooth(launch, launch + 0.4, t), { left } = jump;
      return { back: PISTON_REST + (left.back - PISTON_REST) * k, aside: left.aside * k, stroke: left.stroke * jump.plan.retract(t), turn: left.turn * k };
    }
    const c = controls(t);
    let foot;
    if (jump.foot) {
      const { at: spot, turn } = jump.foot;
      foot = { at: turnZ([spot[0] - at[0], spot[1] - at[1]], -facing), turn: turn - facing };
    } else foot = footing(v, w, launch - plant);
    const mount = mountAt(c.z, c.pitch, c.roll);
    const d = [foot.at[0] - mount[0], foot.at[1] - mount[1], FOOT_H - c.lift - mount[2]];
    const reach = Math.hypot(...d);
    const aimed = smooth(0.02, plant, t);
    return {
      back: PISTON_REST + (Math.asin(d[1] / reach) - PISTON_REST) * aimed,
      aside: Math.atan2(-d[0], -d[2]) * aimed,
      stroke: (reach - FOOT_LEN) * smooth(0.06, plant, t),
      turn: foot.turn * aimed,
    };
  }

  function pose() {
    const c = controls();
    const leg = jump && jump.t < jump.plan.times.launch + 0.8 ? piston() : null;
    if (leg) c.stroke = leg.stroke;
    const { joints: j, belts } = R.solve({ ...c, links });
    const level = inverse(quat(c.pitch, c.roll));
    // The body leans over legs that stay upright, or they would come off the tracks' pivots.
    for (const side of ['L', 'R']) j[`thigh_${side}`].q = mul(level, quat(j[`thigh_${side}`].rx + c.pitch));
    if (leg) {
      const hung = quat(leg.back, leg.aside);
      j.piston.q = mul(level, hung);
      j.foot.q = mul(inverse(hung), heading(leg.turn));
    }
    return { joints: joints.map((joint) => ({ name: joint.name, ...placeJoint(joint, j[joint.name], unit) })), belts };
  }

  return {
    /** input: { drive, turn: −1 to 1, left is positive, jump: held or not }. */
    update(dt, input) {
      const n = Math.ceil(dt / STEP - 1e-6);
      for (let i = 0; i < n; i++) step(dt / n, input);
    },
    /** { joints: [{ name, translation, rotation, scale }], belts: [left, right] }, belts as solve() gives them. */
    pose,
    /** The robot's place on the ground, its turn about the up axis and what it is doing. */
    state: () => ({
      x: at[0] * unit, z: -at[1] * unit, heading: facing,
      speed: v * unit, turn: w,
      /** Ground run over by each belt, and one link of it. */
      tracks: links.map((n) => n * linkPitch), link: linkPitch,
      lift: jump ? jump.plan.controls(jump.t).lift * unit : 0,
      phase: planted() ? 'push' : airborne() ? 'air' : jump && jump.t < jump.plan.times.plant ? 'crouch' : 'ground',
    }),
  };
}
