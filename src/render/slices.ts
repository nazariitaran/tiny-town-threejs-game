import * as THREE from 'three';

/**
 * Cuts a geometry's triangles along planes across x or z, `step` apart, so that a long flat piece has points to bend at.
 * A triangle no `longer` along the axis stays whole. Neighbours are cut at the same places, so no gap opens between them. Returns a new geometry without an index.
 */
export function sliceAlong(axis: 'x' | 'z', geometry: THREE.BufferGeometry, step: number, longer = 0): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const names = Object.keys(flat.attributes);
  const sizes = names.map((name) => flat.getAttribute(name).itemSize);
  const stride = sizes.reduce((sum, size) => sum + size, 0);
  const at = sizes.slice(0, names.indexOf('position')).reduce((sum, size) => sum + size, axis === 'x' ? 0 : 2);
  type Point = number[];
  const points: Point[] = [];
  for (let i = 0; i < flat.getAttribute('position').count; i += 1) {
    points.push(names.flatMap((name, a) => Array.from({ length: sizes[a] }, (_, k) => flat.getAttribute(name).getComponent(i, k))));
  }
  const between = (a: Point, b: Point, x: number): Point => {
    const u = (x - a[at]) / (b[at] - a[at]);
    const point = a.map((v, k) => v + (b[k] - v) * u);
    point[at] = x;
    return point;
  };
  /** The part of a convex polygon on one side of the plane at `x`. */
  const half = (polygon: readonly Point[], x: number, side: 1 | -1): Point[] =>
    polygon.flatMap((a, i) => {
      const b = polygon[(i + 1) % polygon.length];
      const da = (a[at] - x) * side;
      const db = (b[at] - x) * side;
      return [...(da >= 0 ? [a] : []), ...(da * db < 0 ? [between(a, b, x)] : [])];
    });
  const out: number[] = [];
  const add = (polygon: readonly Point[]): void => {
    for (let i = 2; i < polygon.length; i += 1) out.push(...polygon[0], ...polygon[i - 1], ...polygon[i]);
  };
  for (let i = 0; i < points.length; i += 3) {
    let rest = points.slice(i, i + 3);
    const xs = rest.map((p) => p[at]);
    const last = Math.max(...xs) - Math.min(...xs) > longer ? Math.max(...xs) - 1e-6 : -Infinity;
    for (let k = Math.floor((Math.min(...xs) + 1e-6) / step) + 1; k * step < last; k += 1) {
      add(half(rest, k * step, -1));
      rest = half(rest, k * step, 1);
    }
    add(rest);
  }
  const cut = new THREE.BufferGeometry();
  const count = out.length / stride;
  let offset = 0;
  names.forEach((name, a) => {
    const data = new Float32Array(count * sizes[a]);
    for (let i = 0; i < count; i += 1) for (let k = 0; k < sizes[a]; k += 1) data[i * sizes[a] + k] = out[i * stride + offset + k];
    cut.setAttribute(name, new THREE.BufferAttribute(data, sizes[a]));
    offset += sizes[a];
  });
  if (flat !== geometry) flat.dispose();
  return cut;
}
