// Packs a jointed model (out/raw/<id>.rig.json, from kit/rig.js) into one GLB: a skinned mesh whose every vertex
// follows one joint, a morphing mesh for each running belt, and the clips. Authoring axes (x, y back, z up) become glTF's.
const axes = ([x, y, z]) => [x, z, -y];
const quat = (rx = 0, ry = 0) => {
  const [a, b, c, d] = [Math.sin(rx / 2), Math.cos(rx / 2), Math.sin(ry / 2), Math.cos(ry / 2)];
  // x-turn then y-turn in authoring axes; authoring y is −z here.
  return [a * d, -a * c, -b * c, b * d];
};
const turnBack = ([x, y, z], rx) => [x, y * Math.cos(rx) + z * Math.sin(rx), -y * Math.sin(rx) + z * Math.cos(rx)];

/** Drops keys that a straight blend between their neighbours already gives. */
function thin(times, values, tolerance) {
  const keep = [0];
  let from = 0;
  for (let to = 2; to < times.length; to++) {
    const fits = (i) => {
      const t = (times[i] - times[from]) / (times[to] - times[from]);
      return values[i].every((v, k) => Math.abs(values[from][k] + (values[to][k] - values[from][k]) * t - v) <= tolerance);
    };
    let ok = true;
    for (let i = from + 1; i < to && ok; i++) ok = fits(i);
    if (!ok) {
      from = to - 1;
      keep.push(from);
    }
  }
  keep.push(times.length - 1);
  return { times: keep.map((i) => times[i]), values: keep.map((i) => values[i]) };
}

export function packRig(rig, { materialTable, writeGlb }) {
  const unit = rig.unit * rig.scale;
  const { materials, textures, images, samplers, material: shared } = materialTable();
  // Eyes light themselves by day as well, so they do not take the palette's night-only glow.
  const materialOf = (name) => {
    if (name !== 'robot-eyes') return shared(name);
    let i = materials.findIndex((m) => m.name === name);
    if (i < 0) i = materials.push({ name, pbrMetallicRoughness: { baseColorFactor: [0.55, 0.95, 1, 1], metallicFactor: 0, roughnessFactor: 0.4 }, emissiveFactor: [0.03, 0.4, 0.47] }) - 1;
    return i;
  };
  const chunks = [], views = [], accessors = [];
  let offset = 0;
  const add = (array, type, extra = {}, target) => {
    const buf = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (buf.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, ...(target ? { target } : {}) });
    chunks.push(buf, Buffer.alloc(pad));
    offset += buf.length + pad;
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const componentType = array instanceof Float32Array ? 5126 : array instanceof Uint32Array ? 5125 : array instanceof Uint16Array ? 5123 : 5121;
    return accessors.push({ bufferView: views.length - 1, componentType, count: array.length / size, type, ...extra }) - 1;
  };
  const range = (array, n) => {
    const min = Array(n).fill(Infinity), max = Array(n).fill(-Infinity);
    array.forEach((v, i) => {
      min[i % n] = Math.min(min[i % n], v);
      max[i % n] = Math.max(max[i % n], v);
    });
    return { min, max };
  };

  // --- joints
  const index = new Map(rig.bones.map(([name], i) => [name, i]));
  const joints = rig.bones.map(([name, parent, at, turn]) => {
    const up = parent === null ? { at: [0, 0, 0], turn: 0 } : { at: rig.bones[index.get(parent)][2], turn: rig.bones[index.get(parent)][3] };
    return { name, parent, at, turn, move: turnBack(at.map((v, k) => v - up.at[k]), up.turn), local: turn - up.turn };
  });
  const place = (move) => axes(move).map((v) => v * unit);
  const nodes = joints.map((j) => ({ name: j.name, translation: place(j.move), rotation: quat(j.local) }));
  joints.forEach((j, i) => {
    if (j.parent !== null) (nodes[index.get(j.parent)].children ??= []).push(i);
  });
  const inverse = new Float32Array(joints.length * 16);
  joints.forEach((j, i) => {
    const c = Math.cos(j.turn), s = Math.sin(j.turn), t = place(turnBack(j.at, j.turn));
    inverse.set([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, -t[0], -t[1], -t[2], 1], i * 16);
  });

  // --- meshes
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let triangles = 0, vertices = 0;
  const primitive = (faces, mat, skinned) => {
    const seen = new Map(), out = { p: [], n: [], uv: [], c: [], j: [], w: [], i: [], m: [[], []], mn: [[], []] };
    for (const f of faces) {
      const ids = f.p.map((_, k) => {
        const key = [f.p[k], f.n[k], f.uv[k], f.c[k], skinned ? f.bone : f.morph[1].p[k]].join();
        let id = seen.get(key);
        if (id !== undefined) return id;
        id = seen.size;
        seen.set(key, id);
        const p = axes(f.p[k]).map((v) => v * rig.scale), n = axes(f.n[k]);
        p.forEach((v, a) => {
          lo[a] = Math.min(lo[a], v);
          hi[a] = Math.max(hi[a], v);
        });
        out.p.push(...p);
        out.n.push(...n);
        out.uv.push(f.uv[k][0], 1 - f.uv[k][1]);
        out.c.push(...f.c[k].map((v) => Math.round(Math.min(1, v) * 255)), 255);
        out.j.push(index.get(f.bone) ?? 0, 0, 0, 0);
        out.w.push(255, 0, 0, 0);
        if (!skinned) {
          f.morph.forEach((t, m) => {
            out.m[m].push(...axes(t.p[k]).map((v, a) => v * rig.scale - p[a]));
            out.mn[m].push(...axes(t.n[k]).map((v, a) => v - n[a]));
          });
        }
        return id;
      });
      for (let k = 2; k < ids.length; k++) out.i.push(ids[0], ids[k - 1], ids[k]);
    }
    triangles += out.i.length / 3;
    vertices += seen.size;
    const A = 34962;
    const attributes = {
      POSITION: add(new Float32Array(out.p), 'VEC3', range(out.p, 3), A),
      NORMAL: add(new Float32Array(out.n), 'VEC3', {}, A),
      TEXCOORD_0: add(new Float32Array(out.uv), 'VEC2', {}, A),
      COLOR_0: add(new Uint8Array(out.c), 'VEC4', { normalized: true }, A),
    };
    if (skinned) Object.assign(attributes, { JOINTS_0: add(new Uint8Array(out.j), 'VEC4', {}, A), WEIGHTS_0: add(new Uint8Array(out.w), 'VEC4', { normalized: true }, A) });
    const prim = { attributes, indices: add(seen.size > 65535 ? new Uint32Array(out.i) : new Uint16Array(out.i), 'SCALAR', {}, 34963), material: materialOf(mat) };
    if (!skinned) prim.targets = out.m.map((m, k) => ({ POSITION: add(new Float32Array(m), 'VEC3', range(m, 3), A), NORMAL: add(new Float32Array(out.mn[k]), 'VEC3', {}, A) }));
    return prim;
  };
  const byMaterial = (faces, skinned) => [...new Set(faces.map((f) => f.mat))].sort().map((mat) => primitive(faces.filter((f) => f.mat === mat), mat, skinned));
  const meshes = [{ name: rig.id, primitives: byMaterial(rig.faces.filter((f) => !f.morph), true) }];
  nodes.push({ name: `${rig.id}_mesh`, mesh: 0, skin: 0 });
  const roots = [index.get('root'), nodes.length - 1];
  const belts = [];
  for (const name of [...new Set(rig.faces.filter((f) => f.morph).map((f) => f.bone))]) {
    // track_L rides on bogie_L; its links are modelled in the robot's own frame.
    const carrier = index.get(name.replace('track', 'bogie'));
    meshes.push({ name, primitives: byMaterial(rig.faces.filter((f) => f.bone === name), false), weights: [0, 0], extras: { targetNames: ['halfLink', 'fullLink'], linkPitch: +(rig.pitch * unit).toFixed(5) } });
    nodes.push({ name, mesh: meshes.length - 1, translation: place(joints[carrier].at.map((v) => -v)) });
    (nodes[carrier].children ??= []).push(nodes.length - 1);
    belts.push(nodes.length - 1);
  }
  nodes.push({ name: rig.id, children: roots });

  // --- clips
  const animations = rig.clips.map((clip) => {
    const channels = [], clipSamplers = [];
    const track = (node, pathName, times, values, type) => {
      const flat = new Float32Array(values.flat());
      clipSamplers.push({ input: add(new Float32Array(times), 'SCALAR', { min: [times[0]], max: [times[times.length - 1]] }), output: add(flat, type), interpolation: 'LINEAR' });
      channels.push({ sampler: clipSamplers.length - 1, target: { node, path: pathName } });
    };
    const times = clip.frames.map((_, i) => (i / (clip.frames.length - 1)) * clip.duration);
    joints.forEach((j, node) => {
      const poses = clip.frames.map((f) => f.joints[j.name] || {});
      const lanes = [
        ['translation', 'VEC3', poses.map((p) => place(j.move.map((v, k) => v + (p.move ? p.move[k] : 0)))), 2e-6],
        ['rotation', 'VEC4', poses.map((p) => quat(p.rx ?? j.local, p.ry)), 4e-5],
        ['scale', 'VEC3', poses.map((p) => (p.scale ? [p.scale[0], p.scale[2], p.scale[1]] : [1, 1, 1])), 2e-4],
      ];
      for (const [name, type, values, tolerance] of lanes) {
        const rest = name === 'scale' ? [1, 1, 1] : nodes[node][name];
        if (values.every((v) => v.every((x, k) => Math.abs(x - rest[k]) <= tolerance))) continue;
        const slim = thin(times, values, tolerance);
        track(node, name, slim.times, slim.values, type);
      }
    });
    if (clip.links) {
      // Each link moves to the next one's place, then the belt snaps back: the links are alike, so nobody can tell.
      const t = [], w = [], step = clip.duration / clip.links, snap = 1e-4;
      for (let i = 0; i < clip.links; i++) {
        t.push(i * step, (i + 0.5) * step, (i + 1) * step - snap);
        w.push([0, 0], [1, 0], [0, 1]);
      }
      t.push(clip.duration);
      w.push([0, 0]);
      for (const node of belts) track(node, 'weights', t, w, 'SCALAR');
    }
    return { name: clip.name, channels, samplers: clipSamplers };
  });

  const clips = rig.clips.map((c) => ({ name: c.name, duration: +c.duration.toFixed(3), loop: c.loop, ...(c.travel ? { travel: +(c.travel * unit).toFixed(4) } : {}), ...(c.apex ? { apex: +(c.apex * unit).toFixed(4) } : {}), ...(c.events ? { events: Object.fromEntries(Object.entries(c.events).map(([k, v]) => [k, +v.toFixed(3)])) } : {}) }));
  animations.forEach((a, i) => (a.extras = clips[i]));
  const skins = [{ joints: joints.map((_, i) => i), inverseBindMatrices: add(inverse, 'MAT4'), skeleton: index.get('root') }];
  const file = writeGlb(rig.id, {
    asset: { version: '2.0', generator: 'tiny-town assets-next kit' },
    scene: 0,
    scenes: [{ nodes: [nodes.length - 1] }],
    nodes, meshes, skins, animations, materials, textures, images, samplers, accessors, bufferViews: views,
    buffers: [{ byteLength: offset }],
  }, chunks);
  return {
    triangles, vertices, bytes: file.length,
    materials: materials.map((m) => m.name),
    drawCalls: meshes.reduce((a, m) => a + m.primitives.length, 0),
    joints: joints.length,
    linkPitch: +(rig.pitch * unit).toFixed(5),
    clips,
    min: lo.map((x) => +x.toFixed(4)), max: hi.map((x) => +x.toFixed(4)),
  };
}
