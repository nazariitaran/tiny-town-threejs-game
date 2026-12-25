/** The town as the robot's physics sees it: boxes for what is solid, the height of the bare ground, and where the water is. Metres. */
import type { LookDef } from '../catalog/looks';
import { EDGE_MODELS } from '../catalog/models';
import { footprintOf, objectDef } from '../catalog/objects';
import { CELL_SIZE, edgeToWorld, cellToWorld, footprintCentreWorld, GROUND_Y, plot, roadBlockCentreWorld, worldToCell } from '../game/config';
import { objectPose, type ObjectPose } from '../render/objectPose';
import { ROAD_BLOCK } from '../town/grid';
import { roadLook, underRoadFeature } from '../town/roadTiles';
import type { Cell, TownStateReader } from '../town/types';
import { rasterSplashSurface, SPLASH_POND, SPLASH_SURFACE_STRIDE, SPLASH_TEXELS_PER_CELL } from '../weather/splashSurface';
import { METRES } from './driver';
import { solid, World, type Box, type Solid } from './world';

/** `public/assets/robot/solids-<look>.json`: each model's boxes [x, z, w, d, height, bottom?] over ground level, in its own frame, and the road's height. */
export interface SolidTable {
  road: number;
  models: Readonly<Record<string, ReadonlyArray<readonly number[]>>>;
  /** Flat paving of the models, where no grass grows: [x, z, w, d]. */
  paved: Readonly<Record<string, ReadonlyArray<readonly number[]>>>;
  /** The look's cars, in LookDef.cars order. */
  cars: ReadonlyArray<ReadonlyArray<readonly number[]>>;
}

/** Walls round the plot: their height, and how thick they are. */
const EDGE_HEIGHT = 60;
const EDGE_THICK = 4;
/** How far it sinks in water before it is fished out. */
const DEEP = 0.7;
/** Water this far over the plate's height counts as wading. */
const WET = 0.15;
/** A bush: how near the robot's middle brushes it, and how high its leaves reach. */
const BUSH_NEAR = 2;
const BUSH_TALL = 1.4;
const TEXEL = (CELL_SIZE / SPLASH_TEXELS_PER_CELL) * METRES;

export interface TownWorld {
  world: World;
  /** Where buildings and props have paved the grass. */
  paved: Solid[];
  /** Whether the robot, its plate at height `y`, is in water there. */
  inWater(x: number, z: number, y: number): boolean;
  /** Whether the robot, its plate at height `y`, is among the leaves of a bush. */
  inBush(x: number, z: number, y: number): boolean;
}

export function townBoxes(town: TownStateReader, look: LookDef, table: SolidTable): { boxes: Box[]; paved: Box[] } {
  const boxes: Box[] = [];
  const paved: Box[] = [];
  const add = (model: string, x: number, z: number, yaw: number, scale = 1): void => {
    place(boxes, table.models[model], x, z, yaw, scale);
    place(paved, table.paved[model], x, z, yaw, scale);
  };
  const place = (out: Box[], from: ReadonlyArray<readonly number[]> = [], x: number, z: number, yaw: number, scale: number): void => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (const [bx, bz, w, d, h = 0, bottom = 0] of from) {
      out.push({
        x: x * METRES + (bx * c + bz * s) * scale,
        z: z * METRES + (bz * c - bx * s) * scale,
        w: w * scale,
        d: d * scale,
        h: h * scale,
        bottom: bottom * scale,
        turn: yaw,
      });
    }
  };

  const pose: ObjectPose = { yaw: 0, scale: 1, scaleY: 1 };
  const at = { x: 0, z: 0 };
  for (const object of town.objects()) {
    const def = objectDef(object.kind);
    objectPose(def, object.rotation, object.id, pose);
    footprintCentreWorld(object.anchor, footprintOf(def, object.variant), object.rotation, at);
    // The table's heights already hold ObjectDef.height.
    add(def.models[object.variant], at.x, at.z, pose.yaw, pose.scale);
  }
  for (const { edge, kind } of town.edges()) {
    const world = edgeToWorld(edge);
    add(EDGE_MODELS[kind], world.x, world.z, world.alongX ? 0 : Math.PI / 2);
  }
  const cell: Cell = { x: 0, z: 0 };
  for (cell.z = 0; cell.z < town.depth; cell.z += ROAD_BLOCK) {
    for (cell.x = 0; cell.x < town.width; cell.x += ROAD_BLOCK) {
      if (town.getGround(cell) !== 'road' || underRoadFeature(town, cell)) continue;
      const { model, rotation } = roadLook(town, cell);
      roadBlockCentreWorld(cell, at);
      add(look.models[model] ? model : 'road-straight', at.x, at.z, (rotation * Math.PI) / 2);
    }
  }

  const wide = (plot.width * CELL_SIZE * METRES) / 2;
  const deep = (plot.depth * CELL_SIZE * METRES) / 2;
  for (const side of [-1, 1]) {
    boxes.push({ x: side * (wide + EDGE_THICK / 2), z: 0, w: EDGE_THICK, d: 2 * deep + 2 * EDGE_THICK, h: EDGE_HEIGHT });
    boxes.push({ x: 0, z: side * (deep + EDGE_THICK / 2), w: 2 * wide + 2 * EDGE_THICK, d: EDGE_THICK, h: EDGE_HEIGHT });
  }
  return { boxes, paved };
}

export function createTownWorld(town: TownStateReader, look: LookDef, table: SolidTable): TownWorld {
  const { width, depth } = town;
  const stride = SPLASH_SURFACE_STRIDE;
  const ids = new Uint8Array(stride * stride);
  rasterSplashSurface(town, ids, stride, look.splash);
  const surfaces = look.splash.surfaces;
  const texelsWide = width * SPLASH_TEXELS_PER_CELL;
  const texelsDeep = depth * SPLASH_TEXELS_PER_CELL;
  const isPond = (tx: number, tz: number): boolean => tx >= 0 && tz >= 0 && tx < texelsWide && tz < texelsDeep && ids[tz * stride + tx] === SPLASH_POND;
  /** 1: water. A pond's own shore is dry, so its water begins a texel in. */
  const water = new Uint8Array(ids.length);
  for (let tz = 0; tz < texelsDeep; tz += 1) {
    for (let tx = 0; tx < texelsWide; tx += 1) {
      const id = ids[tz * stride + tx];
      if (!surfaces[id].water) continue;
      if (id === SPLASH_POND) {
        let shore = false;
        for (let k = -1; k <= 1; k += 1) for (let i = -1; i <= 1; i += 1) shore ||= !isPond(tx + i, tz + k);
        if (shore) continue;
      }
      water[tz * stride + tx] = 1;
    }
  }
  const bare = new Float32Array(width * depth);
  const cell: Cell = { x: 0, z: 0 };
  for (cell.z = 0; cell.z < depth; cell.z += 1) {
    for (cell.x = 0; cell.x < width; cell.x += 1) if (town.getGround(cell) === 'road') bare[cell.z * width + cell.x] = table.road;
  }

  const x0 = -(texelsWide * TEXEL) / 2;
  const z0 = -(texelsDeep * TEXEL) / 2;
  const texel = (x: number, z: number): number => {
    const tx = Math.floor((x - x0) / TEXEL);
    const tz = Math.floor((z - z0) / TEXEL);
    return tx < 0 || tz < 0 || tx >= texelsWide || tz >= texelsDeep ? -1 : tz * stride + tx;
  };
  const floor = (x: number, z: number): number => {
    const index = texel(x, z);
    if (index < 0) return 0;
    if (water[index]) return (surfaces[ids[index]].top - GROUND_Y) * METRES - DEEP;
    const cx = Math.floor((x - x0) / (TEXEL * SPLASH_TEXELS_PER_CELL));
    return bare[Math.floor((z - z0) / (TEXEL * SPLASH_TEXELS_PER_CELL)) * width + cx];
  };
  const { boxes, paved } = townBoxes(town, look, table);
  const around: Cell = { x: 0, z: 0 };
  return {
    world: new World(boxes, floor),
    paved: paved.map(solid),
    inWater(x, z, y) {
      const index = texel(x, z);
      return index >= 0 && water[index] === 1 && y < (surfaces[ids[index]].top - GROUND_Y) * METRES + WET;
    },
    inBush(x, z, y) {
      if (y > BUSH_TALL) return false;
      const middle = worldToCell(x / METRES, z / METRES);
      for (around.z = middle.z - 1; around.z <= middle.z + 1; around.z += 1) {
        for (around.x = middle.x - 1; around.x <= middle.x + 1; around.x += 1) {
          if (!town.inBounds(around) || town.getObjectAt(around)?.kind !== 'bush') continue;
          const at = cellToWorld(around);
          if (Math.hypot(at.x * METRES - x, at.z * METRES - z) < BUSH_NEAR) return true;
        }
      }
      return false;
    },
  };
}

/** A car's boxes, to be carried about by `placeCar`. */
export function carSolids(boxes: ReadonlyArray<readonly number[]>): Solid[] {
  return boxes.map(([x, z, w, d, h, bottom = 0]) => solid({ x, z, w, d, h, bottom }));
}

/** x, z in world units. */
export function placeCar(solids: readonly Solid[], boxes: ReadonlyArray<readonly number[]>, x: number, z: number, yaw: number): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let i = 0; i < solids.length; i += 1) {
    const box = solids[i];
    const bx = boxes[i][0];
    const bz = boxes[i][1];
    box.x = x * METRES + bx * c + bz * s;
    box.z = z * METRES + bz * c - bx * s;
    box.turn = yaw;
    box.c = c;
    box.s = s;
  }
}
