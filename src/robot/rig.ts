// The robot's skeleton and linkages, without geometry. Everything is in pixels of the reference sheet's
// side and front views (front = −y, up = z, the robot's left = +x), so measurements read straight off it.

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
/** name, parent, rest position, rest turn about x (radians). */
export type Bone = [name: string, parent: string | null, at: Vec3, turn: number];
/** Added to a joint's rest place (`move`), or in place of its turn; `q` is a finished glTF rotation. */
export interface JointPose {
  move?: Vec3;
  rx?: number;
  ry?: number;
  q?: Quat;
  scale?: Vec3;
}
type Side = 'L' | 'R';
const SIDES: ReadonlyArray<readonly [Side, 1 | -1]> = [['L', 1], ['R', -1]];

const DEG = Math.PI / 180;
/** Side view crop → [y, z]. */
const S = (sx: number, sy: number): Vec2 => [(sx - 697) / 2.6, (1778 - sy) / 2.6];
/** Front view crop → [x, z]. */
const F = (fx: number, fy: number): Vec2 => [(fx - 711) / 2.3, (1570 - fy) / 2.3];

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: Vec2): number => Math.hypot(a[0], a[1]);
export const rot = (p: Vec2, a: number): Vec2 => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
const angle = (a: Vec2, b: Vec2): number => Math.atan2(b[1] - a[1], b[0] - a[0]);
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
export const smooth = (a: number, b: number, t: number): number => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// ---- track ---------------------------------------------------------------------------------

const TRACK_X: Vec2 = [187, 290];
const LINKS = 36;
/** Sprocket teeth, which is also how many links wrap either idler: every wheel turns 30° a link. */
const TEETH = 12;
const FRONT = S(200, 1580), TOP = S(850, 1310), REAR = S(1190, 1580);
// All three wheels share one radius, so the belt is the triangle of their centres plus one full turn.
export const PITCH = (len(sub(FRONT, REAR)) + len(sub(REAR, TOP)) + len(sub(TOP, FRONT))) / (LINKS - TEETH);
const WHEELS = { idlerF: FRONT, sprocket: TOP, idlerR: REAR };
const ROLLERS = [445, 620, 792, 965].map((sx) => S(sx, 1668));
const ROLLER_R = 26;

// ---- joints --------------------------------------------------------------------------------

const HIP = S(650, 770), KNEE = S(817, 1040), ANKLE = S(430, 1380), SHOCK = S(690, 975);
const LEG_X = 150;
const THIGH = len(sub(KNEE, HIP)), SHIN = len(sub(ANKLE, KNEE));
const SHOCK_LEN = len(sub(ANKLE, SHOCK));
/** The coil's fixed ends: how far from the thigh pin it starts, and how much of the rod end stays outside it. */
const COIL_TOP = 30, COIL_TAIL = 58;

export const BODY = S(600, 800);
export const PISTON: Vec2 = [-80, 268];
export const PISTON_REST = -11 * DEG;
export const FOOT_LEN = 166;
const FOOT: Vec2 = [PISTON[0] + FOOT_LEN * Math.sin(PISTON_REST), PISTON[1] - FOOT_LEN * Math.cos(PISTON_REST)];
/** Where the big springs hang on the piston's axis, and their length at rest. */
const SPRING_TOP = 38, SPRING_LEN = 114;
const MAX_STROKE = 150;
const ANTENNA: Vec3 = [68, ...S(955, 322)];
const ANTENNA_MID: Vec3 = [71, ...S(985, 190)];
const onPiston = (d: number): Vec2 => [PISTON[0] + d * Math.sin(PISTON_REST), PISTON[1] - d * Math.cos(PISTON_REST)];
const pistonPoint = (x: number, d: number): Vec3 => [x, ...onPiston(d)];
const aim = (from: Vec2, to: Vec2): number => Math.atan2(-(to[0] - from[0]), to[1] - from[1]);
const EYES = F(711, 675);
const EYES_Y = S(56, 0)[0];

export const BONES: Bone[] = [
  ['root', null, [0, 0, 0], 0],
  ['body', 'root', [0, ...BODY], 0],
  ['eyes', 'body', [0, EYES_Y, EYES[1]], 0],
  ['antenna', 'body', ANTENNA, 0],
  ['antenna_tip', 'antenna', ANTENNA_MID, 0],
  ['piston', 'body', [0, ...PISTON], PISTON_REST],
  ['piston_mid', 'piston', pistonPoint(0, 80), PISTON_REST],
  ['springs', 'piston', pistonPoint(0, SPRING_TOP), PISTON_REST],
  ['foot', 'piston', [0, ...FOOT], 0],
];
for (const [side, k] of SIDES) {
  const at = (x: number, p: Vec2): Vec3 => [k * x, ...p];
  const wheelX = (TRACK_X[0] + TRACK_X[1]) / 2;
  const down = aim(SHOCK, ANKLE), up = aim(ANKLE, SHOCK);
  const coil: Vec2 = [SHOCK[0] - COIL_TOP * Math.sin(down), SHOCK[1] + COIL_TOP * Math.cos(down)];
  BONES.push(
    [`bogie_${side}`, 'root', at(LEG_X, ANKLE), 0],
    [`thigh_${side}`, 'body', at(LEG_X, HIP), 0],
    [`shin_${side}`, `thigh_${side}`, at(LEG_X, KNEE), 0],
    [`shock_${side}`, `thigh_${side}`, at(LEG_X, SHOCK), down],
    [`coil_${side}`, `shock_${side}`, at(LEG_X, coil), down],
    [`shock_rod_${side}`, `bogie_${side}`, at(LEG_X, ANKLE), up],
    ...Object.entries(WHEELS).map(([name, p]): Bone => [`${name}_${side}`, `bogie_${side}`, at(wheelX, p), 0]),
    ...ROLLERS.map((p, i): Bone => [`roller${i + 1}_${side}`, `bogie_${side}`, at(wheelX, p), 0]),
  );
}

/**
 * The boosters: two big pods and two small ones under them, each on a pivot, with a nozzle that slides out of it.
 *   x, from, to: the pod's axis, intake to mouth · size: against the big one · swing: the turn that lines it up to burn
 */
interface Pod {
  name: string;
  nozzle: string;
  x: number;
  to: Vec2;
  pivot: Vec2;
  size: number;
  swing: number;
  axis: Vec3;
}
export const PODS: readonly Pod[] = [
  { name: 'pod', x: 143, from: S(772, 462), to: S(1244, 398), pivot: S(905, 455), size: 1, swing: -11 * DEG },
  { name: 'jet', x: 137, from: S(940, 548), to: S(1232, 660), pivot: S(975, 565), size: 0.72, swing: 12 * DEG },
].flatMap((pod) => SIDES.map(([side, k]): Pod => {
  const along = sub(pod.to, pod.from), length = len(along);
  return { ...pod, name: `${pod.name}_${side}`, nozzle: `nozzle_${pod.name}_${side}`, x: k * pod.x, axis: [0, along[0] / length, along[1] / length] };
}));
const along = ([x, y, z]: Vec3, k: number): Vec3 => [x * k, y * k, z * k];
/** How far a big pod's nozzle slides out. */
const NOZZLE_OUT = 13;
for (const { name, nozzle, x, to, pivot } of PODS) BONES.push([name, 'body', [x, ...pivot], 0], [nozzle, name, [x, ...to], 0]);

export interface Controls {
  z: number;
  pitch: number;
  roll: number;
  twist: number;
  piston: number;
  stroke: number;
  links: number[];
  eyes: number;
  whip: number[];
  burn: number;
  recoil: number;
}

/**
 * Turns a handful of controls into every joint.
 *   z, pitch, roll, twist: the body over the tracks (pitch > 0 = nose down, twist > 0 = left)
 *   piston: its angle from vertical · stroke: how far it is pushed out
 *   links: distance driven, in links, [left, right] · eyes: their height · whip: [base, tip] antenna bend
 *   burn: how far the boosters are lined up to burn, 0 to 1 · recoil: how far they are pushed forward
 * Returns { joints: { name: { move, rx, ry, scale } }, belts }: move is added to the joint's rest place, rx and ry replace its turn;
 * belts are how far, 0 to 1, the left and right links are on their way to the next one's place.
 */
export function solve({ z, pitch, roll, twist, piston, stroke, links, eyes, whip, burn, recoil }: Controls): { joints: Record<string, JointPose>; belts: number[] } {
  const j: Record<string, JointPose> = {
    root: {},
    body: { move: [0, 0, z], rx: pitch, ry: roll },
    eyes: { scale: [1, 1, eyes] },
    antenna: { rx: whip[0] },
    antenna_tip: { rx: whip[1] },
    piston: { rx: piston - pitch },
    piston_mid: { move: [0, 0, -stroke / 2] },
    springs: { scale: [1, 1, (SPRING_LEN + stroke) / SPRING_LEN] },
    foot: { move: [0, 0, -stroke], rx: -piston },
  };
  for (const { name, nozzle, axis, size, swing } of PODS) {
    j[name] = { rx: burn * swing, move: along(axis, -recoil * size) };
    j[nozzle] = { move: along(axis, burn * NOZZLE_OUT * size) };
  }
  for (const [side, k] of SIDES) {
    const run = links[side === 'L' ? 0 : 1];
    // Everything below is in the root's side plane.
    const arm = rot(sub(HIP, BODY), pitch);
    const hip: Vec2 = [BODY[0] + arm[0] + k * LEG_X * Math.sin(twist), BODY[1] + z + arm[1] - k * LEG_X * Math.sin(roll)];
    const reach = len(sub(ANKLE, hip));
    const d = Math.min(reach, (THIGH + SHIN) * 0.999);
    const bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d));
    const thighA = angle(hip, ANKLE) + bend;
    const knee: Vec2 = [hip[0] + THIGH * Math.cos(thighA), hip[1] + THIGH * Math.sin(thighA)];
    const thigh = thighA - angle(HIP, KNEE);
    const shin = angle(knee, ANKLE) - angle(KNEE, ANKLE);
    const pinArm = rot(sub(SHOCK, HIP), thigh);
    const pin: Vec2 = [hip[0] + pinArm[0], hip[1] + pinArm[1]];
    const shock = len(sub(ANKLE, pin));
    j[`bogie_${side}`] = { rx: 0 };
    j[`thigh_${side}`] = { rx: thigh - pitch };
    j[`shin_${side}`] = { rx: shin - thigh };
    j[`shock_${side}`] = { rx: aim(pin, ANKLE) - thigh };
    j[`coil_${side}`] = { scale: [1, 1, (shock - COIL_TOP - COIL_TAIL) / (SHOCK_LEN - COIL_TOP - COIL_TAIL)] };
    j[`shock_rod_${side}`] = { rx: aim(ANKLE, pin) };
    const turn = (run * 2 * Math.PI) / TEETH;
    for (const name of Object.keys(WHEELS)) j[`${name}_${side}`] = { rx: turn };
    // The rollers' bolt circle repeats every 60°: at this ratio they close with the belt and hardly slip.
    for (let i = 1; i <= 4; i++) j[`roller${i}_${side}`] = { rx: run * ROLLER_TURN };
  }
  return { joints: j, belts: links.map((run) => run - Math.floor(run + 1e-9)) };
}

// ---- the shake of driving ------------------------------------------------------------------

const RIDE_LINKS = 18, RIDE_TIME = 1.2;
const ROLLER_TURN = (() => {
  const total = (RIDE_LINKS * PITCH) / (ROLLER_R + 2), step = Math.PI / 3;
  return (Math.round(total / step) * step) / RIDE_LINKS;
})();

/** Ground covered by one round of the ride's shake, and the speed the shake is tuned at. */
export const RIDE_TRAVEL = RIDE_LINKS * PITCH, RIDE_SPEED = RIDE_TRAVEL / RIDE_TIME;

/** The shake of driving, `round` counting its repeats. */
export function rideShake(round: number): { z: number; pitch: number; roll: number; piston: number; stroke: number; whip: Vec2 } {
  const w = (n: number, phase = 0): number => Math.sin(2 * Math.PI * (n * round) + phase);
  return {
    z: 3.2 * w(3) + 1.6 * w(5, 1.1) + 0.7 * w(9, 2),
    pitch: (1.1 * w(3, 0.9) + 0.5 * w(4, 2.2) + 0.8) * DEG,
    roll: (0.5 * w(2, 0.4) + 0.3 * w(5, 1.7)) * DEG,
    piston: PISTON_REST + (1.6 * w(3, -0.7) + 1.2) * DEG,
    stroke: 3 * w(6, 0.5),
    whip: [(3.2 * w(3, -0.6) - 3) * DEG, (4.2 * w(3, -1.5) + 1.6 * w(6, 0.3) - 4) * DEG],
  };
}
/** The piston's length, mount to ankle, as it leaves the ground. */
export const LAUNCH_REACH = FOOT_LEN + MAX_STROKE - 3;

const WHIP_SPRINGS: readonly Vec3[] = [[17, 0.16, -0.0062], [23, 0.13, -0.0085]];
/** Moves the antenna's two springs, each [bend, speed], on by h seconds under an acceleration. */
export function stepWhip(state: Vec2[], a: number, h: number): void {
  WHIP_SPRINGS.forEach(([w, zeta, gain], k) => {
    const [x, v] = state[k];
    const nv = v + h * (-w * w * x - 2 * zeta * w * v + gain * a);
    state[k] = [x + h * nv, nv];
  });
}
export const whipBend = (state: readonly Vec2[]): number[] => state.map(([x]) => Math.max(-0.5, Math.min(0.5, x)));

