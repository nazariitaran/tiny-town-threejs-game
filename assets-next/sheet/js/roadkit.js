// Builds the road pieces straight from their sources in the browser, so an edge that is only being tried out needs
// no change to the shipped tiles: the cross-section constants of models/roads/_lib.js are replaced on the way in.
import { THREE } from './stage.js';
import { ROOT } from './data.js';

const KIT = new URL(ROOT, location.href).href;
/** The road section: where the kerb's face stands and where its back is, from the road's middle line (the tile ends at 0.5). */
export const EDGES = {
  strip: null,
  kerb: { KERB_IN: 0.4375, KERB_BACK: 0.5, GUTTER_IN: 0.3375 },
};
const PIECES = {
  'road-straight': (b) => b.straight(),
  'road-corner': (b) => b.corner(),
  'road-tee': (b) => b.tee(),
  'road-cross': (b) => b.crossRoads(),
  'road-end': (b) => b.end(),
  'road-end-verge': (b) => b.endVerge(),
  'road-crossing': (b) => b.straight({ zebraOn: true }),
};

const text = async (path) => {
  const res = await fetch(`${KIT}${path}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.text();
};
const moduleUrl = (source) => URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));

async function buildersFor(edge) {
  let lib = (await text('models/roads/_lib.js')).replaceAll("'kit/", `'${KIT}kit/`);
  for (const [name, value] of Object.entries(EDGES[edge] || {})) {
    const line = new RegExp(`(export const ${name} = )[\\d.]+;`);
    if (!line.test(lib)) throw new Error(`models/roads/_lib.js no longer defines ${name}`);
    lib = lib.replace(line, `$1${value};`);
  }
  let tiles = (await text('models/roads/tiles.js')).replaceAll("'models/roads/_lib.js'", `'${moduleUrl(lib)}'`);
  if (EDGES[edge]) {
    // The gully grates go with the strip: the straight's and the dead end's, then the bend's own.
    for (const [from, to] of [[/(function grate\(S, y\) \{)/, '$1 return;'], [/^ *S\.paint\(patch\(gutOut.*\n/gm, '']]) {
      if (tiles.search(from) < 0) throw new Error(`models/roads/tiles.js no longer matches ${from}`);
      tiles = tiles.replace(from, to);
    }
  }
  return (await import(moduleUrl(tiles))).builders;
}

let kit = null;
const kitParts = () => (kit ||= Promise.all([import(`${KIT}kit/palette.gen.js`), import(`${KIT}kit/mesh.js`), import(`${KIT}kit/materials.gen.js`)]));

/**
 * The mesh's faces as one geometry per surface, in the game's axes. Surfaces are the kit's material names, plus
 * 'footway' (the paving flags) and 'verge' (grass at ground level), which the page gives materials of its own.
 */
async function geometriesOf(mesh) {
  const [{ SWATCHES, COLS, ROWS, CELL, INSET }, { tintOf }, { MATERIALS }] = await kitParts();
  const flags = String(tintOf('#c6bfb0'));
  const surfaceOf = (f) => (f.sw === 'grassField' ? 'verge' : f.sw === 'paving' && String(f.tint) === flags ? 'footway' : MATERIALS[f.sw] ? f.sw : 'tt-palette');
  const buckets = new Map();
  for (const f of mesh.polys) {
    const name = surfaceOf(f);
    if (!buckets.has(name)) buckets.set(name, { position: [], normal: [], uv: [], color: [] });
    const out = buckets.get(name);
    const [a, b, c] = f.p;
    const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    const corner = (k) => {
      const [x, y, z] = f.p[k];
      out.position.push(x, z, -y);
      out.normal.push(n.x, n.z, -n.y);
      if (f.uv) out.uv.push(f.uv[k][0], 1 - f.uv[k][1]);
      else {
        const [col, row] = SWATCHES[f.sw];
        out.uv.push((col + 0.5) / COLS, (row * CELL + INSET + 0.5 + (1 - f.t[k]) * (CELL - 1 - 2 * INSET)) / (ROWS * CELL));
      }
      // As kit/build.js shades them: a texture's own bottom-to-top tone, then the tint (the footway's comes from its material).
      const tone = name === 'tt-palette' ? 1 : 0.84 + 0.16 * f.t[k];
      const tint = name === 'footway' || !f.tint ? [1, 1, 1] : f.tint;
      out.color.push(tone * tint[0], tone * tint[1], tone * tint[2]);
    };
    for (let k = 1; k < f.p.length - 1; k++) [0, k, k + 1].forEach(corner);
  }
  const result = new Map();
  for (const [name, data] of buckets) {
    const geometry = new THREE.BufferGeometry();
    for (const [attribute, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) geometry.setAttribute(attribute, new THREE.BufferAttribute(new Float32Array(data[attribute]), size));
    result.set(name, geometry);
  }
  return result;
}

/** Every road piece with one edge: { piece: Map(surface → geometry) }. */
export async function roadPieces(edge) {
  const builders = await buildersFor(edge);
  const out = {};
  for (const [id, build] of Object.entries(PIECES)) out[id] = await geometriesOf(build(builders));
  return out;
}
