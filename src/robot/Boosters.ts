/**
 * What the robot's boosters look like while they burn: flames, glowing nozzles, their light on the ground, and smoke.
 * The driver says where they are (jets) and how hard they burn; nothing here decides anything.
 */
import * as THREE from 'three';
import { createSeededRandom } from '../utils/random';
import type { Jet, RobotState } from './driver';

const PUFFS = 512;
/** Puffs from each nozzle: a second at full thrust, and more for each unit driven, or a fast trail breaks up. */
const RATE = 20;
const PER_UNIT = 55;
/** Drops in a splash. */
const DROPS = 170;
/** The shade of a leaf or a petal; what is over it is its slant. */
const LEAF = 4;
/** Seconds for a hot nozzle to lose most of its glow. */
const COOL = 0.55;
const SHINE = 0.5;
/** Among the tips of the grass, or the blades would speckle it. */
const SHINE_RISE = 0.017;

const FLAME_VERTEX = /* glsl */ `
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
  }`;
const FLAME_FRAGMENT = /* glsl */ `
  uniform vec3 hot, cool;
  uniform float strength, burn;
  varying float along, facing;
  void main() {
    float body = smoothstep(0.0, 0.55, facing) * (1.0 - smoothstep(0.55, 1.0, along));
    gl_FragColor = vec4(mix(hot, cool, smoothstep(0.0, 0.6, along + 0.45 * (1.0 - facing))), body * strength * min(1.0, burn * 2.0));
  }`;
const SMOKE_VERTEX = /* glsl */ `
  attribute float size, alpha, shade;
  attribute vec3 tint;
  uniform float scale;
  varying float a, s;
  varying vec3 own;
  void main() {
    a = alpha;
    s = shade;
    own = tint;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * seen;
    // Seen from behind, the trail would fill the picture.
    a *= smoothstep(0.15, 0.7, gl_Position.w);
    gl_PointSize = size * scale * projectionMatrix[1][1] / gl_Position.w;
  }`;
/** shade: up to 1 is grey smoke, 2 a blue spark, 3 water, from 4 a leaf in a colour of its own. */
const SMOKE_FRAGMENT = /* glsl */ `
  uniform float daylight;
  varying float a, s;
  varying vec3 own;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    if (d > 1.0) discard;
    float light = 0.5 - 0.35 * p.y;
    vec3 grey = mix(vec3(0.62, 0.61, 0.62), vec3(0.93, 0.92, 0.90), light) * min(s, 1.0) * daylight;
    vec3 colour = mix(grey, vec3(0.25, 0.80, 1.0), step(1.5, s));
    colour = mix(colour, vec3(0.80, 0.92, 0.97) * daylight, step(2.5, s));
    float soft = 1.0 - smoothstep(0.0, 1.0, d);
    if (s > 3.5) {
      // A leaf: narrow, its slant its own.
      float slant = s * 40.0;
      vec2 q = mat2(cos(slant), sin(slant), -sin(slant), cos(slant)) * p;
      if (abs(q.y) > 0.5 * (1.0 - q.x * q.x)) discard;
      colour = own * daylight;
      soft = 1.0;
    }
    gl_FragColor = vec4(colour, a * soft);
  }`;
const SHINE_FRAGMENT = /* glsl */ `
  uniform float strength;
  varying vec2 vUv;
  void main() {
    float d = length(vUv * 2.0 - 1.0);
    gl_FragColor = vec4(vec3(0.31, 0.77, 1.0) * strength * pow(max(0.0, 1.0 - d), 2.0), 1.0);
  }`;

interface Flame {
  holder: THREE.Group;
  outer: THREE.Mesh;
  core: THREE.Mesh;
  glow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  burn: { value: number };
  radius: number;
  due: number;
}
interface Puff {
  at: THREE.Vector3;
  v: THREE.Vector3;
  age: number;
  life: number;
  from: number;
  to: number;
  alpha: number;
  shade: number;
  tint: THREE.Color;
  /** Pull of gravity, in units a second squared; smoke rises. */
  fall: number;
  /** The fastest it falls, in units a second. */
  sink: number;
}
/** A handful of leaves or petals: how many, the ring and heights they come from, their push and drift, and how they fall. */
export interface Bits {
  count: number;
  inner: number;
  outer: number;
  low: number;
  high: number;
  out: number;
  up: number;
  vx: number;
  vz: number;
  size: number;
  life: number;
  sink: number;
}
interface PuffKind {
  speed: number;
  spread: number;
  life: number;
  grow: number;
  alpha: number;
  shade: number;
  ahead: number;
}

const TRAIL: PuffKind = { speed: 0.35, spread: 0.12, life: 0.8, grow: 4.2, alpha: 0.3, shade: 1, ahead: 8 };
const BURST: PuffKind = { speed: 0.5, spread: 0.45, life: 0.7, grow: 4.2, alpha: 0.5, shade: 1, ahead: 1.5 };
const SPARK: PuffKind = { speed: 0.9, spread: 0.7, life: 0.3, grow: 0.12, alpha: 1, shade: 2, ahead: 2 };
const COUGH: PuffKind = { speed: 0.18, spread: 0.1, life: 1.2, grow: 3.6, alpha: 0.5, shade: 0.72, ahead: 1 };
const COLD = new THREE.Color(0.01, 0.06, 0.3);
const HOT = new THREE.Color(0.45, 0.9, 1);
const FORWARD = new THREE.Vector3(0, 0, 1);

export class Boosters {
  private readonly root = new THREE.Group();
  private readonly random = createSeededRandom(11);
  private readonly time = { value: 0 };
  private readonly flames: Flame[];
  private readonly owned: Array<{ dispose(): void }> = [];
  private readonly shine: THREE.Mesh;
  private readonly shineStrength = { value: 0 };
  private readonly daylight = { value: 1 };
  private readonly puffs: Puff[] = Array.from({ length: PUFFS }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), age: 1, life: 0, from: 0, to: 0, alpha: 0, shade: 1, tint: new THREE.Color(), fall: 0, sink: Infinity }));
  private readonly place: THREE.BufferAttribute;
  private readonly size: THREE.BufferAttribute;
  private readonly alpha: THREE.BufferAttribute;
  private readonly shade: THREE.BufferAttribute;
  private readonly tint: THREE.BufferAttribute;
  private next = 0;
  private alive = 0;
  private heat = 0;
  private lit = -1;
  private dry = false;
  private readonly mouth = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly middle = new THREE.Vector3();
  private readonly carried = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, bones: ReadonlyMap<string, THREE.Object3D>, jets: readonly Jet[]) {
    this.root.name = 'fx:robot';
    scene.add(this.root);
    // An open tube along +z, a unit across and long; the shader gives it its shape.
    const tube = this.own(new THREE.CylinderGeometry(1, 1, 1, 18, 14, true).rotateX(Math.PI / 2).translate(0, 0, 0.5));
    const disc = this.own(new THREE.CircleGeometry(1, 20));
    this.flames = jets.map(({ joint, dir, radius }) => {
      const burn = { value: 0 };
      const holder = new THREE.Group();
      holder.quaternion.setFromUnitVectors(FORWARD, new THREE.Vector3(...dir));
      const outer = new THREE.Mesh(tube, this.flame([0.3, 0.88, 1], [0.05, 0.32, 0.98], 0.95, burn));
      const core = new THREE.Mesh(tube, this.flame([0.96, 1, 1], [0.42, 0.93, 1], 1, burn));
      outer.scale.set(radius, radius, radius * 11);
      core.scale.set(radius * 0.62, radius * 0.62, radius * 6.5);
      const glow = new THREE.Mesh(disc, this.own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false })));
      glow.scale.setScalar(radius * 0.95);
      glow.position.z = -radius * 0.25;
      [glow, outer, core].forEach((mesh, i) => {
        mesh.name = 'fx:flame';
        mesh.renderOrder = i + 1;
        mesh.frustumCulled = false;
        mesh.visible = false;
        holder.add(mesh);
      });
      bones.get(joint)?.add(holder);
      return { holder, outer, core, glow, burn, radius, due: 0 };
    });

    // A lamp would make every material in town compile again; its pool of light on the ground is all that shows of one.
    this.shine = new THREE.Mesh(
      this.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
      this.own(new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SHINE_FRAGMENT, uniforms: { strength: this.shineStrength }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })),
    );
    this.shine.name = 'fx:robot-shine';
    this.shine.visible = false;
    this.root.add(this.shine);

    const cloud = this.own(new THREE.BufferGeometry());
    const attribute = (name: string, n: number): THREE.BufferAttribute => {
      const data = new THREE.BufferAttribute(new Float32Array(PUFFS * n), n).setUsage(THREE.DynamicDrawUsage);
      cloud.setAttribute(name, data);
      return data;
    };
    this.place = attribute('position', 3);
    this.size = attribute('size', 1);
    this.alpha = attribute('alpha', 1);
    this.shade = attribute('shade', 1);
    this.tint = attribute('tint', 3);
    const scale = { value: 1 };
    const smoke = new THREE.Points(cloud, this.own(new THREE.ShaderMaterial({ vertexShader: SMOKE_VERTEX, fragmentShader: SMOKE_FRAGMENT, uniforms: { scale, daylight: this.daylight }, transparent: true, depthWrite: false })));
    smoke.name = 'fx:robot-smoke';
    smoke.frustumCulled = false;
    smoke.renderOrder = 4;
    const buffer = new THREE.Vector2();
    smoke.onBeforeRender = (renderer) => {
      scale.value = renderer.getDrawingBufferSize(buffer).y;
    };
    this.root.add(smoke);
  }

  /** `base`: the height of ground level; `night`: 0 day to 1 night. */
  update(state: Readonly<RobotState>, base: number, night: number, dt: number): void {
    if (dt <= 0) return;
    const { burn, vx, vz } = state;
    this.time.value = (this.time.value + dt) % 1000;
    this.daylight.value = 1 - 0.68 * night;
    const t = this.time.value;
    this.heat = Math.max(burn, this.heat * Math.exp(-dt / COOL));
    // The last of the fuel burns unevenly.
    const gasp = state.fuel < 0.14 ? 0.72 + 0.28 * Math.sign(Math.sin(t * 47) + Math.sin(t * 29)) : 1;
    const started = this.lit >= 0 && state.lit > this.lit;
    const emptied = state.dry && !this.dry;
    this.lit = state.lit;
    this.dry = state.dry;
    this.carried.set(vx, 0, vz).multiplyScalar(0.35);
    this.middle.set(0, 0, 0);
    const on = burn * gasp;
    for (const flame of this.flames) {
      flame.burn.value = on;
      flame.outer.visible = flame.core.visible = on > 0.02;
      flame.glow.visible = this.heat > 0.02;
      if (!flame.glow.visible && !started && !emptied) continue;
      flame.glow.material.opacity = Math.min(1, this.heat * 1.3);
      flame.glow.material.color.lerpColors(COLD, HOT, this.heat ** 3);
      flame.holder.updateWorldMatrix(true, false);
      flame.holder.getWorldPosition(this.mouth);
      this.way.copy(FORWARD).applyQuaternion(flame.holder.getWorldQuaternion(this.turn));
      this.middle.add(this.mouth).addScaledVector(this.way, flame.radius * 9);
      if (started) {
        for (let i = 0; i < 7; i += 1) this.puff(flame, BURST);
        for (let i = 0; i < 4; i += 1) this.puff(flame, SPARK);
      }
      if (emptied) for (let i = 0; i < 3; i += 1) this.puff(flame, COUGH);
      flame.due += burn * (RATE + PER_UNIT * Math.hypot(vx, vz)) * dt;
      for (; flame.due > 1; flame.due -= 1) this.puff(flame, TRAIL);
    }
    this.shine.visible = on > 0.02;
    if (this.shine.visible) {
      this.middle.divideScalar(this.flames.length);
      const high = Math.max(0, this.middle.y - base);
      this.shine.position.set(this.middle.x, base + SHINE_RISE, this.middle.z);
      this.shine.scale.setScalar(0.5 + 1.5 * high);
      this.shineStrength.value = SHINE * (0.35 + 0.65 * night) * on * (0.9 + 0.1 * Math.sin(t * 53)) * Math.max(0, 1 - high * 1.4);
    }
    this.move(base, dt);
  }

  /** Water thrown up where the robot falls in; `y`: the water's height. */
  splash(x: number, y: number, z: number): void {
    for (let i = 0; i < DROPS; i += 1) {
      const p = this.fresh();
      const turn = this.random() * Math.PI * 2;
      const out = 0.1 + 0.32 * this.random();
      const from = 0.05 + 0.08 * this.random();
      p.at.set(x + Math.cos(turn) * from, y + 0.005, z + Math.sin(turn) * from);
      p.v.set(Math.cos(turn) * out, 0.35 + 0.75 * this.random(), Math.sin(turn) * out);
      p.life = 0.55 + 0.35 * this.random();
      p.from = 0.004 + 0.007 * this.random() ** 2;
      p.to = p.from;
      p.alpha = 1;
      p.shade = 3;
      p.fall = 2.6;
    }
  }

  /** Leaves and petals that come off a plant. */
  scatter(x: number, z: number, bits: Bits, colours: readonly string[]): void {
    const { random } = this;
    for (let i = 0; i < bits.count; i += 1) {
      const p = this.fresh();
      const turn = random() * Math.PI * 2;
      const from = bits.inner + (bits.outer - bits.inner) * random();
      p.at.set(x + Math.cos(turn) * from, bits.low + (bits.high - bits.low) * random(), z + Math.sin(turn) * from);
      const out = bits.out * (0.3 + 0.7 * random());
      p.v.set(Math.cos(turn) * out + bits.vx, bits.up * (0.3 + 0.7 * random()), Math.sin(turn) * out + bits.vz);
      p.life = bits.life * (0.7 + 0.5 * random());
      p.from = bits.size * (0.7 + 0.6 * random());
      p.to = p.from;
      p.alpha = 1;
      p.shade = LEAF + random();
      p.tint.set(colours[Math.floor(random() * colours.length)]).convertLinearToSRGB();
      p.fall = 0.9;
      p.sink = bits.sink;
    }
  }

  dispose(): void {
    for (const { holder } of this.flames) holder.removeFromParent();
    for (const thing of this.owned) thing.dispose();
    this.scene.remove(this.root);
  }

  private own<T extends { dispose(): void }>(thing: T): T {
    this.owned.push(thing);
    return thing;
  }

  private flame(hot: readonly [number, number, number], cool: readonly [number, number, number], strength: number, burn: { value: number }): THREE.ShaderMaterial {
    return this.own(
      new THREE.ShaderMaterial({
        vertexShader: FLAME_VERTEX,
        fragmentShader: FLAME_FRAGMENT,
        transparent: true,
        depthWrite: false,
        uniforms: { time: this.time, burn, seed: { value: this.random() * 6 }, strength: { value: strength }, hot: { value: new THREE.Color(...hot) }, cool: { value: new THREE.Color(...cool) } },
      }),
    );
  }

  private fresh(): Puff {
    const p = this.puffs[this.next];
    this.next = (this.next + 1) % PUFFS;
    p.age = 0;
    p.sink = Infinity;
    this.alive = PUFFS;
    return p;
  }

  private puff(flame: Flame, kind: PuffKind): void {
    const { random } = this;
    const p = this.fresh();
    p.at.copy(this.mouth).addScaledVector(this.way, flame.radius * kind.ahead * (0.7 + 0.5 * random()));
    p.v.copy(this.way).multiplyScalar(kind.speed * (0.7 + 0.6 * random())).add(this.carried);
    p.v.x += (random() - 0.5) * kind.spread;
    p.v.y += (random() - 0.5) * kind.spread + 0.03;
    p.v.z += (random() - 0.5) * kind.spread;
    p.life = kind.life * (0.7 + 0.6 * random());
    p.from = flame.radius * 1.3;
    p.to = flame.radius * kind.grow;
    p.alpha = kind.alpha;
    p.shade = kind.shade > 1 ? kind.shade : kind.shade * (0.94 + 0.06 * random());
    p.fall = -0.06;
  }

  private move(base: number, dt: number): void {
    if (this.alive === 0) return;
    const slow = Math.exp(-2.6 * dt);
    this.alive = 0;
    for (let i = 0; i < PUFFS; i += 1) {
      const p = this.puffs[i];
      p.age += dt;
      const k = Math.min(1, p.age / (p.life || 1));
      if (k < 1) {
        this.alive += 1;
        if (p.fall < 0) p.v.multiplyScalar(slow);
        p.v.y = Math.max(p.v.y - p.fall * dt, -p.sink);
        p.at.addScaledVector(p.v, dt);
        p.at.y = Math.max(p.at.y, base + 0.004);
      }
      this.place.setXYZ(i, p.at.x, p.at.y, p.at.z);
      this.size.setX(i, k < 1 ? p.from + (p.to - p.from) * Math.sqrt(k) : 0);
      this.alpha.setX(i, p.alpha * (p.shade >= LEAF ? Math.min(1, 4 - 4 * k) : (1 - k) * Math.min(1, k * 12)));
      this.shade.setX(i, p.shade);
      this.tint.setXYZ(i, p.tint.r, p.tint.g, p.tint.b);
    }
    for (const attribute of [this.place, this.size, this.alpha, this.shade, this.tint]) attribute.needsUpdate = true;
  }
}
