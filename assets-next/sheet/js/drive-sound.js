// The sounds of a driven model, as a small plastic toy's: its tracks clatter, its
// boosters blow, and one-shots mark its jumps and bumps.
// Only what the driver says it is doing decides them, so they hold for any way of moving it.

const LEVEL = 0.9;
/** Seconds for a level or a pitch to follow. */
const EASE = 0.03;
/** Belt speed, in game units a second, of the model at full tilt. */
const PACE = 0.5;
/** How fast the clatter plays at that speed. It lags behind the belt, or it would turn shrill. */
const TOP_RATE = 1.5;
/** What is heard on entering a phase, and from which. Rolling off an edge is no launch. */
const ALOFT = ['air', 'fall'];
/** Tracks that turn without carrying it are only faintly heard. */
const IDLE = [...ALOFT, 'down', 'rise'];
const CUES = { crouch: ['crouch'], push: ['plant'], air: ['launch', 'push'], rise: ['plant'] };

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Everything that sounds, on any audio context, so that a check can render it offline. */
export function createVoice(context, out, loopBuffers, shotBuffers, specs) {
  const gain = (value, to) => {
    const node = context.createGain();
    node.gain.value = value;
    if (to) node.connect(to);
    return node;
  };
  const aside = (value) => {
    const node = context.createStereoPanner();
    node.pan.value = value;
    return node;
  };
  const muffled = context.createBiquadFilter();
  muffled.type = 'lowpass';
  muffled.frequency.value = 1700;
  muffled.Q.value = 0.5;
  muffled.connect(out);
  function loop(name, pan, to = muffled) {
    const spec = specs[name], source = context.createBufferSource(), side = aside(pan), level = gain(0, side);
    side.connect(to);
    source.buffer = loopBuffers[name];
    source.loop = true;
    source.loopStart = spec.start;
    source.loopEnd = spec.start + spec.length;
    source.connect(level);
    source.start(0, spec.start + (pan > 0 ? spec.length * 0.37 : 0));
    return { source, level };
  }
  const blow = loop('boost', 0, out);
  const patter = [loop('tracks', -0.35), loop('tracks', 0.35)];
  let count = 0;

  const ease = (param, value) => param.setTargetAtTime(value, context.currentTime, EASE);

  return {
    /** belts in units a second by the clock; burn, the boosters' thrust, 0 to 1. */
    run({ belts, grounded, burn }) {
      ease(blow.level.gain, burn);
      ease(blow.source.playbackRate, 0.8 + 0.2 * burn);
      belts.forEach((belt, i) => {
        const speed = Math.abs(belt);
        ease(patter[i].level.gain, clamp(speed / 0.2) * (grounded ? 0.3 : 0.075));
        ease(patter[i].source.playbackRate, clamp(TOP_RATE * (speed / PACE) ** 0.7, 0.1, 2));
      });
    },
    hush() {
      for (const { level } of [blow, ...patter]) ease(level.gain, 0);
    },
    shoot(name, rate = 1, loud = 1) {
      const takes = shotBuffers[name], source = context.createBufferSource();
      source.buffer = takes[count % takes.length];
      source.playbackRate.value = rate * (1 + 0.03 * ((count % 3) - 1));
      count++;
      source.connect(gain(loud, out));
      source.start();
    },
  };
}

/** Turns the driver's successive states into what a voice should do. */
export function createListener(voice, onShot) {
  let last = null;
  const shoot = (...shot) => {
    voice.shoot(...shot);
    onShot?.(shot[0]);
  };
  return {
    reset() {
      last = null;
    },
    /** dt is the model's own time, real the clock's: slow motion sounds slow, a pause is silent. */
    hear(state, dt, real) {
      if (!dt || !real) return voice.hush();
      const before = last;
      last = state;
      if (!before) return;
      const slow = clamp(dt / real, 0.4);
      const belts = state.tracks.map((s, i) => (s - before.tracks[i]) / real);
      voice.run({ belts, grounded: !IDLE.includes(state.phase), burn: state.burn ?? 0 });
      if (state.lit > before.lit) shoot('ignite', slow);
      if (state.dry && !before.dry) shoot('splutter', slow);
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
    /** For checks: the loudness going out now and what has been played. */
    heard() {
      if (!meter) return null;
      const samples = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
      return { ready: !!voice, state: context.state, db: +(20 * Math.log10(level + 1e-9)).toFixed(1), played: [...played] };
    },
    dispose() {
      this.stop();
      document.removeEventListener('visibilitychange', onHide);
      context?.close();
    },
  };
}
