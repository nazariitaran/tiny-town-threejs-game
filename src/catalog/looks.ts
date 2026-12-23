import { MODEL_STYLES, type ModelStyle } from '../render/modelStyles';
import { CLASSIC_SPLASH, TOWN_SPLASH, type SplashTable } from '../weather/splashSurface';
import { MODELS, type ModelId, type ModelSpec } from './models';
import { TOWN_MODELS } from './models.town';

/** A complete set of art for the town, fixed at boot: only the chosen look's files are downloaded. */
export type LookId = 'classic' | 'town';

export const LOOK_IDS: readonly LookId[] = ['classic', 'town'];

export const DEFAULT_LOOK: LookId = 'classic';

export interface LookDef {
  id: LookId;
  models: Readonly<Record<ModelId, ModelSpec>>;
  styles: Readonly<Partial<Record<ModelId, ModelStyle>>>;
  /** GLBs in TrafficSim's model order, bonnet towards +z; `scale` takes native units to world units. */
  cars: { urls: readonly [string, string, string, string]; scale: number };
  /** Approximate heights of the background ring's models at ring scale 1, world units. */
  ringHeights: Readonly<Record<'oak' | 'pine' | 'decor-rocks', number>>;
  /** The look's material table, when its GLBs carry material names only. */
  materials?: string;
  /** Where rain rings lie on the models. */
  splash: SplashTable;
}

const CLASSIC: LookDef = {
  id: 'classic',
  models: MODELS,
  styles: MODEL_STYLES,
  cars: {
    urls: ['/assets/models/cars/sedan.glb', '/assets/models/cars/hatchback-sports.glb', '/assets/models/cars/van.glb', '/assets/models/cars/taxi.glb'],
    // Kenney Car Kit: 0.255 wide × 0.43–0.48 long, fits one 0.37 lane.
    scale: 0.17,
  },
  ringHeights: { oak: 0.72, pine: 0.72, 'decor-rocks': 0.2 },
  splash: CLASSIC_SPLASH,
};

const TOWN_CAR = (name: string): string => `/assets/looks/town/models/car-${name}.glb`;

/** The realistic look, packed by assets-next/kit/pack-game.mjs: true scale, so nothing is resized. */
const TOWN: LookDef = {
  id: 'town',
  models: TOWN_MODELS,
  styles: {
    // The model has its full height already: this undoes ObjectDef.height.
    pine: { scale: [1, 0.5, 1] },
  },
  cars: { urls: [TOWN_CAR('sedan'), TOWN_CAR('hatchback'), TOWN_CAR('van'), TOWN_CAR('taxi')], scale: 1 },
  ringHeights: { oak: 0.59, pine: 0.65, 'decor-rocks': 0.16 },
  materials: '/assets/looks/town/look.json',
  splash: TOWN_SPLASH,
};

export const LOOKS: Readonly<Record<LookId, LookDef>> = {
  classic: CLASSIC,
  town: TOWN,
};

export function isLookId(value: unknown): value is LookId {
  return (LOOK_IDS as readonly unknown[]).includes(value);
}
