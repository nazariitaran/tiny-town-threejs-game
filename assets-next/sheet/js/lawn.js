// Grass to drive over: ground that stays sharp close up, and real blades around the camera only. The blades are one
// fixed set of clumps that wraps round as the camera moves, so they cost the same in a field of any size.
import { THREE, texturedGrass } from './stage.js';
import { OBSTACLES } from './playground.js';

const METRES = 8;
const m = (metres) => metres / METRES;
/** The average of the grass texture, and the lawn's colour, both linear. */
const AVERAGE = [0.206, 0.501, 0.151], GREEN = [0.225, 0.44, 0.112];
/** clumps in a square twice `reach` across, in metres; no clump is drawn beyond reach. */
export const BLADES = { off: null, medium: { clumps: 2000, reach: 7.5 }, high: { clumps: 4800, reach: 10 } };
const PER_CLUMP = 7, CLUMP = m(0.2);
const TALL = m(0.17), WIDE = m(0.021);
/** One repeat of the fine texture. */
const FINE = m(1.7);
/** The map of pressed grass: cells across, and the size of one. It is a window that moves with the model and wraps. */
const CELLS = 256, CELL = m(0.125), SPAN = CELLS * CELL;
/** Seconds for pressed grass to stand up again, and how often the map is worked through. */
const RECOVER = 12, TICK = 1 / 12;
/** The tracks from the robot's middle: aside, half their width and half their length on the ground. */
const TRACK = { aside: 0.7565, half: 0.19, long: 0.68 };

function sequence(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** Blades seen from above, as brightness around 1; it repeats. */
function fineTexture() {
  const size = 512, random = sequence(77);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.fillStyle = 'rgb(70 70 70)';
  pen.fillRect(0, 0, size, size);
  pen.lineCap = 'round';
  const strokes = 9000;
  for (let i = 0; i < strokes; i++) {
    const x = random() * size, y = random() * size, turn = random() * 2 * Math.PI, long = 9 + 17 * random(), bend = (random() - 0.5) * 9;
    const light = Math.round(70 + 120 * (i / strokes) ** 0.7 + 55 * (random() - 0.5));
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    pen.strokeStyle = `rgb(${light} ${light} ${light})`;
    pen.lineWidth = 1.2 + 1.5 * random();
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const [px, py] = [x + ox, y + oy];
        if (px < -40 || py < -40 || px > size + 40 || py > size + 40) continue;
        pen.beginPath();
        pen.moveTo(px, py);
        pen.quadraticCurveTo(px + (c * long) / 2 - s * bend, py + (s * long) / 2 + c * bend, px + c * long, py + s * long);
        pen.stroke();
      }
    }
  }
  const { data } = pen.getImageData(0, 0, size, size);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += data[i];
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return { texture, mean: sum / (data.length / 4) / 255 };
}

/** Large soft patches, the same for the ground and for what grows on it. */
const PATCHES = `
  float lawnHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float lawnNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(lawnHash(i), lawnHash(i + vec2(1, 0)), f.x), mix(lawnHash(i + vec2(0, 1)), lawnHash(i + vec2(1, 1)), f.x), f.y);
  }
  vec3 lawnColour(vec2 p) {
    float n = 0.62 * lawnNoise(p * 1.1 + 40.0) + 0.38 * lawnNoise(p * 3.7 + 90.0);
    return vec3(${GREEN.join(', ')}) * mix(vec3(0.8, 0.86, 0.86), vec3(1.2, 1.13, 1.06), smoothstep(0.2, 0.8, n));
  }`;
/** Pressed grass and bare spots at p; nothing outside the window. */
const PRESSED = `
  uniform sampler2D pressed;
  uniform vec2 window;
  vec2 lawnPressed(vec2 p) {
    vec2 off = abs(p - window) / ${(SPAN / 2).toFixed(4)};
    return texture2D(pressed, p / ${SPAN.toFixed(4)}).rg * step(max(off.x, off.y), 0.97);
  }`;

function closeGround(uniforms, fine) {
  const flat = texturedGrass();
  const material = new THREE.MeshStandardMaterial({ name: 'lawn-ground', map: flat.map, normalMap: flat.normalMap, normalScale: new THREE.Vector2(0.3, -0.3), roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { fine: { value: fine.texture } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 lawnAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlawnAt = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 lawnAt;\nuniform sampler2D fine;${PATCHES}${PRESSED}`)
      .replace(
        '#include <map_fragment>',
        `vec3 broad = texture2D(map, vMapUv).rgb / vec3(${AVERAGE.join(', ')});
        // Two sizes at an angle to each other hide the repeat.
        float near = texture2D(fine, lawnAt / ${FINE.toFixed(4)}).r;
        float far = texture2D(fine, mat2(0.8, 0.6, -0.6, 0.8) * lawnAt / ${(FINE * 2.7).toFixed(4)}).r;
        float blades = mix(near, far, 0.35) / ${fine.mean.toFixed(4)};
        float track = lawnPressed(lawnAt).r;
        diffuseColor.rgb = lawnColour(lawnAt) * mix(vec3(1.0), broad, 0.3) * mix(1.0, blades, 0.85) * (1.0 - 0.4 * track);`,
      );
  };
  return material;
}

/** A handful of blades: position is (across, up the blade 0 to 1, 0), root is where each stands and which way it faces. */
function clump() {
  const random = sequence(5);
  const position = [], root = [], shape = [], index = [];
  for (let b = 0; b < PER_CLUMP; b++) {
    const a = random() * 2 * Math.PI, r = CLUMP * Math.sqrt(random()), face = random() * 2 * Math.PI, tall = 0.62 + 0.6 * random(), lean = 0.25 + 0.55 * random();
    const first = position.length / 3;
    for (const [across, up] of [[-1, 0], [1, 0], [-0.72, 0.5], [0.72, 0.5], [0, 1]]) {
      position.push(across, up, 0);
      root.push(Math.cos(a) * r, Math.sin(a) * r, face);
      shape.push(tall, lean);
    }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3, first + 2, first + 3, first + 4);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  // Without one three.js shades the faces flat.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('root', new THREE.Float32BufferAttribute(root, 3));
  geometry.setAttribute('shape', new THREE.Float32BufferAttribute(shape, 2));
  geometry.setIndex(index);
  return geometry;
}

function bladeMaterial(uniforms) {
  const material = new THREE.MeshStandardMaterial({ name: 'lawn-blades', roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 root;
        attribute vec2 shape;
        attribute vec4 clump;
        uniform vec2 middle, jet, jetWay;
        uniform float reach, time, wind, blast;
        varying vec3 lawnTint;
        ${PATCHES}${PRESSED}`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace(
        '#include <begin_vertex>',
        `// Each clump stands at the one of its places, a square apart, that is nearest the middle.
        vec2 home = middle + mod(clump.xy - middle + reach, 2.0 * reach) - reach;
        float c = cos(clump.z), s = sin(clump.z), up = position.y;
        vec2 at = home + mat2(c, s, -s, c) * root.xy * (0.8 + 0.5 * clump.w);
        vec2 press = lawnPressed(at);
        float edge = 1.0 - smoothstep(0.62, 0.98, distance(at, middle) / reach);
        float tall = ${TALL.toFixed(5)} * shape.x * (0.75 + 0.5 * clump.w) * edge * (1.0 - smoothstep(0.25, 0.6, press.g));
        float face = root.z + clump.z;
        vec2 side = vec2(cos(face), sin(face)), lean = vec2(-side.y, side.x) * shape.y;
        float gust = sin(time * 1.7 + dot(at, vec2(5.1, 3.3))) + 0.5 * sin(time * 4.3 + dot(at, vec2(13.0, -9.0)) + clump.w * 6.0);
        lean += vec2(0.8, 0.6) * (0.12 + 0.13 * gust) * wind;
        // The boosters blow it flat behind them, and it flutters.
        vec2 off = at - jet;
        float along = dot(off, jetWay), across = dot(off, vec2(-jetWay.y, jetWay.x));
        float blown = blast * smoothstep(-0.05, 0.05, along) * (1.0 - smoothstep(0.1, 0.6, along)) * exp(-across * across * 60.0);
        lean += jetWay * blown * (2.2 + 0.5 * sin(time * 47.0 + clump.w * 30.0));
        lean += normalize(lean + 0.001) * 2.6 * press.r;
        // It bends over without growing longer.
        float bent = length(lean), stand = 1.0 / sqrt(1.0 + bent * bent * up);
        float wide = ${WIDE.toFixed(5)} * (1.0 + 0.9 * smoothstep(0.3, 1.6, distance(at, cameraPosition.xz))) * step(1e-5, tall);
        vec3 transformed = vec3(at.x, 0.0, at.y);
        transformed.xz += side * position.x * wide * 0.5 + lean * up * up * tall * stand;
        transformed.y += up * tall * stand;
        // Dark at the root and pale at the tip, which is what tells one blade from the next.
        lawnTint = lawnColour(at) * mix(0.55, 1.42 + 0.3 * (clump.w - 0.5), up) * mix(vec3(1.0), vec3(1.1, 1.02, 0.8), up * shape.y) * (1.0 - 0.35 * press.r);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 lawnTint;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = lawnTint;')
      // Both faces of a blade are lit as the lawn is.
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  return material;
}

/** What the tracks have pressed (red) and what stands on the grass (green), in a window that follows the model. */
function pressedMap() {
  const data = new Uint8Array(CELLS * CELLS * 2);
  const texture = new THREE.DataTexture(data, CELLS, CELLS, THREE.RGFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  const boxes = OBSTACLES.filter((b) => !b.bottom).map((b) => ({ ...b, c: Math.cos(b.turn || 0), s: Math.sin(b.turn || 0) }));
  const middle = new THREE.Vector2();
  let cx = NaN, cz = NaN, solid = true, due = 0;
  const wrap = (i) => ((i % CELLS) + CELLS) % CELLS;
  const slot = (i, k) => 2 * (wrap(k) * CELLS + wrap(i));
  function fresh(i, k) {
    const x = (i + 0.5) * CELL, z = (k + 0.5) * CELL, n = slot(i, k);
    data[n] = 0;
    data[n + 1] = solid && boxes.some((b) => Math.abs((x - b.x) * b.c - (z - b.z) * b.s) < b.w / 2 + m(0.05) && Math.abs((x - b.x) * b.s + (z - b.z) * b.c) < b.d / 2 + m(0.05)) ? 255 : 0;
  }
  /** Cells that come into the window forget what they held on the other side of it. */
  function shift(x, z) {
    const nx = Math.round(x / CELL), nz = Math.round(z / CELL), half = CELLS / 2;
    if (nx === cx && nz === cz) return;
    const all = !(Math.abs(nx - cx) < half && Math.abs(nz - cz) < half);
    for (let k = nz - half; k < nz + half; k++) {
      const row = all || k < cz - half || k >= cz + half;
      if (row) for (let i = nx - half; i < nx + half; i++) fresh(i, k);
      else {
        for (let i = nx - half; i < Math.min(nx + half, cx - half); i++) fresh(i, k);
        for (let i = Math.max(nx - half, cx + half); i < nx + half; i++) fresh(i, k);
      }
    }
    cx = nx;
    cz = nz;
    middle.set(cx * CELL, cz * CELL);
    texture.needsUpdate = true;
  }
  return {
    texture, middle,
    reset(obstacles) {
      solid = obstacles;
      cx = cz = NaN;
    },
    update({ x, y, z, heading, phase }, dt) {
      shift(x, z);
      due += dt;
      if (due > TICK) {
        const less = Math.round((255 * due) / RECOVER);
        for (let n = 0; n < data.length; n += 2) if (data[n]) data[n] = Math.max(0, data[n] - less);
        due = 0;
        texture.needsUpdate = true;
      }
      const lying = phase === 'down' || phase === 'rise';
      if (!dt || phase === 'air' || phase === 'fall' || (y > m(0.1) && !lying)) return;
      const c = Math.cos(heading), s = Math.sin(heading), r = Math.ceil(m(1.2) / CELL);
      for (let k = cz - r; k <= cz + r; k++) {
        for (let i = cx - r; i <= cx + r; i++) {
          const dx = ((i + 0.5) * CELL - x) * METRES, dz = ((k + 0.5) * CELL - z) * METRES;
          const ahead = Math.abs(dx * s + dz * c), aside = Math.abs(dx * c - dz * s);
          const over = lying ? dx * dx + dz * dz < 0.9 : ahead < TRACK.long && Math.abs(aside - TRACK.aside) < TRACK.half;
          if (over) data[slot(i, k)] = 255;
        }
      }
      texture.needsUpdate = true;
    },
  };
}

export function createLawn(scene, floor) {
  const fine = fineTexture(), map = pressedMap();
  const uniforms = {
    pressed: { value: map.texture }, window: { value: map.middle }, middle: { value: new THREE.Vector2() }, reach: { value: 1 },
    time: { value: 0 }, wind: { value: 1 }, blast: { value: 0 }, jet: { value: new THREE.Vector2() }, jetWay: { value: new THREE.Vector2(0, -1) },
  };
  const ground = closeGround(uniforms, fine);
  const geometry = clump(), material = bladeMaterial(uniforms);
  const blades = new THREE.Mesh(geometry, material);
  blades.position.y = floor;
  blades.receiveShadow = true;
  blades.frustumCulled = false;
  blades.visible = false;
  scene.add(blades);
  const look = new THREE.Vector3();
  let kind = 'off';

  return {
    /** The material for the ground under it all. */
    ground,
    setKind(name) {
      if (name === kind) return;
      kind = name;
      const plan = BLADES[name];
      if (!plan) return;
      const random = sequence(23), side = Math.ceil(Math.sqrt(plan.clumps)), reach = m(plan.reach), step = (2 * reach) / side;
      const places = new Float32Array(side * side * 4);
      for (let i = 0; i < side * side; i++) places.set([((i % side) + random()) * step, (Math.floor(i / side) + random()) * step, random() * 2 * Math.PI, random()], i * 4);
      geometry.dispose();
      geometry.setAttribute('clump', new THREE.InstancedBufferAttribute(places, 4));
      geometry.instanceCount = side * side;
      uniforms.reach.value = reach;
    },
    setVisible: (on) => (blades.visible = on && !!BLADES[kind]),
    reset: (obstacles) => map.reset(obstacles),
    calm: (on) => (uniforms.wind.value = on ? 0 : 1),
    update(state, camera, dt) {
      uniforms.time.value = (uniforms.time.value + dt) % 1000;
      map.update(state, dt);
      // Most of the set stands in front of the camera, where it is seen.
      camera.getWorldDirection(look).setY(0).normalize();
      uniforms.middle.value.set(camera.position.x, camera.position.z).addScaledVector({ x: look.x, y: look.z }, uniforms.reach.value * 0.82);
      uniforms.jetWay.value.set(-Math.sin(state.heading), -Math.cos(state.heading));
      uniforms.jet.value.set(state.x, state.z).addScaledVector(uniforms.jetWay.value, m(0.7));
      uniforms.blast.value = (state.burn ?? 0) * Math.max(0, 1 - state.y / m(1.5));
    },
    dispose() {
      blades.removeFromParent();
      geometry.dispose();
      material.dispose();
      ground.dispose();
      fine.texture.dispose();
      map.texture.dispose();
    },
  };
}
