// The robot's skeleton, linkages and clips, without geometry. Everything is in pixels of the reference sheet's
// side and front views (front = −y, up = z, the robot's left = +x), so measurements read straight off it.

export const DEG = Math.PI / 180;
/** Side view crop → [y, z]. */
export const S = (sx, sy) => [(sx - 697) / 2.6, (1778 - sy) / 2.6];
/** Front view crop → [x, z]. */
export const F = (fx, fy) => [(fx - 711) / 2.3, (1570 - fy) / 2.3];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(a[0], a[1]);
const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, t) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// ---- track ---------------------------------------------------------------------------------

export const TRACK_X = [187, 290];
export const LINKS = 36;
/** Sprocket teeth, which is also how many links wrap either idler: every wheel turns 30° a link. */
export const TEETH = 12;
const FRONT = S(200, 1580), TOP = S(850, 1310), REAR = S(1190, 1580);
// All three wheels share one pitch radius, so the belt is the triangle of their centres plus one full turn.
export const PITCH = (len(sub(FRONT, REAR)) + len(sub(REAR, TOP)) + len(sub(TOP, FRONT))) / (LINKS - TEETH);
export const PITCH_R = (TEETH * PITCH) / (2 * Math.PI);
export const WHEELS = { idlerF: FRONT, sprocket: TOP, idlerR: REAR };
export const ROLLERS = [445, 620, 792, 965].map((sx) => S(sx, 1668));
export const ROLLER_R = 26;

const path = (() => {
  const loop = [FRONT, REAR, TOP];
  const out = [];
  let s = 0;
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % 3], c = loop[(i + 2) % 3];
    const t = angle(a, b), next = angle(b, c);
    const l = len(sub(a, b));
    out.push({ s, l, from: [a[0] + PITCH_R * Math.sin(t), a[1] - PITCH_R * Math.cos(t)], t });
    s += l;
    let turn = next - t;
    while (turn < 0) turn += 2 * Math.PI;
    out.push({ s, l: turn * PITCH_R, centre: b, t });
    s += turn * PITCH_R;
  });
  return { parts: out, length: s };
})();

/** The belt's pitch line at distance s: position and heading. It runs the way the links do when driving forward. */
export function beltAt(s0) {
  const s = ((s0 % path.length) + path.length) % path.length;
  const part = path.parts.find((p) => s < p.s + p.l) || path.parts[path.parts.length - 1];
  const d = s - part.s;
  if (part.from) return { p: [part.from[0] + d * Math.cos(part.t), part.from[1] + d * Math.sin(part.t)], a: part.t };
  const a = part.t + d / PITCH_R;
  return { p: [part.centre[0] + PITCH_R * Math.sin(a), part.centre[1] - PITCH_R * Math.cos(a)], a };
}
/** The angle of a sprocket tooth at rest, so that teeth stand in the joints between links. */
export const TOOTH_PHASE = (() => {
  const arc = path.parts[3];
  const joint = Math.ceil(arc.s / PITCH - 0.5) + 0.5;
  return arc.t - Math.PI / 2 + (joint * PITCH - arc.s) / PITCH_R;
})();
/** Moves a rest-pose point (or a direction) of link i on by `shift` links. */
export function linkShift(i, shift) {
  const a = beltAt(i * PITCH), b = beltAt((i + shift) * PITCH);
  const turn = b.a - a.a;
  return {
    point: ([x, y, z]) => {
      const q = rot([y - a.p[0], z - a.p[1]], turn);
      return [x, q[0] + b.p[0], q[1] + b.p[1]];
    },
    dir: ([x, y, z]) => [x, ...rot([y, z], turn)],
  };
}

// ---- joints --------------------------------------------------------------------------------

export const HIP = S(650, 770), KNEE = S(817, 1040), ANKLE = S(430, 1380), SHOCK = S(690, 975);
export const LEG_X = 150;
const THIGH = len(sub(KNEE, HIP)), SHIN = len(sub(ANKLE, KNEE));
export const SHOCK_LEN = len(sub(ANKLE, SHOCK));
/** The coil's fixed ends: how far from the thigh pin it starts, and how much of the rod end stays outside it. */
export const COIL_TOP = 30, COIL_TAIL = 58;

const BODY = S(600, 800);
export const PISTON = [-80, 268];
export const PISTON_REST = -11 * DEG;
export const FOOT_LEN = 166;
/** The foot's ankle above its sole. */
export const FOOT_H = 42;
export const FOOT = [PISTON[0] + FOOT_LEN * Math.sin(PISTON_REST), PISTON[1] - FOOT_LEN * Math.cos(PISTON_REST)];
/** Where the big springs hang on the piston's axis, and their length at rest. */
export const SPRING_TOP = 38, SPRING_LEN = 114;
const MAX_STROKE = 150;
export const ANTENNA = [68, ...S(955, 322)];
export const ANTENNA_MID = [71, ...S(985, 190)];
const onPiston = (d) => [PISTON[0] + d * Math.sin(PISTON_REST), PISTON[1] - d * Math.cos(PISTON_REST)];
export const pistonPoint = (x, d) => [x, ...onPiston(d)];
const aim = (from, to) => Math.atan2(-(to[0] - from[0]), to[1] - from[1]);
const EYES = F(711, 675);
export const EYES_Y = S(56, 0)[0];

/** name, parent, rest position, rest turn about x (radians). */
export const BONES = [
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
for (const [side, k] of [['L', 1], ['R', -1]]) {
  const at = (x, p) => [k * x, ...p];
  const wheelX = (TRACK_X[0] + TRACK_X[1]) / 2;
  const down = aim(SHOCK, ANKLE), up = aim(ANKLE, SHOCK);
  const coil = [SHOCK[0] - COIL_TOP * Math.sin(down), SHOCK[1] + COIL_TOP * Math.cos(down)];
  BONES.push(
    [`bogie_${side}`, 'root', at(LEG_X, ANKLE), 0],
    [`thigh_${side}`, 'body', at(LEG_X, HIP), 0],
    [`shin_${side}`, `thigh_${side}`, at(LEG_X, KNEE), 0],
    [`shock_${side}`, `thigh_${side}`, at(LEG_X, SHOCK), down],
    [`coil_${side}`, `shock_${side}`, at(LEG_X, coil), down],
    [`shock_rod_${side}`, `bogie_${side}`, at(LEG_X, ANKLE), up],
    ...Object.entries(WHEELS).map(([name, p]) => [`${name}_${side}`, `bogie_${side}`, at(wheelX, p), 0]),
    ...ROLLERS.map((p, i) => [`roller${i + 1}_${side}`, `bogie_${side}`, at(wheelX, p), 0]),
  );
}

/**
 * Turns a handful of controls into every joint.
 *   lift: the tracks off the ground · body: { z, pitch, roll } over the tracks (pitch > 0 = nose down)
 *   bogie: track pitch · piston: its angle from vertical · stroke: how far it is pushed out
 *   links: distance driven, in links · eyes: their height · whip: [base, tip] antenna bend
 * Returns { joints: { name: { move, rx, ry, scale } }, belt }: move is added to the joint's rest place, rx and ry replace its turn.
 */
export function solve({ lift = 0, z = 0, pitch = 0, roll = 0, bogie = 0, piston = PISTON_REST, stroke = 0, links = 0, eyes = 1, whip = [0, 0] }) {
  const j = {
    root: { move: [0, 0, lift] },
    body: { move: [0, 0, z], rx: pitch, ry: roll },
    eyes: { scale: [1, 1, eyes] },
    antenna: { rx: whip[0] },
    antenna_tip: { rx: whip[1] },
    piston: { rx: piston - pitch },
    piston_mid: { move: [0, 0, -stroke / 2] },
    springs: { scale: [1, 1, (SPRING_LEN + stroke) / SPRING_LEN] },
    foot: { move: [0, 0, -stroke], rx: -piston },
  };
  for (const [side, k] of [['L', 1], ['R', -1]]) {
    // Everything below is in the root's side plane.
    const arm = rot(sub(HIP, BODY), pitch);
    const hip = [BODY[0] + arm[0], BODY[1] + z + arm[1] - k * LEG_X * Math.sin(roll)];
    const reach = len(sub(ANKLE, hip));
    const d = Math.min(reach, (THIGH + SHIN) * 0.999);
    const bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d));
    const thighA = angle(hip, ANKLE) + bend;
    const knee = [hip[0] + THIGH * Math.cos(thighA), hip[1] + THIGH * Math.sin(thighA)];
    const thigh = thighA - angle(HIP, KNEE);
    const shin = angle(knee, ANKLE) - angle(KNEE, ANKLE);
    const pinArm = rot(sub(SHOCK, HIP), thigh);
    const pin = [hip[0] + pinArm[0], hip[1] + pinArm[1]];
    const shock = len(sub(ANKLE, pin));
    j[`bogie_${side}`] = { rx: bogie };
    j[`thigh_${side}`] = { rx: thigh - pitch };
    j[`shin_${side}`] = { rx: shin - thigh };
    j[`shock_${side}`] = { rx: aim(pin, ANKLE) - thigh };
    j[`coil_${side}`] = { scale: [1, 1, (shock - COIL_TOP - COIL_TAIL) / (SHOCK_LEN - COIL_TOP - COIL_TAIL)] };
    j[`shock_rod_${side}`] = { rx: aim(ANKLE, pin) - bogie };
    const turn = (links * 2 * Math.PI) / TEETH;
    for (const name of Object.keys(WHEELS)) j[`${name}_${side}`] = { rx: turn };
    // The rollers' bolt circle repeats every 60°: at this ratio they close with the belt and hardly slip.
    for (let i = 1; i <= 4; i++) j[`roller${i}_${side}`] = { rx: links * ROLLER_TURN };
  }
  return { joints: j, belt: links - Math.floor(links + 1e-9) };
}

// ---- clips ---------------------------------------------------------------------------------

const RIDE_LINKS = 18, RIDE_TIME = 1.2;
const ROLLER_TURN = (() => {
  const total = (RIDE_LINKS * PITCH) / (ROLLER_R + 2), step = Math.PI / 3;
  return (Math.round(total / step) * step) / RIDE_LINKS;
})();

function ride(t) {
  const w = (n, phase = 0) => Math.sin(2 * Math.PI * ((n * t) / RIDE_TIME) + phase);
  return solve({
    links: (RIDE_LINKS * t) / RIDE_TIME,
    z: 3.2 * w(3) + 1.6 * w(5, 1.1) + 0.7 * w(9, 2),
    pitch: (1.1 * w(3, 0.9) + 0.5 * w(4, 2.2) + 0.8) * DEG,
    roll: (0.5 * w(2, 0.4) + 0.3 * w(5, 1.7)) * DEG,
    piston: PISTON_REST + (1.6 * w(3, -0.7) + 1.2) * DEG,
    stroke: 3 * w(6, 0.5),
    whip: [(3.2 * w(3, -0.6) - 3) * DEG, (4.2 * w(3, -1.5) + 1.6 * w(6, 0.3) - 4) * DEG],
  });
}

// The jump follows real gravity for a robot 1.8 m tall. The piston plants its foot, throws the body up until it
// is fully out, the legs run out of travel and pull the tracks off the ground; the suspension takes the landing.
const G = 3170, CROUCH = -50, APEX = 330, DROOP = 45, TUCK = 12;
const LAUNCH_Z = MAX_STROKE - 3 + FOOT_LEN + FOOT_H - PISTON[1];
const LAUNCH_V = Math.sqrt(2 * G * (APEX - LAUNCH_Z));
const T_PLANT = 0.3, T_PUSH = 0.42;
const T_LAUNCH = T_PUSH + (2 * (LAUNCH_Z - CROUCH)) / LAUNCH_V;
const T_APEX = T_LAUNCH + LAUNCH_V / G;
const T_LAND = T_APEX + Math.sqrt((2 * (APEX - DROOP)) / G);
const JUMP_TIME = 2.4;

/** The body's height over its rest height. */
function bodyHeight(t) {
  if (t < T_PUSH) return CROUCH * smooth(0, 0.36, t);
  if (t < T_LAUNCH) return CROUCH + ((LAUNCH_Z - CROUCH) * (t - T_PUSH) ** 2) / (T_LAUNCH - T_PUSH) ** 2;
  if (t < T_LAND) return APEX - (G * (t - T_APEX) ** 2) / 2;
  const s = t - T_LAND, zeta = 0.45, w = 12, wd = w * Math.sqrt(1 - zeta * zeta);
  const v = -G * (T_LAND - T_APEX);
  const swing = Math.exp(-zeta * w * s) * (DROOP * Math.cos(wd * s) + ((v + zeta * w * DROOP) / wd) * Math.sin(wd * s));
  return swing * (1 - smooth(0.55, JUMP_TIME - T_LAND, s));
}

/** The antenna as a weighted whip, driven by the body's own acceleration; [base, tip] per 1/240 s. */
const WHIP = (() => {
  const h = 1 / 240, n = Math.round(JUMP_TIME / h), out = [];
  const state = [[0, 0], [0, 0]];
  for (let i = 0; i <= n; i++) {
    const t = i * h;
    const a = Math.max(-9000, Math.min(16000, (bodyHeight(t + h) - 2 * bodyHeight(t) + bodyHeight(t - h)) / (h * h)));
    [[17, 0.16, -0.0062], [23, 0.13, -0.0085]].forEach(([w, zeta, gain], k) => {
      const [x, v] = state[k];
      const nv = v + h * (-w * w * x - 2 * zeta * w * v + gain * a);
      state[k] = [x + h * nv, nv];
    });
    const fade = 1 - smooth(JUMP_TIME - 0.45, JUMP_TIME, t);
    out.push(state.map(([x]) => Math.max(-0.5, Math.min(0.5, x)) * fade));
  }
  return (t) => out[Math.min(n, Math.round(t / h))];
})();

/** Piecewise ease through [time, value] keys. */
const keys = (list) => (t) => {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) return lerp(list[i - 1][1], list[i][1], smooth(list[i - 1][0], list[i][0], t));
  return list[list.length - 1][1];
};
const jumpPitch = keys([[0, 0], [0.34, 3.5], [T_PUSH, 3.5], [T_LAUNCH, -4], [T_APEX, -2], [T_LAND, 4], [T_LAND + 0.13, 6], [T_LAND + 0.38, -1.4], [T_LAND + 0.62, 0]]);
const jumpBogie = keys([[T_LAUNCH - 0.06, 0], [T_APEX - 0.06, -11], [T_LAND - 0.03, 0]]);
const jumpEyes = keys([[0, 1], [0.26, 0.5], [T_PUSH, 0.45], [T_LAUNCH, 1.12], [T_APEX + 0.1, 1.12], [T_LAND, 0.9], [T_LAND + 0.08, 0.12], [T_LAND + 0.2, 0.12], [T_LAND + 0.32, 1]]);
const pistonSwing = keys([[0.02, 1], [T_PLANT, 0], [T_LAUNCH, 0], [T_LAUNCH + 0.4, 1]]);
/** Leg travel in the air: run out at take-off, tucked at the top, reaching for the ground again. */
const legDroop = keys([[T_LAUNCH, DROOP], [T_APEX, TUCK], [T_LAND - 0.06, DROOP]]);

function jump(t) {
  const height = bodyHeight(t);
  const pitch = jumpPitch(t) * DEG;
  let z = height;
  if (t >= T_LAUNCH && t < T_LAND) z = legDroop(t);
  else if (t < T_LAUNCH) z = Math.min(height, DROOP);
  const lift = Math.max(0, height - z);
  const piston = PISTON_REST * pistonSwing(t);
  const mount = rot(sub(PISTON, BODY), pitch);
  const planted = (BODY[1] + height + mount[1] - FOOT_H) / Math.cos(piston) - FOOT_LEN;
  let stroke;
  if (t < T_PLANT) stroke = planted * smooth(0.06, T_PLANT, t);
  else if (t < T_LAUNCH) stroke = planted;
  else {
    const s = t - T_LAUNCH;
    stroke = planted0 * Math.exp(-6 * s) * Math.cos(11 * s) * (1 - smooth(0.5, 0.8, s));
  }
  return solve({ lift, z, pitch, bogie: jumpBogie(t) * DEG, piston, stroke, eyes: jumpEyes(t), whip: WHIP(t) });
}
const planted0 = (() => {
  const mount = rot(sub(PISTON, BODY), jumpPitch(T_LAUNCH) * DEG);
  return BODY[1] + LAUNCH_Z + mount[1] - FOOT_H - FOOT_LEN;
})();

/** Clips the exporter samples. `travel` is the ground covered by one pass, `events` are moments worth a sound or a puff of dust. */
export const CLIPS = [
  { name: 'ride', duration: RIDE_TIME, loop: true, fps: 30, travel: RIDE_LINKS * PITCH, links: RIDE_LINKS, pose: ride },
  { name: 'jump', duration: JUMP_TIME, loop: false, fps: 60, apex: APEX - TUCK, events: { plant: T_PLANT, launch: T_LAUNCH, apex: T_APEX, land: T_LAND }, pose: jump },
];
