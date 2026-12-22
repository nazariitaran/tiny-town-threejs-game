// Stress scene: every model of a set drawn many times, one instanced mesh per model and material, with measured frame times.
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { h, fmtBytes, fmtInt } from './dom.js';
import { THREE, GAME, MAX_POLAR, attachCanvas, createRig, disposeInstanced, fitDistance, getRenderer, instanced, loadCurrent, loadNew, orbitPosition, resourceStats } from './stage.js';

const BUDGET_60 = 1000 / 60;
const BUDGET_30 = 1000 / 30;
const WARM_UP_FRAMES = 24;
const SPIN_DEG_PER_S = 6;

function percentile(sorted, p) {
  if (!sorted.length) return NaN;
  const at = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[at];
}

const ms = (v) => (Number.isFinite(v) ? `${v.toFixed(v < 10 ? 2 : 1)} ms` : '–');

export function mountProbe(root, ctx) {
  const data = ctx.data;
  const renderer = getRenderer();
  const gl = renderer.getContext();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(GAME.day.horizon);
  scene.fog = new THREE.Fog(GAME.day.horizon, 200, 1600);
  const camera = new THREE.PerspectiveCamera(GAME.fov, 16 / 9, 0.1, 4000);
  const rig = createRig(scene, { shadowSize: 2048 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: GAME.grass, roughness: 1 }));
  ground.position.y = GAME.groundY;
  ground.receiveShadow = true;
  scene.add(ground);

  const settings = { copies: 50, set: 'new', shadows: true, dpr: 2, seconds: 4 };
  let field = null;
  let fieldKey = '';
  let fieldInfo = { instances: 0, models: 0, meshes: 0, materials: 0, textures: 0, textureBytes: 0, skipped: [], failed: [] };
  let alive = true;
  let busy = false;
  let yaw = GAME.yawDeg;
  let radius = 10;
  const centre = new THREE.Vector3();
  const results = [];

  const stage = h('div.stage.stage-probe');
  const note = h('p.stage-note');
  stage.append(note);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = MAX_POLAR;
  const canvasLink = attachCanvas(stage, {
    maxDpr: settings.dpr,
    onResize: (w, hgt) => {
      camera.aspect = w / hgt;
      camera.updateProjectionMatrix();
    },
  });

  /** The set's templates, one entry per object the game would draw. */
  async function templatesFor(set) {
    const skipped = [];
    const failed = [];
    const jobs = [];
    for (const model of data.models) {
      if (set === 'new') jobs.push(loadNew(model).catch(() => void failed.push(model.id)));
      else if (model.currentLive[0]) jobs.push(loadCurrent(model.currentLive[0]).catch(() => void failed.push(model.currentLive[0].id)));
      else skipped.push(model.id);
    }
    const loaded = (await Promise.all(jobs)).filter(Boolean);
    return { templates: loaded, skipped, failed };
  }

  /** Rows of models, each copy a fresh pass through the set, packed into a roughly square field. */
  let building = Promise.resolve();
  function buildField(set, copies) {
    building = building.catch(() => {}).then(() => buildFieldNow(set, copies));
    return building;
  }
  async function buildFieldNow(set, copies) {
    const key = `${set}:${copies}`;
    if (key === fieldKey && field) return;
    note.textContent = 'Loading the models';
    const { templates, skipped, failed } = await templatesFor(set);
    if (!alive) return;
    if (field) {
      scene.remove(field);
      disposeInstanced(field);
    }
    field = new THREE.Group();
    const size = new THREE.Vector3();
    const dims = templates.map((t) => {
      t.bounds.getSize(size);
      return [Math.max(0.5, size.x) + 0.3, Math.max(0.5, size.z) + 0.3];
    });
    const area = dims.reduce((sum, [w, d]) => sum + w * d, 0) * copies;
    const rowWidth = Math.max(4, Math.sqrt(area) * 1.15);
    const matrices = templates.map(() => []);
    let x = 0;
    let z = 0;
    let shelf = 0;
    let maxX = 0;
    for (let c = 0; c < copies; c++) {
      for (let i = 0; i < templates.length; i++) {
        const at = (i + c * 7) % templates.length;
        const [w, d] = dims[at];
        if (x + w > rowWidth && x > 0) {
          x = 0;
          z += shelf;
          shelf = 0;
        }
        matrices[at].push(new THREE.Matrix4().makeTranslation(x + w / 2, 0, z + d / 2));
        x += w;
        maxX = Math.max(maxX, x);
        shelf = Math.max(shelf, d);
      }
    }
    const depth = z + shelf;
    // One InstancedMesh per (template, material), however many models share the template.
    const merged = new Map();
    templates.forEach((template, i) => {
      if (!merged.has(template)) merged.set(template, []);
      merged.get(template).push(...matrices[i]);
    });
    let instances = 0;
    let meshes = 0;
    for (const [template, list] of merged) {
      field.add(instanced(template, list));
      instances += list.length;
      meshes += template.parts.length;
    }
    field.position.set(-maxX / 2, 0, -depth / 2);
    scene.add(field);
    radius = Math.max(3, Math.hypot(maxX, depth) / 2);
    centre.set(0, 0, 0);
    rig.frame(centre, radius + 2);
    scene.fog.near = radius * 6;
    scene.fog.far = radius * 40;
    aim();
    fieldKey = key;
    fieldInfo = { instances, models: merged.size, meshes, ...resourceStats(merged.keys()), skipped, failed };
    note.textContent = '';
  }

  function aim() {
    controls.target.copy(centre);
    orbitPosition(centre, yaw, GAME.polarDeg, fitDistance(camera, radius, 0.6), camera.position);
    controls.minDistance = 1;
    controls.maxDistance = radius * 12;
    controls.update();
  }

  /** The next animation frame; a hidden tab gets none, so a timer stands in. */
  const frame = () =>
    new Promise((resolve) => {
      const timer = setTimeout(() => resolve(performance.now()), 250);
      requestAnimationFrame((time) => {
        clearTimeout(timer);
        resolve(time);
      });
    });
  const pixel = new Uint8Array(4);

  /** Draws one frame and waits for the GPU to finish it, so the time covers the whole frame. */
  function drawTimed() {
    const t0 = performance.now();
    renderer.info.reset();
    renderer.render(scene, camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return performance.now() - t0;
  }

  async function run(options = {}) {
    if (busy) throw new Error('A measurement is already running.');
    busy = true;
    try {
      Object.assign(settings, {
        copies: Math.max(1, Math.min(2000, Math.round(options.copies ?? settings.copies))),
        set: options.set === 'current' ? 'current' : options.set === 'new' ? 'new' : settings.set,
        shadows: options.shadows ?? settings.shadows,
        dpr: options.dpr ?? settings.dpr,
        seconds: options.seconds ?? settings.seconds,
      });
      syncControls();
      canvasLink.setMaxDpr(settings.dpr);
      rig.setShadows(settings.shadows);
      await buildField(settings.set, settings.copies);
      if (!alive) throw new Error('The Performance view was closed.');
      note.textContent = 'Warming up';
      // Counted by hand so the shadow pass, drawn before the renderer's own reset, is included.
      renderer.info.autoReset = false;
      for (let i = 0; i < WARM_UP_FRAMES; i++) {
        await frame();
        drawTimed();
      }
      const intervals = [];
      const costs = [];
      const started = performance.now();
      let last = await frame();
      let now = last;
      let info = { calls: 0, triangles: 0 };
      while (now - started < settings.seconds * 1000 && alive) {
        yaw += (SPIN_DEG_PER_S * (now - last)) / 1000;
        aim();
        costs.push(drawTimed());
        info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
        last = now;
        now = await frame();
        intervals.push(now - last);
        note.textContent = `Measuring, ${Math.max(0, settings.seconds - (now - started) / 1000).toFixed(0)} s left`;
      }
      note.textContent = '';
      intervals.sort((a, b) => a - b);
      costs.sort((a, b) => a - b);
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const frameMedian = percentile(intervals, 0.5);
      const result = {
        set: settings.set,
        copies: settings.copies,
        shadows: !!settings.shadows,
        models: fieldInfo.models,
        instances: fieldInfo.instances,
        instancedMeshes: fieldInfo.meshes,
        materials: fieldInfo.materials,
        textures: fieldInfo.textures,
        textureBytes: fieldInfo.textureBytes,
        textureMB: +(fieldInfo.textureBytes / 1024 / 1024).toFixed(1),
        skipped: fieldInfo.skipped,
        failed: fieldInfo.failed,
        triangles: info.triangles,
        drawCalls: info.calls,
        frames: intervals.length,
        frameMedianMs: +frameMedian.toFixed(2),
        frameP95Ms: +percentile(intervals, 0.95).toFixed(2),
        fps: +(1000 / frameMedian).toFixed(1),
        renderMedianMs: +percentile(costs, 0.5).toFixed(2),
        renderP95Ms: +percentile(costs, 0.95).toFixed(2),
        pixels: [size.x, size.y],
        pixelRatio: renderer.getPixelRatio(),
        holds60: percentile(costs, 0.95) <= BUDGET_60,
        holds30: percentile(costs, 0.95) <= BUDGET_30,
      };
      results.unshift(result);
      renderResults();
      return result;
    } finally {
      renderer.info.autoReset = true;
      busy = false;
      syncControls();
    }
  }

  // --- controls
  const copiesOut = h('output', String(settings.copies));
  const copies = h('input', {
    type: 'range',
    min: 1,
    max: 400,
    step: 1,
    value: settings.copies,
    'aria-label': 'Copies of every model',
    oninput: () => {
      settings.copies = Number(copies.value);
      copiesOut.textContent = copies.value;
      objectsOut.textContent = objectsText();
    },
  });
  const objectsOut = h('span.field');
  const objectsText = () => `${fmtInt(settings.copies * data.models.length)} objects`;
  const setButtons = [
    ['new', 'Rebuilt models'],
    ['current', 'Current models'],
  ].map(([value, label]) =>
    h('button.tool', { type: 'button', 'aria-pressed': 'false', dataset: { value }, onclick: () => { settings.set = value; syncControls(); } }, label),
  );
  const shadows = h('button.tool', { type: 'button', 'aria-pressed': 'true', onclick: () => { settings.shadows = !settings.shadows; syncControls(); } }, 'Shadows');
  const dpr = h(
    'select',
    { 'aria-label': 'Pixel ratio cap', onchange: () => { settings.dpr = Number(dpr.value); canvasLink.setMaxDpr(settings.dpr); } },
    [1, 1.5, 2].map((value) => h('option', { value: String(value), selected: value === settings.dpr }, `${value}×`)),
  );
  const safely = (job) => job().catch((error) => { note.textContent = error.message; });
  const runButton = h('button.button.primary', { type: 'button', onclick: () => safely(() => run()) }, 'Run the test');
  const bothButton = h(
    'button.button',
    {
      type: 'button',
      onclick: () =>
        safely(async () => {
          await run({ set: 'new' });
          await run({ set: 'current' });
        }),
    },
    'Run rebuilt, then current',
  );
  function syncControls() {
    for (const button of setButtons) button.setAttribute('aria-pressed', String(button.dataset.value === settings.set));
    shadows.setAttribute('aria-pressed', String(!!settings.shadows));
    copies.value = String(Math.min(400, settings.copies));
    copiesOut.textContent = String(settings.copies);
    objectsOut.textContent = objectsText();
    dpr.value = String(settings.dpr);
    for (const el of [runButton, bothButton, copies, dpr, shadows, ...setButtons]) el.disabled = busy;
  }

  // --- results
  const tbody = h('tbody');
  function verdict(r) {
    if (r.renderP95Ms <= BUDGET_60 * 0.6) return ['good', `Holds 60 fps, ${(BUDGET_60 / r.renderP95Ms).toFixed(1)}× headroom`];
    if (r.holds60) return ['tight', 'Holds 60 fps, little headroom'];
    if (r.holds30) return ['tight', 'Misses 60 fps, holds 30'];
    return ['bad', 'Misses 30 fps'];
  }
  function renderResults() {
    if (!results.length) {
      tbody.replaceChildren(h('tr.results-empty', h('td', { colSpan: 12 }, 'No run yet. Pick the number of copies and run the test.')));
      return;
    }
    tbody.replaceChildren(
      ...results.map((r) => {
        const [tone, text] = verdict(r);
        return h(
          'tr',
          h('td', `${r.set === 'new' ? 'Rebuilt' : 'Current'}${r.shadows ? '' : ', no shadows'}`),
          h('td', `${fmtInt(r.copies)} × ${fmtInt(r.models)}`),
          h('td', fmtInt(r.instances)),
          h('td', fmtInt(r.triangles)),
          h('td', fmtInt(r.drawCalls)),
          h('td', `${fmtInt(r.materials)} · ${fmtInt(r.textures)}`),
          h('td', fmtBytes(r.textureBytes)),
          h('td', ms(r.renderMedianMs)),
          h('td', ms(r.renderP95Ms)),
          h('td', `${ms(r.frameMedianMs)} · ${ms(r.frameP95Ms)}`),
          h('td', `${r.fps.toFixed(0)}`),
          h('td', { dataset: { verdict: tone } }, text),
        );
      }),
    );
  }

  root.append(
    h(
      'section.view-head',
      h('h1', 'Performance'),
      h(
        'p.lede',
        'The target: the game holds 60 fps on an average laptop, and never drops under 30. That leaves 16.7 ms for a whole frame. This scene draws every published model many times over, batched as the game would: one instanced mesh per model and material, so a model with ten materials costs ten draw calls however many copies stand in the town. It times the result.',
      ),
    ),
    h(
      'div.toolbar',
      { role: 'toolbar', 'aria-label': 'Stress test' },
      h('label.field', 'Copies of every model', copies, copiesOut),
      objectsOut,
      h('div.segment', { role: 'group', 'aria-label': 'Model set' }, setButtons),
      shadows,
      h('label.field', 'Pixel ratio cap', dpr),
      runButton,
      bothButton,
    ),
    stage,
    h(
      'table.results',
      h('caption', 'Runs, newest first'),
      h(
        'thead',
        h(
          'tr',
          h('th', { scope: 'col' }, 'Set'),
          h('th', { scope: 'col' }, 'Copies × models'),
          h('th', { scope: 'col' }, 'Objects'),
          h('th', { scope: 'col' }, 'Triangles per frame'),
          h('th', { scope: 'col' }, 'Draw calls'),
          h('th', { scope: 'col' }, 'Materials · textures'),
          h('th', { scope: 'col' }, 'Texture memory'),
          h('th', { scope: 'col' }, 'Render time, median'),
          h('th', { scope: 'col' }, '95th percentile'),
          h('th', { scope: 'col' }, 'Frame interval, median · 95th'),
          h('th', { scope: 'col' }, 'FPS'),
          h('th', { scope: 'col' }, 'Against the target'),
        ),
      ),
      tbody,
    ),
    h(
      'p.fineprint',
      'Render time is one frame from the draw call to the GPU finishing it; the verdict compares its 95th percentile with the 16.7 ms budget. The frame interval and FPS are what the screen showed, so they stop at the display’s refresh rate however fast the scene is. Triangles and draw calls come from the renderer and include the shadow pass and the ground.',
    ),
    h(
      'p.fineprint',
      'Materials and textures are the distinct ones the set’s models use; every model shares one copy of each. Texture memory is the estimate width × height × 4 bytes × 1.33 for the mip chain, uncompressed as the browser keeps them. The scene runs under the game’s lighting on the flat ground, whatever the lighting switch elsewhere says.',
    ),
    h(
      'p.fineprint',
      'This is a worst case in two ways: the whole field is on screen at once, and the shadow map is redrawn every frame, where the game redraws it only when the town changes. The current set draws the models the rebuilt ones replace; a rebuilt model with no current counterpart has nothing to draw there. Numbers from a machine without a GPU (a headless test run) say nothing about a laptop.',
    ),
  );

  let raf = 0;
  function tick() {
    raf = requestAnimationFrame(tick);
    if (busy) return;
    controls.update();
    renderer.render(scene, camera);
  }
  renderResults();
  syncControls();
  aim();
  tick();
  buildField(settings.set, Math.min(settings.copies, 10)).catch((error) => {
    note.textContent = error.message;
  });

  window.__sheet.probe = { run, results };

  return {
    title: 'Performance',
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      controls.dispose();
      canvasLink.release();
      if (field) disposeInstanced(field);
      ground.geometry.dispose();
      ground.material.dispose();
      rig.setShadows(true);
      rig.dispose();
      window.__sheet.probe = null;
    },
  };
}
