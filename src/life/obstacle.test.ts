import { describe, expect, it } from 'vitest';
import { PLOT_DEPTH, PLOT_WIDTH } from '../game/config';
import { TownState } from '../town/TownState';
import type { TownChange } from '../town/types';
import { createSeededRandom } from '../utils/random';
import { TrafficSim, type Car } from './TrafficSim';

/** Traffic on the given road blocks. */
function traffic(blocks: ReadonlyArray<readonly [number, number]>, seed = 3): TrafficSim {
  const town = new TownState(PLOT_WIDTH, PLOT_DEPTH);
  const changes: TownChange[] = [];
  for (const [bx, bz] of blocks) {
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) changes.push({ layer: 'ground', cell: { x: bx * 2 + dx, z: bz * 2 + dz }, before: 'field', after: 'road' });
  }
  town.applyChanges(changes);
  const sim = new TrafficSim(town, createSeededRandom(seed));
  sim.onTownChanged(changes, 'load');
  return sim;
}
/** One long street. */
const street = (): TrafficSim => traffic(Array.from({ length: 28 }, (_, i) => [2 + i, 10] as const));
/** A road that turns at every block. */
const zigzag = (seed: number): TrafficSim => traffic(Array.from({ length: 30 }, (_, i) => [3 + Math.ceil(i / 2), 3 + Math.floor(i / 2)] as const), seed);

/** The room between two car bodies; negative when they are inside each other. */
function between(a: Car, b: Car): number {
  let room = -Infinity;
  for (const [x, z] of [[a.hx, a.hz], [-a.hz, a.hx], [b.hx, b.hz], [-b.hz, b.hx]]) {
    const reach = (car: Car): number => 0.245 * Math.abs(car.hx * x + car.hz * z) + 0.125 * Math.abs(car.hx * z - car.hz * x);
    room = Math.max(room, Math.abs((b.x - a.x) * x + (b.z - a.z) * z) - reach(a) - reach(b));
  }
  return room;
}
const run = (sim: TrafficSim, seconds: number, each?: () => void): void => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    sim.step(1 / 60);
    each?.();
  }
};

describe('cars and an obstacle', () => {
  it('stop short of it, wait for as long as it stands, queue without pushing, and drive on', () => {
    const sim = street();
    run(sim, 1);
    const first = sim.cars[0];
    const obstacle = { x: first.x + first.hx * 1.4, z: first.z + first.hz * 1.4 };
    sim.obstacle = obstacle;
    const ids = sim.cars.map((car) => car.id);
    let nearest = Infinity;
    run(sim, 90, () => {
      for (const car of sim.cars) nearest = Math.min(nearest, Math.abs(car.z - obstacle.z) < 0.2 ? Math.hypot(car.x - obstacle.x, car.z - obstacle.z) : Infinity);
    });
    expect(nearest).toBeGreaterThan(0.4);
    expect(first.speed).toBeLessThan(0.01);
    expect(sim.cars.map((car) => car.id)).toEqual(ids);
    const lane = sim.cars.filter((car) => Math.abs(car.z - first.z) < 0.1).map((car) => car.x).sort((a, b) => a - b);
    for (let i = 1; i < lane.length; i += 1) expect(lane[i] - lane[i - 1]).toBeGreaterThan(0.58);
    const { x } = first;
    sim.obstacle = null;
    run(sim, 2);
    expect(Math.abs(first.x - x)).toBeGreaterThan(0.8);
  });

  it('keep clear of each other in a queue round bends, and all drive on afterwards', () => {
    let queued = 0;
    for (let seed = 1; seed <= 6; seed += 1) {
      const sim = zigzag(seed);
      run(sim, 5);
      const first = sim.cars[seed % sim.cars.length];
      sim.obstacle = { x: first.x + first.hx * 0.9, z: first.z + first.hz * 0.9 };
      run(sim, 60);
      const standing = sim.cars.filter((car) => car.heldUp && car.speed < 0.01);
      queued += standing.length - 1;
      for (const a of standing) for (const b of standing) if (a !== b) expect(between(a, b)).toBeGreaterThan(0.01);
      sim.obstacle = null;
      run(sim, 10);
      for (const car of sim.cars) expect(car.still).toBeLessThan(3);
      expect(sim.stats.unstuck).toBe(0);
    }
    expect(queued).toBeGreaterThan(10);
  });

  it('pass it by in the other lane', () => {
    const sim = street();
    run(sim, 1);
    const [car] = sim.cars;
    sim.obstacle = { x: car.x + car.hx * 1.4, z: 2 * -5.5 - car.z };
    const { x } = car;
    run(sim, 1.6);
    expect(Math.abs(car.x - x)).toBeGreaterThan(1);
  });
});
