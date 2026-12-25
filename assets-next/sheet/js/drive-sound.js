// The sounds of a driven model, as a small battery toy's: two electric motors run live, loops for its tracks, and
// one-shots as it jumps and bumps. Only what the driver says it is doing decides them, so they hold for any way of
// moving it.

const LEVEL = 0.9;
/** Seconds for a level or a pitch to follow. */
const EASE = 0.03;
/** Belt speed, in game units a second, of the model at full tilt. */
const PACE = 0.3;
/** The motor's note at that speed. It follows the belt in proportion, so the ear hears the speed. */
const TOP_NOTE = 640;
/** How fast a motor picks up and runs down, in seconds. */
const SPIN_UP = 0.07, SPIN_DOWN = 0.14;
/** Belt acceleration that counts as pulling hard, and belt difference that counts as scrubbing hard, when the driver
 * does not say. */
const PULL = 0.4, DRAG = 0.4;
/** What is heard on entering a phase, and from which. Rolling off an edge is no launch. */
const ALOFT = ['air', 'fall'];
const CUES = { crouch: ['crouch'], push: ['plant'], air: ['launch', 'push'] };

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** A wave with the given level for each harmonic, their phases spread so that it does not spike. */
function wave(context, levels, spread) {
  const real = new Float32Array(levels.length + 1), imag = new Float32Array(levels.length + 1);
  levels.forEach((level, i) => {
    const phase = spread ? 1.9 * i * i : 0;
    real[i + 1] = level * Math.cos(phase);
    imag[i + 1] = level * Math.sin(phase);
  });
  return context.createPeriodicWave(real, imag);
}

/** Two seconds of the same noise every time. */
function hiss(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    data[i] = seed / 2147483648;
  }
  return buffer;
}

/** Everything that sounds, on any audio context, so that a check can render it offline. */
export function createVoice(context, out, loopBuffers, shotBuffers, specs) {
  const gain = (value, to) => {
    const node = context.createGain();
    node.gain.value = value;
    if (to) node.connect(to);
    return node;
  };
  const filter = (type, frequency, q, db, to) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.gain.value = db;
    node.connect(to);
    return node;
  };
  const aside = (value) => {
    const node = context.createStereoPanner();
    node.pan.value = value;
    return node;
  };
  const tone = (shape, to) => {
    const node = context.createOscillator();
    node.setPeriodicWave(shape);
    node.connect(to);
    node.start();
    return node;
  };

  // The commutator buzzes, the gears tick until the ticks run together, the brushes hiss; all of it inside a plastic
  // shell, whose own tones stay put while the motor's climb.
  const buzz = wave(context, [1, 0.62, 0.5, 0.26, 0.2, 0.1, 0.07, 0.04], true);
  const teeth = wave(context, Array.from({ length: 28 }, (_, i) => 1 / (1 + i / 12)), false);
  const turn = wave(context, [1], false);
  const noise = hiss(context);
  function motor(pan, tune) {
    const side = aside(pan);
    side.connect(out);
    let shell = filter('lowpass', 4600, 0.5, 0, side);
    shell = filter('highshelf', 2600, 0, -9, shell);
    shell = filter('peaking', 1500, 1.4, 5, shell);
    shell = filter('peaking', 700, 1.2, 4, shell);
    shell = filter('highpass', 190, 0.6, 0, shell);
    const level = gain(0, shell);
    // Three poles never pull quite alike, so the note throbs once a turn.
    const throb = gain(0.8, level);
    const whine = tone(buzz, gain(0.5, throb));
    // A battery and cheap bearings: the speed is never quite steady, or a long straight would drone.
    const drift = gain(9, whine.detune);
    for (const rate of [0.83, 2.1 + pan]) {
      const sway = tone(turn, drift);
      sway.frequency.value = rate;
    }
    const depth = gain(0.22, throb.gain);
    const rotor = tone(turn, depth);
    const gearLevel = gain(0, level);
    const gears = tone(teeth, gearLevel);
    const brushLevel = gain(0, throb);
    const brushes = filter('bandpass', 1200, 0.9, 0, brushLevel);
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(brushes);
    source.start(0, pan > 0 ? 0.7 : 0);
    return { tune, level, whine, rotor, gears, gearLevel, brushes, brushLevel, spin: 0 };
  }
  const motors = [motor(-0.25, 1), motor(0.25, 1.013)];

  function loop(name, pan) {
    const spec = specs[name], source = context.createBufferSource(), side = aside(pan), level = gain(0, side);
    side.connect(out);
    source.buffer = loopBuffers[name];
    source.loop = true;
    source.loopStart = spec.start;
    source.loopEnd = spec.start + spec.length;
    source.connect(level);
    source.start(0, spec.start + (pan > 0 ? spec.length * 0.37 : 0));
    return { source, level, links: spec.links / spec.length };
  }
  const patter = [loop('tracks', -0.35), loop('tracks', 0.35)];
  const scrub = loop('scrub', 0);
  let count = 0;

  const ease = (param, value) => param.setTargetAtTime(value, context.currentTime, EASE);

  return {
    /** belts in units a second by the clock; load, slip 0 to 1. */
    run({ belts, load, slip, link, grounded, dt }) {
      belts.forEach((belt, i) => {
        const m = motors[i], want = Math.abs(belt);
        m.spin += (want - m.spin) * (1 - Math.exp(-dt / (want > m.spin ? SPIN_UP : SPIN_DOWN)));
        const run = m.spin / PACE;
        const note = Math.max(24, TOP_NOTE * run * m.tune * (1 - 0.05 * load));
        const going = clamp(run / 0.12);
        ease(m.level.gain, going * (0.042 + 0.024 * clamp(run) + 0.036 * load));
        ease(m.whine.frequency, note);
        ease(m.rotor.frequency, note / 6);
        ease(m.gears.frequency, note * 0.37);
        ease(m.gearLevel.gain, 0.5 - 0.22 * clamp(run) + 0.15 * load);
        ease(m.brushes.frequency, clamp(note * 2.6, 700, 2400));
        ease(m.brushLevel.gain, 0.12 + 0.12 * clamp(run) + 0.1 * load);
        const speed = Math.abs(belt);
        ease(patter[i].level.gain, clamp(speed / 0.12) * (grounded ? 0.3 : 0.08));
        ease(patter[i].source.playbackRate, clamp(speed / link / patter[i].links, 0.1, 2.5));
      });
      ease(scrub.level.gain, grounded ? 0.5 * clamp(slip) ** 1.5 : 0);
      ease(scrub.source.playbackRate, 0.85 + 0.3 * clamp(Math.max(...motors.map((m) => m.spin)) / PACE));
    },
    hush() {
      for (const { level } of [...motors, ...patter, scrub]) ease(level.gain, 0);
      for (const m of motors) m.spin = 0;
    },
    shoot(name, rate = 1, loud = 1) {
      const takes = shotBuffers[name], source = context.createBufferSource();
      source.buffer = takes[count % takes.length];
      source.playbackRate.value = rate * (1 + 0.03 * ((count % 3) - 1));
      count++;
      source.connect(gain(loud, out));
      source.start();
    },
    notes: () => motors.map((m) => Math.round(m.whine.frequency.value)),
  };
}

/** Turns the driver's successive states into what a voice should do. */
export function createListener(voice, onShot) {
  let last = null, pull = 0, speeds = [0, 0];
  const shoot = (...shot) => {
    voice.shoot(...shot);
    onShot?.(shot[0]);
  };
  return {
    reset() {
      last = null;
      speeds = [0, 0];
      pull = 0;
    },
    /** dt is the model's own time, real the clock's: slow motion sounds slow, a pause is silent. */
    hear(state, dt, real) {
      if (!dt || !real) return voice.hush();
      const before = last;
      last = state;
      if (!before) return;
      const slow = clamp(dt / real, 0.4);
      const belts = state.tracks.map((s, i) => (s - before.tracks[i]) / real);
      const gather = Math.max(...belts.map((v, i) => (Math.abs(v) - Math.abs(speeds[i])) / real)) / PULL;
      pull += (clamp(gather) - pull) * (1 - Math.exp(-real / 0.08));
      speeds = belts;
      const slip = state.slip ?? Math.abs(belts[1] - belts[0]) / DRAG;
      voice.run({ belts, load: clamp(state.load ?? pull), slip, link: state.link, grounded: !ALOFT.includes(state.phase), dt: real });
      const impact = clamp(state.impact ?? 0.8);
      const landed = ALOFT.includes(before.phase) && state.phase === 'ground';
      // Driving over bumps lands all the time: a light touch is next to nothing, and a little higher.
      if (landed && impact > 0.02) shoot('land', slow * (1.12 - 0.15 * impact), impact);
      if (!landed && (state.bumps ?? 0) > (before.bumps ?? 0)) shoot('bump', slow * (1.1 - 0.12 * impact), impact);
      if (state.phase !== before.phase) {
        const [name, from] = CUES[state.phase] || [];
        if (name && (!from || from === before.phase)) shoot(name, slow);
      }
    },
  };
}

export async function loadSounds(context, url) {
  const { loops, shots } = await (await fetch(`${url}sounds.json`)).json();
  const buffer = async (file) => context.decodeAudioData(await (await fetch(url + file)).arrayBuffer());
  const all = async (entries) => Object.fromEntries(await Promise.all(entries));
  const [loopBuffers, shotBuffers] = await Promise.all([
    all(Object.entries(loops).map(async ([name, spec]) => [name, await buffer(spec.file)])),
    all(Object.entries(shots).map(async ([name, files]) => [name, await Promise.all(files.map(buffer))])),
  ]);
  return [loopBuffers, shotBuffers, loops];
}

export function createDriveSound(url) {
  let context = null, out = null, meter = null, loading = null;
  let voice = null, listener = null;
  let playing = false, on = true;
  const played = [];

  const onHide = () => {
    if (!context) return;
    if (document.hidden || !playing) context.suspend();
    else context.resume();
  };
  document.addEventListener('visibilitychange', onHide);

  return {
    setOn(value) {
      on = value;
      if (out) out.gain.setTargetAtTime(on ? LEVEL : 0, context.currentTime, EASE);
    },
    start() {
      playing = true;
      listener?.reset();
      if (!context) {
        context = new AudioContext();
        out = context.createGain();
        out.gain.value = on ? LEVEL : 0;
        meter = context.createAnalyser();
        meter.fftSize = 8192;
        out.connect(meter).connect(context.destination);
      }
      context.resume();
      loading ||= loadSounds(context, url)
        .then((sounds) => {
          voice = createVoice(context, out, ...sounds);
          listener = createListener(voice, (name) => played.push(name));
        })
        .catch((error) => console.warn(`The driving sounds could not be loaded: ${error.message}`));
    },
    stop() {
      playing = false;
      voice?.hush();
      context?.suspend();
    },
    update(state, dt, real) {
      if (playing) listener?.hear(state, dt, real);
    },
    /** For checks: the loudness going out now, the motors' notes and what has been played. */
    heard() {
      if (!meter) return null;
      const samples = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
      return { ready: !!voice, state: context.state, db: +(20 * Math.log10(level + 1e-9)).toFixed(1), notes: voice?.notes(), played: [...played] };
    },
    dispose() {
      this.stop();
      document.removeEventListener('visibilitychange', onHide);
      context?.close();
    },
  };
}
