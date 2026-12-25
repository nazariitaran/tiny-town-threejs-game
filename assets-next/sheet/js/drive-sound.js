// The sounds of a driven model: loops that follow its tracks, and one-shots as it jumps. Only what the driver says it
// is doing decides them, so they hold for any way of moving it.

const LEVEL = 0.9;
/** Seconds for a loop's level and pitch to follow. */
const EASE = 0.05;
/** Belt speed, in game units a second, at which the motor runs at its recorded pitch. */
const PACE = 0.25;
/** The speed difference between the belts at which the rubber drags loudest. */
const DRAG = 0.4;
/** What is heard on entering a phase. Landing is the only way out of the air. */
const CUES = { crouch: 'crouch', push: 'plant', air: 'launch' };

export function createDriveSound(url) {
  let context = null, out = null, meter = null;
  let loops = null, shots = null, loading = null;
  let playing = false, on = true;
  let before = null, turn = 0;
  const played = [];

  async function load() {
    const { loops: wanted, shots: takes } = await (await fetch(`${url}sounds.json`)).json();
    const buffer = async (file) => context.decodeAudioData(await (await fetch(url + file)).arrayBuffer());
    const loopOf = async (name, aside) => {
      const spec = wanted[name];
      const source = context.createBufferSource();
      source.buffer = await buffer(spec.file);
      source.loop = true;
      source.loopStart = spec.start;
      source.loopEnd = spec.start + spec.length;
      const gain = context.createGain(), pan = context.createStereoPanner();
      gain.gain.value = 0;
      pan.pan.value = aside;
      source.connect(gain).connect(pan).connect(out);
      source.start(0, spec.start + (aside > 0 ? spec.length * 0.37 : 0));
      return { source, gain, links: spec.links / spec.length };
    };
    const [motor, left, right, scrub] = await Promise.all([loopOf('motor', 0), loopOf('tracks', -0.35), loopOf('tracks', 0.35), loopOf('scrub', 0)]);
    shots = Object.fromEntries(await Promise.all(Object.entries(takes).map(async ([name, files]) => [name, await Promise.all(files.map(buffer))])));
    loops = { motor, left, right, scrub };
  }

  const ease = (param, value) => param.setTargetAtTime(value, context.currentTime, EASE);
  function follow(loop, level, rate) {
    ease(loop.gain.gain, level);
    if (rate) ease(loop.source.playbackRate, Math.min(3, Math.max(0.1, rate)));
  }
  function hush() {
    if (loops) for (const loop of Object.values(loops)) ease(loop.gain.gain, 0);
  }
  function shoot(name, rate) {
    const takes = shots[name];
    const source = context.createBufferSource();
    source.buffer = takes[turn % takes.length];
    source.playbackRate.value = rate * (1 + 0.03 * ((turn % 3) - 1));
    turn++;
    source.connect(out);
    source.start();
    played.push(name);
  }

  const onHide = () => {
    if (!context) return;
    if (document.hidden || !playing) context.suspend();
    else context.resume();
  };
  document.addEventListener('visibilitychange', onHide);

  return {
    setOn(value) {
      on = value;
      if (out) ease(out.gain, on ? LEVEL : 0);
    },
    start() {
      playing = true;
      before = null;
      if (!context) {
        context = new AudioContext();
        out = context.createGain();
        out.gain.value = on ? LEVEL : 0;
        meter = context.createAnalyser();
        meter.fftSize = 8192;
        out.connect(meter).connect(context.destination);
      }
      context.resume();
      loading ||= load().catch((error) => console.warn(`The driving sounds could not be loaded: ${error.message}`));
    },
    stop() {
      playing = false;
      hush();
      context?.suspend();
    },
    /** dt is the model's own time, real the clock's: slow motion sounds slow, a pause is silent. */
    update(state, dt, real) {
      const last = before;
      if (dt) before = state;
      if (!loops || !playing) return;
      if (!dt || !last || !real) return hush();
      const [left, right] = state.tracks.map((s, i) => (s - last.tracks[i]) / real);
      const slow = dt / real;
      const pace = (Math.abs(left) + Math.abs(right)) / 2, run = pace / PACE;
      const grounded = state.phase !== 'air';
      follow(loops.motor, 0.22 + 0.5 * Math.min(1, run), (0.62 + 0.5 * run / Math.max(slow, 0.01) + (grounded ? 0 : 0.12)) * Math.max(0.5, slow));
      for (const [loop, v] of [[loops.left, left], [loops.right, right]]) {
        const speed = Math.abs(v);
        follow(loop, Math.min(1, speed / 0.12) * (grounded ? 0.6 : 0.18), speed / state.link / loop.links);
      }
      follow(loops.scrub, grounded ? 0.75 * Math.min(1, Math.abs(right - left) / DRAG) ** 1.5 : 0, 0.8 + 0.4 * Math.min(1, run));
      if (state.phase !== last.phase) {
        const name = last.phase === 'air' ? 'land' : CUES[state.phase];
        if (name) shoot(name, Math.max(0.5, slow));
      }
    },
    heard() {
      if (!meter) return null;
      const wave = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(wave);
      const level = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
      return { ready: !!loops, state: context.state, db: +(20 * Math.log10(level + 1e-9)).toFixed(1), played: [...played] };
    },
    dispose() {
      this.stop();
      document.removeEventListener('visibilitychange', onHide);
      context?.close();
    },
  };
}
