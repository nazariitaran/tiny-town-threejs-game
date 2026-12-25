/**
 * Catalog integrity: every referenced file exists, every GLB loads through three's real GLTFLoader
 * (Node shims in src/testing/gltfNode.ts), and drawn sizes fit the grid. Whatever the game relies on is checked for every look;
 * the proportions a look is drawn to are its own.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CELL_SIZE, GROUND_Y, PLOT_CONTENT_HEIGHT, ROAD_TILE_SIZE } from '../game/config';
import { ALTITUDE } from '../life/FlockSim';
import { lookIcon, LOOKS, type LookDef } from './looks';
import { EDGE_MODELS, GROUND_MODELS, MODELS, POND_LAWN_SHORE_MODELS, POND_ROOMY_OUTER_MODELS, POND_SHORE_MODELS, ROAD_JOINT_MODELS, ROAD_PIECE_MODELS, ZEBRA_JOINT_MODELS, type ModelId } from './models';
import { footprintOf, heightScale, OBJECT_KINDS, OBJECTS, pickableVariants } from './objects';
import { groundOfTool, pickableStyles, RETIRED_TOOLS, TOOL_CATEGORIES, TOOL_ICONS, TOOLS, toolsInCategory, variantIcon, type ToolId, type ToolLayer } from './tools';
import type { GroundKind } from '../town/types';
import { createGlbLoader, loadNormalised, PUBLIC_DIR, publicPath } from '../testing/gltfNode';

const JOINT_MODELS: readonly ModelId[] = [ROAD_JOINT_MODELS, ZEBRA_JOINT_MODELS].flatMap((table) => Object.values(table).flatMap((byLots) => Object.values(byLots)));

/** One look's models, normalised, and the size of each car. */
interface Art {
  roots: Map<ModelId, THREE.Group>;
  boxes: Map<ModelId, THREE.Box3>;
  cars: Map<string, THREE.Vector3>;
}

const ART_LOOKS: readonly LookDef[] = Object.values(LOOKS);
const art = new Map<LookDef, Art>();

beforeAll(async () => {
  const load = await createGlbLoader();
  for (const look of ART_LOOKS) {
    const entry: Art = { roots: new Map(), boxes: new Map(), cars: new Map() };
    for (const id of Object.keys(look.models) as ModelId[]) {
      const root = await loadNormalised(load, look.models[id]);
      entry.roots.set(id, root);
      entry.boxes.set(id, new THREE.Box3().setFromObject(root));
    }
    for (const url of look.cars.urls) {
      const { scene } = await load(url);
      scene.scale.setScalar(look.cars.scale);
      scene.updateMatrixWorld(true);
      entry.cars.set(url, new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()));
    }
    art.set(look, entry);
  }
}, 60_000);

/** Bounds as drawn on the footprint's centre: normalised, × the style's non-uniform scale. */
function drawnBox(look: LookDef, id: ModelId): THREE.Box3 {
  const box = art.get(look)!.boxes.get(id)!.clone();
  const style = look.styles[id]?.scale;
  if (style) {
    const scale = new THREE.Vector3(...style);
    box.min.multiply(scale);
    box.max.multiply(scale);
  }
  return box;
}

const drawnSize = (look: LookDef, id: ModelId): THREE.Vector3 => drawnBox(look, id).getSize(new THREE.Vector3());

describe('catalog', () => {
  it('every tool icon file exists', () => {
    for (const tool of TOOLS) expect(fs.existsSync(publicPath(tool.icon)), `${tool.id}: ${tool.icon}`).toBe(true);
  });

  it('placing tools use their own tool-<id>.png icon (+ tool-<id>-v<n>.png per extra model), and the icons folder holds nothing else', () => {
    const placing = TOOLS.filter((tool) => tool.category !== 'mode');
    for (const tool of placing) expect(tool.icon, tool.id).toBe(`/assets/icons/tool-${tool.id}.png`);
    const variantIcons = placing.flatMap((tool) => Array.from({ length: pickableStyles(tool.id) - 1 }, (_, i) => `tool-${tool.id}-v${i + 1}.png`));
    const files = fs.readdirSync(path.join(PUBLIC_DIR, 'assets/icons')).filter((f) => !f.startsWith('.')).sort();
    expect(files).toEqual([...placing.map((tool) => `tool-${tool.id}.png`), ...variantIcons].sort());
  });

  it('a look with icons of its own has one for every classic icon', () => {
    const list = (folder: string) => fs.readdirSync(publicPath(folder)).filter((f) => !f.startsWith('.')).sort();
    for (const look of ART_LOOKS) {
      if (look.icons) expect(list(look.icons), look.id).toEqual(list(TOOL_ICONS));
    }
    const { town, classic } = LOOKS;
    expect(lookIcon(town, variantIcon('birch', 1))).toBe('/assets/looks/town/icons/tool-birch-v1.png');
    expect(lookIcon(classic, variantIcon('birch', 1))).toBe(variantIcon('birch', 1));
    expect(lookIcon(town, '/assets/ui/move.svg')).toBe('/assets/ui/move.svg');
  });

  it('the pavement tool lays tarmac first, then slabs; other ground tools lay one kind', () => {
    const styles = (id: ToolId) => Array.from({ length: pickableStyles(id) }, (_, n) => groundOfTool(id, n));
    expect(styles('pavement')).toEqual(['pavement', 'pavement-slabs']);
    for (const tool of TOOLS.filter((t) => t.layer === 'ground' && t.id !== 'pavement')) expect(styles(tool.id)).toEqual([tool.id]);
  });

  it('style picker: style 0 is the tool icon, the others tool-<id>-v<n>.png', () => {
    for (const tool of TOOLS.filter((t) => t.category !== 'mode')) {
      expect(variantIcon(tool.id, 0)).toBe(tool.icon);
      for (let n = 1; n < pickableStyles(tool.id); n++) expect(variantIcon(tool.id, n)).toBe(`/assets/icons/tool-${tool.id}-v${n}.png`);
    }
  });

  it('variant weights: one chance per model, summing to 100, only on kinds the player does not pick the model of', () => {
    for (const def of Object.values(OBJECTS)) {
      if (!def.variantWeights) continue;
      expect(def.variantWeights, def.kind).toHaveLength(def.models.length);
      expect(def.variantWeights.reduce((a, b) => a + b, 0), def.kind).toBe(100);
      expect(pickableVariants(def), def.kind).toBe(1);
    }
    // The postbox's cyphers: Elizabeth II first, because a save from before the cyphers holds variant 0.
    expect(OBJECTS.postbox.variantWeights).toEqual([60, 7, 5, 16, 2, 8, 2]);
  });

  it('every category has at most 12 tools (digits 1–9 reach the first nine; ~12 fill a desktop row)', () => {
    for (const { id } of TOOL_CATEGORIES) {
      expect(toolsInCategory(id).length, id).toBeGreaterThan(0);
      expect(toolsInCategory(id).length, id).toBeLessThanOrEqual(12);
    }
  });

  it('every tool except the Move and Bulldoze modes belongs to a dock category', () => {
    const categories = new Set<string>(TOOL_CATEGORIES.map((c) => c.id));
    for (const tool of TOOLS) {
      if (tool.id === 'bulldoze' || tool.id === 'move') expect(tool.category).toBe('mode');
      else expect(categories.has(tool.category), `${tool.id}: ${tool.category}`).toBe(true);
    }
    expect(TOOLS.filter((tool) => tool.category === 'mode').map((tool) => [tool.id, tool.layer, tool.icon])).toEqual([
      ['move', 'move', '/assets/ui/move.svg'],
      ['bulldoze', 'bulldoze', '/assets/ui/bulldoze.svg'],
    ]);
  });

  it('within a category tools run ground → edge → object; the pond sits with the items that go in it', () => {
    const rank: Record<ToolLayer, number> = { ground: 0, edge: 1, object: 2, move: 3, bulldoze: 4 };
    for (const { id } of TOOL_CATEGORIES) {
      const ranks = toolsInCategory(id).filter((tool) => tool.id !== 'pond').map((tool) => rank[tool.layer]);
      expect(ranks, id).toEqual([...ranks].sort((a, b) => a - b));
    }
    const nature = toolsInCategory('nature').map((tool) => tool.id);
    expect(nature.slice(nature.indexOf('pond'))).toEqual(['pond', 'lily-pads', 'reeds', 'cattails', 'bird-house']);
  });

  it('every ObjectKind has exactly one object tool (none once retired), and every object tool an ObjectDef', () => {
    for (const kind of OBJECT_KINDS) {
      expect(TOOLS.filter((tool) => tool.id === kind && tool.layer === 'object'), kind).toHaveLength(RETIRED_TOOLS.has(kind) ? 0 : 1);
    }
    for (const tool of TOOLS.filter((t) => t.layer === 'object')) expect(OBJECT_KINDS, tool.id).toContain(tool.id);
  });

  it('every edge kind has a model and an edge tool', () => {
    for (const kind of Object.keys(EDGE_MODELS)) {
      expect(TOOLS.filter((tool) => tool.id === kind && tool.layer === 'edge'), kind).toHaveLength(1);
    }
  });

  it('retired tools are out of the dock but their kinds still load and draw (old saves, town files)', () => {
    for (const id of RETIRED_TOOLS) {
      expect(TOOLS.some((tool) => tool.id === id), id).toBe(false);
      expect(id in OBJECTS || id in GROUND_MODELS, id).toBe(true);
    }
  });

  it('tool ids are unique', () => {
    expect(new Set(TOOLS.map((tool) => tool.id)).size).toBe(TOOLS.length);
  });

  it('every object/edge/ground/road reference points at a registered model', () => {
    const ids = new Set(Object.keys(MODELS));
    for (const def of Object.values(OBJECTS)) for (const m of def.models) expect(ids.has(m), `${def.kind} → ${m}`).toBe(true);
    for (const m of Object.values(ROAD_PIECE_MODELS)) expect(ids.has(m)).toBe(true);
    for (const m of JOINT_MODELS) expect(ids.has(m), m).toBe(true);
    for (const m of Object.values(EDGE_MODELS)) expect(ids.has(m)).toBe(true);
    for (const v of Object.values(GROUND_MODELS)) if (v.type === 'model') expect(ids.has(v.model)).toBe(true);
  });

  it('footprints of every object kind', () => {
    const footprints = Object.fromEntries(Object.values(OBJECTS).map((def) => [def.kind, def.footprint]));
    expect(footprints).toEqual({
      roundabout: [6, 6], parking: [4, 2], 'zebra-crossing': [2, 2], 'traffic-light': [1, 1], lamppost: [1, 1], 'bus-stop': [2, 1], postbox: [1, 1],
      mailbox: [1, 1],
      cottage: [4, 4], townhouse: [3, 4], bungalow: [4, 4], 'family-home': [4, 4], 'garage-house': [4, 4], 'big-house': [5, 4],
      'corner-shop': [3, 3], 'donut-shop': [3, 3], supermarket: [5, 4], church: [3, 4], stadium: [14, 11], cinema: [6, 4], 'burger-restaurant': [4, 4], 'swimming-pool': [4, 3], fountain: [2, 2],
      'tiered-fountain': [3, 3],
      oak: [2, 2], pine: [1, 1], birch: [1, 1], bush: [1, 1], tulips: [1, 1], 'lily-pads': [1, 1], reeds: [1, 1], cattails: [1, 1], 'bird-house': [1, 1],
      planter: [1, 1], bench: [1, 1], 'long-bench': [1, 1], 'garden-table': [1, 1], swing: [2, 1], slide: [2, 1], barbecue: [1, 1],
    });
    // Only parking lots differ in size per style: small, medium, large (style 0 is `footprint`).
    expect(Object.values(OBJECTS).filter((def) => def.footprints).map((def) => def.kind)).toEqual(['parking']);
    expect(OBJECTS.parking.footprints).toEqual([[4, 2], [4, 4], [4, 6]]);
    for (const def of Object.values(OBJECTS)) {
      if (def.footprints) expect(def.footprints, def.kind).toHaveLength(def.variants);
      expect(footprintOf(def, def.variants), `${def.kind} unknown style`).toEqual(def.footprint);
    }
  });
});

describe.each(ART_LOOKS)('models of the $id look', (look) => {
  const root = (id: ModelId): THREE.Group => art.get(look)!.roots.get(id)!;
  const drawn = (id: ModelId): THREE.Vector3 => drawnSize(look, id);

  it('every model file exists and loads', () => {
    for (const [id, spec] of Object.entries(look.models)) {
      expect(fs.existsSync(publicPath(spec.url)), `${id}: ${spec.url}`).toBe(true);
    }
    expect(Object.keys(look.models).sort()).toEqual(Object.keys(MODELS).sort());
  });

  it('road tiles (car-park joints too) fill one 2 × 2 road block at road height; pavement tiles fill one cell with the kerb-height top', () => {
    const roadTop = drawnBox(look, 'road-straight').max.y;
    expect(roadTop).toBeCloseTo(GROUND_Y, 3);
    for (const id of [...Object.values(ROAD_PIECE_MODELS), ...JOINT_MODELS]) {
      const size = drawn(id);
      expect(size.x, `${id} x`).toBeCloseTo(ROAD_TILE_SIZE, 1);
      expect(size.z, `${id} z`).toBeCloseTo(ROAD_TILE_SIZE, 1);
      expect(drawnBox(look, id).max.y, `${id} top`).toBeCloseTo(roadTop, 3);
      expect(drawnBox(look, id).min.y, `${id} base`).toBeGreaterThanOrEqual(0);
    }
    // Joints keep their piece's native turn.
    for (const [piece, byLots] of Object.entries(ROAD_JOINT_MODELS)) {
      for (const id of Object.values(byLots)) expect(look.models[id].rotationOffset, id).toBe(look.models[ROAD_PIECE_MODELS[piece as keyof typeof ROAD_PIECE_MODELS]].rotationOffset);
    }
    for (const id of ['pavement-tile', 'pavement-slabs-tile'] as const) {
      const pavement = drawn(id);
      expect(pavement.x, id).toBeCloseTo(CELL_SIZE, 2);
      expect(pavement.z, id).toBeCloseTo(CELL_SIZE, 2);
      expect(drawnBox(look, id).max.y, id).toBeCloseTo(GROUND_Y, 4);
    }
    expect(drawnBox(look, 'roundabout-corner-slabs').max.y).toBeCloseTo(GROUND_Y, 4);
  });

  it('edge models are one cell long along X and thin along Z', () => {
    for (const id of Object.values(EDGE_MODELS)) {
      expect(drawn(id).x / (look.styles[id]?.scale?.[0] ?? 1), `${id} native length`).toBeCloseTo(CELL_SIZE, 2);
      expect(drawn(id).z, `${id} thickness`).toBeLessThan(0.35 * CELL_SIZE);
    }
  });

  it('fences are drawn exactly one cell long; the hedge overlaps its neighbours by at most 15 %', () => {
    expect(drawn('fence-low').x).toBeCloseTo(CELL_SIZE, 2);
    expect(drawn('fence-tall').x).toBeCloseTo(CELL_SIZE, 2);
    expect(drawn('hedge').x).toBeGreaterThanOrEqual(CELL_SIZE);
    expect(drawn('hedge').x).toBeLessThanOrEqual(1.15 * CELL_SIZE);
  });

  it('objects fit inside their footprint (× CELL_SIZE), including their authored offset', () => {
    for (const def of Object.values(OBJECTS)) {
      if (def.roadFeature || def.roadMarking) continue; // flat road pieces: checked below
      def.models.forEach((id, variant) => {
        const box = drawnBox(look, id);
        const [fw, fd] = footprintOf(def, variant);
        expect(Math.max(-box.min.x, box.max.x), `${id} width`).toBeLessThanOrEqual((fw * CELL_SIZE) / 2 + 0.03);
        expect(Math.max(-box.min.z, box.max.z), `${id} depth`).toBeLessThanOrEqual((fd * CELL_SIZE) / 2 + 0.03);
        // Lily pads float flat on the water.
        if (def.kind !== 'lily-pads') expect(box.max.y - box.min.y, `${id} height`).toBeGreaterThan(0.05);
      });
    }
  });

  it('objects stay inside their footprint at every rotation (drawn bounds turned with the object)', () => {
    for (const def of Object.values(OBJECTS)) {
      if (def.roadFeature) continue;
      def.models.forEach((id, variant) => {
        const box = drawnBox(look, id);
        for (const rotation of [0, 1, 2, 3] as const) {
          const turned = box.clone().applyMatrix4(new THREE.Matrix4().makeRotationY((rotation * Math.PI) / 2));
          const [fw, fd] = footprintOf(def, variant);
          const [w, d] = rotation % 2 === 0 ? [fw, fd] : [fd, fw];
          const halfW = (w * CELL_SIZE) / 2 + 0.03;
          const halfD = (d * CELL_SIZE) / 2 + 0.03;
          expect(Math.max(-turned.min.x, turned.max.x), `${id} r${rotation} x`).toBeLessThanOrEqual(halfW);
          expect(Math.max(-turned.min.z, turned.max.z), `${id} r${rotation} z`).toBeLessThanOrEqual(halfD);
        }
      });
    }
  });

  it('homes and town buildings fill their lot along their longer fit (≥ 80 %, or 60 % at true scale)', () => {
    const grown = Object.values(OBJECTS).filter((def) => def.group === 'home' || ['corner-shop', 'supermarket', 'church', 'stadium'].includes(def.kind));
    expect(grown).toHaveLength(10);
    for (const def of grown) {
      for (const id of def.models) {
        const size = drawn(id);
        const fill = Math.max(size.x / (def.footprint[0] * CELL_SIZE), size.z / (def.footprint[1] * CELL_SIZE));
        expect(fill, id).toBeGreaterThanOrEqual(look.id === 'classic' ? 0.8 : 0.6);
      }
    }
  });

  it('road features fill their style\'s whole footprint (whole road blocks); the roundabout is road-tile height', () => {
    const roadHeight = drawn('road-straight').y;
    const features = Object.values(OBJECTS).filter((def) => def.roadFeature);
    expect(features.map((def) => def.kind)).toEqual(['roundabout', 'parking']);
    for (const def of features) {
      def.models.forEach((id, variant) => {
        const [w, d] = footprintOf(def, variant);
        expect(w % 2, `${id} blocks`).toBe(0);
        expect(d % 2, `${id} blocks`).toBe(0);
        const size = drawn(id);
        expect(size.x, `${id} width`).toBeCloseTo(w * CELL_SIZE, 1);
        expect(size.z, `${id} depth`).toBeCloseTo(d * CELL_SIZE, 1);
      });
    }
    expect(drawn('roundabout').y).toBeCloseTo(roadHeight, 2);
  });

  it('models that bring their own ground fill their whole footprint', () => {
    const covering = Object.values(OBJECTS).filter((def) => def.coversGround);
    expect(covering.map((def) => def.kind)).toEqual(['stadium', 'swimming-pool']);
    for (const def of covering) {
      def.models.forEach((id, variant) => {
        const [w, d] = footprintOf(def, variant);
        const size = drawn(id);
        expect(size.x, `${id} width`).toBeCloseTo(w * CELL_SIZE, 2);
        expect(size.z, `${id} depth`).toBeCloseTo(d * CELL_SIZE, 2);
        expect(look.models[id].offset, `${id} offset`).toBeUndefined();
      });
    }
  });

  it('no model has a surface that a ground tile under it would hide (unless it brings its own ground)', () => {
    // Ground tops as drawn: bare field at ground level, the pavement tile, the lawn and walkway sheets, the pond's water.
    const tileTop = (ground: GroundKind): number => {
      if (ground === 'field') return GROUND_Y;
      if (ground === 'road') return 0;
      const visual = GROUND_MODELS[ground];
      return visual.type === 'model' ? drawn(visual.model).y : visual.height;
    };
    const CLEARANCE = 0.003;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const hiddenBy: Record<string, number> = {};
    for (const def of Object.values(OBJECTS)) {
      if (def.roadFeature || def.roadMarking || def.coversGround) continue;
      const limit = Math.max(...def.allowedGround.map(tileTop)) + CLEARANCE;
      for (const id of def.models) {
        const stretch = (look.styles[id]?.scale?.[1] ?? 1) * heightScale(def);
        let hidden = 0;
        root(id).traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) return;
          const position = mesh.geometry.getAttribute('position');
          const index = mesh.geometry.index;
          const count = index ? index.count : position.count;
          for (let i = 0; i < count; i += 3) {
            const at = (k: number) => (index ? index.getX(i + k) : i + k);
            a.fromBufferAttribute(position, at(0)).applyMatrix4(mesh.matrixWorld);
            b.fromBufferAttribute(position, at(1)).applyMatrix4(mesh.matrixWorld);
            c.fromBufferAttribute(position, at(2)).applyMatrix4(mesh.matrixWorld);
            const low = Math.min(a.y, b.y, c.y);
            const high = Math.max(a.y, b.y, c.y);
            normal.crossVectors(b.sub(a), c.sub(a));
            const area = normal.length() / 2;
            if (normal.y / (2 * area) < 0.7) continue;
            // An upward face: a floor at y = 0 is the model's own underside or basin bed, not a detail,
            // and one that only dips under (a ramp into the water) still shows.
            if (low * stretch > 0.001 && high * stretch < limit) hidden += area;
          }
        });
        if (hidden >= 0.0005) hiddenBy[id] = Number(hidden.toFixed(4));
      }
    }
    // Area (world units²) of upward faces lower than the tallest tile the kind may stand on, plus a clearance.
    expect(hiddenBy).toEqual({});
  });

  it('pond shore pieces fill at most their quarter cell around their own origin, low enough to stay a bank', () => {
    const half = CELL_SIZE / 4;
    for (const id of [...Object.values(POND_SHORE_MODELS).flat(), ...Object.values(POND_LAWN_SHORE_MODELS)]) {
      expect(look.models[id].nativeOrigin, id).toBe(true);
      const box = drawnBox(look, id);
      expect(box.min.x, `${id} min x`).toBeGreaterThanOrEqual(-half - 0.002);
      expect(box.max.x, `${id} max x`).toBeLessThanOrEqual(half + 0.002);
      expect(box.min.z, `${id} min z`).toBeGreaterThanOrEqual(-half - 0.002);
      expect(box.max.z, `${id} max z`).toBeLessThanOrEqual(half + 0.002);
      expect(box.min.y, `${id} base`).toBeGreaterThanOrEqual(-0.001);
      // The town look's banks carry tufts of sedge.
      expect(box.max.y, `${id} height`).toBeLessThan(look.id === 'classic' ? 0.08 : 0.1);
    }
  });

  it('pond shore pieces meet their neighbours with one bank profile (every seam matches the plain edge\'s)', () => {
    const half = CELL_SIZE / 4;
    /** Bank vertices on the line `axis` = `at`, as "distance from the land side, height", excluding the wall on the land side. */
    const seam = (id: ModelId, axis: 'x' | 'z', at: number): string[] => {
      const points = new Set<string>();
      const v = new THREE.Vector3();
      root(id).traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        const position = mesh.geometry.getAttribute('position');
        for (let i = 0; i < position.count; i += 1) {
          v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
          const on = axis === 'x' ? v.x : v.z;
          const along = (axis === 'x' ? v.z : v.x) + half;
          if (Math.abs(on - at) > 1e-4 || along < 0.001) continue;
          points.add(`${along.toFixed(3)},${v.y.toFixed(3)}`);
        }
      });
      return [...points].sort();
    };
    const profile = seam('pond-edge-a', 'x', -half);
    expect(profile.length).toBeGreaterThan(1);
    const withLawn = (ids: readonly ModelId[]): ModelId[] => ids.flatMap((id) => [id, POND_LAWN_SHORE_MODELS[id]!]);
    for (const id of Object.values(POND_SHORE_MODELS).flat()) expect(POND_LAWN_SHORE_MODELS[id], `${id} lawn twin`).toBeDefined();
    for (const id of POND_ROOMY_OUTER_MODELS) expect(POND_SHORE_MODELS.outer, id).toContain(id);
    for (const id of withLawn(POND_SHORE_MODELS.edge)) {
      expect(seam(id, 'x', -half), `${id} west end`).toEqual(profile);
      expect(seam(id, 'x', half), `${id} east end`).toEqual(profile);
    }
    // Outer corners (land north and west) run on as a north edge to the east and a west edge to the south.
    for (const id of withLawn(POND_SHORE_MODELS.outer)) {
      expect(seam(id, 'x', half), `${id} east end`).toEqual(profile);
      expect(seam(id, 'z', half), `${id} south end`).toEqual(profile);
    }
    // Inner corners (land only at the north-west point) meet a north edge to the west and a west edge to the north.
    for (const id of withLawn(POND_SHORE_MODELS.inner)) {
      expect(seam(id, 'x', -half), `${id} west side`).toEqual(profile);
      expect(seam(id, 'z', -half), `${id} north side`).toEqual(profile);
    }
  });

  it('parking lots lie at road height round their whole rim (only the sign and bushes stand up, inside it)', () => {
    const RIM = 0.003;
    const roadHeight = drawn('road-straight').y;
    for (const id of OBJECTS.parking.models) {
      const box = drawnBox(look, id);
      const v = new THREE.Vector3();
      let rim = 0;
      root(id).traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        const position = mesh.geometry.getAttribute('position');
        for (let i = 0; i < position.count; i += 1) {
          v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
          const onRim = v.x - box.min.x < RIM || box.max.x - v.x < RIM || v.z - box.min.z < RIM || box.max.z - v.z < RIM;
          if (!onRim) continue;
          rim += 1;
          expect(v.y, `${id} rim vertex at ${v.x.toFixed(2)}, ${v.z.toFixed(2)}`).toBeLessThanOrEqual(roadHeight + 0.001);
        }
      });
      expect(rim, id).toBeGreaterThan(0);
      // Taller than a road (the sign), but no taller than a lamppost.
      expect(drawn(id).y, id).toBeLessThan(drawn('lamppost').y);
    }
  });
});

/** 1 world unit ≈ 8 m, a cell ≈ 4 m. */
describe.each(ART_LOOKS)('proportions of the $id look', (look) => {
  const drawn = (id: ModelId): THREE.Vector3 => drawnSize(look, id);
  const LANE = 0.37;
  const h = (id: ModelId) => drawn(id).y;
  const cars = () => [...art.get(look)!.cars.values()];

  it('logs the bounding-box table', () => {
    const rows = (Object.keys(MODELS) as ModelId[])
      .filter((id) => !id.startsWith('walkway') && !id.startsWith('decor') && !id.startsWith('road-'))
      .map((id) => {
        const s = drawn(id);
        return `${id.padEnd(20)} ${s.x.toFixed(3)} × ${s.y.toFixed(3)} × ${s.z.toFixed(3)}`;
      });
    for (const [name, s] of art.get(look)!.cars) rows.push(`${`car-${name}`.padEnd(20)} ${s.x.toFixed(3)} × ${s.y.toFixed(3)} × ${s.z.toFixed(3)}`);
    console.info(`[proportions] w × h × d (world units, CELL_SIZE ${CELL_SIZE})\n${rows.join('\n')}`);
    expect(rows.length).toBeGreaterThan(10);
  });

  it('a house is clearly bigger than a car and a lane', () => {
    const cottage = drawn('cottage');
    const carLength = Math.max(...cars().map((c) => c.z));
    expect(cottage.x / carLength).toBeGreaterThan(2.5);
    expect(cottage.x / LANE).toBeGreaterThan(3);
    for (const car of cars()) expect(car.x).toBeLessThan(LANE);
  });

  it('every home is more than two car lengths along its longer side', () => {
    const carLength = Math.max(...cars().map((c) => c.z));
    for (const def of Object.values(OBJECTS).filter((d) => d.group === 'home')) {
      for (const id of def.models) expect(Math.max(drawn(id).x, drawn(id).z) / carLength, id).toBeGreaterThan(2);
    }
  });

  it('the oak is the big tree: its crown fills its 2 × 2 cell lot, it is taller than a cottage and below the church', () => {
    const [w, d] = OBJECTS.oak.footprint;
    const lot = w * CELL_SIZE;
    expect([w, d]).toEqual([2, 2]);
    expect(drawn('oak').x, 'oak width').toBeGreaterThan(0.9 * lot);
    expect(drawn('oak').z, 'oak depth').toBeGreaterThan(0.9 * lot);
    // ±12 % per-tree size jitter (TownRenderer) may push the crown a little past the lot, never far.
    expect(drawn('oak').x * 1.12).toBeLessThan(1.25 * lot);
    expect(h('oak')).toBeGreaterThan(h('cottage'));
    expect(h('oak') * 1.12).toBeLessThan(h('church'));
  });

  it('the lamppost is taller than the bus stop, and below the eaves', () => {
    const lamp = h('lamppost');
    expect(lamp).toBeGreaterThan(h('bus-stop'));
    expect(lamp).toBeLessThan(h('cottage'));
    expect(lamp).toBeGreaterThan(0.6);
  });

  it('traffic lights are taller than a car and below the lamppost', () => {
    const carHeight = Math.max(...cars().map((c) => c.y));
    for (const id of ['traffic-light', 'traffic-light-hanging'] as const) {
      expect(h(id), id).toBeGreaterThan(carHeight);
      expect(h(id), id).toBeLessThan(h('lamppost'));
    }
  });

  it('a bush is a low shrub (under half an oak) and the small birch is shorter than the big one', () => {
    expect(h('bush') / h('oak')).toBeLessThan(0.5);
    expect(h('birch-small')).toBeLessThan(h('birch'));
  });

  it('the bungalows are single-storey (lower than the two-storey family home)', () => {
    expect(h('bungalow')).toBeLessThan(h('family-home'));
    expect(h('bungalow-l')).toBeLessThan(h('family-home'));
  });

  it('everything stays under the birds, and the birds inside the sun-shadow frustum', () => {
    const TREE_JITTER = 1.12;
    for (const def of Object.values(OBJECTS)) {
      const jitter = def.group === 'tree' || def.group === 'plant' ? TREE_JITTER : 1;
      for (const id of def.models) expect(h(id) * heightScale(def) * jitter, id).toBeLessThan(ALTITUDE[0] - 0.2);
    }
    expect(ALTITUDE[1]).toBeLessThan(PLOT_CONTENT_HEIGHT);
  });

  it('garden furniture stays below the lamppost and the cottage eaves', () => {
    for (const def of Object.values(OBJECTS).filter((d) => d.group === 'garden')) {
      for (const id of def.models) {
        expect(h(id), id).toBeLessThan(h('lamppost'));
        expect(h(id), id).toBeLessThan(0.6 * h('cottage'));
      }
    }
  });
});

describe('proportions of the classic look alone', () => {
  const look = LOOKS.classic;
  const drawn = (id: ModelId): THREE.Vector3 => drawnSize(look, id);
  const h = (id: ModelId): number => drawn(id).y;

  it('tree heights: pine ×2, oak and birch natural; only the pine stretches, and the tallest stays under the church', () => {
    const TREE_JITTER = 1.12; // TownRenderer: ±12% per-tree size
    expect(heightScale(OBJECTS.pine)).toBe(2);
    expect(heightScale(OBJECTS.oak)).toBe(1);
    expect(heightScale(OBJECTS.birch)).toBe(1);
    for (const kind of OBJECT_KINDS) {
      const def = OBJECTS[kind];
      if (def.group !== 'tree') {
        expect(def.height, kind).toBeUndefined();
        continue;
      }
      for (const model of def.models) {
        expect(h(model) * heightScale(def) * TREE_JITTER, `${kind}/${model}`).toBeLessThan(h('church'));
      }
    }
  });

  it('the swing is 10–15 % smaller than its native 0.56 wide set, on 2 × 1 cells', () => {
    expect(OBJECTS.swing.footprint).toEqual([2, 1]);
    expect(MODELS.swing.scale).toBeGreaterThanOrEqual(0.85);
    expect(MODELS.swing.scale).toBeLessThanOrEqual(0.9);
    expect(drawn('swing').x).toBeLessThan(0.5);
  });

  it('trees reach about the cottage roof (75–100 % of its height) and stay below the townhouse ridges', () => {
    const cottage = h('cottage');
    const townhouseRidge = Math.min(h('townhouse'), h('townhouse-alt'));
    for (const tree of ['pine', 'birch'] as const) {
      expect(h(tree) / cottage, `${tree} vs cottage`).toBeGreaterThan(0.75);
      expect(h(tree) / cottage, `${tree} vs cottage`).toBeLessThan(1);
      expect(h(tree), `${tree} vs townhouse`).toBeLessThan(townhouseRidge);
    }
  });

  it('the stadium floodlights are the tallest thing, the church tower the tallest of the rest', () => {
    for (const def of Object.values(OBJECTS)) {
      if (def.kind === 'church' || def.kind === 'stadium' || def.roadFeature) continue;
      for (const id of def.models) expect(h(id) * heightScale(def), id).toBeLessThan(h('church'));
    }
    expect(h('stadium')).toBeGreaterThan(h('church'));
    expect(h('stadium')).toBeCloseTo(2.85, 2);
  });

  it('the postbox is about car height (≈ 1.2× real: 1.5 m ≈ 0.19)', () => {
    const carHeight = Math.max(...[...art.get(look)!.cars.values()].map((c) => c.y));
    expect(h('postbox') / carHeight).toBeGreaterThan(0.8);
    expect(h('postbox') / carHeight).toBeLessThan(1.5);
  });

  it('fences come out at about 1.65 m (tall) and 0.8 m (low)', () => {
    const metres = (units: number) => units * 8;
    expect(metres(h('fence-tall'))).toBeGreaterThan(1.4);
    expect(metres(h('fence-tall'))).toBeLessThan(1.9);
    expect(metres(h('fence-low'))).toBeGreaterThan(0.6);
    expect(metres(h('fence-low'))).toBeLessThan(1.0);
  });
});

describe('the town look is drawn to true scale (1 world unit = 8 m)', () => {
  const metres = (id: ModelId, stretch = 1): number => drawnSize(LOOKS.town, id).y * stretch * 8;

  it.each<[ModelId, number, number]>([
    ['postbox', 1.5, 1.7],
    ['mailbox', 1.1, 1.3],
    ['lamppost', 5, 6],
    ['traffic-light', 3, 4],
    ['bus-stop', 2.5, 3.2],
    ['bench', 0.75, 0.95],
    ['fence-low', 0.9, 1.1],
    ['fence-tall', 1.7, 1.9],
    ['cottage', 6, 8],
    ['townhouse', 9, 11.5],
    ['oak', 10, 14.5],
  ])('%s is %d–%d m tall', (id, from, to) => {
    expect(metres(id)).toBeGreaterThan(from);
    expect(metres(id)).toBeLessThan(to);
  });

  it('the tallest tree the game draws stays under the church tower', () => {
    const TREE_JITTER = 1.12;
    expect(metres('pine', heightScale(OBJECTS.pine))).toBeCloseTo(13, 0);
    for (const kind of ['pine', 'oak', 'birch'] as const) {
      for (const id of OBJECTS[kind].models) expect(metres(id, heightScale(OBJECTS[kind])) * TREE_JITTER, id).toBeLessThan(metres('church'));
    }
  });

  it('the stadium floodlights are the tallest thing', () => {
    for (const def of Object.values(OBJECTS)) {
      if (def.kind === 'stadium') continue;
      for (const id of def.models) expect(metres(id, heightScale(def)), id).toBeLessThan(metres('stadium'));
    }
  });
});

describe('the town look\'s pack', () => {
  interface TownMaterial {
    name: string;
    map: string;
    normalMap?: string;
    ormMap?: string;
    emissiveMap?: string;
    closeMap?: string;
  }
  const dir = publicPath('/assets/looks/town');
  const pack = JSON.parse(fs.readFileSync(path.join(dir, 'look.json'), 'utf8')) as {
    palette: TownMaterial;
    materials: TownMaterial[];
    anchors: { lamppost: { lamp: number[][] }; stadium: { floodlight: number[][] } };
  };

  it.each(Object.entries(LOOKS.town.ringModels!))('the background %s stands as tall as the real one on far fewer triangles', async (id, spec) => {
    const measure = (root: THREE.Object3D) => {
      let triangles = 0;
      root.traverse((object) => {
        const { geometry } = object as THREE.Mesh;
        if (geometry) triangles += geometry.index!.count / 3;
      });
      return { height: new THREE.Box3().setFromObject(root).max.y, triangles };
    };
    const far = measure(await loadNormalised(await createGlbLoader(), spec));
    const real = measure(art.get(LOOKS.town)!.roots.get(id as ModelId)!);
    expect(Math.abs(far.height / real.height - 1)).toBeLessThan(0.05);
    expect(far.triangles).toBeLessThan(real.triangles * 0.55);
  });

  it('describes every material its models name, and holds exactly the textures it lists', () => {
    const known = new Set([pack.palette.name, ...pack.materials.map((m) => m.name), 'ground-field', 'ground-lawn']);
    for (const [id, root] of art.get(LOOKS.town)!.roots) {
      const slots = LOOKS.town.models[id].posters?.slots ?? [];
      const names = new Set<string>();
      root.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh) names.add((mesh.material as THREE.Material).name);
      });
      for (const name of names) expect(known.has(name) || slots.includes(name), `${id}: ${name}`).toBe(true);
      for (const slot of slots) expect(names.has(slot), `${id}: ${slot}`).toBe(true);
    }
    const listed = [pack.palette, ...pack.materials].flatMap((m) => [m.map, m.normalMap, m.ormMap, m.emissiveMap, m.closeMap].filter((f) => f !== undefined));
    expect(fs.readdirSync(path.join(dir, 'tex')).filter((f) => !f.startsWith('.')).sort()).toEqual([...listed].sort());
  });

  it('puts the light anchors on the models: one lamp head, four masts from north-west to south-east', () => {
    const inside = (id: ModelId, [x, y, z]: number[]) => drawnBox(LOOKS.town, id).containsPoint(new THREE.Vector3(x, y, z));
    expect(pack.anchors.lamppost.lamp).toHaveLength(1);
    expect(inside('lamppost', pack.anchors.lamppost.lamp[0])).toBe(true);
    const masts = pack.anchors.stadium.floodlight;
    expect(masts.map(([x, , z]) => [Math.sign(x), Math.sign(z)])).toEqual([[-1, -1], [1, -1], [-1, 1], [1, 1]]);
    for (const mast of masts) expect(inside('stadium', mast)).toBe(true);
  });
});
