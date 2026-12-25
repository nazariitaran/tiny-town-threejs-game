import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { onSeat, patchSwingShader, SEATS } from '../fx/swingSeats';
import { createGlbLoader, loadNormalised } from '../testing/gltfNode';
import { LOOKS, type LookId } from '../catalog/looks';
import { cellToWorld, footprintCentreWorld, PLOT_DEPTH, PLOT_WIDTH } from '../game/config';
import { createGameBus } from '../game/events';
import { TownEditor } from '../town/TownEditor';
import { TownState } from '../town/TownState';
import type { Rotation } from '../town/types';
import { createSeededRandom } from '../utils/random';
import { METRES, type RobotState } from './driver';
import { SwingRides } from './SwingRides';

const state = (over: Partial<RobotState>): RobotState => ({ x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 0, tracks: [0, 0], phase: 'ground', impact: 0, bumps: 0, burn: 0, fuel: 1, dry: false, lit: 0, ...over });

function townWithSwing(rotation: Rotation) {
  const town = new TownState(PLOT_WIDTH, PLOT_DEPTH);
  const editor = new TownEditor(town, createGameBus(), createSeededRandom(1));
  expect(editor.apply({ type: 'place-object', kind: 'swing', cell: { x: 20, z: 20 }, rotation }, 'swing').ok).toBe(true);
  const object = [...town.objects()][0];
  const at = { x: 0, z: 0 };
  footprintCentreWorld(object.anchor, [2, 1], rotation, at);
  expect(Math.hypot(at.x - cellToWorld(object.anchor).x, at.z - cellToWorld(object.anchor).z)).toBeLessThan(0.5);
  return { town, at };
}

/** Drives through at `speed` m/s; the farthest turn of either seat, whether one went over the top, and what is left after `rest` seconds. */
function ride(rotation: Rotation, speed: number, calm = false, rest = 30) {
  const { town, at } = townWithSwing(rotation);
  const swings = new SwingRides(town, 'town');
  const yaw = (rotation * Math.PI) / 2;
  const way = [Math.sin(yaw), Math.cos(yaw)];
  const turns = (): number[] => (swings as unknown as { swings: Array<{ turn: number[] }> }).swings[0].turn;
  const v = speed / METRES;
  let most = 0;
  for (let t = 0; t < 1.6 / v + rest; t += 1 / 60) {
    const along = Math.min(0.8, -0.8 + v * t);
    swings.update(state({ x: at.x + way[0] * along, z: at.z + way[1] * along, heading: yaw, vx: along < 0.8 ? way[0] * v : 0, vz: along < 0.8 ? way[1] * v : 0 }), 1 / 60, calm);
    most = Math.max(most, ...turns().map(Math.abs));
  }
  return { most, struck: swings.struck, left: Math.max(...turns().map(Math.abs)) };
}

describe('swings the robot drives through', () => {
  it('go right round at its top speed, whichever way they face', () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const { most, struck } = ride(rotation, 6.5, false, 3);
      expect(struck).toBeGreaterThan(0);
      expect(most).toBeGreaterThan(3);
    }
  });

  it('are only pushed aside when it is slow, or when things are to keep calm', () => {
    expect(ride(0, 1.5).most).toBeLessThan(2);
    expect(ride(0, 6.5, true).most).toBeLessThan(2.5);
  });

  it('come to rest', () => {
    expect(ride(0, 6.5).left).toBe(0);
  });

  it('take their seats and chains, and nothing of the frame', async () => {
    const load = await createGlbLoader();
    for (const look of ['town', 'classic'] as LookId[]) {
      const model = await loadNormalised(load, LOOKS[look].models.swing);
      const seats = SEATS[look];
      const v = new THREE.Vector3();
      let lowest = Infinity;
      let sides = 0;
      model.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        const position = mesh.geometry.getAttribute('position');
        const index = mesh.geometry.index!;
        for (let i = 0; i < index.count; i += 3) {
          const on = [0, 1, 2].map((k) => {
            v.fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(mesh.matrixWorld);
            const seat = onSeat(seats, v.x, v.y);
            if (seat) {
              lowest = Math.min(lowest, v.y);
              sides |= v.x < 0 ? 1 : 2;
            }
            return seat;
          });
          expect(new Set(on).size, `${look} triangle ${i / 3}`).toBe(1); // none is torn
        }
      });
      expect(sides).toBe(3);
      expect(Math.abs(lowest - seats.seat)).toBeLessThan(0.02);
    }
  });

  it('patches the shader three.js has', () => {
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader };
    patchSwingShader(shader, SEATS.town);
    expect(shader.vertexShader).toContain('seatTurned * objectNormal.yz');
  });
});
