// The rebuilt models laid out as a small town, with a switch to the same town built from the current models.
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { h, icon, fmtBytes, fmtInt } from './dom.js';
import { buildLayout } from './layout.js';
import { LIGHTING_LABELS, LIGHTING_NOTE } from './lighting.js';
import { getPref, setPref } from './prefs.js';
import { THREE, GAME, MAX_POLAR, attachCanvas, createRig, disposeInstanced, fitDistance, getRenderer, groundUv, instanced, loadCurrent, loadNew, orbitPosition, resourceStats, texturedGrass } from './stage.js';

const WATER_LIFT = 0.009;
/** Grass for what a rebuilt piece leaves open of its block. */
const ROAD_FILL = { 'road-corner': 'road-corner-grass', 'road-end': 'road-end-verge' };

function flatQuads(points, size, y) {
  const half = size / 2;
  const positions = new Float32Array(points.length * 12);
  const normals = new Float32Array(points.length * 12);
  const index = [];
  points.forEach(([x, z], i) => {
    positions.set([x - half, y, z - half, x - half, y, z + half, x + half, y, z + half, x + half, y, z - half], i * 12);
    for (let k = 0; k < 4; k++) normals[i * 12 + k * 3 + 1] = 1;
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

/**
 * The town's ground: grass cells (none under roads, water and slabs), then grass out to the horizon.
 * setTextured switches the grass between the game's flat green and the kit's grass texture.
 */
function buildGround(layout) {
  const group = new THREE.Group();
  const grass = new THREE.MeshStandardMaterial({ color: GAME.grass, roughness: 1, metalness: 0 });
  const lawns = [];
  const cells = new THREE.Mesh(groundUv(flatQuads(layout.grass, layout.cell, GAME.groundY)), grass);
  cells.receiveShadow = true;
  group.add(cells);
  lawns.push(cells);
  const { minX, maxX, minZ, maxZ } = layout.rect;
  const far = 600;
  const [x0, x1, z0, z1] = [minX, maxX, minZ, maxZ];
  for (const [ax, az, bx, bz] of [
    [-far, -far, far, z0],
    [-far, z1, far, far],
    [-far, z0, x0, z1],
    [x1, z0, far, z1],
  ]) {
    const geometry = new THREE.PlaneGeometry(bx - ax, bz - az).rotateX(-Math.PI / 2).translate((ax + bx) / 2, GAME.groundY, (az + bz) / 2);
    const plane = new THREE.Mesh(groundUv(geometry), grass);
    plane.receiveShadow = true;
    group.add(plane);
    lawns.push(plane);
  }
  // Whatever shows through a gap in a ground piece is a darker bank, never sky.
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 2, z1 - z0 + 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5d8a58', roughness: 1 }));
  soil.position.set((x0 + x1) / 2, -0.002, (z0 + z1) / 2);
  group.add(soil);
  if (layout.water.length) {
    const water = new THREE.Mesh(flatQuads(layout.water, layout.cell, GAME.waterY), new THREE.MeshStandardMaterial({ color: GAME.water, roughness: 0.3, metalness: 0 }));
    water.receiveShadow = true;
    group.add(water);
  }
  group.userData.setTextured = (on) => {
    for (const mesh of lawns) mesh.material = on ? texturedGrass() : grass;
  };
  group.userData.flatGrass = grass;
  return group;
}

function disposeTree(group) {
  const shared = texturedGrass();
  group.traverse((object) => {
    if (!object.isMesh || object.isInstancedMesh) return;
    object.geometry.dispose();
    if (object.material !== shared) object.material.dispose?.();
  });
  group.userData.flatGrass?.dispose();
}

export function mountTown(root, ctx) {
  const data = ctx.data;
  const layout = buildLayout(data.models);
  const renderer = getRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(GAME.fov, 1, 0.1, 3000);
  const state = { set: 'new', night: false, ground: getPref('townGround'), lighting: getPref('lighting') };
  const rig = createRig(scene, { shadowSize: 4096, lighting: state.lighting });
  const centre = new THREE.Vector3(layout.centre.x, 0, layout.centre.z);
  rig.frame(centre, layout.radius + 3);
  scene.fog = new THREE.Fog(GAME.day.horizon, 60, 420);
  const ground = buildGround(layout);
  scene.add(ground);

  const sets = { new: null, current: null };
  let alive = true;

  const stage = h('div.stage.stage-town');
  const note = h('p.stage-note');
  stage.append(note);
  const facts = h('p.facts');

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = MAX_POLAR;
  controls.minDistance = 1.2;
  controls.maxDistance = layout.radius * 8;
  controls.screenSpacePanning = false;
  const canvasLink = attachCanvas(stage, {
    onResize: (w, hgt) => {
      camera.aspect = w / hgt;
      camera.updateProjectionMatrix();
    },
  });

  function gameCamera() {
    controls.target.copy(centre);
    orbitPosition(centre, GAME.yawDeg, GAME.polarDeg, fitDistance(camera, layout.radius, 0.56), camera.position);
    controls.update();
  }
  function closeUp() {
    controls.target.set(layout.street.x, 0.3, layout.street.z);
    orbitPosition(controls.target, GAME.yawDeg, 62, 8.5, camera.position);
    controls.update();
  }

  /** Every instance of the layout for one set, grouped by template. */
  async function build(kind) {
    const isNew = kind === 'new';
    const group = new THREE.Group();
    group.name = `town:${kind}`;
    const wanted = new Map();
    const stats = { instances: 0, models: 0, triangles: 0, parts: 0, templates: [], missing: new Set(), failed: new Set(), placeholderRoads: 0 };
    const specFor = (model) => (isNew ? model : model.currentLive[0]);
    const byId = (id) => (isNew ? data.byId.get(id) : data.currentModels[id]);
    const add = (spec, matrix) => {
      const id = `${kind}:${spec.id}`;
      if (!wanted.has(id)) wanted.set(id, { spec, matrices: [] });
      wanted.get(id).matrices.push(matrix);
    };
    const matrixAt = (x, y, z, yaw) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);

    for (const p of layout.placements) {
      const spec = specFor(p.model);
      if (!spec) {
        stats.missing.add(p.model.id);
        continue;
      }
      add(spec, matrixAt(p.x, p.floats ? WATER_LIFT : 0, p.z, p.yaw));
    }
    const placeholder = [];
    for (const tile of layout.roadTiles) {
      // Old and new stay comparable: a road piece is drawn only once it has been rebuilt.
      const spec = data.byId.has(tile.piece) ? byId(tile.piece) : null;
      if (spec) add(spec, matrixAt(tile.x, 0, tile.z, (tile.turns * Math.PI) / 2));
      else placeholder.push([tile.x, tile.z]);
      const fill = isNew && data.byId.get(ROAD_FILL[tile.piece]);
      if (spec && fill) add(fill, matrixAt(tile.x, 0, tile.z, (tile.turns * Math.PI) / 2));
    }
    for (const s of layout.shore) {
      const published = layout.shoreModels[s.piece].filter((id) => data.byId.has(id));
      if (!published.length) continue;
      const spec = byId(published[s.variant % published.length]);
      if (spec) add(spec, matrixAt(s.x, 0, s.z, (s.turns * Math.PI) / 2));
    }
    for (const p of layout.pavement) {
      const spec = byId('pavement-tile');
      if (spec) add(spec, matrixAt(p.x, 0, p.z, 0));
    }

    if (placeholder.length) {
      stats.placeholderRoads = placeholder.length;
      const roads = new THREE.Mesh(flatQuads(placeholder, 1, 0), new THREE.MeshStandardMaterial({ color: '#9a9ca3', roughness: 1 }));
      roads.receiveShadow = true;
      roads.userData.own = true;
      group.add(roads);
    }

    const entries = [...wanted.values()];
    let done = 0;
    await Promise.all(
      entries.map(async (entry) => {
        try {
          const template = await (isNew ? loadNew(entry.spec) : loadCurrent(entry.spec));
          if (!alive) return;
          group.add(instanced(template, entry.matrices));
          stats.instances += entry.matrices.length;
          stats.models += 1;
          stats.triangles += template.triangles * entry.matrices.length;
          stats.parts += template.parts.length;
          stats.templates.push(template);
        } catch {
          stats.failed.add(entry.spec.id);
        }
        done += 1;
        if (alive && state.set === kind) note.textContent = done < entries.length ? `Loading ${done} of ${entries.length} models` : '';
      }),
    );
    return { group, stats };
  }

  async function show(kind) {
    state.set = kind;
    syncTools();
    delete stage.dataset.ready;
    if (!sets[kind]) {
      note.textContent = 'Loading the models';
      sets[kind] = build(kind).then((built) => {
        if (alive) scene.add(built.group);
        return built;
      });
    }
    const built = await sets[kind];
    if (!alive || state.set !== kind) return;
    for (const [name, promise] of Object.entries(sets)) {
      if (promise) promise.then((other) => (other.group.visible = name === state.set));
    }
    note.textContent = '';
    renderFacts(built.stats);
    stage.dataset.ready = kind;
  }

  function renderFacts(stats) {
    const parts = [
      h('span', h('strong', fmtInt(stats.models)), ` ${state.set === 'new' ? 'rebuilt' : 'current'} models`),
      h('span', h('strong', fmtInt(stats.instances)), ' placed'),
      h('span', h('strong', fmtInt(stats.triangles)), ' triangles in the town'),
    ];
    const res = resourceStats(stats.templates);
    parts.push(
      h('span', h('strong', fmtInt(stats.parts)), ' instanced meshes (draw calls per pass)'),
      h('span', h('strong', fmtInt(res.materials)), ` materials, `, h('strong', fmtInt(res.textures)), ` textures, about ${fmtBytes(res.textureBytes)} on the GPU`),
    );
    if (stats.placeholderRoads) parts.push(h('span', 'Roads are grey placeholders until the road tiles are rebuilt'));
    if (stats.missing.size) parts.push(h('span', `${stats.missing.size} with no current model, so absent here: ${[...stats.missing].join(', ')}`));
    if (stats.failed.size) parts.push(h('span.warn', `Could not load: ${[...stats.failed].join(', ')}`));
    if (layout.notPlaced.length && state.set === 'new') parts.push(h('span', `Not in the town: ${layout.notPlaced.join(', ')}`));
    facts.replaceChildren(...parts);
  }

  function applyNight() {
    rig.setLighting(state.lighting);
    rig.setNight(state.night);
    ground.userData.setTextured(state.ground === 'textured');
    const horizon = state.night ? GAME.night.horizon : GAME.day.horizon;
    scene.background = new THREE.Color(horizon);
    scene.fog.color.set(horizon);
    scene.fog.near = state.night ? 13 : 60;
    scene.fog.far = state.night ? 225 : 420;
    stage.style.background = horizon;
    syncTools();
  }

  function setGround(value) {
    state.ground = value;
    setPref('townGround', value);
    applyNight();
  }
  function setLighting(value) {
    state.lighting = value;
    setPref('lighting', value);
    applyNight();
  }

  const buttons = [];
  const tool = (label, isOn, onclick) => {
    const button = h('button.tool', { type: 'button', 'aria-pressed': 'false', onclick }, label);
    buttons.push([button, isOn]);
    return button;
  };
  function syncTools() {
    for (const [button, isOn] of buttons) button.setAttribute('aria-pressed', String(isOn()));
  }

  root.append(
    h(
      'section.view-head',
      h('h1', 'Town preview'),
      h(
        'p.lede',
        'Whatever is published, laid out by footprint as a small town: lots along the streets, back gardens, a park with a pond corner, cars on the left. Flip between the rebuilt models and the same town built from the models the game ships today.',
      ),
    ),
    h(
      'div.toolbar',
      { role: 'toolbar', 'aria-label': 'Town' },
      h('div.segment', { role: 'group', 'aria-label': 'Model set' }, tool('Rebuilt models', () => state.set === 'new', () => show('new')), tool('Current models', () => state.set === 'current', () => show('current'))),
      h(
        'div.segment',
        { role: 'group', 'aria-label': 'Time of day' },
        tool('Day', () => !state.night, () => {
          state.night = false;
          applyNight();
        }),
        tool('Night', () => state.night, () => {
          state.night = true;
          applyNight();
        }),
      ),
      h(
        'div.segment',
        { role: 'group', 'aria-label': 'Ground' },
        tool('Game green', () => state.ground === 'flat', () => setGround('flat')),
        tool('Textured grass (proposed)', () => state.ground === 'textured', () => setGround('textured')),
      ),
      h(
        'div.segment',
        { role: 'group', 'aria-label': 'Lighting' },
        tool(LIGHTING_LABELS.game, () => state.lighting === 'game', () => setLighting('game')),
        tool(LIGHTING_LABELS.proposed, () => state.lighting === 'proposed', () => setLighting('proposed')),
      ),
      h('button.tool', { type: 'button', onclick: gameCamera }, icon('reset'), 'Game camera'),
      h('button.tool', { type: 'button', onclick: closeUp }, 'Street level'),
    ),
    stage,
    facts,
    h(
      'p.fineprint',
      'The camera opens on the game’s default view (35° lens, 45° yaw, 52° from vertical); F flips old and new, N day and night, G the ground, L the lighting. With “Game green” and “Game lighting” the lighting, tone mapping and ground colour are the game’s; its sky, clouds, weather and the night glow it adds to the current models are not reproduced here, so the current town is darker at night than in the game.',
    ),
    h('p.fineprint', `${LIGHTING_NOTE} The textured grass is the kit’s grass set tiled every 2 units (16 m); the game does not have it yet.`),
  );

  let raf = 0;
  function tick() {
    raf = requestAnimationFrame(tick);
    controls.update();
    renderer.render(scene, camera);
  }
  applyNight();
  gameCamera();
  tick();
  show('new');

  window.__sheet.town = {
    layout,
    closeUp,
    gameCamera,
    summary: () => ({ placements: layout.placements.length, roadTiles: layout.roadTiles.length, notPlaced: layout.notPlaced, set: state.set, ground: state.ground, lighting: state.lighting, draws: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  };

  return {
    title: 'Town preview',
    onKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.target.tagName === 'INPUT') return;
      const k = event.key.toLowerCase();
      if (k === 'f') show(state.set === 'new' ? 'current' : 'new');
      else if (k === 'n') {
        state.night = !state.night;
        applyNight();
      } else if (k === 'g') setGround(state.ground === 'flat' ? 'textured' : 'flat');
      else if (k === 'l') setLighting(state.lighting === 'game' ? 'proposed' : 'game');
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      controls.dispose();
      canvasLink.release();
      for (const promise of Object.values(sets)) {
        promise?.then((built) => {
          disposeInstanced(built.group);
          for (const child of built.group.children) if (child.userData.own) disposeTree(child);
        });
      }
      disposeTree(ground);
      rig.dispose();
      window.__sheet.town = null;
    },
  };
}
