// Not published: pieces laid side by side to check that they meet and that their textures run on.
import { Mesh } from 'kit/mesh.js';
import { builders as B } from 'models/roads/tiles.js';
import { models as PATHS } from 'models/roads/paths.js';
import { builders as R } from 'models/roads/roundabout.js';
import { builders as P } from 'models/roads/parking.js';

const path = (id) => PATHS.find((d) => d.id === id).build;

// turn = quarter turns counter-clockwise from the canonical frame.
function layout(cells) {
  const m = new Mesh();
  for (const [build, x, y, turn = 0] of cells) m.add(build(), { at: [x, y, 0], rz: turn * 90 });
  return m;
}

const streets = () =>
  layout([
    [B.end, 0, 2, 0], [B.straight, 0, 1], [() => B.straight({ zebraOn: true }), 0, 0], [B.tee, 0, -1, 1],
    // tee turned once: its arms are N, E, S → continue east
    [B.straight, 1, -1, 1], [B.corner, 2, -1, 2], [B.straight, 2, 0], [B.crossRoads, 2, 1],
    [B.corner, 2, 2, 3], [B.end, 1, 2, 1], [B.single, 3.3, -1],
    [B.endVerge, 0, 2, 0],
    [() => B.cornerFill('footway'), 2, -1, 2], [() => B.cornerFill('grassField'), 2, 2, 3],
    [B.straight, 3, 1, 1], [() => B.crossRoads({ zebraOn: true }), 4, 1], [() => B.tee({ zebraOn: true }), 4, 2], [B.straight, 4, 0],
  ]);

// Pavement cells beside a straight, and a garden path: hub, run, hub, then a branch of stepping stones.
const paving = () => {
  const cells = [[B.straight, 0, 0], [B.straight, 0, 1]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) cells.push([path('pavement-tile'), 0.75 + i * 0.5, -0.75 + j * 0.5]);
  const m = layout(cells);
  const lay = (id, x, y, turn = 0) => m.add(path(id)(), { at: [x, y, 0], rz: turn * 90 });
  lay('walkway-hub', -1, -0.5);
  lay('walkway-arm', -1, -0.125);
  lay('walkway-hub', -1, 0.25);
  lay('walkway-arm', -1.375, 0.25, 1);
  lay('walkway-stones-hub', -1, 0.75);
  lay('walkway-stones-arm', -1, 1.125);
  return m;
};

// A roundabout with its island, a paved and a grassed corner, and roads on two arms.
const ring = () => {
  const m = layout([[R.roundabout, 0, 0], [R.islandGrass, 0, 0], [B.straight, 0, 2], [B.tee, 2, 0, 3], [B.straight, -2, 0, 1]]);
  m.add(R.cornerPavement(), { at: [-1, 1, 0] });
  m.add(R.cornerPavement(), { at: [1, 1, 0], rz: -90 });
  m.add(R.cornerGrass(), { at: [1, -1, 0], rz: 180 });
  m.add(R.cornerGrass(), { at: [-1, -1, 0], rz: 90 });
  for (const [x, y] of [[-1.75, 1.25], [-1.75, 0.75], [-1.25, 1.75], [-0.75, 1.75]]) m.add(path('pavement-tile')(), { at: [x, y, 0] });
  return m;
};

// A street along the front of the medium car park, with a joint in front of each gate, and the small one beside it.
const lots = () =>
  layout([
    [P.parkingMedium, 0, 0],
    [() => B.tee({ joint: 's' }), -0.5, -1.5, 2], [() => B.crossRoads({ joint: 'n' }), 0.5, -1.5],
    [B.straight, -1.5, -1.5, 1], [B.straight, 1.5, -1.5, 1], [B.straight, 0.5, -2.5],
    [P.parkingSmall, 3, -0.5],
    [() => B.tee({ joint: 's' }), 2.5, -1.5, 2], [() => B.tee({ joint: 's' }), 3.5, -1.5, 2],
  ]);

// Close up: do asphalt and kerb run on across joints, between pieces turned differently too?
const seam = () => layout([[B.straight, 0, 0], [B.straight, 0, 1], [B.tee, 0, 2], [B.straight, 1, 2, 1], [B.corner, -1, 2, 0], [B.straight, -1, 1]]);

const VIEWS = [['top', 0, 89], ['hero', 38, 30], ['low', -32, 14], ['back-left', 215, 28]];
const test = (id, build) => ({ id, title: id, category: 'roads', replaces: [], footprint: null, order: 999, notes: 'test', ground: false, ao: false, build, peekViews: VIEWS });
export const models = [test('test-streets', streets), test('test-paving', paving), test('test-ring', ring), test('test-lots', lots), test('test-seam', seam)];
