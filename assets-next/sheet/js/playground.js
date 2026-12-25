// Things to drive around, over and onto: plain blocks and a few of the town's own models, each described to the
// physics by boxes. Sizes here are in metres.
import { THREE, GAME, instantiate, loadNew } from './stage.js';
import { loadData } from './data.js';

const METRES = 8;
/** What the ground hides of a model that stands in it, in metres. */
const SUNK = GAME.groundY * METRES;

/** Boxes as [x, z, w, d, h, h0?, bottom?] in the model's own frame, front to +z, heights over the ground. */
const SHAPES = {
  'car-taxi': [[0, -1.56, 1.9, 0.8, 1], [0, -0.45, 1.9, 1.42, 1.42], [0, 0.6, 1.9, 0.68, 0.92, 1.38], [0, 1.45, 1.9, 1.02, 0.76, 0.9]],
  'car-van': [[0, -0.7, 2.04, 2.52, 2.09], [0, 0.9, 2.04, 0.68, 1.16, 2.05], [0, 1.6, 2.04, 0.72, 0.9, 1.12]],
  'long-bench': [[0, 0, 2.4, 0.38, 0.3]],
  'bus-stop': [
    [-0.2, -0.35, 4.9, 2.2, 2.48, 2.29, 2.12], [-0.2, -1.2, 4.4, 0.14, 2.1], [-2.3, -0.7, 0.14, 1.1, 2.1],
    [-0.2, -0.8, 3.6, 0.45, 0.32], [2.95, 1.2, 0.14, 0.14, 2.8], [-3.15, 0.75, 0.42, 0.42, 0.75],
  ],
};
const BLOCKS = [
  // A kerb with a step on it.
  { x: 0, z: 6.5, w: 5, d: 3.4, h: 0.08 }, { x: 0, z: 7.1, w: 3, d: 1.6, h: 0.23 },
  // A ramp up to a deck, a gap, and a second deck.
  { x: -5.5, z: 4.5, w: 3, d: 4, h: 1, h0: 0 }, { x: -5.5, z: 8.25, w: 3, d: 3.5, h: 1 }, { x: -5.5, z: 13.2, w: 3, d: 3.4, h: 1 },
  { x: -5.5, z: 17, w: 3, d: 2.4, h: 2 },
];
/** Each is a jump from the one before: the taxi's bonnet and roof, the van, the bus shelter. */
const MODELS = [
  { id: 'long-bench', x: 3.2, z: 3.2, turn: 0.5 },
  { id: 'car-taxi', x: 6.5, z: 7.5, turn: Math.PI },
  { id: 'car-van', x: 6.5, z: 11.9, turn: 0 },
  { id: 'bus-stop', x: 6.7, z: 13.8, turn: Math.PI },
];

/** The same things as boxes for the driver, in game units. */
export const OBSTACLES = [
  ...BLOCKS,
  ...MODELS.flatMap(({ id, x, z, turn }) =>
    SHAPES[id].map(([lx, lz, w, d, h, h0 = h, bottom = 0]) => ({ x: x + lx * Math.cos(turn) + lz * Math.sin(turn), z: z - lx * Math.sin(turn) + lz * Math.cos(turn), w, d, h, h0, bottom, turn })),
  ),
].map(({ turn, ...sizes }) => ({ turn, ...Object.fromEntries(Object.entries(sizes).map(([name, v]) => [name, v / METRES])) }));

function block({ x, z, w, d, h, h0 = h }, material, ink) {
  const geometry = new THREE.BoxGeometry(w, 1, d).translate(0, 0.5, 0);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) if (position.getY(i) > 0.5) position.setY(i, Math.max(0.004, position.getZ(i) < 0 ? h0 : h));
  geometry.scale(1 / METRES, 1 / METRES, 1 / METRES);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x / METRES, 0, z / METRES);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), ink));
  return mesh;
}

export function createPlayground() {
  const group = new THREE.Group();
  const clay = new THREE.MeshStandardMaterial({ color: '#cfc8ba', roughness: 0.9, metalness: 0 });
  const ink = new THREE.LineBasicMaterial({ color: '#1c1c1f', transparent: true, opacity: 0.3 });
  const blocks = BLOCKS.map((spec) => block(spec, clay, ink));
  group.add(...blocks);
  let gone = false;
  loadData()
    .then(({ data }) =>
      Promise.all(
        MODELS.map(async ({ id, x, z, turn }) => {
          const model = data.models.find((m) => m.id === id);
          if (!model) return;
          const copy = instantiate(await loadNew(model));
          if (gone) return;
          copy.position.set(x / METRES, model.ground ? -SUNK / METRES : 0, z / METRES);
          copy.rotation.y = turn;
          group.add(copy);
        }),
      ),
    )
    .catch((error) => console.warn(`The obstacles could not be loaded: ${error.message}`));
  return {
    group,
    dispose() {
      gone = true;
      for (const mesh of blocks) {
        mesh.geometry.dispose();
        mesh.children[0].geometry.dispose();
      }
      clay.dispose();
      ink.dispose();
      group.removeFromParent();
    },
  };
}
