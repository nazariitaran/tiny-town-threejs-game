import { describe, expect, it } from 'vitest';
import { createDriver, METRES } from './driver';
import { TUNING, type RobotInput, type RobotPhase } from './physics';
import { clearWay, solid, World } from './world';

const IDLE: RobotInput = { drive: 0, turn: 0, jump: false, boost: false };

/** Drives from the origin towards +z; distances in metres. */
function run(world: World, seconds: number, input: (t: number) => Partial<RobotInput>, step = 1 / 60) {
  const driver = createDriver(world);
  driver.place(0, 0, 0);
  const phases = new Set<RobotPhase>();
  let top = 0;
  let high = 0;
  for (let t = 0; t < seconds; t += step) {
    driver.update(step, { ...IDLE, ...input(t) });
    const s = driver.state();
    top = Math.max(top, Math.hypot(s.vx, s.vz) * METRES);
    high = Math.max(high, s.y * METRES);
    phases.add(s.phase);
  }
  const s = driver.state();
  return { top, high, phases, x: s.x * METRES, y: s.y * METRES, z: s.z * METRES, heading: s.heading, burn: s.burn, bumps: s.bumps, driver };
}

describe('robot physics', () => {
  const open = new World();

  it('stands still when left alone', () => {
    const { x, z, y, phases } = run(open, 2, () => ({}));
    expect(Math.hypot(x, z)).toBeLessThan(0.02);
    expect(Math.abs(y)).toBeLessThan(0.02);
    expect([...phases]).toEqual(['ground']);
  });

  it('reaches its top speeds forward, back and with the boosters', () => {
    expect(run(open, 4, () => ({ drive: 1 })).top).toBeCloseTo(TUNING.speed, 0);
    expect(run(open, 3, () => ({ drive: -1 })).z).toBeLessThan(-4);
    const boosted = run(open, 4, () => ({ drive: 1, boost: true })).top;
    expect(boosted).toBeGreaterThan(TUNING.speed * 1.8);
    expect(boosted).toBeLessThanOrEqual(TUNING.boostSpeed + 0.5);
  });

  it('boosts for as long as it is asked to, on the ground and in the air, without taking off for good', () => {
    const long = run(open, 60, () => ({ drive: 1, boost: true }));
    expect(long.burn).toBe(1);
    expect(long.z).toBeGreaterThan(50 * TUNING.speed);
    const hopping = run(open, 60, (t) => ({ drive: 1, boost: true, jump: t % 2 < 0.6 }));
    expect(hopping.phases).toContain('ground');
    expect(hopping.high).toBeLessThan(3 * TUNING.leap);
  });

  it('turns left for a positive turn', () => {
    const { x, heading } = run(open, 1, () => ({ drive: 1, turn: 1 }));
    expect(heading).toBeGreaterThan(0.5);
    expect(x).toBeGreaterThan(0.3);
  });

  it('turns in a small circle without tipping, boosted or not', () => {
    for (const [boost, across] of [[false, 11], [true, 20]] as const) {
      const driver = createDriver(open);
      driver.place(0, 0, 0);
      let wide = 0;
      for (let t = 0; t < 6; t += 1 / 60) {
        driver.update(1 / 60, { ...IDLE, drive: 1, boost, turn: t < 2 ? 0 : 1 });
        const { x, phase } = driver.state();
        wide = Math.max(wide, x * METRES);
        expect(phase).toBe('ground');
      }
      expect(wide).toBeLessThan(across);
    }
  });

  it('hops for a tap, leaps for a long press, and lands', () => {
    const tap = run(open, 2.5, (t) => ({ jump: t < 0.05 }));
    const press = run(open, 2.5, (t) => ({ jump: t < 0.8 }));
    expect(tap.high).toBeGreaterThan(0.3);
    expect(press.high).toBeGreaterThan(tap.high + 0.3);
    for (const { y, phases } of [tap, press]) {
      expect(Math.abs(y)).toBeLessThan(0.03);
      expect([...phases]).toEqual(expect.arrayContaining(['crouch', 'push', 'air', 'ground']));
    }
  });

  it('stops at a wall, rolls over a kerb, and jumps on top of a box', () => {
    const wall = run(new World([{ x: 0, z: 8, w: 6, d: 2, h: 3 }]), 4, () => ({ drive: 1 }));
    expect(wall.z).toBeLessThan(7);
    expect(wall.bumps).toBeGreaterThan(0);
    const kerb = run(new World([{ x: 0, z: 14, w: 6, d: 20, h: 0.15 }]), 2.5, () => ({ drive: 1 }));
    expect(kerb.z).toBeGreaterThan(8);
    expect(kerb.y).toBeCloseTo(0.15, 1);
    const box = new World([{ x: 0, z: 14, w: 8, d: 16, h: 0.8 }]);
    const landed = [0.2, 0.3, 0.4, 0.5, 0.6].some((at) => {
      const { y, z } = run(box, 2.2, (t) => ({ drive: 1, jump: t > at && t < at + 0.7 }));
      return z > 6 && Math.abs(y - 0.8) < 0.05;
    });
    expect(landed).toBe(true);
  });

  it('gives finite poses for every joint, whatever the frame rate', () => {
    for (const step of [1 / 144, 1 / 30, 0.05]) {
      const { driver, z } = run(open, 3, (t) => ({ drive: 1, turn: Math.sin(t * 3), jump: t % 1 < 0.3, boost: t > 1 }), step);
      expect(z).toBeGreaterThan(0);
      const { joints, belts } = driver.pose();
      for (const joint of joints) expect([...joint.translation, ...joint.rotation, ...joint.scale].every(Number.isFinite), joint.name).toBe(true);
      for (const belt of belts) expect(belt).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('robot world', () => {
  it('finds boxes across its grid, turned ones and moving ones, each once', () => {
    const world = new World([{ x: 0, z: 0, w: 30, d: 1, h: 1, turn: 0.5 }, { x: 50, z: 0, w: 1, d: 1, h: 1 }]);
    world.moving.push(solid({ x: 2, z: 2, w: 1, d: 1, h: 1 }));
    expect(world.collect(0, 0, 6, [])).toHaveLength(2);
    expect(world.collect(50, 0, 1, [])).toHaveLength(1);
  });

  it('passes under a box that is open below', () => {
    const { z, bumps } = run(new World([{ x: 0, z: 6, w: 6, d: 2, h: 5, bottom: 3 }]), 2.5, () => ({ drive: 1 }));
    expect(z).toBeGreaterThan(8);
    expect(bumps).toBe(0);
  });

  it('tells the camera how much of its way is free', () => {
    const walls = [solid({ x: 0, z: 5, w: 4, d: 1, h: 3 })];
    expect(clearWay(walls, 0, 1, 0, 0, 1, 10, 0.1)).toBeCloseTo(0.44, 2);
    expect(clearWay(walls, 0, 1, 0, 0, 9, 10, 0.1)).toBe(1);
    expect(clearWay(walls, 5, 1, 0, 5, 1, 10, 0.1)).toBe(1);
  });
});
