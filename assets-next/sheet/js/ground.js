// The neutral ground page: candidates for what covers the plot before anything is built, on the game's own plot.
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { h, icon } from './dom.js';
import { ROBOT, TOWN_CENTRE, createGroundScene } from './ground-scene.js';
import { OPTIONS } from './ground-options.js';
import { kitGround, optionGround } from './ground-surface.js';
import { createLawn } from './lawn.js';
import { THREE, GAME, MAX_POLAR, attachCanvas, createRig, getRenderer, orbitPosition } from './stage.js';

/** `yaw`, `polar` in degrees; `reach`: how far round `focus` shadows are drawn. */
const VIEWS = {
  plot: { label: 'Empty plot', target: [0.6, 0, 0.6], yaw: 45, polar: 52, distance: 43, fov: GAME.fov, focus: [0, 0], reach: 26, built: false, driven: false },
  town: { label: 'Corner of town', target: [TOWN_CENTRE[0] + 0.3, 0, TOWN_CENTRE[1] + 0.3], yaw: 40, polar: 52, distance: 15.5, fov: GAME.fov, focus: TOWN_CENTRE, reach: 9, built: true, driven: false },
  robot: { label: 'Robot’s eye', target: [ROBOT.x - 0.146, 0.17, ROBOT.z - 0.065], yaw: 66, polar: 77, distance: 0.86, fov: 48, focus: [ROBOT.x - 1.5, ROBOT.z], reach: 5, built: true, driven: true },
};
const swatch = (option) => h('span.ground-swatch', { style: `background:${option.colour}` });

export function mountGround(root, ctx, { option: firstOption, view: firstView } = {}) {
  const renderer = getRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(GAME.fov, 1, 0.1, 900);
  const rig = createRig(scene, { shadowSize: 4096, lighting: 'proposed' });
  scene.fog = new THREE.Fog(GAME.day.horizon, 55, 420);
  const plot = createGroundScene(scene, ctx.data);
  const lawn = createLawn(scene, GAME.groundY);
  lawn.reset(false);
  lawn.setKind('high');
  lawn.setGrown(plot.grown, plot.cell);
  lawn.calm(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const state = { option: OPTIONS.find((o) => o.id === firstOption) || OPTIONS[0], view: VIEWS[firstView] ? firstView : 'plot', night: false, grid: true };
  let alive = true;

  const stage = h('div.stage.stage-ground');
  const note = h('p.stage-note');
  stage.append(note);
  const line = h('p.ground-line', { 'aria-live': 'polite' });

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = MAX_POLAR;
  controls.minDistance = 0.4;
  controls.maxDistance = 90;
  controls.screenSpacePanning = false;
  const canvasLink = attachCanvas(stage, {
    onResize: (w, hgt) => {
      camera.aspect = w / hgt;
      camera.updateProjectionMatrix();
    },
  });

  // --- the materials: the current one first, then the rest in the background
  const materials = new Map([['now', kitGround({ texture: 'grass', repeat: 2, colour: OPTIONS[0].colour, grass: true })]]);
  const worker = new Worker(new URL('./ground-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    materials.set(data.id, optionGround(OPTIONS.find((o) => o.id === data.id), data));
    if (data.id === state.option.id) lay();
  };
  worker.onerror = (event) => {
    note.textContent = `The textures could not be painted: ${event.message || 'the worker did not start'}`;
  };
  for (const { id, paint } of [state.option, ...OPTIONS.filter((o) => o !== state.option)]) if (paint) worker.postMessage(id);

  let settled = false;
  function mark() {
    const laid = materials.has(state.option.id);
    note.textContent = laid ? (settled ? '' : 'Loading the models') : 'Painting the ground';
    if (laid && settled) stage.dataset.ready = `${state.option.id}/${state.view}/${state.night ? 'night' : 'day'}`;
    else delete stage.dataset.ready;
  }
  function lay() {
    const material = materials.get(state.option.id);
    if (material) plot.setGround(material, state.option.blades);
    mark();
  }

  /** The robot drives without the grid, as in the game. */
  const drawGrid = () => plot.setGrid(state.grid && !VIEWS[state.view].driven, state.night);

  function look() {
    const v = VIEWS[state.view];
    camera.fov = v.fov;
    controls.target.set(...v.target);
    orbitPosition(controls.target, v.yaw, v.polar, v.distance, camera.position);
    camera.updateProjectionMatrix();
    // The damping of the last drag would carry into the new view.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    rig.frame(new THREE.Vector3(v.focus[0], 0, v.focus[1]), v.reach);
    plot.show(v);
    drawGrid();
    lawn.setVisible(v.driven);
  }

  function light() {
    rig.setNight(state.night);
    const mood = state.night ? GAME.night : GAME.day;
    scene.background = new THREE.Color(mood.horizon);
    scene.fog.color.set(mood.horizon);
    scene.fog.near = state.night ? 13 : 55;
    scene.fog.far = state.night ? 225 : 420;
    stage.style.background = mood.horizon;
    drawGrid();
  }

  const buttons = [];
  const button = (attrs, isOn, ...children) => {
    const el = h('button', { type: 'button', ...attrs }, ...children);
    buttons.push([el, isOn]);
    return el;
  };
  const gridButton = button({ class: 'tool', onclick: () => setGrid(!state.grid) }, () => state.grid && !VIEWS[state.view].driven, 'Build grid');
  function sync() {
    gridButton.disabled = VIEWS[state.view].driven;
    for (const [el, isOn] of buttons) el.setAttribute('aria-pressed', String(isOn()));
    line.replaceChildren(h('strong', state.option.name), ` ${state.option.line}`);
    history.replaceState(null, '', `#/ground/${state.option.id}/${state.view}`);
    mark();
  }
  function setOption(option) {
    state.option = option;
    lay();
    sync();
  }
  function setView(name) {
    state.view = name;
    look();
    sync();
  }
  function setNight(on) {
    state.night = on;
    light();
    sync();
  }

  function setGrid(on) {
    state.grid = on;
    drawGrid();
    sync();
  }

  root.append(
    h(
      'section.view-head',
      h('h1', 'Neutral ground'),
      h('p.lede', 'What covers the plot before anything is built. Five candidates beside today’s field, on the game’s own plot, with the meadow outside its kerb.'),
    ),
    h(
      'div.ground-options',
      { role: 'group', 'aria-label': 'Ground' },
      OPTIONS.map((option, i) => button({ class: 'ground-option', onclick: () => setOption(option) }, () => state.option === option, swatch(option), h('span.ground-name', option.name), h('kbd', String(i + 1)))),
    ),
    line,
    h(
      'div.toolbar',
      { role: 'toolbar', 'aria-label': 'View' },
      h('div.segment', { role: 'group', 'aria-label': 'View' }, Object.entries(VIEWS).map(([name, { label }]) => button({ class: 'tool', onclick: () => setView(name) }, () => state.view === name, label))),
      h(
        'div.segment',
        { role: 'group', 'aria-label': 'Time of day' },
        button({ class: 'tool', onclick: () => setNight(false) }, () => !state.night, 'Day'),
        button({ class: 'tool', onclick: () => setNight(true) }, () => state.night, 'Night'),
      ),
      gridButton,
      h('button.tool', { type: 'button', onclick: look }, icon('reset'), 'Reset the camera'),
    ),
    stage,
    h(
      'p.fineprint',
      'Drag to orbit, scroll to zoom, right-drag to pan. Keys 1 to 6 change the ground, V the view, N day and night, G the grid; the address keeps the choice. The plot, kerb, meadow, camera and lighting are the game’s, without its sky and lamplight.',
    ),
  );

  let raf = 0, last = performance.now();
  const standing = { x: ROBOT.x, y: 0, z: ROBOT.z, heading: ROBOT.heading, phase: 'ground' };
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    controls.update();
    // The land outside lies lower than the plot: the camera stays above both.
    camera.position.y = Math.max(camera.position.y, 0.06);
    const near = THREE.MathUtils.clamp(camera.position.y / 30, 0.02, 2);
    if (Math.abs(near - camera.near) > camera.near * 0.05) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    if (VIEWS[state.view].driven) lawn.update(standing, camera, dt);
    renderer.render(scene, camera);
  }
  plot.ready
    .then(() => {
      if (!alive) return;
      settled = true;
      lay();
    })
    .catch((error) => {
      if (alive) note.textContent = `Could not load the models: ${error.message}`;
    });
  light();
  look();
  lay();
  sync();
  raf = requestAnimationFrame(tick);

  return {
    title: 'Neutral ground',
    onData() {},
    onKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.target.tagName === 'INPUT') return;
      const k = event.key.toLowerCase(), names = Object.keys(VIEWS);
      if (OPTIONS[Number(k) - 1]) setOption(OPTIONS[Number(k) - 1]);
      else if (k === 'v') setView(names[(names.indexOf(state.view) + 1) % names.length]);
      else if (k === 'n') setNight(!state.night);
      else if (k === 'g') setGrid(!state.grid);
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      worker.terminate();
      controls.dispose();
      canvasLink.release();
      lawn.dispose();
      plot.dispose();
      for (const material of materials.values()) material.dispose();
      rig.dispose();
    },
  };
}
