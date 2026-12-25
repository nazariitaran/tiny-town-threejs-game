/** A third-person camera: behind the driven robot, swinging round after it, with room to look around by dragging. World units; angles in radians. */
import * as THREE from 'three';
import type { RobotState } from './driver';
import { METRES } from './driver';
import { clearWay, type Solid, type World } from './world';

/** It looks at a point UP over the ground, at least LEAST over the robot's tracks, and AHEAD of it. */
const BACK = 0.72;
const FARTHER = 0.2;
const UP = 0.17;
const LEAST = 0.06;
const AHEAD = 0.16;
const LOW = THREE.MathUtils.degToRad(12);
const HIGH = 1.35;
const RISE = 0.3;
/** Speed, in units a second, at which it has pulled back all the way. */
const FAST = 1.75;
/** How eagerly it swings round, per second, its fastest, and how much of a slide it turns towards the way the robot really goes. */
const SWING = 6;
const SWING_MOST = 2.4;
const SLIDE = 0.5;
/** Seconds after a drag before it goes back behind the robot, and to get there. */
const PATIENCE = 1.2;
const RETURN = 0.5;
const ZOOM_IN = 0.55;
const ZOOM_OUT = 2.5;
/** With something in the way it looks over it: how much steeper it tries, and the share of its distance that will do. */
const CLIMB = [0, 0.25, 0.5, 0.75, 1];
const ENOUGH = 0.8;
/** In metres: what it keeps clear of a wall, and what is too thin or too low to count as one. */
const CLEAR = 0.24;
const SLIM = 0.55;
const SHALLOW = 0.4;
const FOV = 48;
/** What the boosters add to the field of view, and how much they shake the picture. */
const RUSH = 8;
const RATTLE = 0.0005;
/** Seconds to close half the way to the height of the ground it drives on. */
const FOLLOW = 0.3;
/** How far over it a long fall may leave the camera, or the robot drops out of the picture. */
const BEHIND = 0.2;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class ChaseCamera {
  private yaw = 0;
  private swing = 0;
  private back = BACK;
  private free = 1;
  private zoom = 1;
  private climb = 0;
  /** What dragging adds to the angles, and for how long it has been left alone. */
  private aside = 0;
  private over = 0;
  private idle = Infinity;
  private grip: { id: number; x: number; y: number } | null = null;
  private ground = 0;
  private footing = 0;
  private rush = 0;
  private clock = 0;
  private readonly pivot = new THREE.Vector3();
  private readonly wanted = new THREE.Vector3();
  private readonly walls: Solid[] = [];
  private readonly lens: number;

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly element: HTMLElement, private readonly world: World) {
    this.lens = camera.fov;
    element.addEventListener('pointerdown', this.onDown);
    element.addEventListener('pointermove', this.onMove);
    element.addEventListener('pointerup', this.onUp);
    element.addEventListener('pointercancel', this.onUp);
    element.addEventListener('wheel', this.onWheel, { passive: false });
  }

  /** Straight behind the robot. */
  start(state: Readonly<RobotState>): void {
    this.yaw = state.heading;
    this.swing = this.aside = this.over = this.climb = this.rush = 0;
    this.back = BACK;
    this.free = 1;
    this.idle = Infinity;
    this.ground = this.footing = state.y;
  }

  /** `base`: the height of ground level; `calm`: no shake and no rush. */
  update(state: Readonly<RobotState>, base: number, dt: number, calm: boolean): void {
    const { x, z, vx, vz, heading, phase } = state;
    const speed = Math.hypot(vx, vz);
    // A jump leaves it where it is; a fall takes it along.
    if (phase === 'ground' || phase === 'crouch' || state.y < this.footing) this.footing = state.y;
    this.ground += (this.footing - this.ground) * (1 - 2 ** (-dt / FOLLOW));
    this.ground = Math.min(this.ground, this.footing + BEHIND);
    // A robot on its side points anywhere: the camera waits for it to get up.
    if (phase !== 'down' && phase !== 'rise') {
      const slide = wrap(Math.atan2(vx, vz) - heading);
      const goes = Math.abs(slide) < 1.3 ? SLIDE * slide * THREE.MathUtils.clamp((speed - 0.12) / 0.4, 0, 1) : 0;
      this.swing += (SWING * SWING * wrap(heading + goes - this.yaw) - 2 * SWING * this.swing) * dt;
    } else this.swing *= Math.exp(-SWING * dt);
    this.swing = THREE.MathUtils.clamp(this.swing, -SWING_MOST, SWING_MOST);
    this.yaw = wrap(this.yaw + this.swing * dt);
    if (!this.grip) this.idle += dt;
    if (this.idle > PATIENCE && speed > 0.05) {
      const left = Math.exp(-dt / RETURN);
      this.aside *= left;
      this.over *= left;
    }
    this.back += (BACK + FARTHER * Math.min(1, speed / FAST) - this.back) * (1 - Math.exp(-3 * dt));

    // The height it follows lags behind a climb, but it must not end up under what the robot stands on.
    const height = base + Math.max(this.ground + UP, state.y + LEAST);
    this.pivot.set(x, height, z);
    this.findWalls(x, z);
    let steeperBy = CLIMB[CLIMB.length - 1];
    for (const steeper of CLIMB) {
      if (this.aim(steeper, base) < ENOUGH) continue;
      steeperBy = steeper;
      break;
    }
    this.climb += (steeperBy - this.climb) * (1 - Math.exp((steeperBy > this.climb ? -9 : -2.5) * dt));
    const way = this.aim(this.climb, base);
    // In at once, so that it never looks through a wall, and out again slowly.
    this.free = way < this.free ? way : this.free + (way - this.free) * (1 - Math.exp(-3 * dt));
    this.camera.position.lerpVectors(this.pivot, this.wanted, Math.max(0.16, this.free));
    const ahead = AHEAD * Math.cos(this.aside);
    this.camera.lookAt(x + Math.sin(this.yaw) * ahead, height, z + Math.cos(this.yaw) * ahead);
    this.shake(calm ? 0 : state.burn, dt);
  }

  dispose(): void {
    const { element } = this;
    element.removeEventListener('pointerdown', this.onDown);
    element.removeEventListener('pointermove', this.onMove);
    element.removeEventListener('pointerup', this.onUp);
    element.removeEventListener('pointercancel', this.onUp);
    element.removeEventListener('wheel', this.onWheel);
    this.setLens(this.lens);
  }

  private shake(burn: number, dt: number): void {
    this.rush += (burn - this.rush) * (1 - Math.exp(-dt / (burn > this.rush ? 0.16 : 0.45)));
    if (this.rush < 1e-3) this.rush = 0;
    this.setLens(FOV + RUSH * this.rush);
    if (burn === 0) return;
    this.clock = (this.clock + dt) % 1000;
    const t = this.clock;
    const k = RATTLE * burn;
    this.camera.position.x += k * Math.sin(t * 83);
    this.camera.position.y += k * Math.sin(t * 71 + 1);
    this.camera.position.z += k * Math.sin(t * 97 + 2);
  }

  private setLens(fov: number): void {
    if (this.camera.fov === fov) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  private findWalls(x: number, z: number): void {
    const near = this.world.collect(x * METRES, z * METRES, (BACK + FARTHER) * this.zoom * METRES + 1, this.walls);
    let n = 0;
    for (const b of near) if (b.h - b.bottom > SHALLOW && Math.max(b.w, b.d) > SLIM) near[n++] = b;
    near.length = n;
  }

  /** Points `wanted` at the camera's place, this much steeper than usual, and gives the share of the way there that is free. */
  private aim(steeper: number, base: number): number {
    const { pivot, wanted } = this;
    const angle = this.yaw + this.aside;
    const rise = Math.min(HIGH, RISE + this.over + steeper);
    wanted.set(-Math.sin(angle) * Math.cos(rise), Math.sin(rise), -Math.cos(angle) * Math.cos(rise)).multiplyScalar(this.back * this.zoom).add(pivot);
    const m = METRES;
    return clearWay(this.walls, pivot.x * m, (pivot.y - base) * m, pivot.z * m, wanted.x * m, (wanted.y - base) * m, wanted.z * m, CLEAR);
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (this.grip) return;
    this.grip = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.element.setPointerCapture(event.pointerId);
  };

  private readonly onMove = (event: PointerEvent): void => {
    const { grip } = this;
    if (!grip || event.pointerId !== grip.id) return;
    const turn = (2 * Math.PI) / Math.max(1, this.element.clientHeight);
    this.aside = wrap(this.aside - (event.clientX - grip.x) * turn);
    this.over = THREE.MathUtils.clamp(this.over + (event.clientY - grip.y) * turn * 0.6, LOW - RISE, HIGH - RISE);
    grip.x = event.clientX;
    grip.y = event.clientY;
    this.idle = 0;
  };

  private readonly onUp = (event: PointerEvent): void => {
    if (event.pointerId === this.grip?.id) this.grip = null;
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.zoom = THREE.MathUtils.clamp(this.zoom * Math.exp(event.deltaY * 0.001), ZOOM_IN, ZOOM_OUT);
  };
}
