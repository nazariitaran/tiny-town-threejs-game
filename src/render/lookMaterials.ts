/**
 * Materials of a look whose GLBs carry material names only. The look's table (look.json) says which
 * textures and settings each name stands for; every model that names a material shares the one instance.
 */
import * as THREE from 'three';
import type { GroundColours } from '../catalog/looks';
import { assetUrl } from '../game/config';
import { applyGroundMapping } from './groundMaterial';
import { createLitMaterial, type LitMaterial, type MaterialMode } from './materials';

/** One row of the table; file names are relative to its `tex/` folder. */
export interface NamedMaterialSpec {
  name: string;
  map: string;
  normalMap?: string;
  /** Roughness in G, metalness in B; replaces the two numbers. */
  ormMap?: string;
  roughness?: number;
  metalness?: number;
  alphaTest?: number;
}

export interface LookFile {
  palette: NamedMaterialSpec;
  materials: readonly NamedMaterialSpec[];
}

export type GroundSurface = 'field' | 'lawn' | 'path' | 'water' | 'meadow';

/** The texture each ground surface takes and the world units one repeat of it covers. */
const GROUND: Readonly<Record<GroundSurface, { from: string; repeat: number }>> = {
  field: { from: 'grass', repeat: 2 },
  lawn: { from: 'grass', repeat: 2 },
  path: { from: 'gravel', repeat: 0.8 },
  water: { from: 'water', repeat: 1.8 },
  meadow: { from: 'grass', repeat: 4 },
};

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

export class LookMaterials {
  private readonly loader = new THREE.TextureLoader();
  private readonly materials = new Map<string, LitMaterial>();
  private readonly textures: THREE.Texture[] = [];
  private loading: Promise<void> | null = null;

  /** `url`, `colours`: LookDef.materials and LookDef.ground. */
  constructor(
    private readonly url: string,
    private readonly mode: MaterialMode,
    private readonly colours?: GroundColours,
  ) {}

  /** Loads the table and every texture the family uses, once. */
  load(): Promise<void> {
    this.loading ??= this.loadTable();
    return this.loading;
  }

  get(name: string): LitMaterial {
    const material = this.materials.get(name);
    if (!material) throw new Error(`Material not in the look: ${name}`);
    return material;
  }

  /** The world-mapped material of a ground surface, or null in a look with flat ground. Shared: never dispose it. */
  ground(surface: GroundSurface): LitMaterial | null {
    return this.materials.get(`ground-${surface}`) ?? null;
  }

  get size(): number {
    return this.materials.size;
  }

  get textureCount(): number {
    return this.textures.length;
  }

  dispose(): void {
    for (const material of this.materials.values()) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.materials.clear();
    this.textures.length = 0;
  }

  private async loadTable(): Promise<void> {
    const response = await fetch(assetUrl(this.url));
    if (!response.ok) throw new Error(`${this.url}: HTTP ${response.status}`);
    const table = (await response.json()) as LookFile;
    const folder = this.url.slice(0, this.url.lastIndexOf('/'));
    const images: Array<Promise<unknown>> = [];
    const texture = (file: string, colour: boolean, wrap: THREE.Wrapping): THREE.Texture => {
      let done!: () => void;
      let failed!: (error: unknown) => void;
      images.push(new Promise<void>((resolve, reject) => ((done = resolve), (failed = reject))));
      const loaded = this.loader.load(assetUrl(`${folder}/tex/${file}`), done, undefined, () => failed(new Error(`Could not load ${file}`)));
      loaded.name = file;
      loaded.flipY = false;
      loaded.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      loaded.wrapS = loaded.wrapT = wrap;
      loaded.anisotropy = ANISOTROPY;
      this.textures.push(loaded);
      return loaded;
    };
    // The palette is an atlas of swatches; everything else tiles.
    const add = (spec: NamedMaterialSpec, wrap: THREE.Wrapping): void => {
      this.materials.set(spec.name, createNamedMaterial(spec, (file, colour) => texture(file, colour, wrap), this.mode));
    };
    add(table.palette, THREE.ClampToEdgeWrapping);
    for (const spec of table.materials) add(spec, THREE.RepeatWrapping);
    if (this.colours) this.addGround(this.colours);
    await Promise.all(images);
  }

  /** Models name `ground-field` and `ground-lawn` for the flat grass they bring. */
  private addGround(colours: GroundColours): void {
    for (const surface of Object.keys(GROUND) as GroundSurface[]) {
      const { from, repeat } = GROUND[surface];
      const material = this.get(from).clone();
      material.name = `ground-${surface}`;
      // The meadow is one mesh whose vertices carry its colours.
      material.vertexColors = surface === 'meadow';
      if (surface !== 'meadow') material.color.set(colours[surface]);
      material.side = THREE.FrontSide;
      if (surface === 'path') {
        // Laid a hair above the field.
        material.polygonOffset = true;
        material.polygonOffsetFactor = material.polygonOffsetUnits = -2;
      }
      applyGroundMapping(material, repeat);
      this.materials.set(material.name, material);
    }
  }
}
