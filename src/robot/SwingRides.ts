/** Swings the robot drives through: it pushes a seat ahead of it, and fast enough sends it right round the beam. */
import type { LookId } from '../catalog/looks';
import { footprintOf, objectDef } from '../catalog/objects';
import { footprintCentreWorld, GROUND_Y } from '../game/config';
import { SEATS, SWINGS, turnSeats, type SeatSpec } from '../fx/swingSeats';
import type { TownStateReader } from '../town/types';
import { METRES, type RobotState } from './driver';

/** World units a second squared. */
const GRAVITY = 9.81 / METRES;
/** The share of its speed a seat loses in a second. */
const DRAG = 0.4;
/** How much faster than the robot a struck seat leaves, enough to go round at the robot's own top speed; and when things are to keep calm. */
const KICK = 1.55;
const CALM_KICK = 0.6;
/** Radians a second. */
const FASTEST = 14;
/** The robot on the plan, half its width and length, and its height, in world units. */
const HALF = { w: 0.92 / METRES, l: 0.845 / METRES };
const TALL = 1.86 / METRES;
/** From this turn on a seat lies on the robot's back instead of against its front. */
const LYING = 1.2;
/** A seat this slow and this near its rest has stopped. */
const STILL = 0.03;
/** Seconds between two knocks that count. */
const APART = 0.4;

interface Swing {
  x: number;
  z: number;
  c: number;
  s: number;
  turn: [number, number];
  speed: [number, number];
  slot: number;
}

export class SwingRides {
  /** Seats struck in this drive, and how hard the last was, 0 to 1. */
  struck = 0;
  hard = 0;
  private readonly swings: Swing[] = [];
  private readonly slots: Array<Swing | null> = new Array<Swing | null>(SWINGS).fill(null);
  private readonly seats: SeatSpec;
  private readonly chain: number;
  private quiet = 0;

  constructor(town: TownStateReader, look: LookId) {
    this.seats = SEATS[look];
    this.chain = this.seats.beam - this.seats.seat;
    const at = { x: 0, z: 0 };
    for (const object of town.objects()) {
      if (object.kind !== 'swing') continue;
      footprintCentreWorld(object.anchor, footprintOf(objectDef('swing'), object.variant), object.rotation, at);
      const yaw = (object.rotation * Math.PI) / 2;
      this.swings.push({ ...at, c: Math.cos(yaw), s: Math.sin(yaw), turn: [0, 0], speed: [0, 0], slot: -1 });
    }
  }

  update(state: Readonly<RobotState>, dt: number, calm: boolean): void {
    this.quiet -= dt;
    for (const swing of this.swings) {
      const near = Math.hypot(state.x - swing.x, state.z - swing.z) < 0.8;
      if (!near && swing.slot < 0) continue;
      const steps = Math.max(1, Math.ceil(dt * 240));
      for (let i = 0; i < steps; i += 1) {
        for (const seat of [0, 1] as const) {
          this.fall(swing, seat, dt / steps);
          if (near) this.push(swing, seat, state, calm);
        }
      }
      const moving = [0, 1].some((k) => Math.abs(swing.turn[k]) > STILL || Math.abs(swing.speed[k]) > STILL);
      if (moving && swing.slot < 0) this.take(swing);
      if (swing.slot < 0) continue;
      if (!moving) {
        swing.turn = [0, 0];
        swing.speed = [0, 0];
      }
      turnSeats(swing.slot, swing.x, swing.z, swing.turn[0], swing.turn[1]);
      if (!moving) this.slots[swing.slot] = null;
      if (!moving) swing.slot = -1;
    }
  }

  clear(): void {
    for (let i = 0; i < SWINGS; i += 1) turnSeats(i, 0, 0, 0, 0);
  }

  private fall(swing: Swing, seat: 0 | 1, dt: number): void {
    const speed = swing.speed[seat] - (GRAVITY / this.chain) * Math.sin(swing.turn[seat]) * dt;
    swing.speed[seat] = speed * Math.exp(-DRAG * dt);
    const turn = swing.turn[seat] + swing.speed[seat] * dt;
    swing.turn[seat] = turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));
  }

  /** Keeps a seat out of the robot, in the swing's own frame: x along the beam, z the way the seats go. */
  private push(swing: Swing, seat: 0 | 1, state: Readonly<RobotState>, calm: boolean): void {
    const { chain, seats } = this;
    const { c, s } = swing;
    const dx = state.x - swing.x;
    const dz = state.z - swing.z;
    const x = dx * c - dz * s;
    const z = dx * s + dz * c;
    const along = Math.abs(Math.sin(state.heading) * s + Math.cos(state.heading) * c);
    const across = Math.sqrt(1 - Math.min(1, along * along));
    if (Math.abs(x - (seat ? seats.at : -seats.at)) > HALF.w * along + HALF.l * across + 0.03) return;
    const turn = swing.turn[seat];
    const high = seats.beam - chain * Math.cos(turn) - GROUND_Y - state.y;
    const seatZ = chain * Math.sin(turn);
    const half = HALF.l * along + HALF.w * across;
    if (high < 0 || high > TALL || Math.abs(seatZ - z) > half) return;
    if (Math.abs(turn) > LYING) {
      if (swing.speed[seat] * turn < 0) swing.speed[seat] = 0;
      return;
    }
    const side = seatZ < z ? -1 : 1;
    const edge = (side * z + half) / chain;
    swing.turn[seat] = side * Math.min(LYING + 0.01, Math.asin(Math.min(1, Math.max(-1, edge))));
    const robot = side * (state.vx * s + state.vz * c);
    const before = side * swing.speed[seat];
    swing.speed[seat] = side * Math.min(FASTEST, Math.max(0, before, ((calm ? CALM_KICK : KICK) * robot) / chain));
    if (robot * METRES > 0.6 && before * chain < robot && this.quiet <= 0) {
      this.struck += 1;
      this.hard = Math.min(1, (robot * METRES) / 9);
      this.quiet = APART;
    }
  }

  /** Gives a swing a place in the shader; the calmest gives way. */
  private take(swing: Swing): void {
    let slot = this.slots.indexOf(null);
    if (slot < 0) {
      const stir = (at: Swing | null): number => (at ? Math.abs(at.speed[0]) + Math.abs(at.speed[1]) : 0);
      slot = this.slots.reduce((best, at, i) => (stir(at) < stir(this.slots[best]) ? i : best), 0);
      const old = this.slots[slot]!;
      old.slot = -1;
      old.turn = [0, 0];
      old.speed = [0, 0];
    }
    this.slots[slot] = swing;
    swing.slot = slot;
  }
}
