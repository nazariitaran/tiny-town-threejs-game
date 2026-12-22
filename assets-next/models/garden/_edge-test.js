// Check models only (peek, never publish): each edge piece laid three in a row and two round a cell corner.
import { hedge, fenceLow, fenceTall, edgeRun } from 'models/garden/edges.js';

const test = (id, piece) => ({ id, title: id, category: 'garden', replaces: [], footprint: null, order: 999, notes: 'Edge-piece run test.', build: () => edgeRun(piece) });

export const models = [test('edge-test-hedge', hedge), test('edge-test-fence-low', fenceLow), test('edge-test-fence-tall', fenceTall)];
