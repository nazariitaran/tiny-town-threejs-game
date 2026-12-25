#!/usr/bin/env python3
"""Build the robot's sounds, assets-next/out/audio/robot/*.mp3 and sounds.json.

    python3 assets-next/audio/build-robot.py    # from the repo root

Every sound is synthesised here, with no recordings: a small toy, so light plastic and nothing heavy. Needs numpy, scipy
and ffmpeg. Seeded, so a rebuild gives the same sounds.

Loops are made periodic rather than cross-faded. Each file holds its loop with PAD seconds of itself on either side, so
playback can loop from PAD for the loop's length without meeting the MP3's own padding.
"""
import json, os, re, subprocess, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, sosfilt

ROOT = os.getcwd()
OUT = os.path.join(ROOT, 'assets-next', 'out', 'audio', 'robot')
SR = 44100
PAD = 0.1
rng = np.random.default_rng(7)


# ---- tools ------------------------------------------------------------------------------------

def seconds(t):
    return np.arange(int(round(t * SR))) / SR

def band(x, lo, hi, order=2):
    return sosfiltfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)

def ring_add(loop, x, at):
    np.add.at(loop, (int(at * SR) + np.arange(len(x))) % len(loop), x)

def layers(length, *parts):
    out = np.zeros(int(length * SR))
    for x, db, at in parts:
        i = int(at * SR)
        x = x[: len(out) - i]
        out[i:i + len(x)] += x * 10 ** (db / 20)
    return out

def sweep(f):
    return np.sin(2 * np.pi * np.cumsum(f) / SR)

def bump(t, attack, decay):
    return (1 - np.exp(-t / attack)) * np.exp(-t / decay)

def struck(length, tones, contact, lo, hi, noise):
    """A struck part: its own tones [(Hz, level, decay s)], and the scrape of the contact itself."""
    t = seconds(length)
    ring = sum(a * np.sin(2 * np.pi * f * rng.uniform(0.985, 1.015) * t + rng.uniform(0, 1)) * np.exp(-t / d) for f, a, d in tones)
    grit = band(rng.normal(size=len(t)), lo, hi) * bump(t, 0.0006, contact)
    x = ring * (1 - np.exp(-t / 0.0008)) + noise * grit / np.max(np.abs(grit))
    x *= np.minimum(1, (length - t) / 0.02)
    return x / np.max(np.abs(x))

def plastic(size=1.0, ring=1.0):
    """A hollow plastic part knocked: a few short, dull tones. A bigger one is lower."""
    f = 720 / size
    return struck(0.14, [(f, 1, 0.013 * ring), (f * 1.83, 0.75, 0.01 * ring), (f * 2.9, 0.35, 0.007 * ring)], 0.005, 900, 4200, 0.6)

def rubber(size=1.0):
    """A small rubber pad put down."""
    return struck(0.1, [(300 / size, 1, 0.012 * size), (520 / size, 0.4, 0.008 * size)], 0.006, 300, 1500, 0.5)

def coil(length, low, high, rise, wobble, decay):
    """A small spring let go: its note slides up while it shivers."""
    t = seconds(length)
    f = low + (high - low) * (1 - np.exp(-t / rise))
    f = f * (1 + 0.09 * np.exp(-t / (decay * 1.2)) * np.sin(2 * np.pi * wobble * t))
    x = sweep(f) + 0.45 * sweep(f * 2) + 0.2 * sweep(f * 3.02)
    return x * bump(t, 0.004, decay) * np.minimum(1, (length - t) / 0.05)


# ---- loops ------------------------------------------------------------------------------------

LINKS = 32
def tracks():
    """Small links pattering past, 16 a second."""
    loop = np.zeros(2 * SR)
    pads = [rubber(rng.uniform(0.85, 1.1)) for _ in range(9)]
    pins = [plastic(rng.uniform(0.55, 0.75), 0.6) for _ in range(9)]
    for i in range(LINKS):
        at = (i + rng.normal(0, 0.05)) * 2 / LINKS
        ring_add(loop, pads[rng.integers(9)] * rng.uniform(0.5, 0.8), at)
        ring_add(loop, pins[rng.integers(9)] * rng.uniform(0.12, 0.3), at + 0.01)
    return loop

# ---- one-shots --------------------------------------------------------------------------------

def crouch():
    """A hobby servo: zip."""
    t = seconds(0.17)
    k = t / 0.17
    f = 420 + 520 * np.sin(np.pi * np.minimum(1, k * 1.15) / 2) - 160 * k ** 4
    buzz = sum(np.sin(2 * np.pi * np.cumsum(f * n) / SR + n) / n ** 1.3 for n in range(1, 6))
    teeth = 1 + 0.35 * sweep(f / 7)
    grit = band(rng.normal(size=len(t)), 900, 2600)
    return np.sin(np.pi * k) ** 0.5 * (buzz * teeth + 0.18 * grit / np.std(grit))

def plant(i):
    return layers(0.2, (plastic(1.15 - 0.12 * i), 0, 0), (rubber(1.1), -3, 0.002), (plastic(0.8, 0.8), -9, 0.021))

def launch(i):
    """A pop, a puff of air, and the spring singing after it."""
    t = seconds(0.12)
    pop = sweep(230 + 330 * np.exp(-t / 0.018)) * bump(t, 0.002, 0.026)
    t2 = seconds(0.3)
    air = band(rng.normal(size=len(t2)), 700, 2800) * bump(t2, 0.005, 0.05)
    spring = coil(0.55, 230 * [1, 1.07][i], 520 * [1, 1.07][i], 0.1, 19 + 2 * i, 0.13)
    return layers(0.6, (pop, 0, 0), (air / np.max(np.abs(air)), -7, 0), (spring / np.max(np.abs(spring)), -4, 0.012), (plastic(0.9), -10, 0.004))

def land(i):
    """Down on both tracks, a little bounce, and loose plastic settling."""
    hops = [0, 0.014 + 0.004 * i, 0.088 + 0.008 * i, 0.103 + 0.008 * i, 0.158 + 0.01 * i]
    parts = [(plastic(1.35 - 0.07 * k + rng.uniform(-0.06, 0.06)), [-1, -4, -8, -11, -15][k], at) for k, at in enumerate(hops)]
    parts += [(rubber(1.45), 0, 0), (rubber(1.2), -8, hops[2])]
    jiggle = coil(0.3, 300, 250, 0.08, 24, 0.07)
    return layers(0.42, *parts, (jiggle / np.max(np.abs(jiggle)), -15, 0.02))

def knock(i):
    """Bumping into something."""
    return layers(0.22, (plastic(1.25 - 0.15 * i, 1.2), 0, 0), (rubber(1.3), -4, 0.001), (plastic(0.75), -12, 0.03))


def boost():
    """Boosters blowing: a soft low roar that flutters, with a little air over it."""
    n = 2 * SR
    f = np.fft.rfftfreq(n, 1 / SR)
    spectrum = np.fft.rfft(rng.normal(size=n))
    roar = 1 / (1 + (np.maximum(f, 1) / 260) ** 1.7) * (f > 55)
    air = 0.05 * np.exp(-(((f - 1100) / 700) ** 2))
    t = seconds(2)
    flutter = 1 + sum(a * np.sin(2 * np.pi * k * t + p) for k, a, p in [(9.5, 0.1, 0), (14, 0.08, 1), (23, 0.07, 2)])
    return np.fft.irfft(spectrum * (roar + air), n) * flutter

def ignite():
    """A gas ring catching: whoomp."""
    t = seconds(0.5)
    whoomp = sweep(62 + 70 * np.exp(-t / 0.07)) * bump(t, 0.02, 0.1)
    puff = band(rng.normal(size=len(t)), 120, 900)
    return whoomp + 0.7 * puff / np.std(puff) * bump(t, 0.03, 0.11)

def splutter():
    """The last drops: three small puffs."""
    x = np.zeros(int(0.6 * SR))
    for at, size in [(0, 1), (0.13, 0.7), (0.29, 0.45)]:
        t = seconds(0.16)
        puff = band(rng.normal(size=len(t)), 130, 750)
        i = int(at * SR)
        x[i:i + len(t)] += size * puff / np.std(puff) * bump(t, 0.008, 0.03)
    return x

def splash():
    """Into the pond: a slap of water and a spray that falls back in drops."""
    t = seconds(0.9)
    slap = band(rng.normal(size=len(t)), 250, 1400)
    spray = band(rng.normal(size=len(t)), 900, 4200)
    x = slap / np.std(slap) * bump(t, 0.02, 0.09) + 0.35 * spray / np.std(spray) * bump(t, 0.09, 0.2)
    for _ in range(9):
        at, pitch = rng.uniform(0.2, 0.75), rng.uniform(480, 1150)
        d = seconds(0.07)
        drop = np.sin(2 * np.pi * pitch * d * (1 + 3 * d)) * np.exp(-d / 0.016)
        i = int(at * SR)
        x[i:i + len(d)] += 0.45 * drop[: len(x) - i]
    return x


def rustle(i):
    """Through a bush: many small dry leaves brushed one after another, over a soft swish."""
    length = 0.42 + 0.05 * i
    t = seconds(length)
    swell = np.sin(np.pi * (t / length) ** 0.6) ** 1.5
    swish = band(rng.normal(size=len(t)), 1300, 4200)
    x = 0.4 * swish / np.std(swish) * swell
    for _ in range(46):
        at = length * rng.beta(1.7, 2.4) * 0.9
        d = seconds(rng.uniform(0.008, 0.03))
        lo = rng.uniform(1200, 3200)
        leaf = band(rng.normal(size=len(d)), lo, lo * 1.9, 1) * np.sin(np.pi * np.arange(len(d)) / len(d))
        k = int(at * SR)
        leaf = leaf[: len(x) - k]
        x[k:k + len(leaf)] += rng.uniform(0.6, 2.2) * leaf / np.std(leaf)
    return x


def swing(i):
    """A knocked swing: its chains rattle, link on link, and its hooks give a small dry creak as it goes up."""
    length = 0.75 + 0.1 * i
    t = seconds(length)
    x = np.zeros(len(t))
    for _ in range(26):
        at = length * rng.beta(1.1, 3.2) * 0.85
        d = seconds(0.09)
        k = int(at * SR)
        link = sum(rng.uniform(0.4, 1) * np.sin(2 * np.pi * f * d + rng.uniform(0, 6)) * np.exp(-d / rng.uniform(0.008, 0.028)) for f in rng.uniform(1500, 5200, 4))
        link = link[: len(x) - k]
        x[k:k + len(link)] += rng.uniform(0.3, 1) * (1 - 0.6 * at / length) * link
    creak = np.sin(2 * np.pi * np.cumsum(420 + 130 * np.sin(np.pi * t / length)) / SR)
    grain = band(rng.normal(size=len(t)), 20, 60, 1)
    swell = np.sin(np.pi * np.clip((t - 0.12) / (length - 0.15), 0, 1)) ** 2
    return x + 0.35 * creak * np.clip(grain / np.std(grain), 0, 2) * swell


def horn(length, low):
    """A small car's horn: two reeds a third apart, rounded off, with a soft start."""
    t = seconds(length)
    x = np.zeros(len(t))
    for f, a in [(low, 1), (low * 1.26, 0.8)]:
        phase = 2 * np.pi * np.cumsum(f * (1 - 0.05 * np.exp(-t / 0.012))) / SR
        x += a * sum(np.sin(n * phase + 0.7 * n) * (0.35 + np.exp(-((n * f - 1150) / 750) ** 2)) / n ** 0.75 for n in range(1, 9))
    return x * (1 - np.exp(-t / 0.007)) * np.minimum(1, (length - t) / 0.035)

def beeps(*notes):
    """Presses of the horn: (start, length) each."""
    return layers(max(at + d for at, d in notes) + 0.04, *[(horn(d, 415), 0, at) for at, d in notes])


# ---- files ------------------------------------------------------------------------------------

def measure(path):
    """Loudest momentary loudness (LUFS) with silence padded on, and the true peak (dBTP)."""
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'apad=pad_dur=0.6,ebur128=peak=true:framelog=verbose', '-v', 'verbose', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return max(float(v) for v in re.findall(r'\bM:\s*(-?[\d.]+)', log)), float(re.findall(r'Peak:\s*(-?[\d.]+)', log)[-1])

def write(name, x, target, loop):
    x = x - np.mean(x)
    if not loop:
        x = sosfilt(butter(2, 110, 'highpass', fs=SR, output='sos'), x)
        fade = int(0.03 * SR)
        x[-fade:] *= np.linspace(1, 0, fade) ** 2
    else:
        pad = int(PAD * SR)
        x = np.concatenate([x[-pad:], x, x[:pad]])
    path = os.path.join(OUT, name + '.mp3')
    x = x / np.max(np.abs(x)) * 0.5
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, 'a.wav')
        for _ in range(2):
            wavfile.write(wav, SR, x.astype(np.float32))
            loud, peak = measure(wav)
            x = x * 10 ** (min(target - loud, -1.5 - peak) / 20)
        wavfile.write(wav, SR, x.astype(np.float32))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-q:a', '4', '-map_metadata', '-1', path], check=True)
    loud, peak = measure(path)
    print(f'{name:10} {len(x) / SR:5.2f} s  {loud:6.1f} LUFS  {peak:5.1f} dBTP  {os.path.getsize(path) / 1024:5.1f} kB')
    return name + '.mp3'

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    loops = {name: {'file': write(name, make(), level, True), 'start': PAD, 'length': 2} for name, make, level in [('tracks', tracks, -28)]}
    shots = {
        'crouch': [write('crouch', crouch(), -31, False)],
        'plant': [write(f'plant-{i + 1}', plant(i), -29, False) for i in range(2)],
        'launch': [write(f'launch-{i + 1}', launch(i), -25, False) for i in range(2)],
        'land': [write(f'land-{i + 1}', land(i), -25, False) for i in range(3)],
        'bump': [write(f'bump-{i + 1}', knock(i), -26, False) for i in range(2)],
    }
    # Last, so that the sounds above keep the random numbers they were made with.
    loops['boost'] = {'file': write('boost', boost(), -29, True), 'start': PAD, 'length': 2}
    shots |= {'ignite': [write('ignite', ignite(), -27, False)], 'splutter': [write('splutter', splutter(), -30, False)]}
    shots |= {'splash': [write('splash', splash(), -25, False)]}
    shots |= {'rustle': [write(f'rustle-{i + 1}', rustle(i), -29, False) for i in range(3)]}
    shots |= {'swing': [write(f'swing-{i + 1}', swing(i), -28, False) for i in range(2)]}
    shots |= {'honk': [write('honk-1', beeps((0, 0.2)), -28, False), write('honk-2', beeps((0, 0.11), (0.19, 0.17)), -28, False)]}
    shots |= {'blare': [write('blare-1', beeps((0, 0.85)), -24, False), write('blare-2', beeps((0, 0.13), (0.2, 0.13), (0.4, 0.6)), -24, False)]}
    with open(os.path.join(OUT, 'sounds.json'), 'w') as f:
        json.dump({'loops': loops, 'shots': shots}, f, indent=2)
        f.write('\n')
