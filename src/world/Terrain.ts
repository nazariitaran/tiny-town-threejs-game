/**
 * Ground meshes, each one vertex-coloured mesh: the plot as a raised diorama slab (field, kerb, soil
 * faces) and the surrounding meadow disc rolling into distant hills. The field is a lighter, warmer
 * sibling of the ground-tile greens so painted lawns and meadows still read against it.
 */
import * as THREE from 'three';
import type { GroundColours } from '../catalog/looks';
import { CELL_SIZE, plot } from '../game/config';
import { applyLampLight } from '../render/lampLight';
import { createLitMaterial, type MaterialMode } from '../render/materials';
import {
  FIELD_Y,
  GROUND_Y,
  KERB_TOP_Y,
  KERB_WIDTH,
  SLAB_BOTTOM_Y,
  TERRAIN_RADIUS,
  fbm,
  plotHalfX,
  plotHalfZ,
  smoothstep,
  terrainHeight,
} from './terrainShape';

const TERRAIN_PALETTE = {
  field: '#84c27c',
  fieldAlt: '#8dc882',
  kerbTop: '#e6cf9e',
  kerbSide: '#c4a674',
  soilTop: '#a0693f',
  soilBottom: '#6e4429',
};
const CLASSIC_MEADOW: GroundColours['meadow'] = { a: '#55a765', b: '#6cb468', dry: '#9cc377', far: '#8fbf8a' };

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();

class GeometryBuilder {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];

  /** Quad a-b-c-d (counter-clockwise seen from the front), flat normal, one colour per vertex. */
  quad(
    a: THREE.Vector3Tuple,
    b: THREE.Vector3Tuple,
    c: THREE.Vector3Tuple,
    d: THREE.Vector3Tuple,
    colors: [THREE.Color, THREE.Color, THREE.Color, THREE.Color],
  ): void {
    const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const ad = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const n = ab.cross(ad).normalize();
    // Two triangles: a b c, a c d. Front face = CCW (a→b→c) when seen along -n.
    const verts = [a, b, c, a, c, d];
    const cols = [colors[0], colors[1], colors[2], colors[0], colors[2], colors[3]];
    for (let i = 0; i < 6; i += 1) {
      this.positions.push(...verts[i]);
      this.normals.push(n.x, n.y, n.z);
      this.colors.push(cols[i].r, cols[i].g, cols[i].b);
    }
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** The plot slab: subtly mottled field, cream kerb, soil faces. */
const FIELD = new THREE.Color(TERRAIN_PALETTE.field);
const FIELD_ALT = new THREE.Color(TERRAIN_PALETTE.fieldAlt);

/** The plot field's mottled colour at a world point. */
export function fieldColor(x: number, z: number, out = new THREE.Color()): THREE.Color {
  const n = fbm(x * 0.18 + 3.1, z * 0.18 - 1.7, 3, 5);
  return out.lerpColors(FIELD, FIELD_ALT, smoothstep(0.3, 0.75, n));
}

/** The colour that, multiplied into a piece painted in the field's base green, gives the field's own colour at a world point. */
export function fieldTint(x: number, z: number, out = new THREE.Color()): THREE.Color {
  fieldColor(x, z, out);
  out.r /= FIELD.r;
  out.g /= FIELD.g;
  out.b /= FIELD.b;
  return out;
}

/** The slab for the live plot (`plot`, game/config.ts). */
export function createPlotBase(mode: MaterialMode = 'standard'): THREE.Mesh {
  const g = new GeometryBuilder();

  // Field top: one quad per cell (the first plot.width × plot.depth quads, see setFieldRaised) so the
  // mottling is smooth and deterministic.
  const w = plot.width * CELL_SIZE;
  const dpt = plot.depth * CELL_SIZE;
  for (let i = 0; i < plot.width; i += 1) {
    for (let j = 0; j < plot.depth; j += 1) {
      const x0 = -w / 2 + i * CELL_SIZE;
      const z0 = -dpt / 2 + j * CELL_SIZE;
      const x1 = x0 + CELL_SIZE;
      const z1 = z0 + CELL_SIZE;
      g.quad([x0, GROUND_Y, z0], [x0, GROUND_Y, z1], [x1, GROUND_Y, z1], [x1, GROUND_Y, z0], [
        fieldColor(x0, z0),
        fieldColor(x0, z1),
        fieldColor(x1, z1),
        fieldColor(x1, z0),
      ]);
    }
  }

  // The soil under the bed, so nothing shows through the step between a raised cell and a dropped one.
  const under = FIELD_Y - 0.02;
  g.quad([-w / 2, under, -dpt / 2], [-w / 2, under, dpt / 2], [w / 2, under, dpt / 2], [w / 2, under, -dpt / 2], [FIELD, FIELD, FIELD, FIELD]);

  const kerbTop = new THREE.Color(TERRAIN_PALETTE.kerbTop);
  const kerbSide = new THREE.Color(TERRAIN_PALETTE.kerbSide);
  const soilTop = new THREE.Color(TERRAIN_PALETTE.soilTop);
  const soilBottom = new THREE.Color(TERRAIN_PALETTE.soilBottom);
  const ix = plotHalfX();
  const iz = plotHalfZ();
  const ox = ix + KERB_WIDTH;
  const oz = iz + KERB_WIDTH;
  const kerbBottom = KERB_TOP_Y - 0.13;

  // Walk the four sides; each side is described in its own local frame by corner points.
  const sides: Array<{ inner: [number, number][]; outer: [number, number][] }> = [
    { inner: [[-ix, iz], [ix, iz]], outer: [[-ox, oz], [ox, oz]] }, // +z (south)
    { inner: [[ix, iz], [ix, -iz]], outer: [[ox, oz], [ox, -oz]] }, // +x (east)
    { inner: [[ix, -iz], [-ix, -iz]], outer: [[ox, -oz], [-ox, -oz]] }, // -z (north)
    { inner: [[-ix, -iz], [-ix, iz]], outer: [[-ox, -oz], [-ox, oz]] }, // -x (west)
  ];
  for (const { inner, outer } of sides) {
    const [i0, i1] = inner;
    const [o0, o1] = outer;
    // Kerb top (mitred corners).
    g.quad([i0[0], KERB_TOP_Y, i0[1]], [o0[0], KERB_TOP_Y, o0[1]], [o1[0], KERB_TOP_Y, o1[1]], [i1[0], KERB_TOP_Y, i1[1]], [
      kerbTop, kerbTop, kerbTop, kerbTop,
    ]);
    // Kerb inner lip down to the field.
    g.quad([i0[0], FIELD_Y, i0[1]], [i0[0], KERB_TOP_Y, i0[1]], [i1[0], KERB_TOP_Y, i1[1]], [i1[0], FIELD_Y, i1[1]], [
      kerbSide, kerbSide, kerbSide, kerbSide,
    ]);
    // Kerb outer face.
    g.quad([o0[0], KERB_TOP_Y, o0[1]], [o0[0], kerbBottom, o0[1]], [o1[0], kerbBottom, o1[1]], [o1[0], KERB_TOP_Y, o1[1]], [
      kerbSide, kerbSide, kerbSide, kerbSide,
    ]);
    // Soil face below the kerb.
    g.quad([o0[0], kerbBottom, o0[1]], [o0[0], SLAB_BOTTOM_Y, o0[1]], [o1[0], SLAB_BOTTOM_Y, o1[1]], [o1[0], kerbBottom, o1[1]], [
      soilTop, soilBottom, soilBottom, soilTop,
    ]);
  }

  const geometry = g.build();
  const mesh = new THREE.Mesh(geometry, applyLampLight(createLitMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }, mode)));
  mesh.name = 'plot-field';
  mesh.receiveShadow = true;
  mesh.userData.plotDepth = plot.depth; // setFieldRaised indexes the quads by the slab's own plot
  return mesh;
}

/** Lifts a cell of the plot field to ground level (bare field) or drops it to the bed (a painted cell, whose tile fills the hole). */
export function setFieldRaised(plotBase: THREE.Mesh, x: number, z: number, raised: boolean): void {
  const position = plotBase.geometry.getAttribute('position') as THREE.BufferAttribute;
  const first = (x * (plotBase.userData.plotDepth as number) + z) * 6;
  const y = raised ? GROUND_Y : FIELD_Y;
  if (position.getY(first) === y) return;
  for (let i = 0; i < 6; i += 1) position.setY(first + i, y);
  position.needsUpdate = true;
}

/** Draws the slab's grass with `field` and leaves its kerb and soil sides as they are. */
export function texturePlotBase(plotBase: THREE.Mesh, field: THREE.Material): void {
  const { geometry, material } = plotBase;
  // The cells' quads, then the soil under them.
  const grass = (plot.width * plot.depth + 1) * 6;
  geometry.clearGroups();
  geometry.addGroup(0, grass, 0);
  geometry.addGroup(grass, geometry.getAttribute('position').count - grass, 1);
  plotBase.material = [field, material as THREE.Material];
}

/** The meadow disc: polar grid, radial spacing growing with distance, vertex-coloured. */
export function createOuterTerrain(mode: MaterialMode = 'standard', palette: GroundColours['meadow'] = CLASSIC_MEADOW): THREE.Mesh {
  const rings = 64;
  const segments = 128;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const meadowA = new THREE.Color(palette.a);
  const meadowB = new THREE.Color(palette.b);
  const dry = new THREE.Color(palette.dry);
  const hill = new THREE.Color(palette.far);

  for (let i = 0; i <= rings; i += 1) {
    // Quadratic spacing: dense near the plot, coarse at the horizon.
    const t = i / rings;
    const r = 6 + (TERRAIN_RADIUS - 6) * t * t;
    for (let s = 0; s < segments; s += 1) {
      const a = (s / segments) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      positions.push(x, terrainHeight(x, z), z);
      const patch = fbm(x * 0.05 + 9.2, z * 0.05 - 4.4, 3, 31);
      const dryness = fbm(x * 0.021 - 3.3, z * 0.021 + 8.1, 2, 41);
      tmpA.lerpColors(meadowA, meadowB, smoothstep(0.35, 0.7, patch));
      tmpA.lerp(dry, smoothstep(0.55, 0.8, dryness) * 0.55);
      tmpB.copy(tmpA).lerp(hill, smoothstep(80, 260, r));
      colors.push(tmpB.r, tmpB.g, tmpB.b);
    }
  }
  for (let i = 0; i < rings; i += 1) {
    for (let s = 0; s < segments; s += 1) {
      const a = i * segments + s;
      const b = i * segments + ((s + 1) % segments);
      const c = (i + 1) * segments + s;
      const d = (i + 1) * segments + ((s + 1) % segments);
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, applyLampLight(createLitMaterial({ vertexColors: true, roughness: 1, metalness: 0 }, mode)));
  mesh.name = 'terrain-outer';
  mesh.receiveShadow = true;
  return mesh;
}
