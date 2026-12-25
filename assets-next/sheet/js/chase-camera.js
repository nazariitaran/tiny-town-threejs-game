// A third-person camera: behind a driven model, swinging round after it, with room to look around by dragging.
import { THREE, MAX_POLAR } from './stage.js';
import { OBSTACLES } from './playground.js';

/** Game units; angles in radians. The camera looks at a point UP over the ground, at least LEAST over the model's feet, and AHEAD of it. */
const BACK = 0.72, FARTHER = 0.2, UP = 0.17, LEAST = 0.06, AHEAD = 0.16;
const LOW = Math.PI / 2 - MAX_POLAR, HIGH = 1.35, RISE = Math.max(LOW, 0.3);
/** Speed, in game units a second, at which it has pulled back all the way. */
const FAST = 1.75;
/** How eagerly it swings round, per second, its fastest in radians a second, and how much of a slide it turns towards the way the model really goes. */
const SWING = 6, SWING_MOST = 2.4, SLIDE = 0.5;
/** Seconds after a drag before it goes back behind the model, and to get there. */
const PATIENCE = 1.2, RETURN = 0.5;
const ZOOM = [0.55, 2.5];
/** With something in the way it looks over it: how much steeper it tries, and the share of its distance that will do. */
const CLIMB = [0, 0.25, 0.5, 0.75, 1], ROOM = 0.8;
/** What it keeps clear of a wall; posts thinner than SLIM do not count. */
const CLEAR = 0.03, SLIM = 0.07;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const walls = OBSTACLES.filter((b) => Math.max(b.w, b.d) > SLIM);

/** How much of the way from a to b is free of obstacles, 0 to 1. */
function clearWay(a, b) {
  let free = 1;
  for (const box of walls) {
    const c = Math.cos(box.turn || 0), s = Math.sin(box.turn || 0);
    const local = ({ x, y, z }) => [(x - box.x) * c - (z - box.z) * s, y, (x - box.x) * s + (z - box.z) * c];
    const from = local(a), to = local(b);
    const low = [-box.w / 2 - CLEAR, (box.bottom || -1) - CLEAR, -box.d / 2 - CLEAR];
    const high = [box.w / 2 + CLEAR, Math.max(box.h, box.h0) + CLEAR, box.d / 2 + CLEAR];
    let enter = 0, leave = 1;
    for (let i = 0; i < 3; i++) {
      const way = to[i] - from[i];
      if (Math.abs(way) < 1e-9) {
        if (from[i] < low[i] || from[i] > high[i]) leave = -1;
        continue;
      }
      const t = [(low[i] - from[i]) / way, (high[i] - from[i]) / way];
      enter = Math.max(enter, Math.min(...t));
      leave = Math.min(leave, Math.max(...t));
    }
    // Starting inside one, there is nothing to stop short of.
    if (enter > 0 && enter < leave) free = Math.min(free, enter);
  }
  return free;
}

export function createChaseCamera(camera, element) {
  let on = false, solid = true;
  let yaw = 0, swing = 0, back = BACK, free = 1, zoom = 1, climb = 0;
  /** What dragging adds to the angles, and for how long it has been left alone. */
  let aside = 0, over = 0, idle = Infinity, grip = null;
  const pivot = new THREE.Vector3(), wanted = new THREE.Vector3();

  const down = (event) => {
    if (!on || grip) return;
    grip = { id: event.pointerId, x: event.clientX, y: event.clientY };
    element.setPointerCapture(event.pointerId);
  };
  const move = (event) => {
    if (event.pointerId !== grip?.id) return;
    const turn = (2 * Math.PI) / element.clientHeight;
    aside = wrap(aside - (event.clientX - grip.x) * turn);
    over = THREE.MathUtils.clamp(over + (event.clientY - grip.y) * turn * 0.6, LOW - RISE, HIGH - RISE);
    grip.x = event.clientX;
    grip.y = event.clientY;
    idle = 0;
  };
  const up = (event) => {
    if (event.pointerId === grip?.id) grip = null;
  };
  const wheel = (event) => {
    if (!on) return;
    event.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom * Math.exp(event.deltaY * 0.001), ...ZOOM);
  };
  element.addEventListener('pointerdown', down);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', up);
  element.addEventListener('wheel', wheel, { passive: false });

  return {
    /** Straight behind a model that faces `heading`. */
    start(heading = 0) {
      on = true;
      yaw = heading;
      swing = aside = over = climb = 0;
      back = BACK;
      free = zoom = 1;
      idle = Infinity;
      grip = null;
    },
    stop() {
      on = false;
      grip = null;
    },
    setObstacles: (value) => (solid = value),
    /** state: the driver's; ground: the height it drives at, without its jumps. dt is the wall clock's. */
    update({ x, y, z, vx, vz, heading, phase }, ground, dt) {
      const speed = Math.hypot(vx, vz);
      // A model on its side points anywhere: the camera waits for it to get up.
      if (phase !== 'down' && phase !== 'rise') {
        const slide = wrap(Math.atan2(vx, vz) - heading);
        const goes = Math.abs(slide) < 1.3 ? SLIDE * slide * THREE.MathUtils.clamp((speed - 0.12) / 0.4, 0, 1) : 0;
        swing += (SWING * SWING * wrap(heading + goes - yaw) - 2 * SWING * swing) * dt;
      } else swing *= Math.exp(-SWING * dt);
      swing = THREE.MathUtils.clamp(swing, -SWING_MOST, SWING_MOST);
      yaw = wrap(yaw + swing * dt);
      if (!grip) idle += dt;
      if (idle > PATIENCE && speed > 0.05) {
        const left = Math.exp(-dt / RETURN);
        aside *= left;
        over *= left;
      }
      back += (BACK + FARTHER * Math.min(1, speed / FAST) - back) * (1 - Math.exp(-3 * dt));

      const angle = yaw + aside, far = back * zoom;
      // The height it follows lags behind a climb, but it must not end up under what the model stands on.
      const height = Math.max(ground + UP, y + LEAST);
      pivot.set(x, height, z);
      const from = (steeper) => {
        const rise = Math.min(HIGH, RISE + over + steeper);
        wanted.set(-Math.sin(angle) * Math.cos(rise), Math.sin(rise), -Math.cos(angle) * Math.cos(rise)).multiplyScalar(far).add(pivot);
        return solid ? clearWay(pivot, wanted) : 1;
      };
      const steeperBy = CLIMB.find((steeper) => from(steeper) >= ROOM) ?? CLIMB.at(-1);
      climb += (steeperBy - climb) * (1 - Math.exp((steeperBy > climb ? -9 : -2.5) * dt));
      const way = from(climb);
      // In at once, so that it never looks through a wall, and out again slowly.
      free = way < free ? way : free + (way - free) * (1 - Math.exp(-3 * dt));
      camera.position.lerpVectors(pivot, wanted, Math.max(0.16, free));
      const ahead = AHEAD * Math.cos(aside);
      camera.lookAt(x + Math.sin(yaw) * ahead, height, z + Math.cos(yaw) * ahead);
    },
    dispose() {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
      element.removeEventListener('wheel', wheel);
    },
  };
}
