// Pavement options: one street corner built from the rebuilt models, on which the pavement's surface and the road's
// edge can be switched, then a card per option with its stills and the reviewer's verdict.
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOT } from './data.js';
import { h, icon, toast } from './dom.js';
import { roadPiece } from './layout.js';
import { openLightbox } from './lightbox.js';
import { noteOf, setNote, setStatus, statusOf, STATUSES } from './review.js';
import { roadPieces } from './roadkit.js';
import { THREE, GAME, MAX_POLAR, attachCanvas, createRig, disposeInstanced, getRenderer, groundUv, instanced, loadNew, loadTexture, orbitPosition, texturedGrass } from './stage.js';
import { buildGround, disposeTree } from './town.js';

const OPTIONS = [
  { id: 'concrete', name: 'Cast concrete', tint: '#d3cec4', rough: 0.9, text: 'Poured bays two metres square with thin tooled joints and a brushed finish. The plainest of the grids, and the closest to the kerbs.', watch: 'Large squares can look bare without benches and planters on them.' },
  { id: 'stone', name: 'Large stone flags', tint: '#d2c5ae', rough: 0.82, text: 'Sawn stone up to two metres long, in mixed sizes with no repeating bond. Dressy: suits a square or a high street.', watch: 'Still a pattern of joints, so the nearest of these to what you want to get away from.' },
  { id: 'tarmac', name: 'Footway tarmac', tint: '#9b9a98', rough: 0.93, text: 'Fine rolled tarmac, lighter and warmer than the road. No joints at all; what most ordinary streets have.', watch: 'Closest in tone to the road, so the kerb has to do the separating.' },
  { id: 'resin', name: 'Resin-bound gravel', tint: '#d2c8b6', rough: 0.8, text: 'Small rounded grains set flat in resin: a warm, seamless buff. The softest look, good next to gardens and parks.', watch: 'Close in colour to the gravel garden paths.' },
  { id: 'aggregate', name: 'Washed panels', tint: '#cbc4b6', rough: 0.86, text: 'One washed-aggregate panel per cell inside a smooth concrete margin.', watch: 'Draws the building grid on the ground.' },
  { id: 'current', name: 'In the game now', tint: '#cfc8ba', rough: 0.86, current: true, text: 'One-metre slabs in a running bond, each a slightly different tone. From the game camera that reads as brickwork.' },
];
const CHOSEN = 'tarmac';
const EDGES = [
  { id: 'kerb', name: 'Kerb only' },
  { id: 'strip', name: 'With the strip (now)' },
];
const VIEWS = {
  game: { name: 'Game camera', target: [1.2, 0, -0.6], yaw: 45, polar: 52, distance: 17 },
  street: { name: 'Street', target: [-3.4, 0.1, 0.1], yaw: 62, polar: 68, distance: 5.6 },
  square: { name: 'Square', target: [4, 0, -2.6], yaw: 45, polar: 55, distance: 8.5 },
  close: { name: 'Close up', target: [2.3, 0.02, -0.35], yaw: 32, polar: 55, distance: 2.6 },
  bend: { name: 'Road on grass', target: [2, 0, 5], yaw: 40, polar: 50, distance: 8 },
};
const STILLS = ['street', 'square', 'close'];
const STILL_SIZE = [1080, 675];
const CELL = 0.5;

// --- the street, in world units: a road tile is 1 x 1, north is -z, a model's front faces +z at turn 0

const ROADS = [];
for (let x = -9; x <= 9; x++) ROADS.push([x, 0]);
for (let z = -7; z <= 5; z++) if (z !== 0) ROADS.push([0, z]);
for (let x = 1; x <= 5; x++) ROADS.push([x, 5]);
const ZEBRAS = ['-2,0', '0,-2'];

/** Paved rectangles [x0, z0, x1, z1]; road tiles are left out of them. */
const PAVED = [
  [-9, -0.5, 10, 0], [-9, 1, 7.5, 1.5],
  [-0.5, -7, 0, 0], [1, -7, 1.5, 0],
  [-0.5, 1, 0, 3], [1, 1, 1.5, 3],
  [1.5, -5, 6.5, -0.5],
];

const PLACES = [
  ['townhouse', -1.3, -1.5], ['cottage', -3.55, -1.5], ['family-home', -6, -1.5], ['bungalow', -8.4, -1.5],
  ['garage-house-o', -1.6, -5, 1], ['birch', -3.4, -3.6], ['oak', -5, -4.6], ['oak', -7.6, -4.4], ['pine', -3.4, -6.2],
  ['cinema', 4, -6.02], ['corner-shop', 7.4, -1.3], ['donut-shop', 9.1, -1.3], ['oak', 8.2, -4], ['birch', 7, -5.6],
  ['supermarket', -2, 2.55, 2], ['corner-shop', -4.4, 2.3, 2], ['church', -6.4, 2.55, 2], ['oak', -8.4, 3], ['oak', -3, 5.2], ['pine', -5.2, 5.4], ['birch', -1.2, 5],
  ['burger-restaurant', 2.7, 2.5, 2], ['garage-house-s', 5.3, 2.55, 2], ['oak', 8.3, 3.2], ['pine', 7.6, 5.6], ['oak', 2.6, 7], ['birch', 4.6, 6.9], ['bush', 1.6, 4.4], ['bush', 3.4, 4.2],
  ['tiered-fountain', 4, -2.75], ['planter', 2.25, -1.25], ['planter', 5.75, -1.25], ['planter', 2.25, -4.25], ['planter', 5.75, -4.25],
  ['bench', 4, -1.25], ['bench', 2.25, -2.75, 1], ['bench', 5.75, -2.75, 3], ['long-bench', 4, -4.25],
  ['lamppost', -4.75, -0.25], ['lamppost', -7.75, -0.25], ['lamppost', 2.25, -0.25], ['lamppost', 5.75, -0.25], ['lamppost', -3.25, 1.25, 2], ['lamppost', -6.25, 1.25, 2], ['lamppost', 4.25, 1.25, 2],
  ['bus-stop', -6, -0.25], ['postbox', -2.75, -0.25], ['mailbox', -5.25, 1.25, 2], ['traffic-light', -0.25, -0.25], ['traffic-light', 1.25, 1.25, 2],
];
// Traffic keeps left: eastbound on the north lane.
const CARS = [['car-sedan', -3.9, 0.32, 1], ['car-taxi', 3.4, 0.32, 1], ['car-hatchback', -5.4, 0.68, 3], ['car-van', 6.6, 0.68, 3], ['car-hatchback', 0.68, -3.6, 0], ['car-sedan', 0.32, 3.3, 2]];

function plan() {
  const roads = new Set(ROADS.map(([x, z]) => `${x},${z}`));
  const isRoad = (x, z) => roads.has(`${Math.floor(x)},${Math.floor(z)}`);
  const paved = new Map();
  for (const [x0, z0, x1, z1] of PAVED) {
    for (let x = x0 + CELL / 2; x < x1; x += CELL) for (let z = z0 + CELL / 2; z < z1; z += CELL) if (!isRoad(x, z)) paved.set(`${x},${z}`, [x, z]);
  }
  const tiles = ROADS.map(([tx, tz]) => {
    const sides = [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]].filter(([, dx, dz]) => roads.has(`${tx + dx},${tz + dz}`)).map(([side]) => side).join('');
    const { piece, turns } = roadPiece(sides);
    let near = false;
    for (let i = -0.25; i <= 1.25; i += CELL) for (let j = -0.25; j <= 1.25; j += CELL) near ||= paved.has(`${tx + i},${tz + j}`);
    return { piece: ZEBRAS.includes(`${tx},${tz}`) ? 'road-crossing' : piece, turns, x: tx + 0.5, z: tz + 0.5, near };
  });
  const rect = { minX: -14, maxX: 14, minZ: -11, maxZ: 11 };
  const grass = [];
  for (let x = rect.minX + CELL / 2; x < rect.maxX; x += CELL) for (let z = rect.minZ + CELL / 2; z < rect.maxZ; z += CELL) if (!isRoad(x, z) && !paved.has(`${x},${z}`)) grass.push([x, z]);
  return { tiles, paved: [...paved.values()], ground: { cell: CELL, grass, water: [], rect } };
}

const matrixAt = (x, z, turns) => new THREE.Matrix4().makeRotationY((turns * Math.PI) / 2).setPosition(x, 0, z);

/** UVs that carry on across the whole town, one repeat a cell. */
function worldUv(geometry) {
  const position = geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) uv.set([position.getX(i) / CELL, position.getZ(i) / CELL], i * 2);
  return new THREE.BufferAttribute(uv, 2);
}

function surfaceMaterial(option) {
  const [dir, name] = option.current ? ['out/tex', 'paving'] : ['proto/pavement/tex', option.id];
  return new THREE.MeshStandardMaterial({
    name: `pavement-${option.id}`,
    map: loadTexture(`${ROOT}${dir}/${name}_albedo.webp`, { srgb: true }),
    normalMap: loadTexture(`${ROOT}${dir}/${name}_normal.webp`),
    normalScale: new THREE.Vector2(1, -1),
    color: option.tint,
    vertexColors: true,
    roughness: option.rough,
    metalness: 0,
    side: THREE.DoubleSide,
  });
}

function pavedGeometry(cells) {
  const quads = cells.map(([x, z]) => new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2).translate(x, GAME.groundY, z));
  const geometry = mergeGeometries(quads);
  quads.forEach((quad) => quad.dispose());
  geometry.setAttribute('uv', worldUv(geometry));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3).fill(1), 3));
  return geometry;
}

export function mountPavement(root, ctx) {
  const data = ctx.data;
  const renderer = getRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(GAME.fov, 1, 0.1, 3000);
  const rig = createRig(scene, { shadowSize: 4096, lighting: 'proposed' });
  rig.frame(new THREE.Vector3(0.5, 0, -0.5), 12.5);
  scene.fog = new THREE.Fog(GAME.day.horizon, 60, 420);
  const town = plan();
  const ground = buildGround(town.ground);
  ground.userData.setTextured(true);
  scene.add(ground);

  const state = { option: CHOSEN, edge: 'kerb', night: false, view: 'game' };
  const byId = Object.fromEntries(OPTIONS.map((option) => [option.id, option]));
  const surfaces = Object.fromEntries(OPTIONS.map((option) => [option.id, surfaceMaterial(option)]));
  const pavement = new THREE.Mesh(pavedGeometry(town.paved), surfaces[state.option]);
  pavement.receiveShadow = true;
  scene.add(pavement);
  const roads = {};
  const props = new THREE.Group();
  scene.add(props);
  let alive = true;

  // --- the scene

  async function loadProps() {
    const wanted = new Map();
    for (const [id, x, z, turns = 0] of [...PLACES, ...CARS]) {
      if (!wanted.has(id)) wanted.set(id, []);
      wanted.get(id).push(matrixAt(x, z, turns));
    }
    await Promise.all([...wanted].map(async ([id, matrices]) => {
      const template = await loadNew(data.byId.get(id));
      if (alive) props.add(instanced(template, matrices));
    }));
  }

  async function loadRoads() {
    // The shipped tiles name the same materials, so theirs are used for all but the footway.
    const shipped = {};
    for (const id of ['road-straight', 'road-crossing', 'road-cross']) for (const part of (await loadNew(data.byId.get(id))).parts) shipped[part.material.name] = part.material;
    for (const { id: edge } of EDGES) {
      const pieces = await roadPieces(edge);
      const buckets = new Map();
      const put = (name, geometry, matrix) => {
        if (!buckets.has(name)) buckets.set(name, []);
        buckets.get(name).push(geometry.clone().applyMatrix4(matrix));
      };
      for (const tile of town.tiles) {
        const matrix = matrixAt(tile.x, tile.z, tile.turns);
        const parts = [...pieces[tile.piece], ...(tile.piece === 'road-end' ? pieces['road-end-verge'] : [])];
        // Without the strip only a bend's outside corner is left to fill: with pavement beside pavement, with grass elsewhere.
        for (const [name, geometry] of parts) put(name === 'footway' && edge === 'kerb' && !tile.near ? 'verge' : name, geometry, matrix);
      }
      const group = new THREE.Group();
      for (const [name, geometries] of buckets) {
        const geometry = mergeGeometries(geometries);
        geometries.forEach((g) => g.dispose());
        const mesh = new THREE.Mesh(geometry, name === 'footway' ? surfaces[state.option] : name === 'verge' ? texturedGrass() : shipped[name]);
        if (!mesh.material) throw new Error(`No material for the road's ${name}`);
        mesh.receiveShadow = true;
        if (name === 'verge') groundUv(geometry);
        if (name === 'footway') {
          mesh.name = name;
          mesh.userData.uv = { own: geometry.getAttribute('uv'), world: worldUv(geometry) };
        }
        group.add(mesh);
      }
      group.visible = false;
      roads[edge] = group;
      scene.add(group);
    }
  }

  function applySurface(option, edge) {
    pavement.material = surfaces[option];
    for (const [id, group] of Object.entries(roads)) {
      group.visible = id === edge;
      const footway = group.getObjectByName('footway');
      if (!footway) continue;
      footway.material = surfaces[option];
      footway.geometry.setAttribute('uv', footway.userData.uv[byId[option].current ? 'own' : 'world']);
    }
  }
  function applyNight(on) {
    rig.setNight(on);
    const horizon = on ? GAME.night.horizon : GAME.day.horizon;
    scene.background = new THREE.Color(horizon);
    scene.fog.color.set(horizon);
    scene.fog.near = on ? 13 : 60;
    scene.fog.far = on ? 225 : 420;
  }

  // --- the live stage

  const stage = h('div.stage.stage-town');
  const note = h('p.stage-note', 'Loading the street');
  stage.append(note);
  const caption = h('p.facts');
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = MAX_POLAR;
  controls.minDistance = 0.8;
  controls.maxDistance = 60;
  controls.screenSpacePanning = false;
  const canvasLink = attachCanvas(stage, {
    onResize: (w, hgt) => {
      camera.aspect = w / hgt;
      camera.updateProjectionMatrix();
    },
  });

  function look(id, cam = camera) {
    const view = VIEWS[id];
    const target = new THREE.Vector3(...view.target);
    orbitPosition(target, view.yaw, view.polar, view.distance, cam.position);
    if (cam === camera) {
      state.view = id;
      controls.target.copy(target);
      controls.update();
    } else cam.lookAt(target);
  }

  const buttons = [];
  const tool = (label, isOn, onclick, title) => {
    const button = h('button.tool', { type: 'button', 'aria-pressed': 'false', title, onclick }, label);
    buttons.push([button, isOn]);
    return button;
  };
  function sync() {
    applySurface(state.option, state.edge);
    applyNight(state.night);
    for (const [button, isOn] of buttons) button.setAttribute('aria-pressed', String(isOn()));
    const option = byId[state.option];
    caption.replaceChildren(h('span', h('strong', option.name), option.id === CHOSEN ? ' (chosen)' : '', `: ${option.text}`));
    for (const card of root.querySelectorAll('.pave-card')) card.toggleAttribute('data-shown', card.dataset.option === state.option);
  }
  const set = (patch) => {
    Object.assign(state, patch);
    sync();
  };

  // --- cards

  const stillHosts = [];
  const stillsFor = (option, edge = 'kerb') =>
    h('div.pave-stills', STILLS.map((view) => {
      const button = h('button.material-pic', { type: 'button', 'aria-label': `${option.name}, ${VIEWS[view].name}: enlarge` });
      stillHosts.push({ button, option, edge, view });
      return button;
    }));

  function review(id, label) {
    const row = h('div.verdicts');
    const paint = () => {
      for (const button of row.children) button.setAttribute('aria-pressed', String(statusOf(id) === button.dataset.status));
    };
    row.append(...STATUSES.map((s) => h('button.verdict', {
      type: 'button',
      dataset: { status: s.id },
      onclick: async () => {
        try {
          await setStatus(id, statusOf(id) === s.id ? null : s.id);
        } catch (error) {
          toast(error.message);
        }
        paint();
      },
    }, icon(s.icon), s.verb)));
    paint();
    const area = h('textarea.note', { rows: 2, placeholder: 'A note: what to keep, what to change', 'aria-label': `Note on ${label}`, value: noteOf(id) });
    area.addEventListener('change', () => setNote(id, area.value).catch((error) => toast(error.message)));
    return h('div.review', row, area);
  }

  const card = (option, index) =>
    h('article.pave-card', { dataset: { option: option.id } },
      h('div.pave-text',
        h('h2', option.name, option.id === CHOSEN ? h('span.pave-tag', 'Chosen') : null),
        h('p', option.text),
        option.watch ? h('p.pave-watch', option.watch) : null,
        h('button.button', {
          type: 'button',
          onclick: () => {
            set({ option: option.id });
            root.querySelector('.toolbar').scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
        }, 'Show in the street ', h('kbd', String(index + 1))),
        option.current ? null : review(`pavement-${option.id}`, option.name),
      ),
      stillsFor(option, option.current ? 'strip' : 'kerb'),
    );

  root.append(
    h('section.view-head',
      h('h1', 'Pavement options'),
      h('p.lede', 'Five surfaces to replace the brick-like slabs, laid on the same street, and the road without the strip of slabs behind its kerb. Drag to orbit, scroll to zoom.'),
    ),
    h('div.toolbar', { role: 'toolbar', 'aria-label': 'Pavement' },
      h('div.segment', { role: 'group', 'aria-label': 'Surface' }, OPTIONS.map((option) => tool(option.name, () => state.option === option.id, () => set({ option: option.id })))),
      h('div.segment', { role: 'group', 'aria-label': 'Road edge' }, EDGES.map((edge) => tool(edge.name, () => state.edge === edge.id, () => set({ edge: edge.id }), 'The road’s edge'))),
      h('div.segment', { role: 'group', 'aria-label': 'Time of day' }, tool('Day', () => !state.night, () => set({ night: false })), tool('Night', () => state.night, () => set({ night: true }))),
    ),
    stage,
    h('div.toolbar', { role: 'group', 'aria-label': 'Camera' }, Object.entries(VIEWS).map(([id, view]) => h('button.tool', { type: 'button', onclick: () => look(id) }, view.name))),
    caption,
    h('p.fineprint', 'Keys: 1 to 6 change the surface, E the road edge, N day and night. Lighting, grass and models are the realistic look’s. Building plots and garden paths keep their own paving.'),
    h('section.pave-list', OPTIONS.map(card)),
    h('article.pave-card.pave-edge',
      h('div.pave-text',
        h('h2', 'Road edge'),
        h('p', 'The strip of slabs behind the kerb is gone. The kerb now ends at the tile’s edge, so grass or pavement starts right behind it. The drain grates along the kerb are gone too.'),
        h('p.pave-watch', 'The carriageway gains 0.3 m a side; cars keep their lanes. The outside of a bend is filled with whatever is beside it, grass here.'),
        review('pavement-road-edge', 'the road edge'),
      ),
      h('div.pave-stills.pave-pairs'),
    ),
  );
  const pairs = root.querySelector('.pave-pairs');
  for (const [view, edge, label] of [['bend', 'strip', 'Now'], ['bend', 'kerb', 'Kerb only'], ['close', 'strip', 'Now, beside pavement'], ['close', 'kerb', 'Kerb only, beside pavement']]) {
    const button = h('button.material-pic', { type: 'button', 'aria-label': `${label}: enlarge` });
    stillHosts.push({ button, option: edge === 'strip' ? byId.current : byId[CHOSEN], edge, view, label });
    pairs.append(button);
  }

  function takeStills() {
    const shot = new THREE.PerspectiveCamera(GAME.fov, STILL_SIZE[0] / STILL_SIZE[1], 0.1, 3000);
    applyNight(false);
    renderer.setPixelRatio(1);
    renderer.setSize(...STILL_SIZE, false);
    const rows = new Map();
    for (const { button, option, edge, view, label } of stillHosts) {
      applySurface(option.id, edge);
      look(view, shot);
      renderer.render(scene, shot);
      const canvas = h('canvas', { width: STILL_SIZE[0], height: STILL_SIZE[1] });
      canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
      const text = label || VIEWS[view].name;
      button.replaceChildren(canvas, h('span.material-pic-label', text));
      const row = button.parentNode;
      if (!rows.has(row)) rows.set(row, []);
      const images = rows.get(row);
      const at = images.push({ canvas, caption: label || `${option.name}: ${text}` }) - 1;
      button.onclick = () => openLightbox(images.map((image) => ({ src: image.canvas.toDataURL('image/png'), caption: image.caption })), at);
    }
    canvasLink.setMaxDpr(2);
  }

  let raf = 0;
  function tick() {
    raf = requestAnimationFrame(tick);
    controls.update();
    renderer.render(scene, camera);
  }

  (async () => {
    try {
      await Promise.all([loadProps(), loadRoads(), ...Object.values(surfaces).flatMap((m) => [m.map.userData.ready, m.normalMap.userData.ready]), texturedGrass().map.userData.ready]);
      if (!alive) return;
      takeStills();
      sync();
      note.textContent = '';
      stage.dataset.ready = 'true';
    } catch (error) {
      console.error(error);
      note.textContent = `The street could not be built: ${error.message}`;
    }
  })();
  look('game');
  sync();
  tick();
  window.__sheet.pavement = { set, look, state };

  return {
    title: 'Pavement options',
    onData() {},
    onKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || /^(INPUT|TEXTAREA)$/.test(event.target.tagName)) return;
      const option = OPTIONS[Number(event.key) - 1];
      if (option) set({ option: option.id });
      else if (event.key.toLowerCase() === 'e') set({ edge: state.edge === 'kerb' ? 'strip' : 'kerb' });
      else if (event.key.toLowerCase() === 'n') set({ night: !state.night });
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      controls.dispose();
      canvasLink.release();
      disposeInstanced(props);
      for (const group of Object.values(roads)) for (const mesh of group.children) mesh.geometry.dispose();
      pavement.geometry.dispose();
      for (const material of Object.values(surfaces)) material.dispose();
      disposeTree(ground);
      rig.dispose();
      window.__sheet.pavement = null;
    },
  };
}
