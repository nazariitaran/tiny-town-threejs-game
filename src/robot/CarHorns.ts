/** The patience of cars that stand because of the robot: who honks now, and how. Pure. */
import type { Car } from '../life/TrafficSim';
import { hash01 } from '../render/tween';

/** Seconds a car waits before it honks, and before it has had enough. */
export const PATIENCE_S = 2;
export const FED_UP_S = 10;
/** World units a second: slower than this it is held up. */
const STILL = 0.12;
/** A car on the move calms down this many times as fast as it lost patience. */
const CALMS = 3;
/** Seconds from one honk to the next, at least and at most. */
const GAP = [2.4, 4] as const;
const FED_UP_GAP = [1.1, 1.9] as const;
/** Cars queued behind join in up to this many seconds later than their patience says, so a queue is no choir. */
const LATE = 0.9;

interface Wait {
  time: number;
  /** The `time` of its next honk. */
  next: number;
  honks: number;
}

export class CarHorns {
  private readonly waits = new WeakMap<Car, Wait>();
  /** Honks so far. */
  honks = 0;

  update(cars: readonly Car[], dt: number, honk: (car: Car, fedUp: boolean) => void): void {
    if (dt <= 0) return;
    for (const car of cars) {
      let wait = this.waits.get(car);
      const late = car.obstacleRoom < Infinity ? 0 : LATE * hash01(car.id, 1, 11);
      if (!car.heldUp || car.speed > STILL) {
        if (!wait || wait.time === 0) continue;
        const calmer = Math.min(wait.time, CALMS * dt);
        wait.time -= calmer;
        wait.next = Math.max(PATIENCE_S + late, wait.next - calmer);
        continue;
      }
      if (!wait) {
        wait = { time: 0, next: PATIENCE_S + late, honks: 0 };
        this.waits.set(car, wait);
      }
      wait.time += dt;
      if (wait.time < wait.next) continue;
      const fedUp = wait.time >= FED_UP_S;
      wait.honks += 1;
      this.honks += 1;
      honk(car, fedUp);
      const [least, most] = fedUp ? FED_UP_GAP : GAP;
      wait.next = wait.time + least + (most - least) * hash01(car.id, wait.honks, 12);
      if (!fedUp) wait.next = Math.min(wait.next, Math.max(FED_UP_S + late, wait.time + FED_UP_GAP[0]));
    }
  }
}
