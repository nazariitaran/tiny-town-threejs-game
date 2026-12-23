import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/** Pulls the add-on's sky towards grey and dims it, so its fill sits beside a sun of 3.0. */
const SATURATION = 0.35;
const GAIN = 0.5;
/** What the sky sees below the horizon: sunlit grass, linear radiance. */
const GROUND: readonly [number, number, number] = [0.13, 0.2, 0.1];

/** Fill light and reflections from a clear sky over grass; the sun's disc is left out, as the key light is the sun. */
export function createSkyEnvironment(renderer: THREE.WebGLRenderer, sunDirection: THREE.Vector3): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const world = new THREE.Scene();
  const sky = new Sky();
  sky.scale.setScalar(1000);
  const { uniforms } = sky.material;
  uniforms.turbidity.value = 2.2;
  uniforms.rayleigh.value = 1.1;
  uniforms.mieCoefficient.value = 0.004;
  uniforms.mieDirectionalG.value = 0.8;
  uniforms.sunPosition.value.copy(sunDirection);
  uniforms.showSunDisc.value = 0;
  uniforms.cloudCoverage.value = 0.35;
  uniforms.cloudDensity.value = 0.35;
  sky.material.fragmentShader = sky.material.fragmentShader.replace(
    'gl_FragColor = vec4( texColor, 1.0 );',
    `gl_FragColor = vec4(mix(vec3(dot(texColor, vec3(0.2126, 0.7152, 0.0722))), texColor, ${SATURATION}) * ${GAIN}, 1.0);`,
  );
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...GROUND) }),
  );
  ground.position.y = -0.4;
  world.add(sky, ground);
  const texture = pmrem.fromScene(world, 0, 0.1, 2000).texture;
  for (const mesh of [sky, ground]) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  pmrem.dispose();
  return texture;
}
