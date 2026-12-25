// What a driver's boosters look like while they burn: flames, glowing nozzles, their light on the ground, and smoke.
// The driver says where they are (jets) and how hard they burn; nothing here decides anything.
import { THREE } from './stage.js';

const PUFFS = 420;
/** Puffs from each nozzle: a second at full thrust, and more for each game unit driven, or a fast trail breaks up. */
const RATE = 20, PER_UNIT = 55;
/** Seconds for a hot nozzle to lose most of its glow. */
const COOL = 0.55;
const LIGHT = 0.028;

const FLAME = {
  vertexShader: `
    uniform float time, burn, seed;
    varying float along, facing;
    void main() {
      along = position.z;
      float wave = sin(time * 61.0 + seed - along * 9.0) * 0.6 + sin(time * 97.0 + seed * 2.3 - along * 17.0) * 0.4;
      float belly = (0.86 + 0.5 * along) * pow(1.0 - along, 0.62);
      vec3 p = position;
      p.xy *= belly * (1.0 + 0.16 * wave * along) * (0.6 + 0.4 * burn);
      p.xy += vec2(sin(time * 43.0 + seed), cos(time * 37.0 + seed)) * 0.1 * along * along;
      p.z *= burn * (1.0 + 0.1 * sin(time * 71.0 + seed));
      vec4 seen = modelViewMatrix * vec4(p, 1.0);
      facing = abs(dot(normalize(normalMatrix * vec3(position.xy, 0.25)), normalize(-seen.xyz)));
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: `
    uniform vec3 hot, cool;
    uniform float strength, burn;
    varying float along, facing;
    void main() {
      float body = smoothstep(0.0, 0.55, facing) * (1.0 - smoothstep(0.55, 1.0, along));
      gl_FragColor = vec4(mix(hot, cool, smoothstep(0.0, 0.6, along + 0.45 * (1.0 - facing))), body * strength * min(1.0, burn * 2.0));
    }`,
};
const SMOKE = {
  vertexShader: `
    attribute float size, alpha, shade;
    uniform float scale;
    varying float a, s;
    void main() {
      a = alpha;
      s = shade;
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * seen;
      // Seen from behind, the trail would fill the picture.
      a *= smoothstep(0.15, 0.7, gl_Position.w);
      gl_PointSize = size * scale * projectionMatrix[1][1] / gl_Position.w;
    }`,
  fragmentShader: `
    varying float a, s;
    void main() {
      vec2 p = gl_PointCoord * 2.0 - 1.0;
      float d = dot(p, p);
      if (d > 1.0) discard;
      float light = 0.5 - 0.35 * p.y;
      vec3 grey = mix(vec3(0.62, 0.61, 0.62), vec3(0.93, 0.92, 0.90), light) * s;
      gl_FragColor = vec4(mix(grey, vec3(0.25, 0.80, 1.0), step(1.5, s)), a * (1.0 - smoothstep(0.0, 1.0, d)));
    }`,
};

/** jets: the driver's; bones: the model's joints by name; group: what the model drives around in. */
export function createBoosters(group, bones, jets) {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shared = { time: { value: 0 } };
  // An open tube along +z, a unit across and long; the shader gives it its shape.
  const tube = new THREE.CylinderGeometry(1, 1, 1, 18, 14, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const disc = new THREE.CircleGeometry(1, 20);
  const layer = (hot, cool, strength, own) =>
    new THREE.ShaderMaterial({
      ...FLAME, transparent: true, depthWrite: false,
      uniforms: { time: shared.time, burn: own, seed: { value: random() * 6 }, strength: { value: strength }, hot: { value: new THREE.Color(...hot) }, cool: { value: new THREE.Color(...cool) } },
    });
  const forward = new THREE.Vector3(0, 0, 1);
  const flames = jets.map(({ joint, at, dir, radius }) => {
    const burn = { value: 0 };
    const holder = new THREE.Group();
    holder.position.fromArray(at);
    holder.quaternion.setFromUnitVectors(forward, new THREE.Vector3(...dir));
    const outer = new THREE.Mesh(tube, layer([0.3, 0.88, 1], [0.05, 0.32, 0.98], 0.95, burn));
    const core = new THREE.Mesh(tube, layer([0.96, 1, 1], [0.42, 0.93, 1], 1, burn));
    outer.scale.set(radius, radius, radius * 11);
    core.scale.set(radius * 0.62, radius * 0.62, radius * 6.5);
    outer.renderOrder = 2;
    core.renderOrder = 3;
    const glow = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    glow.scale.setScalar(radius * 0.95);
    glow.position.z = -radius * 0.25;
    glow.renderOrder = 1;
    holder.add(outer, core, glow);
    holder.traverse((mesh) => (mesh.frustumCulled = false));
    bones.get(joint).add(holder);
    return { holder, outer, core, glow, burn, radius, due: 0 };
  });

  const light = new THREE.PointLight('#4fc4ff', 0, 1.2, 2);
  group.add(light);

  const cloud = new THREE.BufferGeometry();
  const data = Object.fromEntries([['position', 3], ['size', 1], ['alpha', 1], ['shade', 1]].map(([name, n]) => {
    const attribute = new THREE.BufferAttribute(new Float32Array(PUFFS * n), n).setUsage(THREE.DynamicDrawUsage);
    cloud.setAttribute(name, attribute);
    return [name, attribute];
  }));
  const scale = { value: 1 };
  const smoke = new THREE.Points(cloud, new THREE.ShaderMaterial({ ...SMOKE, uniforms: { scale }, transparent: true, depthWrite: false }));
  smoke.frustumCulled = false;
  smoke.renderOrder = 4;
  const buffer = new THREE.Vector2();
  smoke.onBeforeRender = (renderer) => (scale.value = renderer.getDrawingBufferSize(buffer).y);
  group.add(smoke);
  const puffs = Array.from({ length: PUFFS }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), age: 1, life: 0, from: 0, to: 0, alpha: 0, shade: 1 }));
  let next = 0;

  const mouth = new THREE.Vector3(), way = new THREE.Vector3(), turn = new THREE.Quaternion(), middle = new THREE.Vector3();
  function locate(flame) {
    flame.holder.updateWorldMatrix(true, false);
    flame.holder.getWorldPosition(mouth);
    group.worldToLocal(mouth);
    way.copy(forward).applyQuaternion(flame.holder.getWorldQuaternion(turn));
  }
  function puff(flame, carried, { speed = 0.35, spread = 0.12, life = 0.8, grow = 4.2, alpha = 0.3, shade = 1, ahead = 8 } = {}) {
    const p = puffs[next];
    next = (next + 1) % PUFFS;
    p.at.copy(mouth).addScaledVector(way, flame.radius * ahead * (0.7 + 0.5 * random()));
    p.v.copy(way).multiplyScalar(speed * (0.7 + 0.6 * random())).add(carried);
    p.v.x += (random() - 0.5) * spread;
    p.v.y += (random() - 0.5) * spread + 0.03;
    p.v.z += (random() - 0.5) * spread;
    Object.assign(p, { age: 0, life: life * (0.7 + 0.6 * random()), from: flame.radius * 1.3, to: flame.radius * grow, alpha, shade: shade * (0.94 + 0.06 * random()) });
  }

  let heat = 0, lit = null, dry = false;
  const carried = new THREE.Vector3();
  const COLD = new THREE.Color(0.01, 0.06, 0.3), HOT = new THREE.Color(0.45, 0.9, 1);

  return {
    update({ burn, fuel, vx, vz, ...state }, dt) {
      if (!dt) return;
      shared.time.value = (shared.time.value + dt) % 1000;
      const t = shared.time.value;
      heat = Math.max(burn, heat * Math.exp(-dt / COOL));
      // The last of the fuel burns unevenly.
      const gasp = fuel < 0.14 ? 0.72 + 0.28 * Math.sign(Math.sin(t * 47) + Math.sin(t * 29)) : 1;
      const started = lit !== null && state.lit > lit, emptied = state.dry && !dry;
      lit = state.lit;
      dry = state.dry;
      carried.set(vx, 0, vz).multiplyScalar(0.35);
      middle.set(0, 0, 0);
      for (const flame of flames) {
        const on = burn * gasp;
        flame.burn.value = on;
        flame.outer.visible = flame.core.visible = on > 0.02;
        flame.glow.visible = heat > 0.02;
        flame.glow.material.opacity = Math.min(1, heat * 1.3);
        flame.glow.material.color.lerpColors(COLD, HOT, heat ** 3);
        locate(flame);
        middle.add(mouth).addScaledVector(way, flame.radius * 9);
        if (started) {
          for (let i = 0; i < 7; i++) puff(flame, carried, { speed: 0.5, spread: 0.45, life: 0.7, grow: 4.2, alpha: 0.5, ahead: 1.5 });
          for (let i = 0; i < 4; i++) puff(flame, carried, { speed: 0.9, spread: 0.7, life: 0.3, grow: 0.12, alpha: 1, shade: 2, ahead: 2 });
        }
        if (emptied) for (let i = 0; i < 3; i++) puff(flame, carried, { speed: 0.18, spread: 0.1, life: 1.2, grow: 3.6, alpha: 0.5, shade: 0.72, ahead: 1 });
        flame.due += burn * (RATE + PER_UNIT * Math.hypot(vx, vz)) * dt;
        for (; flame.due > 1; flame.due--) puff(flame, carried);
      }
      light.position.copy(middle).divideScalar(flames.length);
      light.intensity = LIGHT * burn * gasp * (0.9 + 0.1 * Math.sin(t * 53));

      const slow = Math.exp(-2.6 * dt);
      puffs.forEach((p, i) => {
        p.age += dt;
        const k = Math.min(1, p.age / (p.life || 1));
        if (k < 1) {
          p.v.multiplyScalar(slow);
          p.v.y += 0.06 * dt;
          p.at.addScaledVector(p.v, dt);
          p.at.y = Math.max(p.at.y, 0.004);
        }
        data.position.setXYZ(i, p.at.x, p.at.y, p.at.z);
        data.size.setX(i, k < 1 ? p.from + (p.to - p.from) * Math.sqrt(k) : 0);
        data.alpha.setX(i, p.alpha * (1 - k) * Math.min(1, k * 12));
        data.shade.setX(i, p.shade);
      });
      for (const attribute of Object.values(data)) attribute.needsUpdate = true;
    },
    dispose() {
      for (const { holder, outer, core, glow } of flames) {
        holder.removeFromParent();
        for (const mesh of [outer, core, glow]) mesh.material.dispose();
      }
      tube.dispose();
      disc.dispose();
      cloud.dispose();
      smoke.material.dispose();
      smoke.removeFromParent();
      light.removeFromParent();
      light.dispose();
    },
  };
}
