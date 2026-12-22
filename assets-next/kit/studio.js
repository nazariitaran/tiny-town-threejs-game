// The model-sheet photo studio and the publish step (renders + raw GLB + meta) for the open Baku scene.
import { GROUND_Y } from './build.js';

const FLOOR = 'tt-studio-floor';
const hexLin = (h) => [1, 3, 5].map((i) => {
  const c = parseInt(h.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** Lights, backdrop and render settings; safe to call again. */
export function setupStudio() {
  const sc = C.scene;
  sc.render.engine = 'BLENDER_EEVEE';
  sc.render.resolution_x = 900;
  sc.render.resolution_y = 900;
  sc.render.film_transparent = false;
  try {
    sc.view_settings.view_transform = 'Khronos PBR Neutral';
  } catch (e) {
    sc.view_settings.view_transform = 'Standard';
  }
  sc.view_settings.look = 'None';
  sc.view_settings.exposure = 0;
  try {
    sc.eevee.taa_render_samples = 32;
    sc.eevee.use_shadows = true;
    sc.eevee.use_raytracing = true;
    sc.eevee.ray_tracing_method = 'SCREEN';
  } catch (e) {}
  const bg = [...hexLin('#edeef0'), 1];
  let world = D.worlds.get('tt-studio');
  if (!world) {
    world = D.worlds.new('tt-studio');
    world.use_nodes = true;
  }
  sc.world = world;
  const wbg = [...world.node_tree.nodes].find((n) => n.bl_idname === 'ShaderNodeBackground');
  wbg.inputs.get('Color').default_value = bg;
  wbg.inputs.get('Strength').default_value = 0.85;

  if (!D.objects.get('tt-sun')) {
    const sun = D.lights.new('tt-sun', 'SUN');
    sun.energy = 3.4;
    sun.color = [1, 0.97, 0.92];
    sun.angle = 0.22;
    const ob = D.objects.new('tt-sun', sun);
    sc.collection.objects.link(ob);
    ob.rotation_euler = [0.82, 0.0, 0.95];
  }
  if (!D.objects.get(FLOOR)) {
    const me = D.meshes.new(FLOOR);
    const ob = D.objects.new(FLOOR, me);
    sc.collection.objects.link(ob);
    me.from_pydata([[-900, -900, 0], [900, -900, 0], [900, 900, 0], [-900, 900, 0]], [], [[0, 1, 2, 3]]);
    const mat = D.materials.new(FLOOR);
    mat.use_nodes = true;
    const bsdf = [...mat.node_tree.nodes].find((n) => n.bl_idname === 'ShaderNodeBsdfPrincipled');
    bsdf.inputs.get('Base Color').default_value = [...hexLin('#d9d9dc'), 1];
    bsdf.inputs.get('Roughness').default_value = 1;
    bsdf.inputs.get('Specular IOR Level').default_value = 0;
    me.materials.append(mat);
  }
}

function boundsOf(names) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const name of names) {
    const ob = D.objects.get(name);
    const m = ob.matrix_world;
    for (const c of ob.bound_box) {
      const p = [0, 1, 2].map((i) => m[i][0] * c[0] + m[i][1] * c[1] + m[i][2] * c[2] + m[i][3]);
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], p[i]);
        hi[i] = Math.max(hi[i], p[i]);
      }
    }
  }
  return { lo, hi };
}

/** A view of the named objects: az 0 = from the front (−y), 90 = from the right (+x); el = degrees above the horizon. */
export function viewOf(names, az, el, fov = 20, margin = 1.03) {
  const { lo, hi } = boundsOf(names);
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (Math.max(lo[2], GROUND_Y) + hi[2]) / 2];
  const r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - Math.max(lo[2], GROUND_Y)) / 2;
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  const d = (r * margin) / Math.sin((fov * Math.PI) / 360);
  const dir = [Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)];
  return { location: [c[0] + dir[0] * d, c[1] + dir[1] * d, c[2] + dir[2] * d], target: c, fov_v: fov, clip_start: 0.05, clip_end: 500 };
}

export const SHEET_VIEWS = [
  ['hero', 38, 30, 900],
  ['front', 0, 12, 600],
  ['right', 90, 12, 600],
  ['back', 180, 12, 600],
  ['left', 270, 12, 600],
  ['top', 0, 89, 600],
  ['low', -32, 14, 600],
];

/**
 * Render the sheet views of object `name` into dir (absolute). ground: stand it on the studio floor at the
 * town's ground level (false: the floor sits just under the model, for roads and other ground pieces).
 */
export async function shoot(name, dir, { ground = true, views = SHEET_VIEWS, extra = [] } = {}) {
  setupStudio();
  const floor = D.objects.get(FLOOR);
  floor.location = [0, 0, ground ? GROUND_Y : -0.002];
  C.view_layer.update();
  const isolate = [name, FLOOR, ...extra];
  const files = {};
  for (const [label, az, el, size] of views) {
    const r = await ba.render.frame({ path: `${dir}/${label}.png`, view: viewOf([name, ...extra], az, el), isolate, width: size, height: size, attach: 'none' });
    files[label] = r.path;
  }
  const w = await ba.render.frame({ path: `${dir}/wire.png`, view: viewOf([name, ...extra], 38, 30), isolate: [name, ...extra], preset: 'wireframe', width: 600, height: 600, attach: 'none' });
  files.wire = w.path;
  return files;
}

/** One labelled look at a model while iterating: hero, front, back and top on one sheet. Returns the PNG path. */
export async function peek(name, path, { ground = true, extra = [], views = null, tile = 480 } = {}) {
  setupStudio();
  D.objects.get(FLOOR).location = [0, 0, ground ? GROUND_Y : -0.002];
  C.view_layer.update();
  const names = [name, ...extra];
  const list = views || [['hero', 38, 30], ['front', 0, 10], ['back-left', 215, 28], ['top', 0, 89]];
  const r = await ba.render.contact_sheet({
    path,
    cols: 2,
    tile_width: tile,
    tile_height: tile,
    isolate: [...names, FLOOR],
    views: list.map(([label, az, el]) => ({ label, ...viewOf(names, az, el) })),
  });
  return r.path;
}

/**
 * Publish a finished model: renders into renders/<id>/, the raw GLB into out/raw/<id>.glb and its sheet
 * entry into out/meta/<id>.json. `root` is the absolute path of assets-next/. Then run: node kit/pack.mjs
 * meta: { title, category, replaces: [current model ids], footprint: [cells x, cells z] | null, notes, stats }
 */
export async function publish(name, root, meta, opts = {}) {
  const dir = `${root}/renders/${name}`;
  const files = await shoot(name, dir, opts);
  const glb = await ba.export.glb({ path: `${root}/out/raw/${name}.glb`, objects: [name] });
  const { lo, hi } = boundsOf([name]);
  let fits = null;
  if (meta.footprint) {
    const hx = meta.footprint[0] * 0.25 + 0.002, hy = meta.footprint[1] * 0.25 + 0.002;
    fits = lo[0] >= -hx && hi[0] <= hx && lo[1] >= -hy && hi[1] <= hy;
  }
  const entry = {
    id: name,
    ...meta,
    fits,
    ground: opts.ground !== false,
    size: [hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1]].map((x) => Math.round(x * 1000) / 1000),
    renders: Object.fromEntries(Object.keys(files).map((k) => [k, `renders/${name}/${k}.png`])),
    exported: { triangles: glb.triangles, degenerate: glb.degenerate_tris },
  };
  fs.write(`out/meta/${name}.json`, JSON.stringify(entry, null, 1));
  return entry;
}

/**
 * A family photo: the named objects (already built in this session) side by side along x, in one wide
 * render at `path`. Their places are restored afterwards.
 */
export async function lineup(names, path, { gap = 0.35, ground = true, width = 1800, height = 760 } = {}) {
  setupStudio();
  D.objects.get(FLOOR).location = [0, 0, ground ? GROUND_Y : -0.002];
  let x = 0;
  const moved = [];
  for (const name of names) {
    const ob = D.objects.get(name);
    if (!ob) continue;
    const { lo, hi } = boundsOf([name]);
    ob.location = [x - lo[0], 0, 0];
    x += hi[0] - lo[0] + gap;
    moved.push(ob);
  }
  C.view_layer.update();
  const list = moved.map((o) => o.name);
  const { lo, hi } = boundsOf(list);
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  const fov = 18;
  const halfW = (hi[0] - lo[0]) / 2 + 0.3;
  const dist = Math.max(halfW / Math.tan((fov * Math.PI) / 360) / (width / height), 4) * 1.12;
  const e = (24 * Math.PI) / 180;
  const view = { location: [c[0], c[1] - Math.cos(e) * dist, c[2] + Math.sin(e) * dist], target: c, fov_v: fov, clip_start: 0.05, clip_end: 900 };
  const r = await ba.render.frame({ path, view, isolate: [...list, FLOOR], width, height, attach: 'none' });
  for (const ob of moved) ob.location = [0, 0, 0];
  C.view_layer.update();
  return r.path;
}
