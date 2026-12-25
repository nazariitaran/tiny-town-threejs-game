import { describe, expect, it } from 'vitest';
import { OBJECTS } from '../catalog/objects';
import { rotatedFootprint } from './grid';
import { TownState } from './TownState';
import type { GroundKind, PavementKind, Rotation, TownChange } from './types';
import { ROAD_JOINT_MODELS, ROAD_PIECE_MODELS, ZEBRA_JOINT_MODELS, ZEBRA_PIECE_MODELS } from '../catalog/models';
import { bendPavement, closedArmSide, cornerInLawn, E, endCornersInLawn, featureArmSide, isFeatureArm, featureCornerIndex, featureCornerPavement, isFeatureCentre, isFeatureCorner, N, pathInLawn, plainJoinMask, roadFeatureAt, roadJointFor, roadLook, roadMask, roadTileFor, rotateMask, S, underRoadFeature, W } from './roadTiles';

describe('road auto-tiling', () => {
  it('rotates masks counter-clockwise (E→N, S→E)', () => {
    expect(rotateMask(E, 1)).toBe(N);
    expect(rotateMask(S, 1)).toBe(E);
    expect(rotateMask(N | S, 1)).toBe(E | W);
    expect(rotateMask(E | S, 4)).toBe(E | S);
  });

  it('maps every one of the 16 masks to a piece', () => {
    for (let mask = 0; mask < 16; mask += 1) {
      const { piece, rotation } = roadTileFor(mask);
      expect(piece).toBeTruthy();
      expect(rotation).toBeGreaterThanOrEqual(0);
    }
  });

  it('picks the expected pieces', () => {
    expect(roadTileFor(0).piece).toBe('single');
    expect(roadTileFor(N | S)).toEqual({ piece: 'straight', rotation: 0 });
    expect(roadTileFor(E | W)).toEqual({ piece: 'straight', rotation: 1 });
    expect(roadTileFor(E | S)).toEqual({ piece: 'corner', rotation: 0 });
    expect(roadTileFor(N | E)).toEqual({ piece: 'corner', rotation: 1 });
    expect(roadTileFor(N | E | S | W).piece).toBe('cross');
    expect(roadTileFor(N | E | W)).toEqual({ piece: 'tee', rotation: 2 });
    expect(roadTileFor(W)).toEqual({ piece: 'end', rotation: 3 });
  });

  it('computes masks on the 2 × 2 road-block grid (any cell of a block gives the block mask)', () => {
    const town = new TownState(12, 12);
    const block = (bx: number, bz: number): TownChange[] =>
      [0, 1].flatMap((dz) => [0, 1].map((dx): TownChange => ({ layer: 'ground', cell: { x: bx * 2 + dx, z: bz * 2 + dz }, before: 'field', after: 'road' })));
    // A T: centre block (2, 2) with blocks west, east and south.
    town.applyChanges([...block(2, 2), ...block(1, 2), ...block(3, 2), ...block(2, 3)]);
    for (const [x, z] of [[4, 4], [5, 4], [4, 5], [5, 5]]) expect(roadMask(town, { x, z })).toBe(E | S | W);
    expect(roadMask(town, { x: 2, z: 4 })).toBe(E);
    expect(roadMask(town, { x: 7, z: 5 })).toBe(W);
    expect(roadMask(town, { x: 5, z: 7 })).toBe(N);
    // A single road CELL next to a block does not count (only block anchors are read).
    town.applyChanges([{ layer: 'ground', cell: { x: 5, z: 3 }, before: 'field', after: 'road' }]);
    expect(roadMask(town, { x: 4, z: 4 })).toBe(E | S | W);
  });
});

describe('road auto-tiling next to a roundabout (road feature)', () => {
  /** 16 × 16 plot with a roundabout on cells 4..9 × 4..9 (road blocks 2..4 × 2..4), standing on road. */
  function roundaboutTown(): TownState {
    const town = new TownState(16, 16);
    const changes: TownChange[] = [];
    for (let z = 4; z < 10; z += 1) for (let x = 4; x < 10; x += 1) changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after: 'road' });
    changes.push({ layer: 'object', op: 'add', object: { id: 1, kind: 'roundabout', anchor: { x: 4, z: 4 }, rotation: 0, variant: 0 } });
    town.applyChanges(changes);
    return town;
  }
  const roadBlock = (town: TownState, bx: number, bz: number) =>
    town.applyChanges([0, 1].flatMap((dz) => [0, 1].map((dx): TownChange => ({ layer: 'ground', cell: { x: bx * 2 + dx, z: bz * 2 + dz }, before: 'field', after: 'road' }))));

  it('a road block facing the middle ("arm") block of any side joins the roundabout', () => {
    // [block beside the arm, the bit pointing into the roundabout]
    for (const [bx, bz, bit] of [[3, 1, S], [5, 3, W], [3, 5, N], [1, 3, E]] as const) {
      const town = roundaboutTown();
      roadBlock(town, bx, bz);
      expect(roadMask(town, { x: bx * 2, z: bz * 2 }), `block ${bx},${bz}`).toBe(bit);
    }
  });

  it('a road block beside a roundabout corner block does not join it', () => {
    // Beside the corner blocks (2, 2), (4, 2), (2, 4) and (4, 4), from each outer side.
    for (const [bx, bz] of [[2, 1], [1, 2], [4, 1], [5, 2], [1, 4], [2, 5], [5, 4], [4, 5]] as const) {
      const town = roundaboutTown();
      roadBlock(town, bx, bz);
      expect(roadMask(town, { x: bx * 2, z: bz * 2 }), `block ${bx},${bz}`).toBe(0);
    }
  });

  it('a street running past the roundabout stays straight and only tees at the arm', () => {
    const town = roundaboutTown();
    for (let bz = 1; bz <= 5; bz += 1) roadBlock(town, 1, bz); // the column of blocks just west of it
    expect(roadMask(town, { x: 2, z: 4 })).toBe(N | S); // beside the north-west corner
    expect(roadMask(town, { x: 2, z: 6 })).toBe(N | E | S); // beside the west arm
    expect(roadMask(town, { x: 2, z: 8 })).toBe(N | S); // beside the south-west corner
  });

  it('finds the feature on every footprint cell and classifies centre and arm blocks', () => {
    const town = roundaboutTown();
    const feature = roadFeatureAt(town, { x: 9, z: 9 })!;
    expect(feature.kind).toBe('roundabout');
    expect(underRoadFeature(town, { x: 4, z: 4 })).toBe(true);
    expect(underRoadFeature(town, { x: 10, z: 4 })).toBe(false);
    expect(isFeatureCentre(feature, { x: 6, z: 6 })).toBe(true);
    expect(isFeatureCentre(feature, { x: 7, z: 7 })).toBe(true);
    expect(isFeatureCentre(feature, { x: 4, z: 6 })).toBe(false);
    expect(isFeatureArm(feature, { x: 6, z: 4 }, 2)).toBe(true); // north arm, entered southwards
    expect(isFeatureArm(feature, { x: 4, z: 4 }, 2)).toBe(false); // north-west corner
    expect(isFeatureArm(feature, { x: 4, z: 6 }, 1)).toBe(true); // west arm, entered eastwards
    expect(featureArmSide(feature, { x: 6, z: 4 })).toBe(0);
    expect(featureArmSide(feature, { x: 9, z: 7 })).toBe(1);
    expect(featureArmSide(feature, { x: 7, z: 8 })).toBe(2);
    expect(featureArmSide(feature, { x: 4, z: 6 })).toBe(3);
    expect(featureArmSide(feature, { x: 6, z: 6 })).toBe(-1); // centre
    expect(featureArmSide(feature, { x: 4, z: 4 })).toBe(-1); // corner
    expect(featureArmSide(feature, { x: 20, z: 20 })).toBe(-1); // outside
    for (const [x, z] of [[4, 4], [5, 5], [8, 4], [9, 5], [4, 8], [5, 9], [8, 8], [9, 9]]) expect(isFeatureCorner(feature, { x, z }), `${x},${z}`).toBe(true);
    for (const [x, z] of [[6, 4], [4, 6], [6, 6], [7, 9], [9, 7]]) expect(isFeatureCorner(feature, { x, z }), `${x},${z}`).toBe(false);
    expect([[4, 4], [9, 4], [9, 9], [4, 9], [6, 6]].map(([x, z]) => featureCornerIndex(feature, { x, z }))).toEqual([0, 1, 2, 3, -1]);
  });
});

describe('pavement outside a bend', () => {
  // The four bends of a ring of road blocks round the block at (6, 6), each with its outside cells.
  const RING = [[4, 4], [6, 4], [8, 4], [4, 6], [8, 6], [4, 8], [6, 8], [8, 8]];
  const BENDS: Array<{ at: [number, number]; outside: Array<[number, number]> }> = [
    { at: [4, 4], outside: [[4, 3], [5, 3], [3, 4], [3, 5]] },
    { at: [8, 4], outside: [[8, 3], [9, 3], [10, 4], [10, 5]] },
    { at: [8, 8], outside: [[10, 8], [10, 9], [8, 10], [9, 10]] },
    { at: [4, 8], outside: [[3, 8], [3, 9], [4, 10], [5, 10]] },
  ];
  const ringTown = (paved: Array<[number, number]>, slabs: Array<[number, number]> = []): TownState => {
    const town = new TownState(16, 16);
    const ground = (x: number, z: number, after: GroundKind): TownChange => ({ layer: 'ground', cell: { x, z }, before: 'field', after });
    town.applyChanges([
      ...RING.flatMap(([x, z]) => [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]].map(([cx, cz]) => ground(cx, cz, 'road'))),
      ...paved.map(([x, z]) => ground(x, z, 'pavement')),
      ...slabs.map(([x, z]) => ground(x, z, 'pavement-slabs')),
    ]);
    return town;
  };
  const pavementAt = (town: TownState, [x, z]: [number, number]): PavementKind | null => {
    const look = roadLook(town, { x, z });
    expect(look.piece).toBe('corner');
    return bendPavement(town, { x, z }, look.rotation);
  };

  it('counts any cell along the two outer sides of its own bend, and no other', () => {
    for (const { outside } of BENDS) {
      for (const cell of outside) {
        const town = ringTown([cell]);
        for (const other of BENDS) expect(pavementAt(town, other.at), `${cell} at ${other.at}`).toBe(other.outside === outside ? 'pavement' : null);
      }
    }
  });

  it('ignores pavement inside the bend and off its outer corner', () => {
    const town = ringTown([[6, 6], [7, 6], [6, 7], [7, 7], [3, 3], [10, 3], [10, 10], [3, 10]]);
    for (const { at } of BENDS) expect(pavementAt(town, at)).toBeNull();
  });

  it('takes the style most of the cells outside it have, tarmac when they are level', () => {
    for (const { at, outside } of BENDS) {
      expect(pavementAt(ringTown([], outside), at)).toBe('pavement-slabs');
      expect(pavementAt(ringTown([], [outside[2]]), at)).toBe('pavement-slabs');
      expect(pavementAt(ringTown(outside.slice(0, 1), outside.slice(1)), at)).toBe('pavement-slabs');
      expect(pavementAt(ringTown(outside.slice(0, 2), outside.slice(2)), at)).toBe('pavement');
    }
  });
});

describe('pavement round a roundabout corner', () => {
  // A roundabout at (6, 6): each corner block's anchor, its rotation and a cell beside each of its outer sides.
  const CORNERS: Array<{ at: [number, number]; rotation: Rotation; sides: [[number, number], [number, number]] }> = [
    { at: [6, 6], rotation: 0, sides: [[7, 5], [5, 6]] },
    { at: [10, 6], rotation: 3, sides: [[10, 5], [12, 7]] },
    { at: [10, 10], rotation: 2, sides: [[12, 10], [11, 12]] },
    { at: [6, 10], rotation: 1, sides: [[5, 11], [6, 12]] },
  ];
  const paved = (cells: Array<[number, number]>, after: PavementKind = 'pavement'): TownState => {
    const town = new TownState(20, 20);
    const changes: TownChange[] = [];
    for (let z = 6; z < 12; z += 1) for (let x = 6; x < 12; x += 1) changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after: 'road' });
    for (const [x, z] of cells) changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after });
    changes.push({ layer: 'object', op: 'add', object: { id: 1, kind: 'roundabout', anchor: { x: 6, z: 6 }, rotation: 0, variant: 0 } });
    town.applyChanges(changes);
    return town;
  };

  it('carries on round a corner that pavement reaches from both sides, and only that corner', () => {
    for (const after of ['pavement', 'pavement-slabs'] as const) {
      for (const { sides } of CORNERS) {
        const town = paved(sides, after);
        for (const other of CORNERS) expect(featureCornerPavement(town, { x: other.at[0], z: other.at[1] }, other.rotation), `${other.at}`).toBe(other.sides === sides ? after : null);
      }
    }
  });

  it('leaves the corner alone when pavement reaches it from one side', () => {
    for (const { at, rotation, sides } of CORNERS) for (const side of sides) expect(featureCornerPavement(paved([side]), { x: at[0], z: at[1] }, rotation)).toBeNull();
  });
});

describe('ground beside roads and paths', () => {
  const town = (cells: Array<[number, number, GroundKind]>): TownState => {
    const state = new TownState(16, 16);
    state.applyChanges(cells.map(([x, z, after]): TownChange => ({ layer: 'ground', cell: { x, z }, before: 'field', after })));
    return state;
  };
  const cell = { x: 6, z: 6 };

  it('fills each open corner of a dead end with what lies beside it, however it is turned', () => {
    // The two cells beside each corner of the block, clockwise from the north-west.
    const beside: Array<Array<[number, number]>> = [[[5, 6], [6, 5]], [[7, 5], [8, 6]], [[8, 7], [7, 8]], [[6, 8], [5, 7]]];
    // Turns are counter-clockwise: rotation 1 points north to west.
    const open: Array<[number, number]> = [[0, 1], [3, 0], [2, 3], [1, 2]];
    beside.forEach((cells, corner) => {
      const state = town(cells.map(([x, z]) => [x, z, 'grass']));
      open.forEach((corners, rotation) => {
        expect(endCornersInLawn(state, cell, rotation as Rotation), `corner ${corner} at ${rotation}`).toEqual(corners.map((c) => c === corner));
      });
    });
  });

  it('takes the ground most of the cells outside a bend have; field when they are level', () => {
    expect(cornerInLawn(town([[6, 5, 'grass'], [7, 5, 'meadow'], [5, 6, 'grass']]), cell, 0)).toBe(true);
    expect(cornerInLawn(town([[6, 5, 'grass'], [7, 5, 'grass']]), cell, 0)).toBe(false);
    expect(cornerInLawn(town([[6, 5, 'grass'], [7, 5, 'grass'], [5, 6, 'pavement']]), cell, 0)).toBe(true);
  });

  it('lays a path in lawn only when more lawn than field lies beside it', () => {
    expect(pathInLawn(town([[5, 6, 'grass'], [7, 6, 'grass'], [6, 5, 'walkway'], [6, 7, 'walkway']]), cell)).toBe(true);
    expect(pathInLawn(town([[5, 6, 'grass'], [6, 5, 'walkway'], [6, 7, 'walkway']]), cell)).toBe(false);
    expect(pathInLawn(town([]), cell)).toBe(false);
  });
});

describe('roundabout arms no road joins', () => {
  const CENTRES: Array<[number, number]> = [[8, 6], [10, 8], [8, 10], [6, 8]]; // the arm blocks: north, east, south, west
  const build = (roads: Array<[number, number]>, objects: Array<{ kind: 'roundabout' | 'parking'; x: number; z: number; rotation?: Rotation }>): TownState => {
    const town = new TownState(24, 24);
    const changes: TownChange[] = [];
    const road = (x: number, z: number): void => void changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after: 'road' });
    for (const [x, z] of roads) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) road(x + dx, z + dz);
    objects.forEach(({ kind, x, z, rotation = 0 }, i) => {
      const [w, d] = rotatedFootprint(OBJECTS[kind].footprint, rotation);
      for (let cz = z; cz < z + d; cz += 1) for (let cx = x; cx < x + w; cx += 1) road(cx, cz);
      changes.push({ layer: 'object', op: 'add', object: { id: i + 1, kind, anchor: { x, z }, rotation, variant: 0 } });
    });
    town.applyChanges(changes);
    return town;
  };
  const sides = (town: TownState): number[] => CENTRES.map(([x, z]) => closedArmSide(town, { x, z }));

  it('closes every arm of a roundabout on its own, and only its arms', () => {
    const town = build([], [{ kind: 'roundabout', x: 6, z: 6 }]);
    expect(sides(town)).toEqual([0, 1, 2, 3]);
    for (const [x, z] of [[8, 8], [6, 6], [10, 10], [2, 2]]) expect(closedArmSide(town, { x, z })).toBe(-1);
  });

  it('opens an arm that a road runs up to, not one with a road beside it', () => {
    expect(sides(build([[8, 4]], [{ kind: 'roundabout', x: 6, z: 6 }]))).toEqual([-1, 1, 2, 3]);
    expect(sides(build([[12, 8], [4, 8]], [{ kind: 'roundabout', x: 6, z: 6 }]))).toEqual([0, -1, 2, -1]);
    expect(sides(build([[6, 4], [10, 4]], [{ kind: 'roundabout', x: 6, z: 6 }]))).toEqual([0, 1, 2, 3]);
  });

  it('joins the arm of a second roundabout only when the arms line up', () => {
    expect(sides(build([], [{ kind: 'roundabout', x: 6, z: 6 }, { kind: 'roundabout', x: 12, z: 6 }]))).toEqual([0, -1, 2, 3]);
    expect(sides(build([], [{ kind: 'roundabout', x: 6, z: 6 }, { kind: 'roundabout', x: 12, z: 8 }]))).toEqual([0, 1, 2, 3]);
  });

  it('closes the arms at the edge of the plot', () => {
    const town = build([], [{ kind: 'roundabout', x: 0, z: 0 }]);
    expect(closedArmSide(town, { x: 2, z: 0 })).toBe(0);
    expect(closedArmSide(town, { x: 0, z: 2 })).toBe(3);
  });
});

describe('road auto-tiling next to a car park (front arms)', () => {
  /** 20 × 20 plot with a car park of `variant` anchored at (6, 6), turned `rotation`, standing on road. */
  function parkingTown(variant: number, rotation: Rotation): TownState {
    const town = new TownState(20, 20);
    const [w, d] = rotatedFootprint(OBJECTS.parking.footprints![variant], rotation);
    const changes: TownChange[] = [];
    for (let z = 6; z < 6 + d; z += 1) for (let x = 6; x < 6 + w; x += 1) changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after: 'road' });
    changes.push({ layer: 'object', op: 'add', object: { id: 1, kind: 'parking', anchor: { x: 6, z: 6 }, rotation, variant } });
    town.applyChanges(changes);
    return town;
  }

  it('every road block in front of it joins it, from every side only the front, for every style and rotation', () => {
    for (let variant = 0; variant < OBJECTS.parking.variants; variant += 1) {
      for (const rotation of [0, 1, 2, 3] as const) {
        const [w, d] = rotatedFootprint(OBJECTS.parking.footprints![variant], rotation);
        // Front side: S at rotation 0, then E, N, W (quarter turns CCW from above).
        const front = (['S', 'E', 'N', 'W'] as const)[rotation];
        const around: Array<{ x: number; z: number; side: 'N' | 'E' | 'S' | 'W'; bit: number }> = [];
        for (let x = 6; x < 6 + w; x += 2) around.push({ x, z: 4, side: 'N', bit: S }, { x, z: 6 + d, side: 'S', bit: N });
        for (let z = 6; z < 6 + d; z += 2) around.push({ x: 4, z, side: 'W', bit: E }, { x: 6 + w, z, side: 'E', bit: W });
        for (const block of around) {
          const town = parkingTown(variant, rotation);
          town.applyChanges([0, 1].flatMap((dz) => [0, 1].map((dx): TownChange => ({ layer: 'ground', cell: { x: block.x + dx, z: block.z + dz }, before: 'field', after: 'road' }))));
          const expected = block.side === front ? block.bit : 0;
          expect(roadMask(town, block), `style ${variant} r${rotation} ${block.side} of the lot at ${block.x},${block.z}`).toBe(expected);
        }
      }
    }
  });

  it('a street along its front tees into each front block; arms are entered only from straight in front', () => {
    const town = parkingTown(1, 0); // medium, 4 × 4 cells on 6..9 × 6..9, front to the south
    for (let x = 2; x < 16; x += 2) town.applyChanges([0, 1].flatMap((dz) => [0, 1].map((dx): TownChange => ({ layer: 'ground', cell: { x: x + dx, z: 10 + dz }, before: 'field', after: 'road' }))));
    expect(roadMask(town, { x: 4, z: 10 })).toBe(E | W);
    expect(roadMask(town, { x: 6, z: 10 })).toBe(N | E | W);
    expect(roadMask(town, { x: 8, z: 10 })).toBe(N | E | W);
    expect(roadMask(town, { x: 10, z: 10 })).toBe(E | W);
    const lot = roadFeatureAt(town, { x: 7, z: 9 })!;
    expect(lot.kind).toBe('parking');
    expect(isFeatureArm(lot, { x: 6, z: 8 }, 0)).toBe(true); // front-left block, entered northwards
    expect(isFeatureArm(lot, { x: 6, z: 8 }, 1)).toBe(false); // the same block from the west
    expect(isFeatureArm(lot, { x: 6, z: 6 }, 0)).toBe(false); // the back row
    expect(isFeatureCentre(lot, { x: 7, z: 7 })).toBe(false);
  });
});

describe('car-park joints (plainJoin)', () => {
  const road = (x: number, z: number): TownChange[] =>
    [0, 1].flatMap((dz) => [0, 1].map((dx): TownChange => ({ layer: 'ground', cell: { x: x + dx, z: z + dz }, before: 'field', after: 'road' })));

  function lotTown(variant: number, rotation: Rotation, anchor = { x: 6, z: 6 }, town = new TownState(24, 24), id = 1): TownState {
    const [w, d] = rotatedFootprint(OBJECTS.parking.footprints![variant], rotation);
    const changes: TownChange[] = [];
    for (let z = anchor.z; z < anchor.z + d; z += 1) for (let x = anchor.x; x < anchor.x + w; x += 1) changes.push({ layer: 'ground', cell: { x, z }, before: town.getGround({ x, z }), after: 'road' });
    changes.push({ layer: 'object', op: 'add', object: { id, kind: 'parking', anchor, rotation, variant } });
    town.applyChanges(changes);
    return town;
  }

  it('picks a joint model for every piece and set of lot sides (symmetric pieces share one)', () => {
    const used = new Set<string>();
    for (let mask = 1; mask < 16; mask += 1) {
      for (let plain = mask; plain > 0; plain = (plain - 1) & mask) {
        const joint = roadJointFor(mask, plain);
        expect(joint.piece).toBe(roadTileFor(mask).piece);
        expect(rotateMask(joint.plain, joint.rotation), `mask ${mask} lots ${plain}`).toBe(plain);
        const id = ROAD_JOINT_MODELS[joint.piece]?.[joint.plain];
        expect(id, `mask ${mask} lots ${plain}`).toBeDefined();
        used.add(id!);
      }
    }
    // Every joint model is reachable.
    expect(used).toEqual(new Set(Object.values(ROAD_JOINT_MODELS).flatMap((byLots) => Object.values(byLots))));
    expect(roadJointFor(E | W, 0)).toEqual({ ...roadTileFor(E | W), plain: 0 });
  });

  it('the road in front of each front block draws a joint facing the lot, for every size and rotation', () => {
    for (let variant = 0; variant < OBJECTS.parking.variants; variant += 1) {
      for (const rotation of [0, 1, 2, 3] as const) {
        const [w, d] = rotatedFootprint(OBJECTS.parking.footprints![variant], rotation);
        // In front: S of the lot at rotation 0, then E, N, W; the bit points from the road block back at the lot.
        const front = [
          { cells: Array.from({ length: w / 2 }, (_, i) => ({ x: 6 + i * 2, z: 6 + d })), bit: N },
          { cells: Array.from({ length: d / 2 }, (_, i) => ({ x: 6 + w, z: 6 + i * 2 })), bit: W },
          { cells: Array.from({ length: w / 2 }, (_, i) => ({ x: 6 + i * 2, z: 4 })), bit: S },
          { cells: Array.from({ length: d / 2 }, (_, i) => ({ x: 4, z: 6 + i * 2 })), bit: E },
        ][rotation];
        const town = lotTown(variant, rotation);
        town.applyChanges(front.cells.flatMap((c) => road(c.x, c.z)));
        for (const cell of front.cells) {
          const label = `style ${variant} r${rotation} block ${cell.x},${cell.z}`;
          expect(plainJoinMask(town, cell), label).toBe(front.bit);
          const look = roadLook(town, cell);
          const joint = roadJointFor(roadMask(town, cell), front.bit);
          expect(look, label).toEqual({ piece: joint.piece, model: ROAD_JOINT_MODELS[joint.piece]![joint.plain], rotation: joint.rotation });
        }
      }
    }
  });

  it('a street running past tees into the lot without a centre line; the blocks beside it stay plain straights', () => {
    const town = lotTown(1, 0); // medium on 6..9 × 6..9, front to the south
    for (let x = 2; x < 16; x += 2) town.applyChanges(road(x, 10));
    for (const x of [6, 8]) expect(roadLook(town, { x, z: 10 })).toEqual({ piece: 'tee', model: 'road-joint-tee-s', rotation: 2 });
    for (const x of [4, 10]) expect(roadLook(town, { x, z: 10 })).toEqual({ piece: 'straight', model: 'road-straight', rotation: 1 });
    // A road arriving head-on ends in the entrance, and a dead end facing it loses its line too.
    const headOn = lotTown(1, 0);
    headOn.applyChanges([...road(6, 10), ...road(6, 12)]);
    expect(roadLook(headOn, { x: 6, z: 10 })).toMatchObject({ piece: 'straight', model: 'road-joint-straight-n' });
    const stub = lotTown(1, 0);
    stub.applyChanges(road(8, 10));
    expect(roadLook(stub, { x: 8, z: 10 })).toMatchObject({ piece: 'end', model: 'road-joint-end-s' });
  });

  it('two lots facing each other across a street: the street loses both lines there', () => {
    const town = lotTown(0, 0, { x: 6, z: 6 }); // small, 4 × 2 on rows 6..7, front south
    lotTown(0, 2, { x: 6, z: 10 }, town, 2); // small turned to face north, rows 10..11
    town.applyChanges([2, 4, 6, 8, 10, 12].flatMap((x) => road(x, 8)));
    for (const x of [6, 8]) {
      expect(plainJoinMask(town, { x, z: 8 })).toBe(N | S);
      expect(roadLook(town, { x, z: 8 })).toMatchObject({ piece: 'cross', model: 'road-joint-cross-ns' });
    }
  });

  it('a zebra next to a lot: the straight drops its line, the tee keeps its zebra; the roundabout never makes joints', () => {
    const town = lotTown(1, 0);
    town.applyChanges([...road(6, 10), ...road(6, 12)]);
    town.applyChanges([{ layer: 'object', op: 'add', object: { id: 9, kind: 'zebra-crossing', anchor: { x: 6, z: 10 }, rotation: 0, variant: 0 } }]);
    expect(roadLook(town, { x: 6, z: 10 })).toMatchObject({ piece: 'straight', model: ZEBRA_JOINT_MODELS.straight![1] });
    const tee = lotTown(1, 0);
    for (let x = 2; x < 16; x += 2) tee.applyChanges(road(x, 10));
    expect(roadLook(tee, { x: 6, z: 10 }, true)).toEqual({ piece: 'tee', model: ZEBRA_PIECE_MODELS.tee, rotation: 2 });

    const roundabout = new TownState(16, 16);
    const changes: TownChange[] = [];
    for (let z = 4; z < 10; z += 1) for (let x = 4; x < 10; x += 1) changes.push({ layer: 'ground', cell: { x, z }, before: 'field', after: 'road' });
    changes.push({ layer: 'object', op: 'add', object: { id: 1, kind: 'roundabout', anchor: { x: 4, z: 4 }, rotation: 0, variant: 0 } });
    roundabout.applyChanges([...changes, ...road(6, 10)]);
    expect(roadMask(roundabout, { x: 6, z: 10 })).toBe(N);
    expect(plainJoinMask(roundabout, { x: 6, z: 10 })).toBe(0);
    expect(roadLook(roundabout, { x: 6, z: 10 }).model).toBe(ROAD_PIECE_MODELS.end);
  });

  it('removing the lot gives the street its usual piece back', () => {
    const town = lotTown(1, 0);
    for (let x = 2; x < 16; x += 2) town.applyChanges(road(x, 10));
    const lot = roadFeatureAt(town, { x: 6, z: 6 })!;
    town.applyChanges([{ layer: 'object', op: 'remove', object: lot }]);
    expect(roadLook(town, { x: 6, z: 10 }).model).not.toMatch(/joint/);
  });
});
