import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOOKS, type LookId } from '../catalog/looks';
import { cellToWorld, CELL_SIZE, footprintCentreWorld, PLOT_DEPTH, PLOT_WIDTH, worldToCell } from '../game/config';
import { createGameBus } from '../game/events';
import { footprintOf, objectDef } from '../catalog/objects';
import { buildSampleTown, buildStressTown } from '../town/sampleTown';
import { TownEditor } from '../town/TownEditor';
import { TownState } from '../town/TownState';
import type { BuildAction, Cell, GroundKind } from '../town/types';
import { createSeededRandom } from '../utils/random';
import { createDriver, METRES } from './driver';
import type { RobotInput } from './physics';
import { carSolids, createTownWorld, placeCar, type SolidTable } from './solids';
import { meadowScatterModel, meadowScatterOffset } from '../render/meadowScatter';
import { brushedLeaves, brushedPlant, touchedTree } from './foliage';
import { findSpawn, ROOM, SOFT } from './spawn';

const table = (look: LookId): SolidTable => JSON.parse(readFileSync(`public/assets/robot/solids-${look}.json`, 'utf8')) as SolidTable;
const IDLE: RobotInput = { drive: 0, turn: 0, jump: false, boost: false };
const AHEAD: RobotInput = { ...IDLE, drive: 1 };

function town(...actions: BuildAction[]): { state: TownState; editor: TownEditor } {
  const state = new TownState(PLOT_WIDTH, PLOT_DEPTH);
  const editor = new TownEditor(state, createGameBus(), createSeededRandom(1));
  for (const action of actions) expect(editor.apply(action, 'move').ok, JSON.stringify(action)).toBe(true);
  return { state, editor };
}
const ground = (state: TownState, kind: GroundKind, cells: Cell[]): void =>
  state.applyChanges(cells.map((cell) => ({ layer: 'ground', cell, before: state.getGround(cell), after: kind })));
const block = (x0: number, z0: number, x1: number, z1: number): Cell[] => {
  const cells: Cell[] = [];
  for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) cells.push({ x, z });
  return cells;
};

function drive(state: TownState, from: Cell, heading: number, seconds: number, input: RobotInput, look: LookId = 'town') {
  const world = createTownWorld(state, LOOKS[look], table(look));
  const driver = createDriver(world.world);
  const at = cellToWorld(from);
  driver.place(at.x, at.z, heading);
  let wet = false;
  for (let t = 0; t < seconds; t += 1 / 60) {
    driver.update(1 / 60, input);
    const s = driver.state();
    wet ||= world.inWater(s.x * METRES, s.z * METRES, s.y * METRES);
  }
  return { ...driver.state(), wet };
}

describe('robot in town', () => {
  it('drives up the stairs behind the cinema and leaps off the open end', () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const { state } = town({ type: 'place-object', kind: 'cinema', cell: { x: 30, z: 30 }, rotation });
      const { anchor } = [...state.objects()][0];
      const at = { x: 0, z: 0 };
      footprintCentreWorld(anchor, footprintOf(objectDef('cinema'), 0), rotation, at);
      const yaw = (rotation * Math.PI) / 2;
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      const driver = createDriver(createTownWorld(state, LOOKS.town, table('town')).world);
      driver.place(at.x - 1.25 * c - 0.788 * s, at.z - 0.788 * c + 1.25 * s, yaw + Math.PI / 2);
      let top = 0;
      let flew = 0;
      for (let t = 0; t < 8 && flew < 1.6; t += 1 / 60) {
        driver.update(1 / 60, AHEAD);
        const now = driver.state();
        if (now.phase === 'ground') top = Math.max(top, now.y);
        const x = (now.x - at.x) * c - (now.z - at.z) * s;
        if (now.phase === 'ground' && x > 0.8) flew = x;
        if (flew) break;
      }
      expect(top, `rotation ${rotation}`).toBeGreaterThan(0.5);
      expect(flew, `rotation ${rotation}`).toBeGreaterThan(0.8);
      expect(driver.state().bumps).toBe(0);
    }
  });

  it.each(['town', 'classic'] as const)('has boxes for every model that is not soft (%s)', (look) => {
    const { models, cars } = table(look);
    const { state, editor } = town();
    buildSampleTown(editor);
    for (const { kind, variant } of state.objects()) {
      if (!SOFT.has(kind)) expect(models[objectDef(kind).models[variant]]?.length, kind).toBeGreaterThan(0);
    }
    expect(models.bush).toBeUndefined();
    expect(cars).toHaveLength(LOOKS[look].cars.urls.length);
  });

  it.each(['town', 'classic'] as const)('drives over open ground and stops at a house (%s)', (look) => {
    const start = { x: 30, z: 20 };
    const open = drive(town().state, start, 0, 4, AHEAD, look);
    const house = drive(town({ type: 'place-object', kind: 'cottage', cell: { x: 28, z: 24 }, rotation: 0 }).state, start, 0, 4, AHEAD, look);
    expect(open.z - cellToWorld(start).z).toBeGreaterThan(2.5);
    expect(house.z).toBeLessThan(cellToWorld({ x: 0, z: 25 }).z);
    expect(house.bumps).toBeGreaterThan(0);
  });

  it.each(['town', 'classic'] as const)('drives through a row of bushes as over open ground (%s)', (look) => {
    const start = { x: 30, z: 20 };
    const { state } = town(...[23, 24, 25].map((z): BuildAction => ({ type: 'place-object', kind: 'bush', cell: { x: 30, z }, rotation: 0 })));
    const through = drive(state, start, 0, 4, AHEAD, look);
    expect(through.bumps).toBe(0);
    expect(through.z).toBeCloseTo(drive(town().state, start, 0, 4, AHEAD, look).z, 5);
  });

  it('knows which plant it brushes and how near', () => {
    const { state } = town(
      { type: 'place-object', kind: 'bush', cell: { x: 30, z: 24 }, rotation: 0 },
      { type: 'place-object', kind: 'tulips', cell: { x: 30, z: 28 }, rotation: 0 },
    );
    const bush = cellToWorld({ x: 30, z: 24 });
    expect(brushedPlant(state, bush.x, bush.z + 0.22, 0)?.model).toBe('bush');
    expect(brushedPlant(state, bush.x, bush.z + 0.27, 0)).toBeNull();
    expect(brushedPlant(state, bush.x, bush.z, 0.2)).toBeNull();
    const tulips = cellToWorld({ x: 30, z: 28 });
    expect(brushedPlant(state, tulips.x + 0.1, tulips.z, 0)).toMatchObject({ x: tulips.x, z: tulips.z });
    expect(brushedPlant(state, tulips.x + 0.1, tulips.z, 0.1)).toBeNull();
    ground(state, 'meadow', block(40, 40, 44, 44));
    const grown = block(40, 40, 44, 44).filter((cell) => {
      const { x, z } = cellToWorld(cell);
      const off = meadowScatterOffset(cell);
      return brushedPlant(state, x + off.x, z + off.z, 0)?.model === meadowScatterModel(cell);
    });
    expect(grown.length).toBe(block(40, 40, 44, 44).filter((cell) => meadowScatterModel(cell) !== 'grass-tuft').length);
  });

  it.each(['oak', 'pine', 'birch'] as const)('is up against the %s it runs into', (kind) => {
    const { state } = town({ type: 'place-object', kind, cell: { x: 30, z: 24 }, rotation: 0 });
    const end = drive(state, { x: 30, z: 20 }, kind === 'oak' ? 0.12 : 0, 4, AHEAD);
    expect(end.bumps).toBeGreaterThan(0);
    expect(objectDef(kind).models).toContain(touchedTree(state, end.x, end.z)?.model);
    expect(touchedTree(state, end.x, end.z - 0.3)).toBeNull();
  });

  it.each(['town', 'classic'] as const)('drives through a hedge and brushes it from end to end (%s)', (look) => {
    const { state } = town(...[29, 30, 31].map((x): BuildAction => ({ type: 'place-edge', kind: 'hedge', edge: { x, z: 24, side: 'n' } })));
    const through = drive(state, { x: 30, z: 20 }, 0, 4, AHEAD, look);
    expect(through.bumps).toBe(0);
    expect(through.z).toBeGreaterThan(cellToWorld({ x: 0, z: 25 }).z);
    const line = cellToWorld({ x: 30, z: 24 }).z - CELL_SIZE / 2;
    const x = cellToWorld({ x: 30, z: 24 }).x + 0.2;
    expect(brushedPlant(state, x, line - 0.1, 0)).toMatchObject({ model: 'hedge', x, z: line });
    expect(brushedPlant(state, x, line - 0.2, 0)).toBeNull();
    expect(brushedPlant(state, x, line, 0.2)).toBeNull();
  });

  it.each([
    ['parking', 0, 2, 0.55],
    ['parking', 1, 4, 0.55],
    ['parking', 2, 6, 0.55],
    ['swimming-pool', 0, 3, -0.2],
    ['family-home', 0, 4, 0.3],
  ] as const)('drives through the hedge along the back of a model: %s, style %i', (kind, variant, deep, across) => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const { state } = town({ type: 'place-object', kind, cell: { x: 30, z: 30 }, rotation, variant });
      const [w, d] = rotation % 2 ? [deep, 4] : [4, deep];
      const middle = cellToWorld({ x: 30, z: 30 });
      const yaw = (rotation * Math.PI) / 2;
      const at = { x: middle.x + ((w - 1) * CELL_SIZE) / 2, z: middle.z + ((d - 1) * CELL_SIZE) / 2 };
      const point = (x: number, z: number) => ({ x: at.x + x * Math.cos(yaw) + z * Math.sin(yaw), z: at.z + z * Math.cos(yaw) - x * Math.sin(yaw) });
      const world = createTownWorld(state, LOOKS.town, table('town'));
      const driver = createDriver(world.world);
      const back = (-deep * CELL_SIZE) / 2;
      const start = point(across, back - 1);
      driver.place(start.x, start.z, yaw);
      const into = (): number => (driver.state().x - at.x) * Math.sin(yaw) + (driver.state().z - at.z) * Math.cos(yaw);
      let brushed = false;
      for (let t = 0; t < 4 && into() < back + 0.35; t += 1 / 60) {
        driver.update(1 / 60, AHEAD);
        const { x, z, y } = driver.state();
        brushed ||= brushedLeaves(world.leafy, x, z, y)?.model === 'hedge';
      }
      expect(driver.state().bumps, `rotation ${rotation}`).toBe(0);
      expect(into(), `rotation ${rotation}`).toBeGreaterThan(back + 0.3);
      expect(brushed, `rotation ${rotation}`).toBe(true);
      expect(brushedLeaves(world.leafy, start.x, start.z, 0)).toBeNull();
    }
  });

  it('runs into the oak that plants stand under', () => {
    const { state } = town(
      { type: 'place-object', kind: 'oak', cell: { x: 30, z: 24 }, rotation: 0 },
      ...block(30, 24, 31, 25).map((cell): BuildAction => ({ type: 'place-object', kind: 'bush', cell, rotation: 0 })),
    );
    const end = drive(state, { x: 30, z: 20 }, 0.12, 4, AHEAD);
    expect(end.bumps).toBeGreaterThan(0);
    expect(touchedTree(state, end.x, end.z)?.model).toBe('oak');
  });

  it('stops at a fence and at the edge of the plot', () => {
    const { state } = town(...[29, 30, 31].map((x): BuildAction => ({ type: 'place-edge', kind: 'fence-tall', edge: { x, z: 24, side: 'n' } })));
    expect(drive(state, { x: 30, z: 20 }, 0, 4, AHEAD).z).toBeLessThan(cellToWorld({ x: 0, z: 24 }).z - CELL_SIZE / 2);
    const edge = drive(town().state, { x: 30, z: 2 }, Math.PI, 5, { ...AHEAD, boost: true });
    expect(worldToCell(edge.x, edge.z).z).toBeGreaterThanOrEqual(0);
  });

  it.each(['bench', 'garden-table', 'planter'] as const)('can jump on top of a %s', (kind) => {
    const { state } = town({ type: 'place-object', kind, cell: { x: 30, z: 26 }, rotation: 0 });
    const { world } = createTownWorld(state, LOOKS.town, table('town'));
    const from = cellToWorld({ x: 30, z: 24 });
    const stop = cellToWorld({ x: 30, z: 26 }).z;
    let high = 0;
    for (let at = 0.9; at <= 1.35; at += 0.1) {
      for (const short of [0.05, 0.1]) {
        const driver = createDriver(world);
        driver.place(from.x, from.z, 0);
        for (let t = 0; t < 3.2; t += 1 / 60) {
          const { z, phase } = driver.state();
          const drive = z < stop - short ? 1 : phase === 'ground' ? 0 : -1;
          driver.update(1 / 60, { ...IDLE, drive, jump: t > at && t < at + 0.5 });
        }
        const { phase, y } = driver.state();
        if (phase === 'ground') high = Math.max(high, y * METRES);
      }
    }
    expect(high).toBeGreaterThan(0.25);
  });

  it('rolls down the kerb to the road and up again on the other side', () => {
    const { state } = town();
    ground(state, 'road', block(10, 24, 50, 25));
    const on = drive(state, { x: 30, z: 24 }, Math.PI / 2, 1, IDLE);
    expect(on.y * METRES).toBeCloseTo(-0.08, 1);
    const across = drive(state, { x: 30, z: 20 }, 0, 5, AHEAD);
    expect(across.z).toBeGreaterThan(cellToWorld({ x: 0, z: 27 }).z);
    expect(across.y * METRES).toBeCloseTo(0, 1);
  });

  it('gets wet in a pond, a pool and nowhere else', () => {
    const { state } = town();
    ground(state, 'pond', block(26, 24, 34, 32));
    expect(drive(state, { x: 30, z: 20 }, 0, 3, AHEAD).wet).toBe(true);
    expect(drive(state, { x: 30, z: 22 }, Math.PI, 3, AHEAD).wet).toBe(false);
    const pool = town({ type: 'place-object', kind: 'swimming-pool', cell: { x: 28, z: 28 }, rotation: 0 }).state;
    const { inWater } = createTownWorld(pool, LOOKS.town, table('town'));
    const middle = { x: cellToWorld({ x: 30, z: 0 }).x - 0.25, z: cellToWorld({ x: 0, z: 29 }).z };
    expect(inWater(middle.x * METRES, (middle.z - 0.16) * METRES, 0)).toBe(true);
    expect(inWater((middle.x + 0.9) * METRES, middle.z * METRES, 0)).toBe(false);
  });

  it('carries the boxes of a car along with it', () => {
    const boxes = table('town').cars[0];
    const solids = carSolids(boxes);
    placeCar(solids, boxes, 3, -2, Math.PI / 2);
    const long = solids.reduce((far, b) => Math.max(far, Math.abs(b.x - 24)), 0);
    const wide = solids.reduce((far, b) => Math.max(far, Math.abs(b.z + 16)), 0);
    expect(long).toBeGreaterThan(wide);
  });
});

describe('robot spawn', () => {
  const built = (build: (editor: TownEditor) => void): TownState => {
    const { state, editor } = town();
    build(editor);
    return state;
  };

  it.each([['sample', buildSampleTown], ['stress', buildStressTown]] as const)('is dry, free and clear of walls in the %s town', (_name, build) => {
    const state = built(build);
    const rand = createSeededRandom(9);
    const { world, inWater } = createTownWorld(state, LOOKS.town, table('town'));
    for (let i = 0; i < 60; i += 1) {
      const spawn = findSpawn(state, rand)!;
      const { x, z } = cellToWorld(spawn.cell);
      expect(state.getObjectAt(spawn.cell)).toBeUndefined();
      expect(state.getGround(spawn.cell)).not.toBe('pond');
      expect(inWater(x * METRES, z * METRES, 0)).toBe(false);
      const heading = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][spawn.side];
      const driver = createDriver(world);
      driver.place(x, z, heading);
      for (let t = 0; t < 60; t += 1) driver.update(1 / 60, IDLE);
      expect(Math.hypot(driver.state().x - x, driver.state().z - z), JSON.stringify(spawn)).toBeLessThan(0.15);
      expect(driver.state().phase).toBe('ground');
    }
  });

  it('never picks a small walled yard, nor a cell a car is on', () => {
    const { state } = town();
    ground(state, 'pond', block(0, 0, PLOT_WIDTH - 1, PLOT_DEPTH - 1));
    ground(state, 'grass', block(4, 4, 6, 6));
    expect(ROOM).toBeGreaterThan(9);
    expect(findSpawn(state, createSeededRandom(1))).toBeNull();
    ground(state, 'grass', block(20, 20, 29, 29));
    for (let i = 0; i < 40; i += 1) expect(findSpawn(state, createSeededRandom(i))!.cell.x).toBeGreaterThanOrEqual(20);
    expect(findSpawn(state, createSeededRandom(1), () => true)).toBeNull();
  });

  it('faces the longest free way', () => {
    const { state } = town();
    ground(state, 'pond', block(0, 0, PLOT_WIDTH - 1, PLOT_DEPTH - 1));
    ground(state, 'walkway', block(10, 10, 40, 10));
    for (let i = 0; i < 20; i += 1) expect(findSpawn(state, createSeededRandom(i))!.side % 2).toBe(1);
  });
});
