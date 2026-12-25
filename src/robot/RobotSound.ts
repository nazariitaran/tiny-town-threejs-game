/**
 * The robot's sounds, as a small plastic toy's: its tracks clatter, its boosters blow, and one-shots mark its jumps and
 * bumps. Only what the driver says it is doing decides them.
 */
import { assetUrl } from '../game/config';
import type { RobotState } from './driver';
import type { RobotPhase } from './physics';

const URL_BASE = '/assets/robot/sounds/';
const LEVEL = 0.9;
/** Seconds for a level or a pitch to follow. */
const EASE = 0.03;
/** Belt speed, in units a second, at full tilt; and how fast the clatter plays then. It lags behind the belt, or it would turn shrill. */
const PACE = 0.5;
const TOP_RATE = 1.5;

type Shot = 'crouch' | 'plant' | 'launch' | 'land' | 'bump' | 'ignite' | 'splutter' | 'splash' | 'rustle' | 'swing' | 'honk' | 'blare';
interface LoopSpec {
  file: string;
  start: number;
  length: number;
}
interface SoundTable {
  loops: Record<'tracks' | 'boost', LoopSpec>;
  shots: Record<Shot, string[]>;
}
interface SoundLoop {
  source: AudioBufferSourceNode;
  level: GainNode;
}

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const aloft = (phase: RobotPhase): boolean => phase === 'air' || phase === 'fall';

export class RobotSound {
  private readonly out: GainNode;
  private readonly shots = new Map<Shot, AudioBuffer[]>();
  private loops: { boost: SoundLoop; tracks: [SoundLoop, SoundLoop] } | null = null;
  private count = 0;
  private disposed = false;
  private readonly before = { heard: false, phase: 'ground' as RobotPhase, left: 0, right: 0, lit: 0, bumps: 0, dry: false };

  /** `to`: the game's master volume, which also mutes it. */
  constructor(private readonly context: AudioContext, to: AudioNode) {
    this.out = context.createGain();
    this.out.gain.value = LEVEL;
    this.out.connect(to);
    void this.load().catch((error: unknown) => console.warn('[robot] sounds could not be loaded', error));
  }

  update(state: Readonly<RobotState>, dt: number): void {
    const { before } = this;
    const [left, right] = state.tracks;
    if (before.heard && dt > 0) {
      const grounded = !aloft(state.phase) && state.phase !== 'down' && state.phase !== 'rise';
      this.run((left - before.left) / dt, (right - before.right) / dt, grounded, state.burn);
      if (state.lit > before.lit) this.shoot('ignite');
      if (state.dry && !before.dry) this.shoot('splutter');
      const impact = clamp(state.impact);
      const landed = aloft(before.phase) && state.phase === 'ground';
      // Driving over bumps lands all the time: a light touch is next to nothing, and a little higher.
      if (landed && impact > 0.02) this.shoot('land', 1.12 - 0.15 * impact, impact);
      if (!landed && state.bumps > before.bumps) this.shoot('bump', 1.1 - 0.12 * impact, impact);
      if (state.phase !== before.phase) {
        if (state.phase === 'crouch') this.shoot('crouch');
        else if (state.phase === 'push' || state.phase === 'rise') this.shoot('plant');
        else if (state.phase === 'air' && before.phase === 'push') this.shoot('launch');
      }
    }
    before.heard = true;
    before.phase = state.phase;
    before.left = left;
    before.right = right;
    before.lit = state.lit;
    before.bumps = state.bumps;
    before.dry = state.dry;
  }

  splash(): void {
    this.shoot('splash');
    this.before.heard = false;
  }

  /** Leaves brushed or shaken; `rate`: higher for a smaller plant; `loud`: 0 to 1. */
  rustle(rate: number, loud: number): void {
    this.shoot('rustle', rate, loud);
  }

  /** A swing's chains; `loud`: 0 to 1. */
  swing(rate: number, loud: number): void {
    this.shoot('swing', rate, loud);
  }

  /** A car's horn. `pitch`: 0 to 1, one car's own; `loud`: 0 to 1; `pan`: −1 left to 1 right. */
  honk(fedUp: boolean, pitch: number, loud: number, pan: number): void {
    this.shoot(fedUp ? 'blare' : 'honk', 0.88 + 0.26 * pitch, loud, pan);
  }

  dispose(): void {
    this.disposed = true;
    if (this.loops) for (const { source } of [this.loops.boost, ...this.loops.tracks]) source.stop();
    this.loops = null;
    this.out.disconnect();
  }

  private ease(param: AudioParam, value: number): void {
    param.setTargetAtTime(value, this.context.currentTime, EASE);
  }

  private run(left: number, right: number, grounded: boolean, burn: number): void {
    if (!this.loops) return;
    const { boost, tracks } = this.loops;
    this.ease(boost.level.gain, burn);
    this.ease(boost.source.playbackRate, 0.8 + 0.2 * burn);
    for (let i = 0; i < 2; i += 1) {
      const speed = Math.abs(i ? right : left);
      this.ease(tracks[i].level.gain, clamp(speed / 0.2) * (grounded ? 0.3 : 0.075));
      this.ease(tracks[i].source.playbackRate, clamp(TOP_RATE * (speed / PACE) ** 0.7, 0.1, 2));
    }
  }

  private shoot(name: Shot, rate = 1, loud = 1, pan = 0): void {
    const takes = this.shots.get(name);
    if (!takes?.length) return;
    const source = this.context.createBufferSource();
    source.buffer = takes[this.count % takes.length];
    source.playbackRate.value = rate * (1 + 0.03 * ((this.count % 3) - 1));
    this.count += 1;
    const gain = this.context.createGain();
    gain.gain.value = loud;
    const side = this.context.createStereoPanner();
    side.pan.value = pan;
    source.connect(gain).connect(side).connect(this.out);
    source.onended = () => side.disconnect();
    source.start();
  }

  private async load(): Promise<void> {
    const get = async (file: string): Promise<Response> => {
      const response = await fetch(assetUrl(URL_BASE + file));
      if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
      return response;
    };
    const buffer = async (file: string): Promise<AudioBuffer> => this.context.decodeAudioData(await (await get(file)).arrayBuffer());
    const table = (await (await get('sounds.json')).json()) as SoundTable;
    const [tracks, boost] = await Promise.all([
      buffer(table.loops.tracks.file),
      buffer(table.loops.boost.file),
      ...(Object.entries(table.shots) as Array<[Shot, string[]]>).map(async ([name, files]) => {
        this.shots.set(name, await Promise.all(files.map(buffer)));
      }),
    ]);
    if (this.disposed || !tracks || !boost) return;
    const muffled = this.context.createBiquadFilter();
    muffled.type = 'lowpass';
    muffled.frequency.value = 1700;
    muffled.Q.value = 0.5;
    muffled.connect(this.out);
    const { loops } = table;
    this.loops = {
      boost: this.loop(boost, loops.boost, 0, this.out),
      tracks: [this.loop(tracks, loops.tracks, -0.35, muffled), this.loop(tracks, loops.tracks, 0.35, muffled)],
    };
  }

  private loop(buffer: AudioBuffer, spec: LoopSpec, pan: number, to: AudioNode): SoundLoop {
    const { context } = this;
    const side = context.createStereoPanner();
    side.pan.value = pan;
    side.connect(to);
    const level = context.createGain();
    level.gain.value = 0;
    level.connect(side);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = spec.start;
    source.loopEnd = spec.start + spec.length;
    source.connect(level);
    source.start(0, spec.start + (pan > 0 ? spec.length * 0.37 : 0));
    return { source, level };
  }
}
