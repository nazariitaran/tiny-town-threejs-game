// The live viewer of one model: the real GLB with its own materials under the game's lighting (or the proposed
// one), optionally beside the model it replaces.
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createChaseCamera } from './chase-camera.js';
import { ROOT } from './data.js';
import { h } from './dom.js';
import { createLawn } from './lawn.js';
import { createMotion } from './motion.js';
import { savedTuning } from './tuning.js';
import { getPref, setPref } from './prefs.js';
import { THREE, GAME, PAGE_BG, MAX_POLAR, attachCanvas, createRig, fitDistance, getRenderer, groundUv, instantiate, loadCurrent, loadNew, loadRigged, orbitPosition, texturedGrass } from './stage.js';

const VIEW = { yaw: 38, polar: 60, fov: 30 };
/** The lens of the camera that chases a driven model. */
const CHASE_FOV = 48;
/** Behind the model's shoulder, to see where it is going. */
const DRIVE_VIEW = { yaw: 202, polar: 62 };
const INK = '#1c1c1f';
const ORIGIN = new THREE.Vector3();
/** How much wider than the model the view is while it drives. */
const DRIVE_ROOM = 1.5;
/** Boosters widen the lens by so many degrees and shake the camera by so many game units. */
const RUSH = 8, RATTLE = 0.001;
/** Game units around a driven model that get shadows, and how far it goes before the sun follows. */
const DRIVE_SHADOW = 2.4, DRIVE_STEP = 0.25;

/** The lot as an outline with its cells; without a lot, only the cells the model covers, faintly, for scale. */
function footprintLines(cellsX, cellsZ, isLot) {
  const hx = (cellsX * GAME.cell) / 2;
  const hz = (cellsZ * GAME.cell) / 2;
  const outline = [-hx, 0, -hz, hx, 0, -hz, hx, 0, -hz, hx, 0, hz, hx, 0, hz, -hx, 0, hz, -hx, 0, hz, -hx, 0, -hz];
  const grid = [];
  for (let i = 1; i < cellsX; i++) grid.push(-hx + i * GAME.cell, 0, -hz, -hx + i * GAME.cell, 0, hz);
  for (let i = 1; i < cellsZ; i++) grid.push(-hx, 0, -hz + i * GAME.cell, hx, 0, -hz + i * GAME.cell);
  const make = (points, opacity) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const material = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity, depthWrite: false });
    return new THREE.LineSegments(geometry, material);
  };
  const group = new THREE.Group();
  group.add(make(outline, isLot ? 0.5 : 0.2));
  if (grid.length) group.add(make(grid, 0.16));
  // A small tick on the front edge (+Z): which way the model faces.
  const t = Math.min(0.06, hx * 0.2);
  group.add(make([-t, 0, hz, 0, 0, hz + t * 1.2, 0, 0, hz + t * 1.2, t, 0, hz], isLot ? 0.5 : 0.2));
  return group;
}

function disposeLines(group) {
  group.traverse((object) => {
    if (!object.isLineSegments) return;
    object.geometry.dispose();
    object.material.dispose();
  });
}

/**
 * Mounts the viewer in `host`. Options are switched with set(name, value):
 * clip (a clip's name, 'drive' or 'rest'), playing, speed, sound, obstacles, camera ('chase' | 'free', while driving),
 * blades ('off' | 'medium' | 'high', on textured grass while driving),
 * compare, night, ground ('studio' | 'grass' | 'textured'), lighting ('game' | 'proposed'), wire, footprint, rotate.
 */
export function createViewer(host, model, { onState, onTime } = {}) {
  const renderer = getRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.05, 2000);
  const state = { compare: false, night: false, ground: getPref('viewerGround'), lighting: getPref('lighting'), wire: false, footprint: true, rotate: false, clip: 'rest', playing: true, speed: 1, sound: true, obstacles: true, camera: 'chase', blades: 'medium' };
  const onLawn = () => state.clip === 'drive' && state.ground === 'textured';
  let lawn = null;
  const chasing = () => state.clip === 'drive' && state.camera === 'chase';
  let motion = null;
  const rig = createRig(scene, { shadowSize: 2048, lighting: state.lighting });
  const planeY = model.ground ? GAME.groundY : -0.002;

  const labels = h('div.viewer-labels', { 'aria-hidden': 'true' });
  const message = h('p.viewer-message', { hidden: true });
  const fuelBar = h('i');
  const fuel = h('div.viewer-fuel', { hidden: true, role: 'meter', 'aria-label': 'Booster fuel', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('span', 'Boost'), h('b', fuelBar));
  host.append(labels, message, fuel);

  // Ground. Studio by day: a depth-only sheet hides what the town's ground would hide and a shadow
  // catcher draws the shadows, so the floor is the page itself. Otherwise a lit plane that fades into the sky.
  const plane = groundUv(new THREE.CircleGeometry(400, 48).rotateX(-Math.PI / 2));
  const occluder = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ colorWrite: false }));
  occluder.renderOrder = -1;
  const catcher = new THREE.Mesh(plane, new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }));
  catcher.receiveShadow = true;
  const flat = new THREE.MeshStandardMaterial({ color: GAME.grass, roughness: 1, metalness: 0 });
  const lit = new THREE.Mesh(plane, flat);
  lit.receiveShadow = true;
  for (const mesh of [occluder, catcher, lit]) mesh.position.y = planeY;
  catcher.position.y += 0.0004;
  scene.add(occluder, catcher, lit);
  scene.fog = new THREE.Fog(PAGE_BG, 50, 200);

  const wireMaterial = new THREE.MeshBasicMaterial({ color: INK, wireframe: true, transparent: true, opacity: 0.38, depthWrite: false });
  /** { group, bounds, cells, label, el, lines, kind } */
  const items = [];
  let fitRadius = 1;
  const target = new THREE.Vector3();
  /** The middle of what is on show, and how far the camera and the sun have followed a driven model. */
  const middle = new THREE.Vector3();
  const followed = new THREE.Vector3();
  const moved = new THREE.Vector3();
  const sunAt = new THREE.Vector3();
  let destroyed = false;
  let currentRequested = false;
  let driving = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** How far the boosters have pulled the camera in, 0 to 1. */
  let rush = 0;
  const rattle = new THREE.Vector3();

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = MAX_POLAR;
  controls.minPolarAngle = 0.02;
  controls.autoRotateSpeed = 1.4;
  controls.zoomSpeed = 0.8;

  const chase = createChaseCamera(camera, renderer.domElement);

  const canvasLink = attachCanvas(host, {
    onResize: (w, hgt) => {
      camera.aspect = w / hgt;
      camera.updateProjectionMatrix();
    },
  });

  function showMessage(text) {
    message.textContent = text || '';
    message.hidden = !text;
  }

  function addItem(template, kind, label, cells, rigged) {
    const group = rigged ? new THREE.Group().add(rigged.scene) : instantiate(template);
    const size = template.bounds.getSize(new THREE.Vector3());
    const wireGroup = new THREE.Group();
    if (!rigged) for (const part of template.parts) wireGroup.add(new THREE.Mesh(part.geometry, wireMaterial));
    wireGroup.visible = state.wire;
    group.add(wireGroup);
    const fx = cells ? cells[0] : Math.max(1, Math.ceil(size.x / GAME.cell - 0.02));
    const fz = cells ? cells[1] : Math.max(1, Math.ceil(size.z / GAME.cell - 0.02));
    const lines = footprintLines(fx, fz, !!cells);
    lines.position.y = planeY + 0.004;
    const el = h('span.viewer-label', { dataset: { kind } }, label);
    labels.append(el);
    const item = { group, wireGroup, lines, el, kind, template, size, cells: [fx, fz], hasLot: !!cells };
    scene.add(group, lines);
    items.push(item);
    return item;
  }

  function arrange({ reframe = true } = {}) {
    const shown = items.filter((item) => item.kind === 'new' || state.compare);
    const widths = shown.map((item) => Math.max(item.cells[0] * GAME.cell, item.size.x));
    // A cell between lots; small props stand closer so they can be compared at a glance.
    const GAP = Math.max(...widths) > GAME.cell ? GAME.cell : 0.12;
    const total = widths.reduce((sum, w) => sum + w, 0) + GAP * (shown.length - 1);
    let x = -total / 2;
    const box = new THREE.Box3();
    for (const item of items) {
      const visible = shown.includes(item);
      item.group.visible = visible;
      item.lines.visible = visible && state.footprint && state.clip !== 'drive';
      item.el.hidden = !visible || shown.length < 2;
      if (!visible) continue;
      const w = widths[shown.indexOf(item)];
      item.group.position.x = x + w / 2;
      item.lines.position.x = x + w / 2;
      x += w + GAP;
      const b = item.template.bounds.clone().translate(item.group.position);
      b.min.y = Math.max(b.min.y, planeY);
      if (motion && item.kind === 'new') b.max.y += motion.apex(state.clip);
      box.union(b);
      // A jointed model is watched closely, so a missing lot does not widen the view.
      if (motion && !item.hasLot) continue;
      const hx = (item.cells[0] * GAME.cell) / 2;
      const hz = (item.cells[1] * GAME.cell) / 2;
      box.expandByPoint(new THREE.Vector3(item.group.position.x - hx, planeY, -hz));
      box.expandByPoint(new THREE.Vector3(item.group.position.x + hx, planeY, hz));
    }
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    fitRadius = sphere.radius * (state.clip === 'drive' ? DRIVE_ROOM : 1);
    middle.copy(sphere.center);
    rig.frame(middle, state.clip === 'drive' ? DRIVE_SHADOW : sphere.radius * 1.5 + 0.5);
    sunAt.copy(ORIGIN);
    if (reframe) frame(sphere.center, false);
  }

  /** Keep the viewing angle, move to see everything; `home` returns to the sheet's hero angle. */
  function frame(centre, home) {
    camera.fov = VIEW.fov;
    rush = 0;
    const distance = fitDistance(camera, fitRadius, 0.98);
    followed.copy(motion ? motion.offset() : ORIGIN);
    centre = centre.clone().add(followed);
    if (home || !items.length) {
      target.copy(centre);
      const view = state.clip === 'drive' ? DRIVE_VIEW : VIEW;
      orbitPosition(target, view.yaw, view.polar, distance, camera.position);
    } else {
      const direction = camera.position.clone().sub(controls.target);
      if (direction.lengthSq() < 1e-6) direction.set(0.5, 0.5, 0.7);
      target.copy(centre);
      camera.position.copy(target).addScaledVector(direction.normalize(), distance);
    }
    controls.target.copy(target);
    controls.minDistance = fitRadius * 0.45;
    controls.maxDistance = fitRadius * 9;
    camera.near = Math.max(0.02, distance / 200);
    camera.far = distance * 40 + 500;
    camera.updateProjectionMatrix();
    scene.fog.near = distance * 2.2;
    scene.fog.far = distance * 9;
    controls.update();
    controls.enabled = !chasing();
    if (chasing()) chase.start(motion.driven()?.heading);
    else chase.stop();
    setLens();
  }

  function setLens() {
    camera.fov = (chasing() ? CHASE_FOV : VIEW.fov) + RUSH * rush;
    camera.updateProjectionMatrix();
  }

  function applyLook() {
    const studio = state.ground === 'studio';
    const studioDay = studio && !state.night;
    const background = state.night ? (studio ? '#23262f' : GAME.night.horizon) : studio ? PAGE_BG : GAME.day.horizon;
    scene.background = new THREE.Color(background);
    scene.fog.color.set(background);
    occluder.visible = studioDay;
    catcher.visible = studioDay;
    lit.visible = !studioDay;
    if (onLawn()) {
      lawn ||= createLawn(scene, planeY);
      lawn.setKind(state.blades);
      lawn.calm(calm.matches);
    }
    lawn?.setVisible(onLawn());
    motion?.setGrid(!onLawn());
    lit.material = onLawn() ? lawn.ground : state.ground === 'textured' ? texturedGrass() : flat;
    flat.color.set(studio ? '#d9d9dc' : GAME.grass);
    rig.setLighting(state.lighting);
    rig.setNight(state.night);
    host.dataset.look = studioDay ? 'studio' : state.night ? 'night' : 'grass';
    for (const item of items) {
      item.wireGroup.visible = state.wire;
      // Push the surfaces back so the wire lines do not flicker against them.
      for (const part of item.template.parts) {
        part.material.polygonOffset = state.wire;
        part.material.polygonOffsetFactor = 1;
        part.material.polygonOffsetUnits = 1;
      }
    }
    motion?.setWire(state.wire, wireMaterial);
    motion?.setSound(state.sound);
    controls.autoRotate = state.rotate;
    onState?.({ ...state });
  }

  async function loadCompare() {
    if (currentRequested) return;
    currentRequested = true;
    const specs = model.currentLive.slice(0, 4);
    const results = await Promise.allSettled(specs.map((spec) => loadCurrent(spec)));
    if (destroyed) return;
    const failed = [];
    results.forEach((result, i) => {
      if (result.status === 'fulfilled') addItem(result.value, 'current', `Current · ${specs[i].id}`, model.footprint);
      else failed.push(specs[i].id);
    });
    if (failed.length) showMessage(`Could not load the current model: ${failed.join(', ')}.`);
    applyLook();
    arrange();
  }

  const projected = new THREE.Vector3();
  function placeLabels() {
    const w = host.clientWidth;
    const hgt = host.clientHeight;
    for (const item of items) {
      if (item.el.hidden) continue;
      projected.set(item.group.position.x, planeY, (item.cells[1] * GAME.cell) / 2 + 0.12).project(camera);
      const off = projected.z > 1 || Math.abs(projected.x) > 1.05 || Math.abs(projected.y) > 1.05;
      item.el.style.opacity = off ? '0' : '1';
      item.el.style.transform = `translate(-50%, 0) translate(${((projected.x + 1) / 2) * w}px, ${((1 - projected.y) / 2) * hgt + 8}px)`;
    }
  }

  /** Keeps a driven model in the middle of the picture and of the sun's shadow. */
  function follow() {
    moved.copy(motion.offset()).sub(followed);
    if (!moved.lengthSq()) return;
    followed.add(moved);
    camera.position.add(moved);
    controls.target.add(moved);
    if (sunAt.distanceTo(followed) < DRIVE_STEP) return;
    sunAt.copy(followed);
    rig.frame(moved.copy(middle).add(followed), DRIVE_SHADOW);
  }

  /** The boosters as the camera and the gauge show them. */
  function showBoost(dt, now) {
    const driven = state.clip === 'drive' ? motion?.driven() : null;
    const has = driven?.fuel !== undefined;
    fuel.hidden = !has;
    const burn = has && !calm.matches ? driven.burn : 0;
    const before = rush;
    rush += (burn - rush) * (1 - Math.exp(-dt / (burn > rush ? 0.16 : 0.45)));
    if (rush < 1e-3) rush = 0;
    if (rush !== before) setLens();
    const t = now / 1000;
    rattle.set(Math.sin(t * 83), Math.sin(t * 71 + 1), Math.sin(t * 97 + 2)).multiplyScalar(RATTLE * (chasing() ? 0.5 : 1) * burn * (state.playing ? 1 : 0));
    if (!has) return;
    fuelBar.style.transform = `scaleX(${driven.fuel.toFixed(3)})`;
    fuel.dataset.state = driven.dry ? 'dry' : driven.burn > 0 ? 'burning' : 'ready';
    fuel.setAttribute('aria-valuenow', Math.round(driven.fuel * 100));
  }

  let raf = 0;
  let last = 0;
  function tick(now = 0) {
    raf = requestAnimationFrame(tick);
    // A tab coming back from the background must not leap through the clip.
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (motion) {
      motion.update(state.playing ? dt * state.speed : 0, dt);
      if (state.clip === 'drive') follow();
      onTime?.(motion.time(), motion.duration());
    }
    if (chasing()) chase.update(motion.driven(), motion.offset().y, dt);
    else controls.update();
    if (onLawn()) lawn?.update(motion.driven(), camera, state.playing ? dt * state.speed : 0);
    showBoost(dt, now);
    placeLabels();
    camera.position.add(rattle);
    renderer.render(scene, camera);
    camera.position.sub(rattle);
  }

  applyLook();
  frame(new THREE.Vector3(0, 0.5, 0), true);
  tick();

  Promise.all([loadNew(model), model.clips.length ? loadRigged(model) : null, model.drive ? import(`${ROOT}${model.drive}`) : null]).then(
    ([template, rigged, driver]) => {
      if (destroyed) return;
      const item = addItem(template, 'new', 'Rebuilt', model.footprint, rigged);
      if (rigged) {
        motion = createMotion(item.group, rigged, model.clips, planeY, { driver: driver && ((world) => driver.createDriver({ ...model, ...world, tuning: savedTuning() })), host, soundsUrl: `${ROOT}out/audio/${model.id}/` });
        state.clip = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'rest' : model.clips[0].name;
        motion.play(state.clip);
      }
      applyLook();
      arrange({ reframe: false });
      const sphere = new THREE.Box3().copy(template.bounds).getBoundingSphere(new THREE.Sphere());
      sphere.center.y = Math.max(sphere.center.y, planeY);
      frame(sphere.center, true);
      host.dataset.ready = 'true';
    },
    (error) => {
      if (destroyed) return;
      showMessage(`The model could not be loaded (${model.glb || 'no GLB in the manifest'}). ${error?.message || ''}`);
      host.dataset.ready = 'error';
    },
  );

  const viewer = {
    state,
    set(name, value) {
      if (!(name in state) || state[name] === value) return;
      state[name] = value;
      if (name === 'lighting') setPref('lighting', value);
      if (name === 'ground') setPref('viewerGround', value);
      applyLook();
      if (name === 'compare') {
        if (value && !currentRequested) loadCompare();
        else arrange();
      }
      if (name === 'footprint') arrange({ reframe: false });
      if (name === 'obstacles') {
        motion?.restart(value);
        chase.setObstacles(value);
        lawn?.reset(value);
        viewer.reset();
      }
      if (name === 'camera' && state.clip === 'drive') frame(middle, true);
      if (name === 'clip') {
        motion?.play(value);
        lawn?.reset(state.obstacles);
        applyLook();
        const turnsRound = driving !== (value === 'drive');
        driving = value === 'drive';
        if (driving) viewer.set('playing', true);
        arrange();
        if (turnsRound) frame(middle, true);
      }
    },
    /** Holds a jointed model at `seconds` into its clip. */
    seek(seconds) {
      motion?.seek(seconds);
      viewer.set('playing', false);
    },
    tune: (changes) => motion?.tune(changes),
    reset() {
      motion?.restart();
      lawn?.reset(state.obstacles);
      const box = new THREE.Box3();
      for (const item of items) {
        if (item.group.visible) box.union(item.template.bounds.clone().translate(item.group.position));
      }
      if (box.isEmpty()) return;
      box.min.y = Math.max(box.min.y, planeY);
      if (motion) box.max.y += motion.apex(state.clip);
      frame(box.getBoundingSphere(new THREE.Sphere()).center, true);
    },
    /** For checks: where a driven model is and what it is doing. */
    driven: () => motion?.driven(),
    heard: () => motion?.heard(),
    /** For checks: milliseconds to draw one frame, waiting for the graphics card, and what it drew. */
    cost(frames = 60) {
      const gl = renderer.getContext(), pixel = new Uint8Array(4);
      const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      renderer.render(scene, camera);
      wait();
      const start = performance.now();
      for (let i = 0; i < frames; i++) renderer.render(scene, camera);
      wait();
      return { ms: (performance.now() - start) / frames, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
    /** For checks: look from `yaw` / `polar` degrees at `zoom` times the usual size, `rise` above the usual target. */
    look(yaw, polar, zoom = 1, rise = 0) {
      viewer.set('camera', 'free');
      viewer.reset();
      controls.minDistance = 0;
      controls.target.y += rise;
      orbitPosition(controls.target, yaw, polar, camera.position.distanceTo(controls.target) / zoom, camera.position);
      controls.update();
    },
    /** For checks: what is on show and how big it is, in game units. */
    measure() {
      return items
        .filter((item) => item.group.visible)
        .map((item) => ({
          kind: item.kind,
          id: item.template.id,
          x: +item.group.position.x.toFixed(3),
          size: item.size.toArray().map((v) => +v.toFixed(3)),
          min: item.template.bounds.min.toArray().map((v) => +v.toFixed(3)),
          max: item.template.bounds.max.toArray().map((v) => +v.toFixed(3)),
          triangles: item.template.triangles,
        }));
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      controls.dispose();
      chase.dispose();
      lawn?.dispose();
      motion?.dispose();
      canvasLink.release();
      for (const item of items) {
        disposeLines(item.lines);
        for (const part of item.template.parts) part.material.polygonOffset = false;
      }
      plane.dispose();
      occluder.material.dispose();
      catcher.material.dispose();
      flat.dispose();
      wireMaterial.dispose();
      rig.dispose();
      labels.remove();
      message.remove();
    },
  };
  return viewer;
}
