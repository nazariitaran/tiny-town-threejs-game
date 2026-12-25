import { MODEL_STYLES, type ModelStyle } from '../render/modelStyles';
import { CLASSIC_SPLASH, TOWN_SPLASH, type SplashTable } from '../weather/splashSurface';
import { MODELS, type ModelId, type ModelSpec, type RoadExtra } from './models';
import { TOWN_HEN, TOWN_MODELS, TOWN_RING, TOWN_ROAD_EXTRAS } from './models.town';
import { TOOL_ICONS } from './tools';

/** A complete set of art for the town, fixed at boot: only the chosen look's files are downloaded. */
export type LookId = 'classic' | 'town';

export const LOOK_IDS: readonly LookId[] = ['classic', 'town'];

export const DEFAULT_LOOK: LookId = 'town';

/** Average colours of the textured ground, '#rrggbb'. */
export interface GroundColours {
  field: string;
  lawn: string;
  path: string;
  pavement: string;
  slabs: string;
  water: string;
  /** Round the plot: two greens in patches, a dry one, and the far hills. */
  meadow: { a: string; b: string; dry: string; far: string };
}

/** Fill light and reflections from a sky instead of a room. */
export interface SkyLighting {
  /** scene.environmentIntensity at night and in the afternoon. */
  env: readonly [night: number, day: number];
  /** Multiplies the hemisphere light at night and in the afternoon. */
  hemi: readonly [night: number, day: number];
  shadowRadius: number;
}

export interface LookDef {
  id: LookId;
  models: Readonly<Record<ModelId, ModelSpec>>;
  styles: Readonly<Partial<Record<ModelId, ModelStyle>>>;
  /** GLBs in TrafficSim's model order, bonnet towards +z; `scale` takes native units to world units. */
  cars: { urls: readonly [string, string, string, string]; scale: number };
  /** Simpler models the background ring draws in place of the catalog's own. */
  ringModels?: Readonly<Partial<Record<ModelId, ModelSpec>>>;
  /** For road models that leave a bend's outside corner and an unused roundabout arm's end open; without it nothing is added. */
  roadExtras?: Readonly<Record<RoadExtra, ModelSpec>>;
  /** The hen's own model; without it she is the `duck` model tinted brown. */
  hen?: ModelSpec;
  /** Flocks of detailed birds, a shape for each species, instead of one simple shape. */
  detailedFlocks?: boolean;
  /** Approximate heights of the background ring's models at ring scale 1, world units. */
  ringHeights: Readonly<Record<'oak' | 'pine' | 'decor-rocks', number>>;
  /** The look's material table, when its GLBs carry material names only. */
  materials?: string;
  /** Textured ground, from `materials`; without it the ground is flat colour. */
  ground?: GroundColours;
  lighting?: SkyLighting;
  /** The camera's near plane as a share of its distance to the ground, within limits; without it, fixed. */
  cameraNear?: { share: number; min: number; max: number };
  /** Where rain rings lie on the models. */
  splash: SplashTable;
  /** Folder of the look's own tool icons, named as in TOOL_ICONS. */
  icons?: string;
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
  ringModels: TOWN_RING,
  roadExtras: TOWN_ROAD_EXTRAS,
  hen: TOWN_HEN,
  detailedFlocks: true,
  styles: {
    // The model has its full height already: this undoes ObjectDef.height.
    pine: { scale: [1, 0.5, 1] },
  },
  cars: { urls: [TOWN_CAR('sedan'), TOWN_CAR('hatchback'), TOWN_CAR('van'), TOWN_CAR('taxi')], scale: 1 },
  ringHeights: { oak: 0.59, pine: 0.65, 'decor-rocks': 0.16 },
  materials: '/assets/looks/town/look.json',
  ground: {
    field: '#a38f6f',
    lawn: '#6a9348',
    path: '#c2b08e',
    pavement: '#848381',
    slabs: '#b7ad9c',
    water: '#3d7f96',
    meadow: { a: '#6a934c', b: '#7ea058', dry: '#a7ae6c', far: '#93ad7c' },
  },
  lighting: { env: [0.035, 0.7], hemi: [1, 0.31], shadowRadius: 4.5 },
  cameraNear: { share: 1 / 30, min: 0.2, max: 2 },
  splash: TOWN_SPLASH,
  icons: '/assets/looks/town/icons',
};

export const LOOKS: Readonly<Record<LookId, LookDef>> = {
  classic: CLASSIC,
  town: TOWN,
};

/** The player's choice of look, in menu order. */
export const LOOK_CHOICES: ReadonlyArray<{ id: LookId; label: string }> = [
  { id: 'town', label: 'New' },
  { id: 'classic', label: 'Classic' },
];

/** A tool's icon (ToolDef.icon, variantIcon) as this look draws it. */
export function lookIcon(look: LookDef, path: string): string {
  return look.icons ? path.replace(TOOL_ICONS, look.icons) : path;
}

export function isLookId(value: unknown): value is LookId {
  return (LOOK_IDS as readonly unknown[]).includes(value);
}
