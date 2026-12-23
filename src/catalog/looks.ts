import { MODEL_STYLES, type ModelStyle } from '../render/modelStyles';
import { MODELS, type ModelId, type ModelSpec } from './models';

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
};

export const LOOKS: Readonly<Record<LookId, LookDef>> = {
  classic: CLASSIC,
  // Draws the classic art until it has its own files.
  town: { ...CLASSIC, id: 'town' },
};

export function isLookId(value: unknown): value is LookId {
  return (LOOK_IDS as readonly unknown[]).includes(value);
}
