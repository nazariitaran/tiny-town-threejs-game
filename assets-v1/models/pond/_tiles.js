// Check model, never published: a small pond tiled from the shore pieces the way the game does it
// (town/pondTiles.ts), over a flat water sheet, with the pond items on it.
import { Mesh, hash } from 'kit/mesh.js';
import { models as shore } from 'models/pond/shore.js';
import { models as pads } from 'models/pond/lily-pads.js';
import { models as plants } from 'models/pond/reeds.js';
import { models as house } from 'models/pond/bird-house.js';
import { models as ducks } from 'models/pond/duck.js';

const CELL = 0.5;
const WATER = 0.008;
// z rows north to south; P pond, L lawn, . field
const POND = ['.....', '.PPP.', '.PPLL', '..PLL', '.....'];
const POND_ITEMS = { '1,1': 'lily-pads-c', '2,1': 'bird-house', '3,1': 'reeds-b', '1,2': 'cattails-b', '2,2': 'duck', '2,3': 'lily-pads-a' };
const NOTCH = ['....', '.PP.', '.PL.', '....'];
const QUARTERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const CORNER_TURNS = [0, 3, 2, 1];
const KINDS = { edge: ['a', 'b', 'c', 'd'].map((v) => `pond-edge-${v}`), outer: ['a', 'b', 'c', 'd'].map((v) => `pond-outer-${v}`), inner: ['pond-inner'] };

let MAP = POND;
const at = (x, z) => (MAP[z] && MAP[z][x]) || '.';
const pond = (x, z) => at(x, z) === 'P';
const built = new Map();
const piece = (list, id) => {
  if (!built.has(id)) built.set(id, list.find((d) => d.id === id).build());
  return built.get(id);
};

function quarter(x, z, q) {
  const [sx, sz] = QUARTERS[q];
  const sideZ = pond(x, z + sz), sideX = pond(x + sx, z);
  if (!sideZ && !sideX) return ['outer', CORNER_TURNS[q], [at(x, z + sz), at(x + sx, z)]];
  if (!sideZ) return ['edge', sz < 0 ? 0 : 2, [at(x, z + sz)]];
  if (!sideX) return ['edge', sx < 0 ? 1 : 3, [at(x + sx, z)]];
  if (!pond(x + sx, z + sz)) return ['inner', CORNER_TURNS[q], [at(x + sx, z + sz)]];
  return null;
}

// land: how far the strip of land round the map's middle reaches, from the centre
function tiles(map, items, land, seed) {
  MAP = map;
  const m = new Mesh();
  const ox = -MAP[0].length / 2 + 0.5, oz = -MAP.length / 2 + 0.5;
  for (let z = 0; z < MAP.length; z++) {
    for (let x = 0; x < MAP[0].length; x++) {
      const cx = (x + ox) * CELL, cy = -(z + oz) * CELL;
      if (!pond(x, z)) {
        // a narrow strip of land round the pond is enough to judge the banks against
        const x0 = Math.max(cx - CELL / 2, -land), x1 = Math.min(cx + CELL / 2, land), y0 = Math.max(cy - CELL / 2, -land), y1 = Math.min(cy + CELL / 2, land);
        if (x1 <= x0 || y1 <= y0) continue;
        m.quad([x0, y0, 0.02], [x1, y0, 0.02], [x1, y1, 0.02], [x0, y1, 0.02], { c: at(x, z) === 'L' ? 'grassLawn' : 'grassField' });
        continue;
      }
      m.decal(CELL, CELL, { c: 'water', g: 0.55, at: [cx, cy, WATER] });
      QUARTERS.forEach(([sx, sz], q) => {
        const found = quarter(x, z, q);
        if (!found) return;
        const [kind, turns, beside] = found;
        const list = KINDS[kind];
        const id = list[Math.floor(hash(x * 4 + q, z, seed) * list.length)] + (beside.includes('L') ? '-lawn' : '');
        m.add(piece(shore, id), { at: [cx + sx * 0.125, cy - sz * 0.125, 0], rz: turns * 90 });
      });
      const item = items[`${x},${z}`];
      if (!item) continue;
      const def = [...pads, ...plants, ...house, ...ducks].find((d) => d.id === item);
      const lift = item.startsWith('lily') ? 0.009 : item === 'duck' ? -0.004 : 0;
      m.add(def.build(), { at: [cx, cy, lift], s: item === 'bird-house' ? 0.85 : 1, rz: item === 'duck' ? 140 : 0 });
    }
  }
  return m;
}

const check = { category: 'pond', replaces: [], footprint: null, ground: false, ao: false, cull: false };

export const models = [
  {
    ...check,
    id: 'pond-tiles-check',
    title: 'Pond tiling check',
    order: 998,
    notes: 'Not a game model: a pond tiled from the shore pieces, with the pond items on it.',
    peekViews: [['high', 30, 50], ['low', -35, 16], ['top', 0, 89], ['back', 160, 28]],
    build: () => tiles(POND, POND_ITEMS, 0.9, 3),
  },
  ...[1, 2, 3].map((seed) => ({
    ...check,
    id: `pond-seams-check-${seed}`,
    title: 'Pond seams check',
    order: 999,
    notes: 'Not a game model: three pond cells round a notch, close up, to check the seams.',
    peekViews: [['high', 25, 48], ['low', -35, 18], ['top', 0, 89], ['back', 200, 22]],
    build: () => tiles(NOTCH, {}, 0.6, seed * 7),
  })),
];
