/**
 * Materials of a look whose GLBs carry material names only. The look's table (look.json) says which
 * textures and settings each name stands for. Everything opaque shares one material (`merged`), told
 * apart by a surface per vertex; cut-outs and the ground have their own.
 */
import * as THREE from 'three';
import type { GroundColours } from '../catalog/looks';
import { assetUrl } from '../game/config';
import { applyGroundMapping } from './groundMaterial';
import { createLitMaterial, type LitMaterial, type MaterialMode } from './materials';
import { applyFallingWater } from './movingWater';
import {
  applySurfaceLayers,
  darkGlow,
  PALETTE_SURFACE,
  setPaletteGlow,
  setSurface,
  SURFACE_GLOWS,
  type Surface,
  type SurfaceArrays,
  type SurfaceGlow,
  type SurfaceGlowUniforms,
} from './surfaceLayers';
import { TextureLayers } from './textureLayers';

/** One row of the table; file names are relative to its `tex/` folder. */
export interface NamedMaterialSpec {
  name: string;
  map: string;
  normalMap?: string;
  /** Roughness in G, metalness in B; replaces the two numbers. */
  ormMap?: string;
  /** What lights up at night. */
  emissiveMap?: string;
  /** Bare ground from the robot's height; only robot mode loads it. */
  closeMap?: string;
  roughness?: number;
  metalness?: number;
  alphaTest?: number;
}

/** The palette is an atlas of swatches; `glow` lists the cells that light up, [column, row], by kind. */
export interface PaletteSpec extends NamedMaterialSpec {
  cols: number;
  rows: number;
  glow: Readonly<Record<string, ReadonlyArray<readonly [col: number, row: number]>>>;
}

export interface LookFile {
  palette: PaletteSpec;
  materials: readonly NamedMaterialSpec[];
  /** Where a model's lights are, in model space, by model and kind. */
  anchors?: Readonly<Record<string, Readonly<Record<string, ReadonlyArray<readonly [x: number, y: number, z: number]>>>>>;
}

export type GroundSurface = 'field' | 'lawn' | 'path' | 'water' | 'meadow';

/** The texture each ground surface takes and the world units one repeat of it covers. */
const GROUND: Readonly<Record<GroundSurface, { from: string; repeat: number }>> = {
  field: { from: 'earth', repeat: 2 },
  lawn: { from: 'grass', repeat: 2 },
  path: { from: 'gravel', repeat: 0.8 },
  water: { from: 'water', repeat: 1.8 },
  meadow: { from: 'grass', repeat: 4 },
};

export const GROUND_SURFACES = Object.keys(GROUND) as readonly GroundSurface[];

/** What the kit calls its water, level and falling. */
const WATER = 'water';
const FALLING_WATER = 'falls';
const SOIL = 'earth';

const ANISOTROPY = 8;

/** `texture` is asked only for the maps the material family uses: Lambert has the colour map alone. */
export function createNamedMaterial(spec: NamedMaterialSpec, texture: (file: string, colour: boolean) => THREE.Texture, mode: MaterialMode): LitMaterial {
  const params: THREE.MeshStandardMaterialParameters = {
    name: spec.name,
    map: texture(spec.map, true),
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaTest: spec.alphaTest ?? 0,
  };
  if (mode === 'standard') {
    params.roughness = spec.roughness ?? 1;
    params.metalness = spec.metalness ?? 0;
    if (spec.normalMap) {
      params.normalMap = texture(spec.normalMap, false);
      // glTF textures are not flipped, so the derivative tangents run the other way in y.
      params.normalScale = new THREE.Vector2(1, -1);
    }
    if (spec.ormMap) {
      params.roughnessMap = params.metalnessMap = texture(spec.ormMap, false);
      params.roughness = params.metalness = 1;
    }
  }
  return createLitMaterial(params, mode);
}

/** `row`'s place in arrays filled in table order; 0 stands for "none" in every slot. */
export function layOutSurfaces(rows: readonly NamedMaterialSpec[], mode: MaterialMode): { surfaces: Map<string, Surface>; colour: string[]; normal: string[]; orm: string[] } {
  const surfaces = new Map<string, Surface>();
  const colour: string[] = [];
  const normal: string[] = [];
  const orm: string[] = [];
  for (const { name, map, normalMap, ormMap, roughness = 1, metalness = 0 } of rows) {
    if (!ormMap && metalness !== 0) throw new Error(`${name}: metalness needs a roughness/metalness map`);
    const standard = mode === 'standard';
    surfaces.set(name, [colour.push(map), standard && normalMap ? normal.push(normalMap) : 0, standard && ormMap ? orm.push(ormMap) : 0, Math.round(roughness * 255)]);
  }
  return { surfaces, colour, normal, orm };
}

export function paletteGlowLookup({ cols, rows, glow }: Pick<PaletteSpec, 'cols' | 'rows' | 'glow'>): (u: number, v: number) => SurfaceGlow {
  const cells = new Map<number, SurfaceGlow>();
  for (const [kind, list] of Object.entries(glow)) {
    if (!(SURFACE_GLOWS as readonly string[]).includes(kind)) throw new Error(`Unknown kind of light in the palette: ${kind}`);
    for (const [col, row] of list) cells.set(row * cols + col, kind as SurfaceGlow);
  }
  return (u, v) => cells.get(Math.floor(v * rows) * cols + Math.floor(u * cols)) ?? 'none';
}

export class LookMaterials {
  private readonly loader = new THREE.TextureLoader();
  private readonly images = new THREE.ImageLoader();
  private readonly materials = new Map<string, LitMaterial>();
  private readonly textures: THREE.Texture[] = [];
  private readonly layers: TextureLayers[] = [];
  private surfaces: ReadonlyMap<string, Surface> = new Map();
  private closeUp: string | null = null;
  private anchors: NonNullable<LookFile['anchors']> = {};
  private shared: LitMaterial | null = null;
  private glowMap: THREE.Texture | null = null;
  private glowAt: (u: number, v: number) => SurfaceGlow = () => 'none';
  private loading: Promise<void> | null = null;

  /** `url`, `colours`: LookDef.materials and LookDef.ground; `glow`: the levels `merged` lights up by. */
  constructor(
    private readonly url: string,
    private readonly mode: MaterialMode,
    private readonly colours?: GroundColours,
    private readonly glow: SurfaceGlowUniforms = darkGlow(),
  ) {}

  /** Loads the table and every texture the family uses, once. */
  load(): Promise<void> {
    this.loading ??= this.loadTable();
    return this.loading;
  }

  /** Puts the tiling textures on `renderer`'s GPU: after `load`, and again when its context is restored. */
  upload(renderer: THREE.WebGLRenderer): void {
    for (const layers of this.layers) layers.upload(renderer);
  }

  /** The one material of every opaque part; its geometry carries surfaces. */
  get merged(): LitMaterial {
    if (!this.shared) throw new Error('The look\'s materials are not loaded');
    return this.shared;
  }

  /** The palette's glow colours, black where nothing lights up. */
  get paletteGlow(): THREE.Texture | null {
    return this.glowMap;
  }

  /** Gives a geometry of the named material what `merged` needs to draw it. False when the name has a material of its own. */
  prepare(geometry: THREE.BufferGeometry, name: string): boolean {
    const surface = this.surfaces.get(name);
    if (!surface) return false;
    setSurface(geometry, surface);
    if (surface === PALETTE_SURFACE) setPaletteGlow(geometry, this.glowAt);
    return true;
  }

  get(name: string): LitMaterial {
    const material = this.materials.get(name);
    if (!material) throw new Error(`Material not in the look: ${name}`);
    return material;
  }

  /** Light positions of a model, in model space; empty when the look lists none. */
  lights(model: string, kind: string): ReadonlyArray<readonly [x: number, y: number, z: number]> {
    return this.anchors[model]?.[kind] ?? [];
  }

  /** The world-mapped material of a ground surface, or null in a look with flat ground. Shared: never dispose it. */
  ground(surface: GroundSurface): LitMaterial | null {
    return this.materials.get(`ground-${surface}`) ?? null;
  }

  /** URL of the bare field's close-up picture, or null in a look without one. */
  get fieldCloseUp(): string | null {
    return this.closeUp;
  }

  get size(): number {
    return this.materials.size + (this.shared ? 1 : 0);
  }

  get textureCount(): number {
    return this.textures.length + this.layers.length;
  }

  dispose(): void {
    for (const material of this.materials.values()) material.dispose();
    this.shared?.dispose();
    for (const texture of this.textures) texture.dispose();
    for (const layers of this.layers) layers.dispose();
    this.materials.clear();
    this.shared = null;
    this.textures.length = 0;
    this.layers.length = 0;
  }

  private async loadTable(): Promise<void> {
    const response = await fetch(assetUrl(this.url));
    if (!response.ok) throw new Error(`${this.url}: HTTP ${response.status}`);
    const table = (await response.json()) as LookFile;
    this.anchors = table.anchors ?? {};
    const folder = assetUrl(`${this.url.slice(0, this.url.lastIndexOf('/'))}/tex`);
    const close = table.materials.find((spec) => spec.name === GROUND.field.from)?.closeMap;
    this.closeUp = close ? `${folder}/${close}` : null;
    const own: Array<Promise<unknown>> = [];
    const texture = (file: string, colour: boolean): THREE.Texture => {
      let done!: () => void;
      let failed!: (error: unknown) => void;
      own.push(new Promise<void>((resolve, reject) => ((done = resolve), (failed = reject))));
      const loaded = this.loader.load(`${folder}/${file}`, done, undefined, () => failed(new Error(`Could not load ${file}`)));
      loaded.name = file;
      loaded.flipY = false;
      loaded.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      loaded.anisotropy = ANISOTROPY;
      this.textures.push(loaded);
      return loaded;
    };
    const tiled = table.materials.filter((spec) => spec.alphaTest === undefined);
    for (const spec of [table.palette, ...table.materials.filter((spec) => spec.alphaTest !== undefined)]) {
      const material = createNamedMaterial(spec, texture, this.mode);
      if (spec.name === FALLING_WATER) applyFallingWater(material);
      this.materials.set(spec.name, material);
    }

    const plan = layOutSurfaces(tiled, this.mode);
    // The one tiling surface that lights up keeps its glow as one more colour layer.
    const lit = tiled.find((spec) => spec.emissiveMap);
    const window = { surface: -1, glow: -1 };
    if (lit) {
      window.surface = plan.surfaces.get(lit.name)![0] - 1;
      window.glow = plan.colour.push(lit.emissiveMap!) - 1;
    }
    this.glowMap = table.palette.emissiveMap ? texture(table.palette.emissiveMap, true) : null;
    if (this.glowMap) {
      // Flat swatches: smaller mips would only bleed black into small lamps.
      this.glowMap.minFilter = this.glowMap.magFilter = THREE.NearestFilter;
      this.glowMap.generateMipmaps = false;
    }
    this.glowAt = paletteGlowLookup(table.palette);
    const layered = async (name: string, files: readonly string[], colour: boolean): Promise<TextureLayers | null> => {
      if (files.length === 0) return null;
      const images = await Promise.all(files.map((file) => this.images.loadAsync(`${folder}/${file}`).catch(() => Promise.reject(new Error(`Could not load ${file}`)))));
      return new TextureLayers(name, images, colour, ANISOTROPY);
    };
    const [colour, normal, orm] = await Promise.all([layered('surface-colour', plan.colour, true), layered('surface-normal', plan.normal, false), layered('surface-orm', plan.orm, false), ...own]);
    if (!colour) throw new Error(`${this.url}: no tiling materials`);
    for (const layers of [colour, normal, orm]) if (layers) this.layers.push(layers);
    const arrays: SurfaceArrays = { colour: colour.texture, normal: normal?.texture ?? null, orm: orm?.texture ?? null, glow: { palette: this.glowMap ?? new THREE.Texture(), window }, water: (plan.surfaces.get(WATER)?.[0] ?? -8) - 1 };
    this.shared = this.createMerged(this.get(table.palette.name), arrays);
    this.surfaces = new Map([...plan.surfaces, [table.palette.name, PALETTE_SURFACE]]);
    if (this.colours) this.addGround(this.colours, this.shared, tiled, arrays);
  }

  private createMerged(palette: LitMaterial, arrays: SurfaceArrays): LitMaterial {
    const material = palette.clone() as LitMaterial;
    material.name = 'surfaces';
    if (arrays.normal) {
      // Any normal map switches on three's tangent frame; the relief itself comes from the array.
      const flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
      flat.needsUpdate = true;
      this.textures.push(flat);
      material.normalMap = flat;
      material.normalScale.set(1, -1);
    }
    // The roughness lookup already reads metalness.
    if ('metalnessMap' in material) material.metalnessMap = null;
    applySurfaceLayers(material, arrays, this.glow);
    return material;
  }

  /** Models name `ground-field` and `ground-lawn` for the flat grass they bring. */
  private addGround(colours: GroundColours, base: LitMaterial, tiled: readonly NamedMaterialSpec[], arrays: SurfaceArrays): void {
    for (const surface of GROUND_SURFACES) {
      const { from, repeat } = GROUND[surface];
      const place = this.surfaces.get(from);
      if (!place) throw new Error(`Ground texture not in the look: ${from}`);
      const material = base.clone() as LitMaterial;
      material.name = `ground-${surface}`;
      if ('roughnessMap' in material) {
        material.roughnessMap = null;
        material.roughness = tiled.find((spec) => spec.name === from)?.roughness ?? 1;
        material.metalness = 0;
      }
      // The meadow is one mesh whose vertices carry its colours.
      material.vertexColors = surface === 'meadow';
      if (surface !== 'meadow') material.color.set(colours[surface]);
      material.side = THREE.FrontSide;
      if (surface === 'path') {
        // Laid a hair above the field.
        material.polygonOffset = true;
        material.polygonOffsetFactor = material.polygonOffsetUnits = -2;
      }
      applyGroundMapping(material, repeat, { arrays, colour: place[0] - 1, normal: place[1] - 1, water: from === WATER, soil: from === SOIL });
      this.materials.set(material.name, material);
    }
  }
}
