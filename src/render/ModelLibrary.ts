/**
 * Loads every GLB of the look once and exposes normalised templates: scaled to world units, front
 * facing +z, footprint-centred at the origin with the base on y = 0.
 *  - Materials are shared by (atlas image + parameters), and each model is merged into one geometry
 *    per material, so part matrices are identity.
 *  - `sway` models get private wind-sway clones; `glow` models share one glow clone per
 *    (source material, glow kind), so houses with windows still share pools and draw calls.
 *  - A look with a material table (LookDef.materials) names its materials, and a model's opaque parts
 *    merge into one whatever they are made of (surfaceLayers.ts); the rest bring their own.
 *  - Under 'lambert' every shared GLTF material is converted before any clone or patch.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULT_LOOK, LOOKS, type LookDef } from '../catalog/looks';
import type { GlowKind, ModelId, ModelSpec, RoadExtra } from '../catalog/models';
import { assetUrl } from '../game/config';
import { SEATS, swingMaterial } from '../fx/swingSeats';
import { applyWindSway, type Touch } from '../fx/windSway';
import { applyLampLight } from './lampLight';
import { LEAFY, splitLeaves } from './leaves';
import { GROUND_SURFACES, LookMaterials } from './lookMaterials';
import { createLitMaterial, litMaterial, type MaterialMode } from './materials';
import { createModelLoader } from './modelLoader';
import { applyFloodlight, GlowRegistry } from './nightGlow';
import { sliceAlong } from './slices';
import { copySurfaceLayers } from './surfaceLayers';

/** What the robot's touch does to foliage. */
const TOUCH: Partial<Record<ModelId, Touch>> = {
  bush: 'parts', hedge: 'parts', 'tulips-a': 'parts', 'tulips-b': 'parts', 'tulips-c': 'parts',
  'meadow-flowers': 'parts', 'meadow-flowers-tall': 'parts', 'grass-tuft': 'parts',
  oak: 'shakes', pine: 'shakes', birch: 'shakes', 'birch-small': 'shakes',
};

export interface ModelPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Transform of this part inside the normalised model space (identity after merging). */
  matrix: THREE.Matrix4;
}

export interface ModelTemplate {
  id: ModelId;
  parts: ModelPart[];
  /** Bounds in normalised model space. */
  bounds: THREE.Box3;
  /** Triangles drawn per instance of this model. */
  triangles: number;
}

/** Anisotropy requested for colour atlases (three clamps it to the GPU maximum). */
const ANISOTROPY = 8;
/** Poster atlas cells are sampled this far (fraction of a cell) inside their edges, so mips and filtering never bleed a neighbour in. */
const POSTER_INSET = 0.008;
const POSTER_COLUMNS = 2;

export class ModelLibrary {
  private readonly templates = new Map<ModelId, ModelTemplate>();
  private readonly ringTemplates = new Map<ModelId, ModelTemplate>();
  private readonly roadExtras = new Map<RoadExtra, ModelTemplate>();
  private henTemplate: ModelTemplate | undefined;
  private readonly loader = createModelLoader();
  private readonly textureLoader = new THREE.TextureLoader();
  /** Shared materials keyed by texture source + parameters. */
  private readonly materials = new Map<string, THREE.Material>();
  /** Textures kept alive by shared materials (deduplicated by source image URL). */
  private readonly textures = new Map<string, THREE.Texture>();
  private readonly swayMaterials = new Set<THREE.Material>();
  private readonly leafyMaterials = new Map<THREE.Material, THREE.Material>();
  /** Private night-glow clones keyed by `${source material uuid}|${kind}`. */
  private readonly glowMaterials = new Map<string, THREE.Material>();
  /** Night glow masks, intensity and the window stagger uniforms. */
  readonly glow = new GlowRegistry();
  /** The look's named materials; null when its GLBs bring their own. */
  readonly named: LookMaterials | null;

  /** Both are fixed at boot; everything that draws the library's models follows them. */
  constructor(
    readonly materialMode: MaterialMode = 'standard',
    readonly look: LookDef = LOOKS[DEFAULT_LOOK],
  ) {
    this.named = look.materials ? new LookMaterials(look.materials, materialMode, look.ground, this.glow.uniforms) : null;
  }

  async loadAll(onProgress?: (loaded: number, total: number, label: string) => void): Promise<void> {
    const ids = Object.keys(this.look.models) as ModelId[];
    let loaded = 0;
    const models = Promise.all(
      ids.map(async (id) => {
        const url = assetUrl(this.look.models[id].url);
        const gltf = await this.loader.loadAsync(url);
        loaded += 1;
        onProgress?.(loaded, ids.length, id);
        return { id, gltf, url };
      }),
    );
    const ring = Promise.all(
      (Object.entries(this.look.ringModels ?? {}) as Array<[ModelId, ModelSpec]>).map(async ([id, spec]) => {
        const url = assetUrl(spec.url);
        return { id, spec, url, gltf: await this.loader.loadAsync(url) };
      }),
    );
    const extras = Promise.all(
      (Object.entries(this.look.roadExtras ?? {}) as Array<[RoadExtra, ModelSpec]>).map(async ([kind, spec]) => {
        const url = assetUrl(spec.url);
        return { kind, spec, url, gltf: await this.loader.loadAsync(url) };
      }),
    );
    const henSpec = this.look.hen;
    const hen = henSpec ? this.loader.loadAsync(assetUrl(henSpec.url)) : null;
    const [results, ringResults, extraResults, henGltf] = await Promise.all([models, ring, extras, hen, this.named?.load(), ...ids.map((id) => this.loadPosterAtlas(id))]);
    // Normalise in catalog order (not network order) so the shared-material choice is deterministic.
    for (const { id, gltf, url } of results) this.templates.set(id, this.normalise(id, this.look.models[id], gltf, url));
    for (const { id, spec, gltf, url } of ringResults) this.ringTemplates.set(id, this.normalise(id, spec, gltf, url));
    for (const { kind, spec, gltf, url } of extraResults) this.roadExtras.set(kind, this.normalise(kind === 'armEnd' ? 'roundabout' : 'road-corner', spec, gltf, url));
    if (henSpec && henGltf) this.henTemplate = this.normalise('duck', henSpec, henGltf, assetUrl(henSpec.url));
    for (const template of [...this.templates.values(), ...this.ringTemplates.values(), ...this.roadExtras.values(), ...(this.henTemplate ? [this.henTemplate] : [])]) for (const part of template.parts) applyLampLight(part.material);
    for (const surface of GROUND_SURFACES) {
      const ground = this.named?.ground(surface);
      if (ground) applyLampLight(ground);
    }
  }

  /** Hands the look's array textures to `renderer`: after loadAll, and again when its context is restored. */
  upload(renderer: THREE.WebGLRenderer): void {
    this.named?.upload(renderer);
  }

  has(id: ModelId): boolean {
    return this.templates.has(id);
  }

  get(id: ModelId): ModelTemplate {
    const template = this.templates.get(id);
    if (!template) throw new Error(`Model not loaded: ${id}`);
    return template;
  }

  /** What the background ring draws for `id`: the look's simpler model, else the catalog's. */
  forRing(id: ModelId): ModelTemplate {
    return this.ringTemplates.get(id) ?? this.get(id);
  }

  /** A piece that finishes off a road tile, or undefined in a look that adds none. */
  roadExtra(kind: RoadExtra): ModelTemplate | undefined {
    return this.roadExtras.get(kind);
  }

  /** The hen's own model, or undefined in a look that tints the duck. */
  get hen(): ModelTemplate | undefined {
    return this.henTemplate;
  }

  /** Distinct materials in use (shared + sway clones + glow clones), for diagnostics. */
  get materialCount(): number {
    return (this.named?.size ?? 0) + this.materials.size + this.swayMaterials.size + this.glowMaterials.size;
  }

  get textureCount(): number {
    return (this.named?.textureCount ?? 0) + this.textures.size;
  }

  /** A plain (non-instanced) Object3D of the model; shares GPU resources. */
  createObject(id: ModelId): THREE.Group {
    const group = new THREE.Group();
    group.name = `model:${id}`;
    for (const part of this.get(id).parts) {
      const mesh = new THREE.Mesh(part.geometry, part.material);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(part.matrix);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }

  dispose(): void {
    for (const template of [...this.templates.values(), ...this.ringTemplates.values(), ...this.roadExtras.values(), ...(this.henTemplate ? [this.henTemplate] : [])]) for (const part of template.parts) part.geometry.dispose();
    for (const material of this.materials.values()) material.dispose();
    for (const material of this.swayMaterials) material.dispose();
    for (const material of this.glowMaterials.values()) material.dispose();
    this.glow.dispose();
    for (const texture of this.textures.values()) texture.dispose();
    this.named?.dispose();
    this.templates.clear();
    this.ringTemplates.clear();
    this.roadExtras.clear();
    this.henTemplate = undefined;
    this.materials.clear();
    this.swayMaterials.clear();
    this.leafyMaterials.clear();
    this.glowMaterials.clear();
    this.textures.clear();
  }

  private normalise(id: ModelId, spec: ModelSpec, gltf: GLTF, fileUrl: string): ModelTemplate {
    const scene = gltf.scene;
    // Scale and quarter-turn so the front faces +z, then put the base on y = 0 and the footprint
    // centre at the origin (plus the catalog offset).
    const root = new THREE.Group();
    root.add(scene);
    scene.scale.setScalar(spec.scale);
    scene.rotation.y = (spec.rotationOffset * Math.PI) / 2;
    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const centre = bounds.getCenter(new THREE.Vector3());
    const [ox, oy, oz] = spec.offset ?? [0, 0, 0];
    if (spec.nativeOrigin) scene.position.set(ox, oy, oz);
    else scene.position.set(-centre.x + ox, -bounds.min.y + oy, -centre.z + oz);
    root.updateMatrixWorld(true);

    // Bake every mesh into model space, grouped by its shared material.
    const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
    /** What gives way to the robot in a model that otherwise stands firm. */
    const leavesByMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const mixed: { geometry: THREE.BufferGeometry; material: string; shared: THREE.Material }[] = [];
    const add = (to: Map<THREE.Material, THREE.BufferGeometry[]>, material: THREE.Material, geometry: THREE.BufferGeometry): void => {
      const list = to.get(material);
      if (list) list.push(geometry);
      else to.set(material, [geometry]);
    };
    const sourceGeometries = new Set<THREE.BufferGeometry>();
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (materials.length > 1) console.warn(`[models] ${id}: multi-material mesh, using first material`);
      const slot = spec.posters ? spec.posters.slots.indexOf(materials[0].name) : -1;
      sourceGeometries.add(mesh.geometry);
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      const merged = slot < 0 && this.named !== null && this.named.prepare(geometry, materials[0].name);
      const material =
        slot >= 0
          ? this.posterMaterial(spec.posters!.url, materials[0])
          : merged
          ? this.named!.merged
          : (this.named?.get(materials[0].name) ?? this.shareMaterial(materials[0], gltf, fileUrl));
      if (slot >= 0) remapToAtlasCell(geometry, slot);
      if (LEAFY.has(id)) mixed.push({ geometry, material: materials[0].name, shared: material });
      else add(byMaterial, material, geometry);
    });
    splitLeaves(id, mixed).forEach(({ leaves, rest }, i) => {
      if (leaves) add(leavesByMaterial, mixed[i].shared, leaves);
      if (rest) add(byMaterial, mixed[i].shared, rest);
      mixed[i].geometry.dispose();
    });
    for (const geometry of sourceGeometries) geometry.dispose();

    const parts: ModelPart[] = [];
    let triangles = 0;
    for (const [shared, geometries, leafy] of [...[...byMaterial].map(([m, g]) => [m, g, false] as const), ...[...leavesByMaterial].map(([m, g]) => [m, g, true] as const)]) {
      const touch = leafy ? 'parts' : TOUCH[id];
      let material = shared;
      if (leafy) material = this.leafyMaterial(shared);
      else if (spec.sway || touch) {
        // Foliage gets a private clone so the wind-sway shader patch never leaks onto shared materials.
        material = shared.clone();
        material.name = `${shared.name}:sway:${id}`;
        copySurfaceLayers(shared, material);
        applyWindSway(material, touch, !spec.sway);
        this.swayMaterials.add(material);
      } else if (id === 'swing') {
        material = swingMaterial(shared, SEATS[this.look.id]);
        this.swayMaterials.add(material);
      }
      if (this.named) {
        // Merged surfaces know their own lights; only what the floodlights shine on is a model's own.
        if (spec.glow === 'floodlight' && shared === this.named.merged) material = this.floodlitMaterial(material);
      } else if (spec.glow) material = this.glowMaterial(material, spec.glow);
      let geometry = mergeParts(id, geometries);
      // These hedges are long boxes, with no points to part at.
      if (leafy || (id === 'hedge' && !this.named)) {
        for (const axis of ['x', 'z'] as const) {
          const whole = geometry;
          geometry = sliceAlong(axis, whole, 0.06, leafy ? 0.12 : 0);
          whole.dispose();
        }
      }
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      triangles += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
      parts.push({ geometry, material, matrix: new THREE.Matrix4() });
    }
    return { id, parts, bounds, triangles: Math.round(triangles) };
  }

  /** The private clone of `source` that parts round the robot, shared by every model with leaves of its own. */
  private leafyMaterial(source: THREE.Material): THREE.Material {
    let material = this.leafyMaterials.get(source);
    if (!material) {
      material = source.clone();
      material.name = `${source.name}:leafy`;
      copySurfaceLayers(source, material);
      applyWindSway(material, 'parts', true);
      this.leafyMaterials.set(source, material);
      this.swayMaterials.add(material);
    }
    return material;
  }

  /** Loads the poster atlas of a model that has one (once per URL; glTF UV convention, so no flip). */
  private async loadPosterAtlas(id: ModelId): Promise<void> {
    const posters = this.look.models[id].posters;
    if (!posters || this.textures.has(posters.url)) return;
    const texture = await this.textureLoader.loadAsync(assetUrl(posters.url));
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = ANISOTROPY;
    this.textures.set(posters.url, texture);
  }

  /** The one material every poster slot of a model shares; keeps the slot's side from the GLB. */
  private posterMaterial(url: string, source: THREE.Material): THREE.Material {
    const key = `poster|${url}`;
    let material = this.materials.get(key);
    if (!material) {
      material = createLitMaterial({ map: this.textures.get(url), roughness: 1, metalness: 0, side: source.side }, this.materialMode);
      material.name = 'posters';
      this.materials.set(key, material);
    }
    return material;
  }

  /** The private glow clone of `source` for `kind` (one per pair, shared by every model using it). */
  private glowMaterial(source: THREE.Material, kind: GlowKind): THREE.Material {
    const key = `${source.uuid}|${kind}`;
    let material = this.glowMaterials.get(key);
    if (!material) {
      material = this.glow.createClone(source, kind);
      this.glowMaterials.set(key, material);
    }
    return material;
  }

  /** The private clone of `source` that a stadium's floodlights shine on. */
  private floodlitMaterial(source: THREE.Material): THREE.Material {
    const key = `${source.uuid}|floodlit`;
    let material = this.glowMaterials.get(key);
    if (!material) {
      material = source.clone();
      material.name = `${source.name}:floodlit`;
      copySurfaceLayers(source, material);
      applyFloodlight(material, this.glow.flood);
      this.glowMaterials.set(key, material);
    }
    return material;
  }

  /** Map a GLTF material onto a shared one (same atlas image + same parameters ⇒ same material). */
  private shareMaterial(material: THREE.Material, gltf: GLTF, fileUrl: string): THREE.Material {
    const standard = material as THREE.MeshStandardMaterial;
    const imageKey = standard.map ? this.imageKey(standard.map, gltf, fileUrl) : 'none';
    const key = [
      material.type,
      imageKey,
      standard.color?.getHexString() ?? '',
      standard.emissive?.getHexString() ?? '',
      standard.metalness ?? '',
      standard.roughness ?? '',
      material.transparent,
      material.opacity,
      material.side,
      material.vertexColors,
      material.alphaTest,
    ].join('|');
    const existing = this.materials.get(key);
    if (existing) return existing;
    if (standard.map) {
      const shared = this.textures.get(imageKey);
      if (shared) {
        standard.map = shared;
      } else {
        standard.map.colorSpace = THREE.SRGBColorSpace;
        standard.map.anisotropy = ANISOTROPY;
        standard.map.needsUpdate = true;
        this.textures.set(imageKey, standard.map);
      }
    }
    const shared = litMaterial(material, this.materialMode);
    this.materials.set(key, shared);
    return shared;
  }

  /** The texture's source image identity: resolved URL for external images, file-scoped for embedded ones. */
  private imageKey(texture: THREE.Texture, gltf: GLTF, fileUrl: string): string {
    const mapping = gltf.parser.associations.get(texture) as { textures?: number } | undefined;
    const json = gltf.parser.json as { textures?: Array<{ source?: number }>; images?: Array<{ uri?: string }> };
    if (mapping?.textures !== undefined) {
      const source = json.textures?.[mapping.textures]?.source;
      if (source !== undefined) {
        const uri = json.images?.[source]?.uri;
        if (uri && !uri.startsWith('data:')) return new URL(uri, new URL(fileUrl, window.location.href)).href;
        return `${fileUrl}#image${source}`;
      }
    }
    return `${fileUrl}#texture:${texture.uuid}`;
  }
}

/** Maps a 0..1 slot UV set into atlas cell `slot` (row-major, POSTER_COLUMNS wide, two rows). */
function remapToAtlasCell(geometry: THREE.BufferGeometry, slot: number): void {
  const uv = geometry.getAttribute('uv');
  const col = slot % POSTER_COLUMNS;
  const row = Math.floor(slot / POSTER_COLUMNS);
  const rows = 2;
  const span = 1 - 2 * POSTER_INSET;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, (col + POSTER_INSET + uv.getX(i) * span) / POSTER_COLUMNS, (row + POSTER_INSET + uv.getY(i) * span) / rows);
  }
  uv.needsUpdate = true;
}

/** Merge same-material geometries of one model into one (attributes reduced to the common set). */
function mergeParts(id: ModelId, geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geometries.length === 1) return geometries[0];
  const common = Object.keys(geometries[0].attributes).filter((name) => geometries.every((g) => g.getAttribute(name)));
  const allIndexed = geometries.every((g) => g.index);
  const prepared = geometries.map((g) => {
    const source = allIndexed || !g.index ? g : g.toNonIndexed();
    for (const name of Object.keys(source.attributes)) if (!common.includes(name)) source.deleteAttribute(name);
    source.morphAttributes = {};
    return source;
  });
  const merged = mergeGeometries(prepared, false);
  if (!merged) {
    console.warn(`[models] ${id}: could not merge meshes, keeping the first only`);
    return prepared[0];
  }
  for (const g of new Set([...geometries, ...prepared])) g.dispose();
  return merged;
}
