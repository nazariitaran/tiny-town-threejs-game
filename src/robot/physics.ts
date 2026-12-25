// The robot as two sprung masses on two belts. Motors turn the belts, the belts grip or slip under each patch of track,
// and that moves a heavy body on soft legs; a piston throws the body up and the legs then pull the tracks after it.
//
// SI units. Forward, left and up are the robot's own axes; heading turns left. Pitch is nose up, roll is left side up.
// The plate is the pair of tracks as one stiff frame.
import { STEP, World } from './world';

export const G = 9.81;
const BODY = 360, PLATE = 140, MASS = BODY + PLATE, SHARED = (BODY * PLATE) / MASS;
const YAW_INERTIA = 250, BODY_INERTIA = [110, 130], PLATE_INERTIA = [30, 90];
/** Middle of each track from the robot's; the straight run between the end wheels; their radius. */
const GAUGE = 0.7565, RUN = 0.604, WHEEL = 0.242;
/** The plate's centre of mass over the ground, the legs' pivots over that, the body's centre over the pivots. */
const PLATE_UP = 0.35, PIVOT_UP = 0.14, BODY_UP = 0.7;
/** The height that counts when it leans too far: as if the batteries sat low, or its true height would tip it off a kerb. */
const TOPPLE = 0.35;
/** Half the robot on the plan, for walls. */
const HULL = [0.92, 0.845];
/** Its top, without the antenna, over the ground. */
const TALL = 1.86;
/** The foot tucked between the tracks: the robot can come to rest on it. */
const BELLY = { up: 0.2, at: [-0.4, 0, 0.4], grip: 0.35 };

export interface RobotInput {
  /** −1 to 1. */
  drive: number;
  /** −1 to 1, left is positive. */
  turn: number;
  /** Held or not. A short jump hops, a long one leaps. */
  jump: boolean;
  boost: boolean;
}
type Pair = [number, number];
/** 'crouch', 'push' (the foot is down), 'air' after a jump, 'fall' off an edge, 'down' on its side, 'rise' getting up. */
export type RobotPhase = 'ground' | 'crouch' | 'push' | 'air' | 'fall' | 'down' | 'rise';
export interface Foothold {
  x: number;
  z: number;
  h: number;
  heading: number;
}
interface Patch {
  /** 0 left, 1 right, −1 the belly. */
  side: number;
  i: number;
  f: number;
  l: number;
  u: number;
  wheel: number;
  shear: Pair;
  load: number;
}

export const TUNING = {
  /** Top speeds forward and back, and how much faster or slower than that each belt runs to turn. */
  speed: 6.5, reverse: 3, steer: 2.4,
  /** Motor pull and brake per kilogram of robot. */
  pull: 6.5, brake: 5,
  grip: 1,
  /** The side pull it steers for at speed, in m/s², and how much more its tracks hold sideways than along. */
  corner: 12, edge: 1.9,
  /** The share of a side pull that leans it, so that a tight turn does not tip it over. */
  rolls: 0.47,
  /** The share of the boosters' top speed that a full turn costs. */
  slow: 0.25,
  /** Springs, in cycles a second and share of critical damping: heave, pitch, roll. */
  bounce: 1.6, sway: 1.25, damping: 0.4,
  /** How far the tracks clear the ground after a tap and after a long press. */
  hop: 0.55, leap: 1.25,
  /** What the robot can do about its flight: push along (m/s²) up to a speed, and turn (rad/s²). */
  airPush: 2.5, airSpeed: 3.5, airTurn: 1.2,
  /** Boosters: push in m/s², the speed at which it is spent, seconds of fuel and seconds to fill up again. */
  boost: 12, boostSpeed: 14, tank: 5, refill: 4,
};
/** Seconds the pods take to line up before they light, and to reach full thrust and die down. */
const SPOOL = 0.12, LIGHT = 0.07, DIE = 0.16;
/** Seconds without burning before the tank fills, and how full an emptied one must be to light again, on a new press. */
const REST = 0.5, RELIGHT = 0.3;
/** The share of the thrust that holds it up in the air: the small pods point down. */
const FLOAT = 0.3;
/** How far the pods swing aside to steer, and how far behind the middle they push. */
export const VECTOR = 0.2;
const TAIL = 0.9;
/** How much sharper it turns with the pods' help: enough to lift a track. */
const WHIP = 1.23;
/** What holds a turn steady: how hard it corrects, and its most in rad/s². */
const STEADY = 12, STEADIER = 8;

/** Leg travel from rest: where the top stop starts and ends, the same for the bump stop, and the crouch. */
const TOP = 0.1, TOP_END = 0.143, BUMP = -0.07, BUMP_END = -0.165, CROUCHED = -0.12;
export const CROUCH_TIME = 0.2;
const RAMP = 0.04, FADE = 0.45;
/** The fastest the robot passes over a planted foot, in m/s: any faster and the piston would not reach. */
const STRIDE = 3.2;
/** Mount to ankle, piston fully out, and the ankle over the sole. */
export const REACH = 0.9927, ANKLE_UP = 0.1332;
/** The piston's mount in the body: forward, and over the ground at rest. */
export const MOUNT = [0.2537, 0.85];
/** Seconds a press waits for the ground, and seconds after an edge in which the ground still counts. */
const BUFFER = 0.15, LATE = 0.1;
const TUCK = 0.05, REACHING = 0.135;
/** Contact stiffness of the tracks on the ground, and the depth beyond which it pushes no harder. */
const FIRM = 150, FIRM_DAMPING = 0.6, DEEP = 0.012;
/** Load that still adds grip: the spike of a landing does not, so a crooked one skids. */
const GRIPPING = 1.4 * MASS * G;
/** Treads dig into a slope, a windscreen's or a low roof's, up to about 37°; anything steeper is a slide. */
const bite = (steep: number): number => 1 + 0.6 * steep * clamp((0.85 - steep) / 0.1, 0, 1);
/** How far rubber shears before it slides. */
const SHEAR = 0.015;
/** How long it hangs over an edge before it slips off. */
const HANGING = 0.35;
export const SUBSTEP = 1 / 480;

/** Tipped further than OVER it is a loose body until it is back within UPRIGHT, in radians. */
const OVER = 0.75, UPRIGHT = 0.5;
/** A track is this much wider on each side of its middle, which is what it tips over. */
const EDGE = 0.16;
/** What it lands on when it falls over: forward, left and up from under its middle, one side of it. */
const SHELL = [[0.62, 0.9, 0.05], [-0.62, 0.9, 0.05], [0.6, 0.93, 0.32], [-0.6, 0.93, 0.32], [0.6, 0.61, 1.35], [-0.6, 0.61, 1.35], [0.4, 0.57, 1.72], [-0.6, 0.57, 1.72], [0.2, 0.25, 1.86], [-0.3, 0.25, 1.86]]
  .flatMap(([f, l, u]) => [
    [f, l, u],
    [f, -l, u],
  ]);
/** Its own middle of mass over the plate's, its inertia about it in pitch and roll, and how its shell slides. */
const MIDDLE = 0.6, TUMBLE_INERTIA = [230, 290], SCRAPE = 0.8;
/** Seconds it lies still before it kicks itself up, and the wind-up for that. */
const DAZED = 0.35, WIND_UP = 0.22;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export type Tuning = { [K in keyof typeof TUNING]: number };
export type Physics = ReturnType<typeof createPhysics>;

export function createPhysics(world: World, tuning: Partial<Tuning> = {}) {
  const p: Tuning = { ...TUNING, ...tuning };
  const patches: Patch[] = [];
  for (const side of [0, 1]) {
    for (let i = 0; i < 6; i++) patches.push({ side, i, f: RUN - (i * RUN) / 2.5, l: side ? -GAUGE : GAUGE, u: 0, wheel: i === 0 ? 1 : i === 5 ? -1 : 0, shear: [0, 0], load: 0 });
  }
  for (const f of BELLY.at) patches.push({ side: -1, i: 0, f, l: 0, u: BELLY.up, wheel: 0, shear: [0, 0], load: 0 });

  const s = {
    x: 0, z: 0, heading: 0,
    /** Over the ground, along x and z. */
    v: [0, 0] as Pair, turn: 0,
    /** Heights over rest on level ground, and their speeds. */
    body: 0, bodyV: 0, plate: 0, plateV: 0,
    /** [pitch, roll] and their rates. */
    lean: [0, 0] as Pair, leanV: [0, 0] as Pair, tilt: [0, 0] as Pair, tiltV: [0, 0] as Pair,
    twist: 0, twistV: 0,
    belt: [0, 0] as Pair, torque: [0, 0] as Pair, run: [0, 0] as Pair,
    /** 'down' once it has gone over, 'rise' while it gets up; and how often it has fallen. */
    phase: 'ground' as RobotPhase, time: 0, clock: 0, falls: 0,
    /** { x, z, h, heading } where the foot stands during the push. */
    foot: null as Foothold | null, thrust: 0,
    /** Acceleration felt by the body: forward and up. */
    surge: 0, heave: 0,
    load: 0, slip: 0, impact: 0, bumps: 0, landed: 0,
    /** Boosters: lined up, thrust and fuel, each 0 to 1; swung aside, −1 to 1; run dry; and how often they have lit. */
    spool: 0, vector: 0, burn: 0, fuel: 1, dry: false, lit: 0,
  };
  let idle = REST;
  let grounded = 1, waiting = 0, pressed = false, quiet = 0, ledge = 0, start = 0;
  let forces: ((long: boolean) => number) | null = null;

  const facing: Pair = [0, 1];
  const forward = (): Pair => {
    facing[0] = Math.sin(s.heading);
    facing[1] = Math.cos(s.heading);
    return facing;
  };

  /** A point of the plate, given from under its middle, in the world: x, height, z. */
  function onPlate(f: number, l: number, u: number, out: number[] = []): number[] {
    const [ct, st, cr, sr] = [Math.cos(s.tilt[0]), Math.sin(s.tilt[0]), Math.cos(s.tilt[1]), Math.sin(s.tilt[1])];
    const up = l * sr + (u - PLATE_UP) * cr;
    const ahead = f * ct - up * st, left = l * cr - (u - PLATE_UP) * sr;
    const [fx, fz] = [Math.sin(s.heading), Math.cos(s.heading)];
    out[0] = s.x + ahead * fx + left * fz;
    out[1] = s.plate + PLATE_UP + f * st + up * ct;
    out[2] = s.z + ahead * fz - left * fx;
    out[3] = ahead;
    out[4] = left;
    return out;
  }
  const at: number[] = [];

  /** The share of its speed at which the robot passes over its foot; the rest the foot skids along. */
  const planted = () => Math.min(1, STRIDE / Math.max(1e-6, Math.hypot(s.v[0], s.v[1])));

  /** The way the foot goes down at this speed: under the mount, and ahead of it so that it does not brake the robot. */
  function footing(): Foothold {
    const [fx, fz] = forward();
    const ahead = s.v[0] * fx + s.v[1] * fz, aside = s.v[0] * fz - s.v[1] * fx;
    let best: Foothold | null = null;
    // Over an edge the foot feels for the nearest place that holds it.
    for (const reach of [0, -0.15, 0.15, -0.3, -0.45, -0.6, -0.75]) {
      const lead = 0.083 * planted(), f = MOUNT[0] + lead * ahead + reach, l = lead * aside;
      const x = s.x + f * fx + l * fz, z = s.z + f * fz - l * fx;
      const h = world.ground(x, z, s.plate + STEP).h;
      if (h > s.plate - 0.2) return { x, z, h, heading: s.heading };
      best ??= { x, z, h: s.plate - 0.1, heading: s.heading };
    }
    return best!;
  }
  function mount(out: number[] = []): number[] {
    const [fx, fz] = forward();
    out[0] = s.x + MOUNT[0] * fx;
    out[1] = MOUNT[1] + s.body;
    out[2] = s.z + MOUNT[0] * fz;
    return out;
  }
  const mounted: number[] = [];
  function pistonLength(foot: Foothold): number {
    mount(mounted);
    return Math.hypot(mounted[0] - foot.x, mounted[1] - foot.h - ANKLE_UP, mounted[2] - foot.z);
  }

  function enter(phase: RobotPhase): void {
    s.phase = phase;
    s.time = 0;
  }
  let turnBefore = 0;
  /** The share of the tracks' load that grips, from the step before. */
  let useful = 1;
  /** Seconds spent hanging over an edge with nothing under the low side. */
  let hung = 0;
  /** Seconds spent squeezed between walls. */
  let squeezed = 0;

  /** Off its balance: how deep the shell was in the ground when it went over, how long it has lain, and tries to get up. */
  let sunk = 0, lain = 0, tries = 0;
  const touching = SHELL.map(() => false);

  function topple(): void {
    s.foot = null;
    s.falls++;
    enter('down');
    lain = tries = hung = squeezed = 0;
    sunk = 0;
    for (const [f, l, u] of SHELL) {
      onPlate(f, l, u, at);
      sunk = Math.max(sunk, world.ground(at[0], at[2], at[1] + STEP).h - at[1]);
    }
    s.plateV = (BODY * s.bodyV + PLATE * s.plateV) / MASS;
    s.tiltV[1] = 0.7 * s.leanV[1] + 0.3 * s.tiltV[1];
    touching.fill(true);
  }

  /** Lying or rolling: one stiff body that lands on its shell. Its plate stays the point the pose hangs on. */
  function tumble(h: number, input: RobotInput): void {
    s.time += h;
    s.clock += h;
    boosters(h, input);
    const [fx, fz] = forward();
    const ahead = s.v[0] * fx + s.v[1] * fz, aside = s.v[0] * fz - s.v[1] * fx;
    const roll = s.tilt[1], w = s.tiltV[1], middleL = -MIDDLE * Math.sin(roll), middleU = MIDDLE * Math.cos(roll);
    sunk *= Math.exp(-h / 0.08);
    let lift = 0, pitchT = 0, rollT = 0, yawT = 0, pull = 0, drift = 0, hardest = 0, low = Infinity, right = 0, left = 0;
    SHELL.forEach(([f, l, u], i) => {
      onPlate(f, l, u, at);
      const arm = at[3], out = at[4] - middleL, up = at[1] - s.plate - PLATE_UP - middleU;
      low = Math.min(low, at[1]);
      right = Math.min(right, at[4]);
      left = Math.max(left, at[4]);
      const hit = world.ground(at[0], at[2], at[1] + STEP), gap = at[1] + sunk - hit.h;
      const rise = s.plateV + w * out + s.tiltV[0] * arm - (s.v[0] * hit.sx + s.v[1] * hit.sz);
      if (gap >= 0) {
        if (gap > 0.03) touching[i] = false;
        return;
      }
      if (!touching[i]) hardest = Math.max(hardest, -rise);
      touching[i] = true;
      const load = Math.max(0, 4e5 * Math.min(0.04, -gap) - 7000 * rise);
      const slideF = ahead - s.turn * out, slideL = aside - w * up + s.turn * arm;
      const rub = (-SCRAPE * load) / Math.max(0.15, Math.hypot(slideF, slideL));
      lift += load;
      pitchT += load * arm;
      rollT += load * out - rub * slideL * up;
      yawT += arm * rub * slideL - out * rub * slideF;
      pull += rub * slideF - load * (hit.sx * fx + hit.sz * fz);
      drift += rub * slideL - load * (hit.sx * fz - hit.sz * fx);
    });
    if (hardest > 0.5 && quiet <= 0) {
      s.bumps++;
      s.impact = clamp(hardest / 3.5, 0.15, 1);
      quiet = 0.12;
    }
    quiet -= h;

    const still = lift > 0 && Math.hypot(ahead, aside) < 3 && Math.abs(w) < 0.6;
    lain = still ? lain + h : 0;
    if (s.phase === 'down' && lain > (input.jump && !pressed ? 0.05 : DAZED)) enter('rise');
    pressed = !!input.jump;
    let heave = 0, spun = 0;
    if (s.phase === 'rise' && s.time > WIND_UP) {
      // It throws its weight over; what cannot be got up from, wedged against something, is lifted out in the end.
      const pace = -Math.sign(roll) * Math.min(4, 4 * Math.abs(roll));
      spun = clamp(22 * (pace - w), -45 - 15 * tries, 45 + 15 * tries);
      heave = tries * 6;
      if (s.time > 1) {
        tries++;
        enter('rise');
      }
    }
    const ax = (pull * fx + drift * fz) / MASS, az = (pull * fz - drift * fx) / MASS;
    s.v[0] += ax * h;
    s.v[1] += az * h;
    s.turn = (s.turn + ((0.5 * yawT) / YAW_INERTIA) * h) * Math.exp(-1.5 * h);
    s.tiltV[0] = clamp(s.tiltV[0] + h * (pitchT / TUMBLE_INERTIA[0] - 40 * s.tilt[0] - 9 * s.tiltV[0]), -6, 6);
    s.tiltV[1] = clamp(w + h * (rollT / TUMBLE_INERTIA[1] + spun - 0.4 * w), -12, 12);
    const up = (lift / MASS - G + heave) * h;
    s.plateV += up;

    // The outline on the plan, longer to the side it lies on, against walls.
    const over = (left + right) / 2;
    world.overlaps(s.x + over * fz, s.z - over * fx, s.heading, (left - right) / 2, HULL[1], (o) => {
      if (o.h <= low + STEP || o.bottom > low + 0.5) return;
      const out = Math.min(3 * h, Math.max(0, o.depth - 0.002) * 0.5);
      s.x += o.nx * out;
      s.z += o.nz * out;
      const into = s.v[0] * o.nx + s.v[1] * o.nz;
      if (into >= 0) return;
      s.v[0] -= 1.2 * into * o.nx;
      s.v[1] -= 1.2 * into * o.nz;
      if (into < -0.6 && quiet <= 0) {
        s.bumps++;
        s.impact = clamp(-into / 4, 0.15, 1);
        quiet = 0.15;
      }
    });

    s.x += s.v[0] * h;
    s.z += s.v[1] * h;
    s.heading += s.turn * h;
    s.tilt[0] = clamp(s.tilt[0] + s.tiltV[0] * h, -0.6, 0.6);
    s.tilt[1] += s.tiltV[1] * h;
    // The mass moves straight; the point the pose hangs on swings about it.
    const swungL = middleL + MIDDLE * Math.sin(s.tilt[1]), swungU = middleU - MIDDLE * Math.cos(s.tilt[1]);
    s.x += swungL * fz;
    s.z -= swungL * fx;
    s.plate += s.plateV * h + swungU;
    if (Math.abs(s.tilt[1]) > Math.PI) s.tilt[1] -= 2 * Math.PI * Math.sign(s.tilt[1]);

    // The body sways on its legs: away for the wind-up, then ahead of the tracks.
    const rising = s.phase === 'rise', way = Math.sign(s.tilt[1]);
    const sway = rising ? (s.time < WIND_UP ? 0.16 : -0.22) * way : clamp(-0.03 * (rollT / TUMBLE_INERTIA[1]), -0.12, 0.12);
    const bent = s.lean[1] - roll > Math.PI ? s.lean[1] - roll - 2 * Math.PI : s.lean[1] - roll < -Math.PI ? s.lean[1] - roll + 2 * Math.PI : s.lean[1] - roll;
    const ease = 1 - Math.exp(-14 * h);
    s.lean[1] = s.tilt[1] + bent + (sway - bent) * ease;
    s.lean[0] = s.tilt[0] + (s.lean[0] - s.tilt[0]) * (1 - ease);
    s.leanV[0] = s.tiltV[0];
    s.leanV[1] = s.tiltV[1];
    s.body = s.plate + (s.body - s.plate) * (1 - ease);
    s.bodyV = s.plateV;
    s.twist *= 1 - ease;
    s.twistV = 0;
    turnBefore = s.turn;
    s.heave = clamp(up / h, -30, 60);
    s.surge = ax * fx + az * fz;
    // The belts keep turning in the air, and do nothing.
    for (const k of [0, 1]) {
      s.belt[k] += (0.4 * p.speed * input.drive + (k ? 1 : -1) * 0.5 * p.steer * input.turn - s.belt[k]) * (1 - Math.exp(-4 * h));
      s.run[k] += s.belt[k] * h;
      s.torque[k] = 0;
    }
    s.load += (0 - s.load) * Math.min(1, h * 20);
    s.slip = 0;
    if (Math.abs(s.tilt[1]) < UPRIGHT) {
      for (const c of patches) c.shear[0] = c.shear[1] = c.load = 0;
      grounded = lift > 0 ? 0 : 1;
      waiting = 0;
      enter(lift > 0 ? 'ground' : 'fall');
    }
  }

  function boosters(h: number, input: RobotInput): void {
    const wanted = s.phase !== 'down' && s.phase !== 'rise' && !!input.boost && input.drive >= 0 && !s.dry;
    s.spool = clamp(s.spool + (wanted ? h / SPOOL : -h / 0.3), 0, 1);
    const firing = wanted && s.spool === 1;
    if (firing && idle > 0) s.lit++;
    idle = firing ? 0 : idle + h;
    s.burn = clamp(s.burn + (firing ? h / LIGHT : -h / DIE), 0, 1);
    if (firing) s.fuel -= h / p.tank;
    else if (idle > REST) s.fuel = Math.min(1, s.fuel + h / p.refill);
    if (s.fuel <= 0) {
      s.fuel = 0;
      s.dry = true;
    } else if (s.fuel > RELIGHT && !input.boost) s.dry = false;
  }

  function step(h: number, input: RobotInput): void {
    if (s.phase === 'down' || s.phase === 'rise') return tumble(h, input);
    boosters(h, input);
    // The boosters alone drive it forward: the tracks roll along instead of braking.
    const drive = s.burn > 0 && input.drive >= 0 ? Math.max(input.drive, s.burn) : input.drive;
    const w = 2 * Math.PI;
    const [fx, fz] = forward();
    const aloft = s.phase === 'air' || s.phase === 'fall';
    let ahead = s.v[0] * fx + s.v[1] * fz, aside = s.v[0] * fz - s.v[1] * fx;
    s.time += h;
    s.clock += h;

    // ---- the jump's phases
    if (input.jump && !pressed) waiting = BUFFER;
    pressed = !!input.jump;
    waiting -= h;
    if (waiting > 0 && ((s.phase === 'ground' && s.time > 0.04) || (s.phase === 'fall' && s.time < LATE))) {
      waiting = 0;
      enter('crouch');
    }
    if (s.phase === 'crouch' && s.time >= CROUCH_TIME) {
      const foot = footing();
      s.foot = foot;
      enter('push');
      mount(mounted);
      start = mounted[1] - foot.h - ANKLE_UP;
      // Work is what sets the height, so with less way to go it pushes harder.
      s.thrust = (forces ? forces(pressed) : s.thrust) * clamp(NOMINAL / Math.max(0.15, REACH - start), 0.7, 1.5);
    }

    // ---- the legs
    const q = s.body - s.plate, rate = s.bodyV - s.plateV;
    const wh = w * p.bounce;
    let leg;
    if (s.phase === 'crouch') leg = clamp(BODY * (G - 256 * (q - CROUCHED) - 28.8 * rate), 0.3 * BODY * G, 3 * BODY * G);
    else if (aloft) leg = -SHARED * (196 * (q - (s.bodyV > 0 && s.phase === 'air' ? TUCK : REACHING)) + 22.4 * rate);
    else {
      const damping = s.phase === 'push' ? 0.04 : p.damping * (rate < 0 ? 1.25 : 1.4);
      leg = BODY * (G - wh * wh * q) - 2 * damping * BODY * wh * rate;
      if (s.phase === 'push') leg = Math.max(0, leg);
    }
    if (q > TOP && !aloft) leg -= SHARED * (4900 * (q - TOP) + 70 * Math.max(0, rate));
    if (q < BUMP && s.phase !== 'crouch') leg += BODY * 2600 * (BUMP - q) ** 2;

    let push = 0, pushX = 0, pushZ = 0;
    const foot = s.foot;
    if (s.phase === 'push' && foot) {
      const skid = h * (1 - planted());
      foot.x += s.v[0] * skid;
      foot.z += s.v[1] * skid;
      const long = pistonLength(foot), up = mounted[1] - foot.h - ANKLE_UP;
      if (long >= REACH || s.time > 0.6) {
        s.foot = null;
        enter('air');
      } else {
        push = s.thrust * Math.min(1, s.time / RAMP) * (1 - FADE * clamp((up - start) / (REACH - start), 0, 1));
        const slant = (0.35 * push) / Math.max(0.3, mounted[1] - foot.h);
        pushX = clamp(mounted[0] - foot.x, -0.5, 0.5) * slant;
        pushZ = clamp(mounted[2] - foot.z, -0.5, 0.5) * slant;
      }
    }

    // ---- the tracks on the ground
    const stiff = (PLATE * FIRM * FIRM) / 12, soft = (2 * FIRM_DAMPING * FIRM * PLATE) / 12;
    let lift = 0, pitchT = 0, rollT = 0, pull = 0, drift = 0, yawT = 0, slopeX = 0, slopeZ = 0;
    let dragged = 0, front = 0, rear = 0, uphill = 0;
    const beltPull: Pair = [0, 0], borne: Pair = [0, 0];
    // Leaning, its weight comes over the low track, and it turns about that.
    const shifted = MIDDLE * Math.sin(s.tilt[1]);
    const edge = -EDGE * clamp(s.tilt[1] / 0.15, -1, 1);
    for (const c of patches) {
      onPlate(c.f, c.side < 0 ? c.l : c.l + edge, c.wheel ? WHEEL : c.u, at);
      const reachUp = at[1] - (c.wheel ? WHEEL : 0) + STEP;
      const hit = c.wheel ? world.wheel(at[0], at[1], at[2], WHEEL, fx * c.wheel, fz * c.wheel, reachUp) : world.ground(at[0], at[2], reachUp);
      const gap = c.wheel ? hit.gap : at[1] - hit.h;
      if (gap >= 0) {
        c.load = 0;
        c.shear[0] = c.shear[1] = 0;
        continue;
      }
      const arm = at[3], out = at[4];
      const rise = s.plateV + s.tiltV[0] * arm + s.tiltV[1] * out;
      // Going over an edge moves the ground up under the patch, which its spring must feel as closing speed.
      const rising = s.v[0] * hit.sx + s.v[1] * hit.sz, climb = hit.step ? clamp(rising, -1.5, 1.5) : rising;
      const load = Math.max(0, stiff * Math.min(DEEP, -gap) - soft * (rise - climb));
      c.load = load;
      lift += load;
      if (c.wheel > 0) front += load;
      if (c.wheel < 0) rear += load;
      pitchT += load * arm;
      rollT += load * out;
      const steep = Math.hypot(hit.sx, hit.sz), ease = hit.step ? Math.min(1, 0.6 / Math.max(0.6, steep)) * 1.1 : 1;
      slopeX -= load * hit.sx * ease;
      slopeZ -= load * hit.sz * ease;

      const belt = c.side < 0 ? 0 : s.belt[c.side], grip = (c.side < 0 ? BELLY.grip : p.grip * (hit.step ? 1 : bite(steep))) * (hung > HANGING ? 0.2 : 1);
      if (!hit.step) uphill += load * (hit.sx * fx + hit.sz * fz);
      const slideF = ahead - s.turn * (out + shifted) - belt, slideL = aside + s.turn * arm;
      // Rubber laid down fresh at the leading end carries its shear along with the belt.
      if (c.side >= 0) {
        const before = patches[c.side * 6 + c.i - Math.sign(belt)];
        const fresh = !before || before.side !== c.side || c.i - Math.sign(belt) < 0 || c.i - Math.sign(belt) > 5;
        const moved = Math.min(1, (Math.abs(belt) * h) / (RUN / 2.5));
        for (const k of [0, 1]) c.shear[k] += moved * ((fresh ? 0 : before.shear[k]) - c.shear[k]);
      }
      c.shear[0] += slideF * h;
      c.shear[1] += slideL * h;
      const far = Math.hypot(c.shear[0], c.shear[1]);
      if (far > SHEAR) for (const k of [0, 1]) c.shear[k] *= SHEAR / far;
      const damp = 1.2 * Math.sqrt((grip * G) / SHEAR) / G;
      const held = load * useful;
      const hold = c.side < 0 ? 1 : p.edge;
      let F = -held * ((grip / SHEAR) * c.shear[0] + damp * slideF), L = -held * hold * ((grip / SHEAR) * c.shear[1] + damp * slideL);
      const over = Math.hypot(F, L / hold) / (grip * held || 1);
      if (over > 1) {
        F /= over;
        L /= over;
      }
      pull += F;
      drift += L;
      yawT += arm * L - (out + shifted) * F;
      if (c.side >= 0) {
        beltPull[c.side] += F;
        borne[c.side] += load;
      }
      dragged += load * Math.hypot(slideF, slideL);
    }

    useful = Math.min(1, GRIPPING / Math.max(1, lift));

    // ---- motors and belts
    const wantV = drive > 0 ? Math.max(p.speed * drive, Math.min(ahead, p.boostSpeed) * s.burn) : p.reverse * drive;
    // The faster it goes, the wider it turns.
    const turning = input.turn * Math.min(p.steer / GAUGE, (p.corner * (1 + (WHIP - 1) * s.burn)) / Math.max(0.1, Math.hypot(ahead, aside)));
    const wantTurn = aloft ? turning * GAUGE : clamp(GAUGE * turning * 1.3, -p.steer, p.steer);
    const fastest = Math.max(p.speed, wantV) * 1.2;
    let effort = 0;
    for (const k of [0, 1]) {
      const u = s.belt[k], want = clamp(wantV + (k ? 1 : -1) * wantTurn, -fastest, fastest);
      // Geared low for a climb: the slope is paid for on top of the usual pull.
      const most = MASS * 0.5 * p.pull + 0.5 * Math.max(0, uphill * Math.sign(want));
      const limit = want === 0 ? MASS * 0.5 * (p.brake + (Math.abs(u) < 0.3 ? 2.5 : 0)) : want * u >= 0 && Math.abs(want) >= Math.abs(u) ? most * clamp(1 - Math.abs(u) / (2.5 * p.speed), 0, 1) : u > p.speed && want > 0 ? most * 0.4 : most;
      s.torque[k] += (clamp(5.5 * MASS * (want - u), -2 * limit, 2 * limit) - s.torque[k]) * (1 - Math.exp(-h / 0.05));
      const inertia = 0.1 * MASS, rolling = (0.145 * MASS * h) / inertia;
      let next = u + (h * (s.torque[k] - beltPull[k])) / inertia;
      next = Math.abs(next) < rolling ? 0 : next - Math.sign(next) * rolling;
      if (want === 0 && next * u < 0) next = s.torque[k] = 0;
      // Standing, the brake is a lock, or it would creep down a ramp.
      if (want === 0 && Math.abs(u) < 0.05 && Math.abs(beltPull[k]) < limit * 2) next = s.torque[k] = 0;
      s.belt[k] = next;
      s.run[k] += next * h;
      effort += Math.abs(s.torque[k]) / (4 * most);
    }

    // ---- everything moves
    const gainF = pull / MASS, gainL = drift / MASS;
    let ax = gainF * fx + gainL * fz + (slopeX + pushX) / MASS, az = gainF * fz - gainL * fx + (slopeZ + pushZ) / MASS;
    let spin = yawT / YAW_INERTIA;
    // Beached on its belly it could only spin its tracks, so it slips off towards the low side.
    const sideways = Math.abs(s.tilt[1]) > Math.abs(s.tilt[0]), low = sideways ? s.tilt[1] : s.tilt[0];
    const bare = sideways ? !borne[0] || !borne[1] : !front || !rear;
    if (aloft || !lift || Math.abs(low) < 0.3) hung = 0;
    else if (hung > HANGING || (bare && Math.abs(low) > 0.4 && Math.hypot(ahead, aside) < 0.3)) hung += h;
    else hung = 0;
    if (hung > HANGING) {
      const slide = -3 * Math.sign(low);
      ax += slide * (sideways ? fz : fx);
      az += slide * (sideways ? -fx : fz);
    }
    const fastestLit = p.boostSpeed * (1 - p.slow * Math.abs(s.vector));
    const speed = Math.hypot(ahead, aside), spent = clamp(1 - (fastestLit - speed) / 1.2, 0, 1.6);
    const thrust = p.boost * s.burn;
    // At full speed the air takes away what would make it faster still; pushing across its way only bends that.
    const lost = speed > 0 ? (thrust * spent * Math.max(0, ahead)) / speed ** 2 : 0;
    ax += thrust * fx - lost * s.v[0];
    az += thrust * fz - lost * s.v[1];
    s.vector += (input.turn * s.spool - s.vector) * Math.min(1, h * 12);
    // Swung aside they push the tail out, which is what steers it when the belts are at their limit.
    if (s.burn) spin += ((MASS * p.boost * s.burn * Math.sin(VECTOR) * TAIL) / YAW_INERTIA) * clamp(3 * (turning - s.turn), -1, 1) * Math.abs(s.vector);
    // Belts alone find a turn only by wavering about it.
    if (!aloft && lift > 0 && Math.hypot(ahead, aside) > 1) spin += clamp(STEADY * (turning - s.turn), -STEADIER, STEADIER) * Math.min(1, lift / (MASS * G));
    if (aloft) {
      // Running belts catch the lip of a wall they were held against and haul the robot over it.
      const hauled = ledge > 0;
      if (drive && ahead * Math.sign(drive) < (hauled ? 2 : p.airSpeed)) {
        const along = (hauled ? 9 : p.airPush) * drive;
        ax += along * fx;
        az += along * fz;
      }
      if (input.turn && s.turn * Math.sign(input.turn) < 1) spin += p.airTurn * input.turn;
    }
    s.v[0] += ax * h;
    s.v[1] += az * h;
    s.turn += spin * h;
    const jolt: Pair = [0, 0], pushed: Pair = [0, 0];
    let pushes = 0, tight = 0, inside = false;
    world.overlaps(s.x, s.z, s.heading, HULL[0], HULL[1], (o) => {
      const rx = o.x - s.x, rz = o.z - s.z;
      const f = clamp(rx * fx + rz * fz, -HULL[1], HULL[1]), l = clamp(rx * fz - rz * fx, -HULL[0], HULL[0]);
      const under = s.plate + f * Math.sin(s.tilt[0]) + l * Math.sin(s.tilt[1]);
      if (o.h <= under + STEP) return;
      if (o.bottom > under + 0.5) {
        // Something to pass beneath, or to bump its head on.
        if (s.body + TALL <= o.bottom) return;
        if (s.body - s.bodyV * h * 4 + TALL <= o.bottom + 0.05) {
          s.bodyV = Math.min(s.bodyV, -0.3);
          return;
        }
      }
      if (aloft && drive * (o.nx * fx + o.nz * fz) < -0.5) ledge = 0.35;
      // Turning left moves a point at (rx, rz) along (rz, −rx).
      const vx = s.v[0] + s.turn * rz, vz = s.v[1] - s.turn * rx;
      const into = vx * o.nx + vz * o.nz;
      const out = Math.min(2 * h, Math.max(0, o.depth - 0.002) * 0.5);
      s.x += o.nx * out;
      s.z += o.nz * out;
      if (!o.bottom) {
        pushes += out;
        tight += o.depth;
        pushed[0] += o.nx * out;
        pushed[1] += o.nz * out;
        inside ||= o.depth > 0.7;
      }
      if (into >= 0) return;
      const arm = rz * o.nx - rx * o.nz;
      const j = -(into * (into < -0.5 ? 1.2 : 1)) / (1 / MASS + (arm * arm) / YAW_INERTIA);
      const tx = -o.nz, tz = o.nx, along = vx * tx + vz * tz, armT = rz * tx - rx * tz;
      const rub = clamp(-along / (1 / MASS + (armT * armT) / YAW_INERTIA), -j * (aloft ? 0.05 : 0.12), j * (aloft ? 0.05 : 0.12));
      const dx = (j * o.nx + rub * tx) / MASS, dz = (j * o.nz + rub * tz) / MASS;
      s.v[0] += dx;
      s.v[1] += dz;
      s.turn += (j * arm + rub * armT) / YAW_INERTIA;
      jolt[0] += dx * fx + dz * fz;
      jolt[1] += dx * fz - dz * fx;
      if (into < -0.4 && quiet <= 0) {
        s.bumps++;
        s.impact = clamp(-into / 2.6, 0, 1);
        quiet = 0.15;
      }
    });
    // A gap too small to fit in cannot be fallen into: walls that push against each other squeeze it back up, unless
    // it is so nearly wide enough that the tracks would not reach both edges.
    squeezed = tight > 0.35 && Math.hypot(pushed[0], pushed[1]) < 0.6 * pushes ? squeezed + h : 0;
    if (inside || squeezed > 0.05) {
      s.plate += 2 * h;
      s.body += 2 * h;
      s.plateV = Math.max(0, s.plateV);
      s.bodyV = Math.max(0, s.bodyV);
    }
    quiet -= h;
    ledge -= h;
    s.x += s.v[0] * h;
    s.z += s.v[1] * h;
    s.heading += s.turn * h;

    // ---- the body over its legs, and the legs over the tracks
    const falling = s.plateV;
    s.heave = (leg + push) / BODY - G;
    const float = aloft ? FLOAT * p.boost * s.burn : 0;
    s.bodyV += (s.heave + float) * h;
    s.plateV += (-leg / PLATE - G + lift / PLATE + float) * h;
    const swayK = [0, 1].map((i) => {
      const inertia = BODY_INERTIA[i] + BODY * BODY_UP * BODY_UP, wn = w * p.sway * (i ? 1.12 : 1);
      return [inertia, inertia * wn * wn + BODY * G * TOPPLE, 2 * p.damping * wn * inertia];
    });
    const gain = [ax * fx + az * fz, ax * fz - az * fx];
    for (const i of [0, 1]) {
      // A wall it leans on takes the push away again: only what is left of it moves the body.
      const stayed = gain[i] * jolt[i] < 0 ? -Math.sign(gain[i]) * Math.min(Math.abs(gain[i]) * h, Math.abs(jolt[i])) : 0;
      gain[i] += stayed / h;
      jolt[i] -= stayed;
      const [inertia, k, c] = swayK[i];
      const spring = k * (s.lean[i] - s.tilt[i]) + c * (s.leanV[i] - s.tiltV[i]);
      const shove = BODY * gain[i] * (i ? p.rolls : 1);
      const topple = aloft ? 0 : BODY * G * TOPPLE * Math.sin(s.lean[i]);
      const kick = i ? 0 : -0.25 * (pushX * fx + pushZ * fz);
      const ground = i ? rollT + drift * PLATE_UP * p.rolls : pitchT + pull * PLATE_UP;
      s.leanV[i] += (h * (-spring + topple + kick + (aloft ? 0 : shove * BODY_UP))) / inertia + (0.45 * BODY * BODY_UP * jolt[i]) / inertia;
      s.tiltV[i] += (h * (spring + ground + (aloft ? 0 : shove * PIVOT_UP))) / PLATE_INERTIA[i];
      // Nothing real keeps it level in the air; without help an uneven take-off lands on its side.
      // On the ground it steadies an end that has come up, so a kerb does not end in a wheelie.
      const steep = Math.abs(s.tilt[i]) > 0.6 && (aloft || !i), reared = !i && !(front && rear);
      if (aloft || steep || reared) {
        const most = steep ? 14 : reared && !aloft ? 12 : 3;
        const level = clamp(-25 * s.lean[i] - 8 * s.leanV[i], -most, most) * h;
        s.leanV[i] += level;
        s.tiltV[i] += level;
      }
      s.leanV[i] = clamp(s.leanV[i], -6, 6);
      s.tiltV[i] = clamp(s.tiltV[i], -8, 8);
      s.lean[i] += s.leanV[i] * h;
      s.tilt[i] = clamp(s.tilt[i] + s.tiltV[i] * h, -1, 1);
    }
    if (Math.abs(s.tilt[1]) > OVER) return topple();
    s.twistV += h * (-256 * s.twist - 2 * 0.25 * 16 * s.twistV - clamp(s.turn - turnBefore, -30 * h, 30 * h) / h);
    s.twist += s.twistV * h;
    turnBefore = s.turn;

    s.body += s.bodyV * h;
    s.plate += s.plateV * h;
    const reach = s.body - s.plate, closing = s.bodyV - s.plateV;
    if ((reach > TOP_END && closing > 0) || (reach < BUMP_END && closing < 0)) {
      s.bodyV -= (SHARED * closing) / BODY;
      s.plateV += (SHARED * closing) / PLATE;
    }

    // ---- what it all amounts to
    s.surge = gain[0] + jolt[0] / h;
    s.load += (Math.min(1, effort) - s.load) * Math.min(1, h * 20);
    s.slip += (clamp(dragged / Math.max(1, lift) / 1.2, 0, 1) * (lift > 0 ? 1 : 0) - s.slip) * Math.min(1, h * 25);
    grounded = lift > 0 ? 0 : grounded + h;
    if (aloft && lift > 0 && (s.phase === 'fall' || s.time > 0.05)) {
      s.impact = clamp(-falling / 4.5, 0, 1);
      s.landed++;
      enter('ground');
    } else if (s.phase === 'ground' && grounded > 0.06) enter('fall');
  }

  return {
    s, p, onPlate, footing, mount,
    /** Gives the push for a tap (false) or a long press (true). */
    useForces: (fn: (long: boolean) => number): void => {
      forces = fn;
    },
    update(dt: number, input: RobotInput): void {
      world.focus(s.x, s.z, 3 + Math.hypot(s.v[0], s.v[1]) * dt);
      const n = Math.ceil(dt / SUBSTEP - 1e-6);
      for (let i = 0; i < n; i++) step(dt / n, input);
    },
    place(x: number, z: number, heading: number): void {
      world.focus(x, z, 2);
      const h = world.ground(x, z, Infinity).h;
      Object.assign(s, { x, z, heading, plate: h, body: h, bodyV: 0, plateV: 0, turn: 0, twist: 0, twistV: 0, foot: null, burn: 0, spool: 0 });
      for (const pair of [s.v, s.lean, s.leanV, s.tilt, s.tiltV, s.belt, s.torque]) pair.fill(0);
      for (const c of patches) c.shear[0] = c.shear[1] = c.load = 0;
      turnBefore = waiting = quiet = ledge = hung = squeezed = 0;
      grounded = 1;
      enter('ground');
    },
  };
}
/** The piston's way out from a crouch, standing. */
const NOMINAL = REACH - (MOUNT[1] - 0.113 - ANKLE_UP);

/** The push that lifts the tracks `height` clear, found by jumping on level ground until it fits. */
export function findThrust(height: number, tuning: Partial<Tuning>, flat: World): number {
  let low = 4000, high = 90000;
  for (let i = 0; i < 13; i++) {
    const sim = createPhysics(flat, tuning), { s } = sim;
    s.thrust = (low + high) / 2;
    let t = 0;
    while (s.phase !== 'air' && t < 1) {
      sim.update(SUBSTEP, { drive: 0, turn: 0, jump: true, boost: false });
      t += SUBSTEP;
    }
    const speed = Math.max(0, (BODY * s.bodyV + PLATE * s.plateV) / MASS);
    const clear = (BODY * s.body + PLATE * s.plate) / MASS + speed ** 2 / (2 * G) - (BODY / MASS) * TUCK;
    if (s.phase === 'air' && clear > height) high = s.thrust = (low + high) / 2;
    else low = (low + high) / 2;
  }
  return high;
}
