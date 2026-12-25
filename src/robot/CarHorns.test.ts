import { describe, expect, it } from 'vitest';
import { PLOT_DEPTH, PLOT_WIDTH } from '../game/config';
import { TrafficSim } from '../life/TrafficSim';
import { TownState } from '../town/TownState';
import type { TownChange } from '../town/types';
import { createSeededRandom } from '../utils/random';
import { CarHorns, FED_UP_S, PATIENCE_S } from './CarHorns';

const DT = 1 / 60;

/** One long street with something in front of its first car. */
function blockedStreet() {
  const town = new TownState(PLOT_WIDTH, PLOT_DEPTH);
  const changes: TownChange[] = [];
  for (let x = 4; x < 60; x += 1) for (const z of [20, 21]) changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after: 'road' });
  town.applyChanges(changes);
  const sim = new TrafficSim(town, createSeededRandom(3));
  sim.onTownChanged(changes, 'load');
  for (let t = 0; t < 1; t += DT) sim.step(DT);
  const [first] = sim.cars;
  sim.obstacle = { x: first.x + first.hx * 1.4, z: first.z + first.hz * 1.4 };
  const horns = new CarHorns();
  const heard: Array<{ id: number; fedUp: boolean; waited: number }> = [];
  const stopped = new Map<number, number>();
  let now = 0;
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += DT) {
      sim.step(DT);
      now += DT;
      for (const car of sim.cars) if (car.heldUp && car.speed < 0.12 && !stopped.has(car.id)) stopped.set(car.id, now);
      horns.update(sim.cars, DT, (car, fedUp) => heard.push({ id: car.id, fedUp, waited: now - stopped.get(car.id)! }));
    }
  };
  const waited = (id: number): number => now - (stopped.get(id) ?? now);
  return { sim, first, horns, heard, stopped, waited, run };
}

describe('horns of the cars the robot keeps waiting', () => {
  it('stay quiet for two seconds, then honk, and more often and angrily from ten', () => {
    const { first, heard, run } = blockedStreet();
    run(24);
    const own = heard.filter(({ id }) => id === first.id);
    expect(own[0].waited).toBeCloseTo(PATIENCE_S, 1);
    for (const { fedUp, waited } of own) expect(fedUp).toBe(waited > FED_UP_S - 0.05);
    const between = (from: number, to: number) => own.filter(({ waited }) => waited >= from && waited < to).length;
    expect(between(2, 10)).toBeGreaterThanOrEqual(2);
    expect(between(12, 20)).toBeGreaterThan(between(2, 10));
  });

  it('join in down the queue, each when its own patience ends', () => {
    const { sim, first, heard, stopped, waited, run } = blockedStreet();
    run(60);
    const behind = sim.cars.filter((car) => car !== first && car.heldUp && car.obstacleRoom === Infinity && waited(car.id) > FED_UP_S + 3);
    expect(behind.length).toBeGreaterThan(0);
    for (const car of behind) {
      const [honk] = heard.filter(({ id }) => id === car.id);
      expect(honk.waited).toBeGreaterThan(PATIENCE_S - 0.05);
      expect(stopped.get(car.id)).toBeGreaterThan(stopped.get(first.id)!);
      expect(heard.some(({ id, fedUp }) => id === car.id && fedUp)).toBe(true);
    }
  });

  it('stop when the way is free, and patience comes back', () => {
    const { sim, first, horns, heard, run } = blockedStreet();
    run(14);
    sim.obstacle = null;
    const { honks } = horns;
    run(6);
    expect(horns.honks).toBe(honks);
    sim.obstacle = { x: first.x + first.hx * 1.4, z: first.z + first.hz * 1.4 };
    heard.length = 0;
    run(4.5);
    expect(heard.length).toBeGreaterThan(0);
    expect(heard.every(({ fedUp }) => !fedUp)).toBe(true);
  });
});
