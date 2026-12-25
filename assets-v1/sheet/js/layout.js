// Lays whatever is published out as a small town: streets with lots on both sides, back gardens, a park
// with a pond corner, street furniture on the verges and cars on the roads. Pure data: no three.js.
// Units are grid cells (0.5 world units) until the end; north is −Z, a model's front faces +Z at turn 0.

const CELL = 0.5;
const LOT_CATEGORIES = new Set(['homes', 'shops', 'civic']);
/** Connections of each road piece as authored (N = −Z). */
const ROAD_PIECES = { 'road-straight': 'NS', 'road-corner': 'ES', 'road-tee': 'ESW', 'road-cross': 'ENSW', 'road-end': 'S' };
/** One quarter turn counter-clockwise seen from above. */
const TURN = { N: 'W', W: 'S', S: 'E', E: 'N' };
const LANE = 0.185;
const PARK_DEPTH = 8;
const POND_MASK = ['.####.', '######', '#####.', '.###..'];
const SHORE = { edge: ['pond-edge-a', 'pond-edge-b', 'pond-edge-c', 'pond-edge-d'], outer: ['pond-outer-a', 'pond-outer-b', 'pond-outer-c', 'pond-outer-d'], inner: ['pond-inner'] };
const POND_QUARTERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const CORNER_TURNS = [0, 3, 2, 1];

/** Pieces the layout draws by rule, never as a free-standing object. */
const isGroundPiece = (m) =>
  /^(road-|roundabout|pavement-tile|pond-edge|pond-outer|pond-inner|walkway-)/.test(m.id) || m.id in ROAD_PIECES;
const isPondProp = (m) => /lily|reed|cattail|duck|bird-house/.test(m.id) || (m.category === 'pond' && !/^pond-/.test(m.id));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const even = (n) => (n % 2 ? n + 1 : n);
const cellsOf = (units) => Math.max(1, Math.ceil((units || CELL) / CELL - 0.05));

/** Footprint in cells [x, z]; a model without a lot takes the cells its size covers. */
export function cellsFor(model) {
  if (model.footprint) return [Math.max(1, model.footprint[0]), Math.max(1, model.footprint[1])];
  return model.size ? [cellsOf(model.size[0]), cellsOf(model.size[2])] : [1, 1];
}

function rotated(connections, turns) {
  let out = [...connections];
  for (let i = 0; i < turns; i++) out = out.map((c) => TURN[c]);
  return out.sort().join('');
}

/** The piece and quarter turns for a tile joined on the given sides ('ENSW' subset). */
export function roadPiece(sides) {
  const want = [...sides].sort().join('');
  for (const [piece, base] of Object.entries(ROAD_PIECES)) {
    for (let turns = 0; turns < 4; turns++) if (rotated(base, turns) === want) return { piece, turns };
  }
  return null;
}

export function buildLayout(models) {
  const rng = mulberry32(20261222);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const placements = [];
  const used = new Set();
  const occupied = new Set();
  const holes = new Set();
  const key = (x, z) => `${x},${z}`;
  const mark = (x0, z0, w, d, set = occupied) => {
    for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) set.add(key(x, z));
  };
  const free = (x0, z0, w, d) => {
    for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) if (occupied.has(key(x, z))) return false;
    return true;
  };
  /** Place a model on the cells from (x0, z0); `turns` are quarter turns of its front. */
  const place = (model, x0, z0, turns, role, extra = {}) => {
    const [fw, fd] = cellsFor(model);
    const swap = turns % 2 === 1;
    const w = swap ? fd : fw;
    const d = swap ? fw : fd;
    mark(x0, z0, w, d);
    if (!model.ground && model.footprint) mark(x0, z0, w, d, holes);
    used.add(model.id);
    placements.push({ model, cx: x0 + w / 2, cz: z0 + d / 2, turns, role, ...extra });
  };

  const lots = models.filter((m) => LOT_CATEGORIES.has(m.category) || (m.category === 'roads' && /^parking/.test(m.id)));
  const homes = lots.filter((m) => m.category === 'homes');
  const trees = models.filter((m) => m.category === 'trees');
  const street = models.filter((m) => m.category === 'street');
  const vehicles = models.filter((m) => m.category === 'vehicles');
  const pondProps = models.filter(isPondProp);
  const scatter = models.filter((m) => m.category === 'plants' && !isPondProp(m) && Math.max(...cellsFor(m)) === 1);
  const published = new Set(models.map((m) => m.id));

  // --- rows of lots
  const widest = lots.reduce((max, m) => Math.max(max, cellsFor(m)[0]), 0);
  const area = lots.reduce((sum, m) => sum + (cellsFor(m)[0] + 1) * cellsFor(m)[1], 0);
  const W = Math.max(even(Math.min(44, Math.max(22, Math.ceil(Math.sqrt(area) * 1.5)))), even(widest + 2));
  const rows = [[]];
  let rowUsed = 0;
  const addLot = (model, copy) => {
    const fw = cellsFor(model)[0];
    const need = fw + (rows.at(-1).length ? 1 : 0);
    if (rowUsed + need > W && rows.at(-1).length) {
      rows.push([]);
      rowUsed = 0;
    }
    rows.at(-1).push({ model, copy });
    rowUsed += fw + (rows.at(-1).length > 1 ? 1 : 0);
  };
  for (const model of lots) addLot(model, false);
  // A handful of buildings does not make a street: homes repeat, as they do in a real town.
  const repeatable = (homes.length ? homes : lots).filter((m) => cellsFor(m)[0] <= 8);
  for (let i = 0; repeatable.length && i < 24 && (rows.length < 3 || (rows.length === 3 && rowUsed + 5 <= W)); i++) {
    addLot(repeatable[(i * 7 + 3) % repeatable.length], true);
  }
  if (!rows.at(-1).length) rows.pop();
  const parkRow = rows.length;
  rows.push(null);

  // --- streets: z of every band
  const X0 = 3;
  const RIGHT = X0 + W + 1;
  const depthOf = (row) => (row ? Math.max(4, ...row.map((lot) => cellsFor(lot.model)[1])) : PARK_DEPTH);
  const streets = [];
  let z = 4;
  for (let r = 0; r < rows.length; r += 2) {
    const north = rows[r];
    const south = r + 1 < rows.length ? rows[r + 1] : undefined;
    const dN = depthOf(north);
    let northZ = z;
    if ((northZ + dN + 1) % 2) northZ += 1;
    const roadZ = northZ + dN + 1;
    const southZ = roadZ + 3;
    const dS = south === undefined ? 0 : depthOf(south);
    streets.push({ roadZ, north: { row: north, index: r, z0: northZ, depth: dN }, south: south === undefined ? null : { row: south, index: r + 1, z0: southZ, depth: dS } });
    z = southZ + dS + 4;
  }
  const bottom = z + 2;

  // --- road tiles (2 × 2 cells each), keyed by tile coordinates
  const tiles = new Set();
  const tx1 = RIGHT / 2;
  const firstTz = streets[0].roadZ / 2;
  const lastTz = streets.at(-1).roadZ / 2;
  for (const s of streets) for (let tx = 0; tx <= tx1; tx++) tiles.add(key(tx, s.roadZ / 2));
  for (let tz = firstTz; tz <= lastTz; tz++) {
    tiles.add(key(0, tz));
    tiles.add(key(tx1, tz));
  }
  // The roads leave town, each to a turning circle, which also makes a tee and a crossroads.
  for (let i = 1; i <= 3; i++) tiles.add(key(tx1 + i, firstTz));
  for (let i = 1; i <= 3; i++) tiles.add(key(-i, lastTz));
  for (let i = 1; i <= 2; i++) tiles.add(key(0, lastTz + i));
  const roadTiles = [];
  for (const id of tiles) {
    const [tx, tz] = id.split(',').map(Number);
    const sides = [
      tiles.has(key(tx, tz - 1)) ? 'N' : '',
      tiles.has(key(tx + 1, tz)) ? 'E' : '',
      tiles.has(key(tx, tz + 1)) ? 'S' : '',
      tiles.has(key(tx - 1, tz)) ? 'W' : '',
    ].join('');
    const found = roadPiece(sides);
    if (!found) continue;
    mark(tx * 2, tz * 2, 2, 2);
    mark(tx * 2, tz * 2, 2, 2, holes);
    roadTiles.push({ ...found, sides, tx, tz, cx: tx * 2 + 1, cz: tz * 2 + 1 });
  }

  // --- lots
  for (const s of streets) {
    for (const side of [s.north, s.south]) {
      if (!side?.row) continue;
      const row = side.row;
      const total = row.reduce((sum, lot) => sum + cellsFor(lot.model)[0], 0);
      const gap = Math.max(1, Math.min(3, Math.floor((W - total) / (row.length + 1))));
      const span = total + gap * (row.length - 1);
      let x = X0 + (span >= W - 6 ? Math.floor((W - span) / 2) : gap);
      const facingSouth = side === s.north;
      for (const lot of row) {
        const [fw, fd] = cellsFor(lot.model);
        const z0 = facingSouth ? s.roadZ - 1 - fd : side.z0;
        place(lot.model, x, z0, facingSouth ? 0 : 2, 'lot', { copy: lot.copy });
        x += fw + gap;
      }
    }
  }

  // --- park: a pond corner, then everything that has no other place, on a loose grid
  const parkStreet = streets.find((s) => s.north.index === parkRow || s.south?.index === parkRow);
  const parkSide = parkStreet.north.index === parkRow ? parkStreet.north : parkStreet.south;
  const parkZ = parkSide.z0;
  const parkFacesSouth = parkSide === parkStreet.north;
  const pondCells = [];
  const pondSet = new Set();
  POND_MASK.forEach((line, dz) => {
    [...line].forEach((ch, dx) => {
      if (ch !== '#') return;
      const cx = X0 + 1 + dx;
      const cz = parkZ + 2 + dz;
      pondCells.push({ cx, cz });
      pondSet.add(key(cx, cz));
    });
  });
  mark(X0, parkZ + 1, POND_MASK[0].length + 2, POND_MASK.length + 2);
  for (const c of pondCells) holes.add(key(c.cx, c.cz));
  const isPond = (x, zz) => pondSet.has(key(x, zz));
  const shore = [];
  for (const { cx, cz } of pondCells) {
    POND_QUARTERS.forEach(([sx, sz], q) => {
      const sideZ = isPond(cx, cz + sz);
      const sideX = isPond(cx + sx, cz);
      let piece = null;
      let turns = 0;
      if (!sideZ && !sideX) [piece, turns] = ['outer', CORNER_TURNS[q]];
      else if (!sideZ) [piece, turns] = ['edge', sz < 0 ? 0 : 2];
      else if (!sideX) [piece, turns] = ['edge', sx < 0 ? 1 : 3];
      else if (!isPond(cx + sx, cz + sz)) [piece, turns] = ['inner', CORNER_TURNS[q]];
      if (!piece) return;
      shore.push({ piece, turns, variant: Math.floor(rng() * 4), cx: cx + 0.5 + sx * 0.25, cz: cz + 0.5 + sz * 0.25 });
    });
  }
  const openWater = pondCells.filter(({ cx, cz }) => isPond(cx - 1, cz) && isPond(cx + 1, cz)).concat(pondCells);
  pondProps.forEach((model, i) => {
    const cell = openWater[(i * 5) % openWater.length];
    used.add(model.id);
    placements.push({ model, cx: cell.cx + 0.5, cz: cell.cz + 0.5, turns: i % 4, role: 'pond', floats: !model.ground });
  });
  for (let i = pondProps.length; pondProps.length && i < Math.min(9, pondCells.length); i++) {
    const cell = pondCells[(i * 7 + 2) % pondCells.length];
    if (placements.some((p) => p.role === 'pond' && p.cx === cell.cx + 0.5 && p.cz === cell.cz + 0.5)) continue;
    const model = pondProps[i % pondProps.length];
    placements.push({ model, cx: cell.cx + 0.5, cz: cell.cz + 0.5, turns: i % 4, role: 'pond', floats: !model.ground, copy: true });
  }

  const rest = models.filter((m) => !used.has(m.id) && !isGroundPiece(m) && !isPondProp(m) && m.category !== 'vehicles' && m.category !== 'street' && m.category !== 'trees' && !scatter.includes(m));
  const tooBig = [];
  {
    let x = X0 + POND_MASK[0].length + 3;
    let zz = parkZ + 1;
    let shelf = 0;
    for (const model of rest) {
      const [fw, fd] = cellsFor(model);
      if (fw > W - 2 || fd > PARK_DEPTH - 1) {
        tooBig.push(model.id);
        continue;
      }
      if (x + fw > X0 + W - 1) {
        x = X0 + POND_MASK[0].length + 3;
        zz += shelf + 1;
        shelf = 0;
      }
      if (zz + fd > parkZ + PARK_DEPTH) {
        tooBig.push(model.id);
        continue;
      }
      place(model, x, zz, parkFacesSouth ? 0 : 2, 'park');
      x += fw + 1 + (rng() < 0.4 ? 1 : 0);
      shelf = Math.max(shelf, fd);
    }
  }

  // --- street furniture on the verges, facing the road
  const verges = [];
  for (const s of streets) {
    verges.push({ z: s.roadZ - 1, turns: 0 }, { z: s.roadZ + 2, turns: 2 });
  }
  const lamps = street.filter((m) => /lamp/.test(m.id));
  const others = street.filter((m) => !/lamp/.test(m.id));
  verges.forEach((verge, v) => {
    for (let x = X0 + 1 + (v % 2) * 3; lamps.length && x < X0 + W - 1; x += 6) {
      if (free(x, verge.z, 1, 1)) place(lamps[(x + v) % lamps.length], x, verge.z, verge.turns, 'street', { copy: used.has(lamps[(x + v) % lamps.length].id) });
    }
  });
  others.forEach((model, i) => {
    const [fw] = cellsFor(model);
    for (let attempt = 0; attempt < 40; attempt++) {
      const verge = verges[(i + attempt) % verges.length];
      const x = X0 + 2 + ((i * 5 + attempt * 3) % Math.max(1, W - fw - 3));
      if (!free(x, verge.z, fw, 1)) continue;
      place(model, x, verge.z, verge.turns, 'street');
      break;
    }
  });
  const pavement = [];
  if (published.has('pavement-tile')) {
    for (const verge of verges) for (let x = X0 - 1; x < X0 + W + 1; x++) pavement.push({ cx: x + 0.5, cz: verge.z + 0.5 });
    for (const verge of verges) mark(X0 - 1, verge.z, W + 2, 1, holes);
  }
  for (const verge of verges) mark(X0 - 1, verge.z, W + 2, 1);

  // --- cars, on the left of the road
  if (vehicles.length) {
    let n = 0;
    const straight = roadTiles.filter((t) => t.piece === 'road-straight').sort((a, b) => a.tz - b.tz || a.tx - b.tx);
    straight.forEach((tile, i) => {
      if ((i * 7 + 3) % 5 > 1) return;
      const model = vehicles[n % vehicles.length];
      const forward = n % 2 === 0;
      const alongX = tile.sides.includes('E');
      // Heading east the left lane is the north one; heading south it is the east one.
      const turns = alongX ? (forward ? 1 : 3) : forward ? 0 : 2;
      const dx = alongX ? 0 : forward ? LANE : -LANE;
      const dz = alongX ? (forward ? -LANE : LANE) : 0;
      used.add(model.id);
      placements.push({ model, cx: tile.cx + dx / CELL, cz: tile.cz + dz / CELL, turns, role: 'car', copy: n >= vehicles.length });
      n += 1;
    });
  }

  // --- trees and small plants in the back gardens and around the town
  const minX = -8;
  const maxX = RIGHT + 9;
  const minZ = 0;
  const maxZ = bottom + 4;
  if (trees.length) {
    for (let zz = minZ + 1; zz < maxZ - 1; zz += 2) {
      for (let x = minX + 1; x < maxX - 1; x += 2) {
        if (rng() > 0.24) continue;
        const model = pick(trees);
        const [fw, fd] = cellsFor(model);
        const ox = x + Math.floor(rng() * 2);
        const oz = zz + Math.floor(rng() * 2);
        if (!free(ox - 1, oz - 1, fw + 2, fd + 2)) continue;
        place(model, ox, oz, Math.floor(rng() * 4), 'tree', { copy: used.has(model.id), yaw: rng() * Math.PI * 2 });
      }
    }
  }
  for (const model of trees) {
    if (used.has(model.id)) continue;
    const [fw, fd] = cellsFor(model);
    for (let attempt = 0; attempt < 200; attempt++) {
      const x = minX + 1 + Math.floor(rng() * (maxX - minX - fw - 1));
      const zz = minZ + 1 + Math.floor(rng() * (maxZ - minZ - fd - 1));
      if (!free(x, zz, fw, fd)) continue;
      place(model, x, zz, 0, 'tree');
      break;
    }
  }
  if (scatter.length) {
    const seen = new Set();
    for (let zz = minZ; zz < maxZ; zz++) {
      for (let x = minX; x < maxX; x++) {
        if (rng() > 0.06 || !free(x, zz, 1, 1)) continue;
        const model = pick(scatter);
        place(model, x, zz, Math.floor(rng() * 4), 'plant', { copy: seen.has(model.id) });
        seen.add(model.id);
      }
    }
    for (const model of scatter) {
      if (used.has(model.id)) continue;
      for (let attempt = 0; attempt < 200; attempt++) {
        const x = minX + Math.floor(rng() * (maxX - minX));
        const zz = minZ + Math.floor(rng() * (maxZ - minZ));
        if (!free(x, zz, 1, 1)) continue;
        place(model, x, zz, 0, 'plant');
        break;
      }
    }
  }

  // --- to world units, centred on the town
  const midX = (X0 + W / 2) * CELL;
  const midZ = (bottom / 2) * CELL;
  const wx = (cx) => cx * CELL - midX;
  const wz = (cz) => cz * CELL - midZ;
  const notPlaced = models.filter((m) => !used.has(m.id) && !(m.id in ROAD_PIECES) && !Object.values(SHORE).flat().includes(m.id) && m.id !== 'pavement-tile').map((m) => m.id);
  const grass = [];
  for (let zz = minZ; zz < maxZ; zz++) for (let x = minX; x < maxX; x++) if (!holes.has(key(x, zz))) grass.push([wx(x + 0.5), wz(zz + 0.5)]);

  return {
    cell: CELL,
    placements: placements.map((p) => ({ model: p.model, x: wx(p.cx), z: wz(p.cz), yaw: p.yaw ?? (p.turns * Math.PI) / 2, role: p.role, copy: !!p.copy, floats: !!p.floats })),
    roadTiles: roadTiles.map((t) => ({ piece: t.piece, turns: t.turns, x: wx(t.cx), z: wz(t.cz) })),
    shore: shore.map((s) => ({ ...s, x: wx(s.cx), z: wz(s.cz) })),
    shoreModels: SHORE,
    pavement: pavement.map((p) => ({ x: wx(p.cx), z: wz(p.cz) })),
    water: pondCells.map((c) => [wx(c.cx + 0.5), wz(c.cz + 0.5)]),
    grass,
    rect: { minX: wx(minX), maxX: wx(maxX), minZ: wz(minZ), maxZ: wz(maxZ) },
    centre: { x: 0, z: 0 },
    radius: Math.hypot((RIGHT + 2) * CELL, bottom * CELL) / 2,
    street: { x: wx(X0 + 6), z: wz(streets[0].roadZ + 1) },
    notPlaced: [...new Set([...notPlaced, ...tooBig])],
    roadPieces: Object.keys(ROAD_PIECES),
  };
}
