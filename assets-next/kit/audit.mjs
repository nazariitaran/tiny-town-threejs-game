// Looks for visual defects in the packed models (out/<id>.glb) with a software rasteriser, from the angles the
// game camera can reach: faces seen from behind (a gap into the inside), surfaces too close to each other to
// keep apart in the depth buffer (flicker), cracks between wall panels, and faces lying in the terrain's plane.
// Run: node kit/audit.mjs [id ...] [--png] [--json out/audit.json]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const out = path.join(root, 'out');

const args = process.argv.slice(2);
const wantPng = args.includes('--png');
const jsonAt = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--json');

const GROUND_Y = 0.02;
/** Parallel surfaces closer than this can fight in the depth buffer at the far end of the zoom; new geometry keeps 0.004 or more. */
const FLICKER_GAP = 0.003;
const HARD_GAP = 0.0015;
const PIXEL = 0.004;
const MAX_SIDE = 1500;
const K = 4;
const CUTOUT = new Set(['leafcard']);
const PALETTE = 'tt-palette';
/** Swatch columns and rows of the palette atlas. */
const ATLAS = [16, 32];
const WALLS = new Set(['brick', 'brickBuff', 'brickDark', 'plaster', 'siding', 'planks', 'stone', 'concrete']);
/** The game's build camera tilts 30–70° from vertical; the title pose sits at 78°. */
const ELEVATIONS = [12, 20, 35, 60];
const AZIMUTHS = [0, 45, 90, 135, 180, 225, 270, 315];

function readGlb(file) {
  const b = fs.readFileSync(file);
  const jsonLen = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const bin = b.subarray(binStart, binStart + b.readUInt32LE(20 + jsonLen));
  return { json, bin };
}

const COMPONENTS = { VEC2: 2, VEC3: 3, VEC4: 4, SCALAR: 1 };
function accessor(glb, index) {
  const a = glb.json.accessors[index];
  const view = glb.json.bufferViews[a.bufferView];
  const n = COMPONENTS[a.type] * a.count;
  const start = glb.bin.byteOffset + (view.byteOffset || 0) + (a.byteOffset || 0);
  const Type = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
  return new Type(glb.bin.buffer.slice(start, start + n * Type.BYTES_PER_ELEMENT));
}

/** Flat triangle soup: positions (9 per triangle), unit normal, material index, mean vertex colour. */
function load(id) {
  const glb = readGlb(path.join(out, `${id}.glb`));
  const materials = glb.json.materials.map((m) => m.name);
  const tris = [];
  for (const mesh of glb.json.meshes) {
    for (const prim of mesh.primitives) {
      const pos = accessor(glb, prim.attributes.POSITION);
      const col = prim.attributes.COLOR_0 !== undefined ? accessor(glb, prim.attributes.COLOR_0) : null;
      const uv = materials[prim.material] === PALETTE && prim.attributes.TEXCOORD_0 !== undefined ? accessor(glb, prim.attributes.TEXCOORD_0) : null;
      const colStride = col ? col.length / (pos.length / 3) : 0;
      const idx = prim.indices !== undefined ? accessor(glb, prim.indices) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
        const p = [pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2], pos[c], pos[c + 1], pos[c + 2]];
        const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2];
        const vx = p[6] - p[0], vy = p[7] - p[1], vz = p[8] - p[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        if (len < 1e-10) continue;
        nx /= len; ny /= len; nz /= len;
        const rgb = [1, 1, 1];
        if (col) {
          const scale = col instanceof Uint8Array ? 255 : 1;
          for (let k = 0; k < 3; k++) rgb[k] = (col[idx[i] * colStride + k] + col[idx[i + 1] * colStride + k] + col[idx[i + 2] * colStride + k]) / (3 * scale);
        }
        // On the palette atlas the colour is the swatch, so two swatches are two appearances whatever their shading.
        const swatch = uv ? Math.floor(((uv[idx[i] * 2] + uv[idx[i + 1] * 2] + uv[idx[i + 2] * 2]) / 3) * ATLAS[0]) + ATLAS[0] * Math.floor(((uv[idx[i] * 2 + 1] + uv[idx[i + 1] * 2 + 1] + uv[idx[i + 2] * 2 + 1]) / 3) * ATLAS[1]) : -1;
        tris.push({ p, n: [nx, ny, nz], m: prim.material, rgb, swatch, area: len / 2 });
      }
    }
  }
  return { tris, materials };
}

function differs(a, b) {
  if (a.m !== b.m || a.swatch !== b.swatch) return true;
  return Math.abs(a.rgb[0] - b.rgb[0]) + Math.abs(a.rgb[1] - b.rgb[1]) + Math.abs(a.rgb[2] - b.rgb[2]) > 0.3;
}

function png(file, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const crcTable = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (buf) => { let c = -1; for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const head = Buffer.alloc(4); head.writeUInt32BE(data.length);
    const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(body));
    return Buffer.concat([head, body, tail]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

/** One orthographic view. `d` points from the model to the camera. */
function view(model, az, el, top = false) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  const d = top ? [0, 1, 0] : [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
  const r = top ? [1, 0, 0] : [Math.cos(a), 0, -Math.sin(a)];
  const u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]];
  const { tris, materials } = model;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const proj = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const x = t.p[k * 3], y = Math.max(t.p[k * 3 + 1], -0.05), z = t.p[k * 3 + 2];
      const px = x * r[0] + y * r[1] + z * r[2], py = x * u[0] + y * u[1] + z * u[2], pz = x * d[0] + y * d[1] + z * d[2];
      proj[i * 9 + k * 3] = px; proj[i * 9 + k * 3 + 1] = py; proj[i * 9 + k * 3 + 2] = pz;
      if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
  });
  const px = Math.max(PIXEL, (maxX - minX) / MAX_SIDE, (maxY - minY) / MAX_SIDE);
  const w = Math.ceil((maxX - minX) / px) + 2, h = Math.ceil((maxY - minY) / px) + 2;
  const depth = new Float32Array(w * h * K).fill(-Infinity);
  const which = new Int32Array(w * h * K).fill(-1);
  for (let i = 0; i < tris.length; i++) {
    const o = i * 9;
    const x0 = (proj[o] - minX) / px + 1, y0 = (proj[o + 1] - minY) / px + 1, z0 = proj[o + 2];
    const x1 = (proj[o + 3] - minX) / px + 1, y1 = (proj[o + 4] - minY) / px + 1, z1 = proj[o + 5];
    const x2 = (proj[o + 6] - minX) / px + 1, y2 = (proj[o + 7] - minY) / px + 1, z2 = proj[o + 8];
    const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(det) < 1e-9) continue;
    const ax = Math.max(0, Math.floor(Math.min(x0, x1, x2))), bx = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)));
    const ay = Math.max(0, Math.floor(Math.min(y0, y1, y2))), by = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let y = ay; y <= by; y++) {
      for (let x = ax; x <= bx; x++) {
        const cx = x + 0.5, cy = y + 0.5;
        const l1 = ((cx - x0) * (y2 - y0) - (x2 - x0) * (cy - y0)) / det;
        const l2 = ((x1 - x0) * (cy - y0) - (cx - x0) * (y1 - y0)) / det;
        const l0 = 1 - l1 - l2;
        if (l0 < 0 || l1 < 0 || l2 < 0) continue;
        let z = l0 * z0 + l1 * z1 + l2 * z2, id = i;
        const base = (y * w + x) * K;
        for (let k = 0; k < K; k++) {
          if (z > depth[base + k]) {
            const tz = depth[base + k], ti = which[base + k];
            depth[base + k] = z; which[base + k] = id;
            z = tz; id = ti;
            if (id < 0) break;
          }
        }
      }
    }
  }

  const facing = (t) => t.n[0] * d[0] + t.n[1] * d[1] + t.n[2] * d[2];
  const world = (x, y, z) => [(x - 1 + 0.5) * px + minX, (y - 1 + 0.5) * px + minY, z];
  const toWorld = ([a2, b2, c2]) => [a2 * r[0] + b2 * u[0] + c2 * d[0], a2 * r[1] + b2 * u[1] + c2 * d[1], a2 * r[2] + b2 * u[2] + c2 * d[2]];
  const found = { holes: new Map(), fights: new Map(), cracks: new Map() };
  const note = (map, key, x, y, z, extra) => {
    let g = map.get(key);
    if (!g) map.set(key, (g = { px: 0, sum: [0, 0, 0], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], ...extra }));
    const p = toWorld(world(x, y, z));
    g.px += 1;
    for (let k = 0; k < 3; k++) { g.sum[k] += p[k]; if (p[k] < g.min[k]) g.min[k] = p[k]; if (p[k] > g.max[k]) g.max[k] = p[k]; }
    if (extra && extra.gap !== undefined && extra.gap < g.gap) g.gap = extra.gap;
  };
  const marks = wantPng ? new Uint8Array(w * h) : null;
  const visible = (x, y) => which[(y * w + x) * K];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const base = (y * w + x) * K;
      const i0 = which[base];
      if (i0 < 0) continue;
      const t0 = tris[i0], f0 = facing(t0);
      if (CUTOUT.has(materials[t0.m])) continue;
      let covered = false;
      for (let k = 1; k < K; k++) {
        const ik = which[base + k];
        if (ik < 0) break;
        const tk = tris[ik];
        if (CUTOUT.has(materials[tk.m])) continue;
        const along = depth[base] - depth[base + k];
        if (f0 < 0 && facing(tk) > 0 && along < 0.0006) covered = true;
        const parallel = Math.abs(t0.n[0] * tk.n[0] + t0.n[1] * tk.n[1] + t0.n[2] * tk.n[2]);
        const gap = along * Math.abs(f0);
        if (parallel > 0.985 && gap < FLICKER_GAP && differs(t0, tk)) {
          const pair = [materials[t0.m], materials[tk.m]].sort().join(' / ');
          note(found.fights, pair, x, y, depth[base], { gap });
          if (marks) marks[y * w + x] = gap < HARD_GAP ? 3 : 2;
          break;
        }
      }
      if (f0 < -0.05 && !covered) {
        note(found.holes, materials[t0.m], x, y, depth[base]);
        if (marks && !marks[y * w + x]) marks[y * w + x] = 1;
      }
    }
  }

  // A crack: a run of at most 3 pixels that is empty, seen from behind or well behind the wall on both sides of it.
  if (!top) {
    const wallAt = (x, y) => { const i = visible(x, y); return i >= 0 && WALLS.has(materials[tris[i].m]) && facing(tris[i]) > 0.05 ? i : -1; };
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 5; x++) {
        const left = wallAt(x, y);
        if (left < 0) continue;
        const dl = depth[(y * w + x) * K];
        for (let run = 1; run <= 3; run++) {
          const i = visible(x + run, y);
          const dz = i < 0 ? Infinity : dl - depth[(y * w + x + run) * K];
          const open = i < 0 || dz > 0.03 || (facing(tris[i]) < -0.05 && dz > 0.004);
          if (!open) break;
          const right = wallAt(x + run + 1, y);
          if (right >= 0 && Math.abs(depth[(y * w + x + run + 1) * K] - dl) < 0.02) {
            for (let k = 1; k <= run; k++) {
              note(found.cracks, materials[tris[left].m], x + k, y, dl);
              if (marks) marks[y * w + x + k] = 4;
            }
            break;
          }
        }
      }
    }
  }

  if (marks && [...marks].some((v) => v)) {
    const rgb = Buffer.alloc(w * h * 3);
    const tint = [null, [255, 40, 40], [255, 200, 0], [255, 110, 0], [255, 0, 255]];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = ((h - 1 - y) * w + x) * 3, i = visible(x, y), m = marks[y * w + x];
        let c = [24, 28, 34];
        if (m) c = tint[m];
        else if (i >= 0) { const s = 70 + 150 * Math.abs(facing(tris[i])) * (0.6 + 0.4 * tris[i].rgb[1]); c = [s, s, s]; }
        rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2];
      }
    }
    png(path.join(root, 'scratch/audit', `${model.id}-${top ? 'top' : `${az}-${el}`}.png`), w, h, rgb);
  }
  return { found, px };
}

function audit(id) {
  const model = { ...load(id), id };
  const best = { holes: new Map(), fights: new Map(), cracks: new Map() };
  const views = [[0, 90, true], ...ELEVATIONS.flatMap((el) => AZIMUTHS.map((az) => [az, el, false]))];
  for (const [az, el, top] of views) {
    const { found, px } = view(model, az, el, top);
    for (const kind of Object.keys(best)) {
      for (const [key, g] of found[kind]) {
        const area = g.px * px * px;
        const prev = best[kind].get(key);
        const item = { area, at: g.sum.map((s) => +(s / g.px).toFixed(3)), min: g.min.map((v) => +v.toFixed(3)), max: g.max.map((v) => +v.toFixed(3)), view: top ? 'top' : `${az}/${el}`, gap: g.gap, lowOnly: !top && el < 20 };
        if (!prev || area > prev.area) best[kind].set(key, { ...item, lowOnly: (prev ? prev.lowOnly : true) && item.lowOnly });
        else if (!item.lowOnly) prev.lowOnly = false;
      }
    }
  }
  // Faces lying in the terrain's plane or a hair above it.
  const meta = JSON.parse(fs.readFileSync(path.join(out, 'meta', `${id}.json`), 'utf8'));
  const ground = new Map();
  for (const t of model.tris) {
    if (t.n[1] < 0.9) continue;
    const y = (t.p[1] + t.p[4] + t.p[7]) / 3;
    if (y < GROUND_Y - 0.0001 || y > GROUND_Y + FLICKER_GAP) continue;
    const key = `${model.materials[t.m]} @ ${y.toFixed(4)}`;
    ground.set(key, (ground.get(key) || 0) + t.area);
  }
  const list = (map, minArea) => [...map].filter(([, g]) => g.area >= minArea).sort((a, b) => b[1].area - a[1].area).map(([key, g]) => ({ key, ...g, area: +g.area.toFixed(5) }));
  return {
    id,
    category: meta.category,
    source: meta.source,
    standsOnGround: meta.ground !== false,
    holes: list(best.holes, 0.0004),
    fights: list(best.fights, 0.0003),
    cracks: list(best.cracks, 0.00008),
    ground: [...ground].filter(([, a]) => a > 0.002).map(([key, area]) => ({ key, area: +area.toFixed(4) })),
  };
}

const ids = (only.length ? only : fs.readdirSync(out).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4))).sort();
const report = ids.map(audit);
if (jsonAt) fs.writeFileSync(path.resolve(root, jsonAt), JSON.stringify(report, null, 1));
const fmt = (g) => `${g.key} ${(g.area * 1e4).toFixed(1)}cm² @${g.at.join(',')} [${g.view}]${g.gap !== undefined ? ` gap ${g.gap.toFixed(4)}` : ''}${g.lowOnly ? ' (title pose only)' : ''}`;
for (const r of report) {
  const lines = [
    ...r.holes.map((g) => `  inside   ${fmt(g)}`),
    ...r.fights.map((g) => `  flicker  ${fmt(g)}`),
    ...r.cracks.map((g) => `  crack    ${fmt(g)}`),
    ...r.ground.map((g) => `  ground   ${g.key} ${g.area} u²`),
  ];
  if (lines.length) console.log(`${r.id} (${r.source})\n${lines.join('\n')}`);
}
const count = (k) => report.filter((r) => r[k].length).length;
console.log(`\n${report.length} models: inside ${count('holes')}, flicker ${count('fights')}, crack ${count('cracks')}, ground ${count('ground')}`);
