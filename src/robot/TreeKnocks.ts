/** Trees the robot has run into: each leans away from the blow, swings back and comes to rest. */
import { KNOCKS, knockTree } from '../fx/windSway';

/** Swings a second, and seconds for them to die down. */
const SWINGS = 2.3;
const DIE_DOWN = 0.5;
const OVER = 3;
/** It also rocks sideways, or the camera behind the robot would see nothing of it: how much, and how much faster. */
const ASIDE = 0.7;
const QUICKER = 1.3;

interface Knock {
  x: number;
  z: number;
  dx: number;
  dz: number;
  hard: number;
  age: number;
}

export class TreeKnocks {
  private readonly knocks: Knock[] = Array.from({ length: KNOCKS }, () => ({ x: 0, z: 0, dx: 0, dz: 0, hard: 0, age: Infinity }));

  /** (dx, dz): the way of the blow, a unit long; `hard`: 0 to 1. */
  hit(x: number, z: number, dx: number, dz: number, hard: number): void {
    const same = this.knocks.find((k) => k.age < OVER && k.x === x && k.z === z);
    const knock = same ?? this.knocks.reduce((old, k) => (k.age > old.age ? k : old));
    Object.assign(knock, { x, z, dx, dz, hard, age: 0 });
  }

  update(dt: number): void {
    for (let i = 0; i < KNOCKS; i += 1) {
      const knock = this.knocks[i];
      if (knock.age >= OVER) continue;
      knock.age += dt;
      const left = knock.age < OVER ? knock.hard * Math.exp(-knock.age / DIE_DOWN) : 0;
      const turn = 2 * Math.PI * SWINGS * knock.age;
      const lean = left * Math.sin(turn);
      const aside = ASIDE * left * Math.sin(QUICKER * turn);
      knockTree(i, knock.x, knock.z, knock.dx * lean + knock.dz * aside, knock.dz * lean - knock.dx * aside, left);
    }
  }

  clear(): void {
    for (let i = 0; i < KNOCKS; i += 1) {
      this.knocks[i].age = Infinity;
      knockTree(i, 0, 0, 0, 0, 0);
    }
  }
}
