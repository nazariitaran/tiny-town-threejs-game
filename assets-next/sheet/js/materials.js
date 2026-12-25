// The material library: every texture set of out/tex/materials.json plus the palette atlas, each with its maps,
// a lit preview, its numbers and the published models that use it.
import { h, fmtBytes, fmtInt } from './dom.js';
import { ROOT } from './data.js';
import { LIGHTING_LABELS, LIGHTING_NOTE } from './lighting.js';
import { openLightbox } from './lightbox.js';
import { getPref, setPref } from './prefs.js';
import { THREE, GAME, PAGE_BG, createRig, fitDistance, getRenderer, loadTexture, orbitPosition, textureBytes } from './stage.js';

const LIBRARY_URL = `${ROOT}out/tex/materials.json`;
const PALETTE = 'tt-palette';
const METRES_PER_UNIT = 8;
const PREVIEW_PX = 384;
/** The preview ball stands for one 4 m across, so every material shows at the same real size. */
const BALL_RADIUS_UNITS = 0.25;
const NIGHT_BG = '#23262f';
const MAP_LABELS = { albedo: 'Albedo', normal: 'Normal', orm: 'Occlusion · roughness · metal', emissive: 'Emissive' };

/** The library as entries: the palette atlas first, then the texture sets in the kit's order. */
function entriesOf(library) {
  const ext = library.webp ? 'webp' : 'png';
  const palette = {
    name: PALETTE,
    title: 'Palette atlas',
    palette: true,
    spec: { scale: null, rough: null, metal: null, fit: null, cutout: false, normal: false, orm: true, emissive: true },
    maps: [
      { role: 'albedo', url: `${ROOT}out/palette.png`, srgb: true },
      { role: 'orm', url: `${ROOT}out/palette-orm.png` },
      { role: 'emissive', url: `${ROOT}out/palette-emissive.png`, srgb: true },
    ],
  };
  const sets = Object.entries(library.materials || {}).map(([name, spec]) => {
    const maps = [{ role: 'albedo', url: `${ROOT}out/tex/${name}_albedo.${ext}`, srgb: true }];
    if (spec.normal) maps.push({ role: 'normal', url: `${ROOT}out/tex/${name}_normal.${ext}` });
    if (spec.orm) maps.push({ role: 'orm', url: `${ROOT}out/tex/${name}_orm.${ext}` });
    if (spec.emissive) maps.push({ role: 'emissive', url: `${ROOT}out/tex/${name}_emissive.${ext}`, srgb: true });
    return { name, title: name, palette: false, spec, maps };
  });
  return [palette, ...sets];
}

async function fileBytes(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    const length = Number(res.headers.get('content-length'));
    return res.ok && Number.isFinite(length) ? length : null;
  } catch {
    return null;
  }
}

/** The material as pack.mjs writes it into a GLB, untinted: models colour most of these through their vertex colours. */
function previewMaterial(entry) {
  const { spec } = entry;
  const map = Object.fromEntries(entry.maps.map((m) => [m.role, m.texture]));
  const material = new THREE.MeshStandardMaterial({
    name: `preview:${entry.name}`,
    map: map.albedo,
    roughness: map.orm ? 1 : (spec.rough ?? 1),
    metalness: map.orm ? 1 : (spec.metal ?? 0),
    side: THREE.DoubleSide,
  });
  if (map.normal) {
    material.normalMap = map.normal;
    // glTF-oriented textures on derivative tangents, as GLTFLoader sets its own materials up.
    material.normalScale.set(1, -1);
  }
  if (map.orm) material.roughnessMap = material.metalnessMap = map.orm;
  if (map.emissive) {
    material.emissiveMap = map.emissive;
    material.emissive.set('#ffffff');
    material.emissiveIntensity = 0;
  }
  if (spec.cutout) material.alphaTest = 0.4;
  return material;
}

/** A sphere whose UVs repeat `around` times round it, top of the image up (glTF orientation). */
function ballGeometry(around) {
  const geometry = new THREE.SphereGeometry(1, 64, 40);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, ((1 - uv.getY(i)) * around) / 2);
  return geometry;
}

function sheetGeometry() {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return geometry;
}

/** Draws previews with the sheet's renderer while no view shows its canvas, and copies them into 2D canvases. */
function createStudio() {
  const renderer = getRenderer();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const rig = createRig(scene, { shadowSize: 256 });
  rig.setShadows(false);
  rig.frame(new THREE.Vector3(), 2);
  const mesh = new THREE.Mesh();
  scene.add(mesh);
  const balls = new Map();
  const sheet = sheetGeometry();
  const origin = new THREE.Vector3();

  return {
    /** `entry.shape`: 'ball' with `entry.around` repeats, or 'sheet' (the whole image on a tilted card). */
    draw(entry, material, canvas, { night, lighting }) {
      if (entry.shape === 'sheet') {
        mesh.geometry = sheet;
        mesh.rotation.set(-0.3, -0.38, 0);
        mesh.scale.set(Math.min(1, entry.aspect || 1), Math.min(1, 1 / (entry.aspect || 1)), 1);
        orbitPosition(origin, 0, 82, fitDistance(camera, 1.22, 1), camera.position);
      } else {
        if (!balls.has(entry.around)) balls.set(entry.around, ballGeometry(entry.around));
        mesh.geometry = balls.get(entry.around);
        mesh.rotation.set(0, 0, 0);
        mesh.scale.set(1, 1, 1);
        orbitPosition(origin, 20, 72, fitDistance(camera, 1, 1.04), camera.position);
      }
      camera.lookAt(origin);
      mesh.material = material;
      scene.background = new THREE.Color(night ? NIGHT_BG : PAGE_BG);
      rig.setLighting(lighting);
      rig.setNight(night);
      if (material.emissiveMap) material.emissiveIntensity = night ? GAME.night.emissive : 0;
      renderer.setPixelRatio(1);
      renderer.setSize(PREVIEW_PX, PREVIEW_PX, false);
      renderer.render(scene, camera);
      canvas.width = canvas.height = PREVIEW_PX;
      canvas.getContext('2d').drawImage(renderer.domElement, 0, 0);
    },
    dispose() {
      for (const geometry of balls.values()) geometry.dispose();
      sheet.dispose();
      rig.dispose();
    },
  };
}

const unitsText = (units) => `${units.toFixed(2)} units (${(units * METRES_PER_UNIT).toFixed(1)} m)`;

function repeatText(entry) {
  if (entry.palette) return 'No repeat: one flat cell per colour';
  const { fit, scale } = entry.spec;
  if (fit) return `No repeat: a ${fit[0]} × ${fit[1]} sheet, one cell fitted to a face`;
  return `Every ${unitsText(scale)}`;
}

function surfaceText(entry) {
  if (entry.palette) return 'Roughness and metalness per colour, from the map';
  const { rough, metal, orm } = entry.spec;
  const base = `Roughness ${Number(rough).toFixed(2)} · metalness ${Number(metal).toFixed(2)}`;
  return orm ? `${base}, varied by the map` : base;
}

function traits(entry) {
  const out = [];
  if (entry.palette) out.push('Flat colours', 'Glows at night');
  else {
    out.push(entry.spec.fit ? 'Sheet' : 'Tiling');
    if (entry.spec.cutout) out.push('Cut-out, alpha test 0.4');
    if (entry.spec.emissive) out.push('Glows at night');
  }
  return out;
}

export function mountMaterials(root, ctx, focus) {
  let data = ctx.data;
  let alive = true;
  let entries = [];
  let studio = null;
  let lighting = getPref('lighting');
  const materials = new Map();

  const summary = h('dl.summary');
  const grid = h('ul.materials');
  const note = h('p.materials-note', 'Reading the material library');
  const lightingButtons = Object.entries(LIGHTING_LABELS).map(([value, label]) =>
    h('button.tool', { type: 'button', 'aria-pressed': String(value === lighting), dataset: { value }, onclick: () => setLighting(value) }, label),
  );

  root.append(
    h(
      'section.view-head',
      h('h1', 'Materials'),
      h(
        'p.lede',
        'The surfaces the realistic pass is built from. Every model points at the same texture files, so a material is downloaded and held on the GPU once however many models use it. Most albedo maps are near-white detail: a model’s vertex colours tint them, so the previews here show them untinted.',
      ),
      summary,
    ),
    h('div.toolbar', { role: 'toolbar', 'aria-label': 'Previews' }, h('div.segment', { role: 'group', 'aria-label': 'Lighting' }, lightingButtons)),
    note,
    grid,
    h(
      'p.fineprint',
      `Each tiling material is previewed on a ball ${BALL_RADIUS_UNITS * 2 * METRES_PER_UNIT} m across (1 unit = ${METRES_PER_UNIT} m), so the patterns compare at their real size; sheets and the palette are shown whole on a card. File sizes are what the browser downloads. GPU memory is the estimate width × height × 4 bytes × 1.33 for the mip chain. ${LIGHTING_NOTE}`,
    ),
  );

  const usersOf = (name) => data.models.filter((m) => m.materials.includes(name));

  function renderSummary() {
    const item = (label, ...value) => h('div.summary-item', h('dt', label), h('dd', value));
    if (!entries.length) return void summary.replaceChildren();
    const total = (list) => {
      const maps = list.flatMap((e) => e.maps);
      return {
        textures: maps.length,
        bytes: maps.reduce((sum, m) => sum + (m.bytes || 0), 0),
        gpu: maps.reduce((sum, m) => sum + (m.width ? textureBytes(m.width, m.height) : 0), 0),
        measured: maps.every((m) => m.bytes != null && m.width),
      };
    };
    const all = total(entries);
    const used = entries.filter((e) => usersOf(e.name).length);
    const inUse = total(used);
    const approx = (t, text) => (t.measured ? text : `${text}…`);
    summary.replaceChildren(
      item('Library', h('strong', fmtInt(entries.length)), ` materials, `, h('strong', fmtInt(all.textures)), ' textures'),
      item('Download', h('strong', approx(all, fmtBytes(all.bytes))), ' for all of them'),
      item('GPU memory', h('strong', approx(all, fmtBytes(all.gpu))), ' if every one is loaded'),
      item(
        'Used by published models',
        h('strong', fmtInt(used.length)),
        ` materials, `,
        h('strong', fmtInt(inUse.textures)),
        ` textures: ${approx(inUse, fmtBytes(inUse.bytes))} to download, ${approx(inUse, fmtBytes(inUse.gpu))} on the GPU`,
      ),
    );
  }

  function renderUsers(entry) {
    const users = usersOf(entry.name);
    entry.el.dataset.used = String(users.length > 0);
    entry.usersEl.replaceChildren(
      ...(users.length
        ? [`Used by ${users.length} ${users.length === 1 ? 'model' : 'models'}: `, ...users.flatMap((m, i) => [...(i ? [', '] : []), h('a', { href: `#/model/${encodeURIComponent(m.id)}` }, m.title)])]
        : ['No published model uses it yet.']),
    );
  }

  function renderFacts(entry) {
    const bytes = entry.maps.reduce((sum, m) => sum + (m.bytes || 0), 0);
    const sized = entry.maps.filter((m) => m.width);
    const gpu = sized.reduce((sum, m) => sum + textureBytes(m.width, m.height), 0);
    const sizes = [...new Set(sized.map((m) => `${m.width} × ${m.height}`))].join(', ');
    const row = (label, value) => [h('dt', label), h('dd', value)];
    entry.factsEl.replaceChildren(
      ...row('Repeat', repeatText(entry)),
      ...row('Surface', surfaceText(entry)),
      ...row(
        'Files',
        `${entry.maps.map((m) => `${m.role} ${m.bytes != null ? fmtBytes(m.bytes) : '…'}`).join(' + ')}${entry.maps.length > 1 ? ` = ${fmtBytes(bytes)}` : ''}`,
      ),
      ...row('GPU memory', sized.length ? `${fmtBytes(gpu)}: ${sized.length} ${sized.length === 1 ? 'texture' : 'textures'} at ${sizes}` : '…'),
    );
  }

  function tile(entry) {
    const shots = [];
    const picture = (label, node, shot) => {
      const index = shots.length;
      shots.push(shot);
      return h(
        'button.material-pic',
        { type: 'button', 'aria-label': `${entry.title}: ${label}, enlarge`, onclick: () => openLightbox(shots.map((s) => ({ ...s, src: typeof s.src === 'function' ? s.src() : s.src })), index) },
        node,
        h('span.material-pic-label', label),
      );
    };
    const canvasShot = (canvas, caption, dark) => ({ src: () => canvas.toDataURL('image/png'), caption, dark });
    entry.canvas = h('canvas', { width: PREVIEW_PX, height: PREVIEW_PX });
    const pics = [picture('Lit preview', entry.canvas, canvasShot(entry.canvas, `${entry.title}: lit preview`, false))];
    if (entry.spec.emissive) {
      entry.nightCanvas = h('canvas', { width: PREVIEW_PX, height: PREVIEW_PX });
      pics.push(picture('At night', entry.nightCanvas, canvasShot(entry.nightCanvas, `${entry.title}: at night`, true)));
    }
    for (const map of entry.maps) {
      const img = h('img', { src: map.url, alt: '', dataset: { role: map.role } });
      pics.push(picture(MAP_LABELS[map.role], img, { src: map.url, caption: `${entry.title}: ${MAP_LABELS[map.role].toLowerCase()} map`, dark: true }));
    }
    entry.factsEl = h('dl.material-facts');
    entry.usersEl = h('p.material-users');
    entry.el = h(
      'li.material',
      { id: `material-${entry.name}`, dataset: { name: entry.name } },
      h('div.material-pics', { dataset: { count: String(pics.length) } }, pics),
      h(
        'div.material-head',
        h('h2', entry.title),
        entry.palette ? h('span.material-id', PALETTE) : null,
        h('span.material-traits', traits(entry).map((text) => h('span', text))),
      ),
      entry.factsEl,
      entry.usersEl,
    );
    renderFacts(entry);
    renderUsers(entry);
    return entry.el;
  }

  function focusOn(name) {
    for (const entry of entries) entry.el?.toggleAttribute('data-focus', entry.name === name);
    const el = name && entries.find((entry) => entry.name === name)?.el;
    if (el) el.scrollIntoView({ block: 'center' });
  }

  /** Previews are drawn a few per frame so the page stays responsive while the shaders compile. */
  async function drawPreviews() {
    if (!studio) return;
    const queue = entries.filter((entry) => materials.has(entry.name));
    for (const entry of queue) {
      if (!alive) return;
      const material = materials.get(entry.name);
      studio.draw(entry, material, entry.canvas, { night: false, lighting });
      if (entry.nightCanvas) studio.draw(entry, material, entry.nightCanvas, { night: true, lighting });
      entry.el.dataset.drawn = 'true';
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (alive) grid.dataset.ready = 'true';
  }

  function setLighting(value) {
    lighting = value;
    setPref('lighting', value);
    for (const button of lightingButtons) button.setAttribute('aria-pressed', String(button.dataset.value === value));
    delete grid.dataset.ready;
    drawing = drawing.then(drawPreviews);
  }

  let drawing = Promise.resolve();

  async function load() {
    const res = await fetch(`${LIBRARY_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`out/tex/materials.json: ${res.status}`);
    const library = await res.json();
    if (!alive) return;
    entries = entriesOf(library);
    for (const entry of entries) {
      const tiling = !entry.palette && !entry.spec.fit;
      entry.shape = tiling ? 'ball' : 'sheet';
      entry.around = tiling ? Math.max(2, Math.round((2 * Math.PI * BALL_RADIUS_UNITS) / (entry.spec.scale || 1))) : 0;
    }
    grid.replaceChildren(...entries.map(tile));
    note.textContent = '';
    renderSummary();
    if (focus) focusOn(focus);

    for (const entry of entries) {
      for (const map of entry.maps) {
        fileBytes(map.url).then((bytes) => {
          map.bytes = bytes;
          if (!alive) return;
          renderFacts(entry);
          renderSummary();
        });
        map.texture = loadTexture(map.url, { srgb: !!map.srgb, repeat: !entry.palette });
      }
    }
    studio = createStudio();
    await Promise.all(
      entries.map(async (entry) => {
        const loaded = await Promise.allSettled(entry.maps.map((map) => map.texture.userData.ready));
        if (!alive) return;
        loaded.forEach((result, i) => {
          if (result.status !== 'fulfilled') return;
          entry.maps[i].width = result.value.image.width;
          entry.maps[i].height = result.value.image.height;
        });
        if (loaded[0].status === 'fulfilled') {
          entry.aspect = entry.maps[0].width / entry.maps[0].height;
          materials.set(entry.name, previewMaterial(entry));
        }
        else entry.el.dataset.drawn = 'error';
        renderFacts(entry);
      }),
    );
    if (!alive) return;
    renderSummary();
    drawing = drawing.then(drawPreviews);
    await drawing;
  }

  load().catch((error) => {
    if (!alive) return;
    console.error(error);
    note.textContent = `The material library could not be read (${error.message}). Run node assets-next/kit/textures.mjs, then reload.`;
    note.dataset.error = 'true';
  });

  return {
    title: 'Materials',
    focus: focusOn,
    onData(next) {
      data = next;
      for (const entry of entries) if (entry.el) renderUsers(entry);
      renderSummary();
    },
    destroy() {
      alive = false;
      for (const material of materials.values()) material.dispose();
      // The textures stay in the shared cache for the models; only their GPU copies are dropped, and come back on use.
      for (const entry of entries) for (const map of entry.maps) map.texture?.dispose();
      studio?.dispose();
    },
  };
}
