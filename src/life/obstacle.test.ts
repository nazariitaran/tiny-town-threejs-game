import { describe, expect, it } from 'vitest';
import { PLOT_DEPTH, PLOT_WIDTH } from '../game/config';
import { TownState } from '../town/TownState';
import type { TownChange } from '../town/types';
import { createSeededRandom } from '../utils/random';
import { TrafficSim } from './TrafficSim';

/** One long street. */
function street(): TrafficSim {
  const town = new TownState(PLOT_WIDTH, PLOT_DEPTH);
  const changes: TownChange[] = [];
  for (let x = 4; x < 60; x += 1) for (const z of [20, 21]) changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after: 'road' });
  town.applyChanges(changes);
  const sim = new TrafficSim(town, createSeededRandom(3));
  sim.onTownChanged(changes, 'load');
  return sim;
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
    for (let i = 1; i < lane.length; i += 1) expect(lane[i] - lane[i - 1]).toBeGreaterThan(0.45);
    const { x } = first;
    sim.obstacle = null;
    run(sim, 2);
    expect(Math.abs(first.x - x)).toBeGreaterThan(0.8);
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
