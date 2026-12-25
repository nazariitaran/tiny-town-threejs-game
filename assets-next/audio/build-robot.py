#!/usr/bin/env python3
"""Build the robot's sounds, assets-next/out/audio/robot/*.mp3 and sounds.json.

    python3 assets-next/audio/build-robot.py    # from the repo root

Every sound is synthesised here, with no recordings. Needs numpy, scipy and ffmpeg. Seeded, so a rebuild gives the
same sounds.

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

def ring_noise(n, lo, hi, slope=0.0):
    """Noise that repeats after n samples: random phases on the loop's own harmonics."""
    f = np.fft.rfftfreq(n, 1 / SR)
    level = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4) * np.maximum(f, 20) ** slope
    x = np.fft.irfft(level * np.exp(2j * np.pi * rng.random(len(f))), n)
    return x / np.sqrt(np.mean(x ** 2))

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

def rubber(size=1.0):
    """A block of rubber put down: a dull knock that dies at once. A bigger one is lower, but keeps enough over 200 Hz
    for a laptop's speakers."""
    return struck(0.16 * size ** 0.5, [(118 / size, 0.8, 0.02 * size), (235 / size ** 0.5, 0.75, 0.02 * size), (390 / size ** 0.5, 0.4, 0.014 * size)], 0.012 * size, 200, 1400, 0.7)

def steel(size=1.0, ring=1.0):
    """A thick steel part, damped by what it is bolted to. The tones are a free bar's, so they do not make a chord."""
    f = 620 / size
    return struck(0.3, [(f, 1, 0.035 * ring), (f * 2.76, 0.6, 0.022 * ring), (f * 5.4, 0.28, 0.012 * ring), (f * 3.9, 0.2, 0.016 * ring)], 0.004, 900, 5000, 0.45)


# ---- loops ------------------------------------------------------------------------------------

def motor():
    """An electric motor through a gearbox. Every tone fits the loop a whole number of times."""
    n = 2 * SR
    t = np.arange(n) / SR
    wobble = 0.05 * np.sin(2 * np.pi * 3 * t) + 0.03 * np.sin(2 * np.pi * 5.5 * t + 1)
    x = sum(a * np.sin(2 * np.pi * f * t + f / 92 * wobble + p) for f, a, p in [(92, 0.5, 0), (184, 0.6, 1), (276, 0.45, 2), (368, 0.24, 0.5), (552, 0.1, 1.7)])
    whine = (1 + 0.35 * np.sin(2 * np.pi * 11.5 * t)) * (0.10 * np.sin(2 * np.pi * 736 * t + 8 * wobble) + 0.035 * np.sin(2 * np.pi * 1104 * t + 12 * wobble))
    return x + whine + 0.16 * ring_noise(n, 120, 900, -0.5)

LINKS = 32
def tracks():
    """Rubber links laid one after another, with now and then a light metal tick from the pins. 16 links a second."""
    n = 2 * SR
    loop = np.zeros(n)
    ticks = [steel(rng.uniform(0.38, 0.5), 0.6) for _ in range(9)]
    knocks = [rubber(rng.uniform(0.6, 0.75)) for _ in range(9)]
    t = seconds(0.09)
    for i in range(LINKS):
        at = (i + rng.normal(0, 0.05)) * 2 / LINKS
        pad = band(rng.normal(size=len(t)), 180, 1100) * bump(t, 0.003, 0.016)
        ring_add(loop, pad / np.max(np.abs(pad)) * rng.uniform(0.4, 0.62), at)
        ring_add(loop, knocks[rng.integers(9)] * rng.uniform(0.45, 0.7), at)
        ring_add(loop, ticks[rng.integers(9)] * rng.uniform(0.03, 0.12) * (1.6 if i % 4 == 0 else 1), at + 0.012)
    return loop + 0.035 * ring_noise(n, 150, 900, -0.3)

def scrub():
    """Rubber dragged sideways: grainy, because it sticks and lets go."""
    n = 2 * SR
    grain = np.zeros(n)
    at = 0.0
    while at < 2:
        t = seconds(rng.uniform(0.03, 0.07))
        ring_add(grain, np.sin(np.pi * t / t[-1]) ** 2 * rng.uniform(0.3, 1), at)
        at += rng.uniform(0.018, 0.05)
    return ring_noise(n, 260, 1300, -0.4) * (0.25 + grain)


# ---- one-shots --------------------------------------------------------------------------------

def crouch():
    t = seconds(0.3)
    env = np.sin(np.pi * np.clip(t / 0.3, 0, 1)) ** 0.7
    f = 330 - 130 * (t / 0.3) ** 0.8
    servo = sweep(f) + 0.5 * sweep(2 * f) + 0.25 * sweep(3 * f)
    air = band(rng.normal(size=len(t)), 500, 2200)
    return env * (0.5 * servo + 0.5 * air)

def plant(i):
    return layers(0.4, (rubber(1.35 + 0.15 * i), 0, 0), (steel(1.5 - 0.15 * i, 0.9), -11, 0.004), (rubber(0.8), -10, 0.022))

def launch(i):
    """The valve opens, the piston runs out, the springs ring after it."""
    t = seconds(0.75)
    air = rng.normal(size=len(t))
    hiss = band(air, 900, 4200) * bump(t, 0.006, 0.075) + 0.8 * band(air, 300, 1300) * bump(t, 0.012, 0.13)
    thump = sweep(80 + 120 * np.exp(-t / 0.045)) * bump(t, 0.004, 0.09)
    depth = 1 + 0.06 * np.exp(-t / 0.2) * np.sin(2 * np.pi * 17 * t)
    spring = sum(a * sweep(f * [1, 1.06][i] * depth) * np.exp(-t / d) for f, a, d in [(196, 1, 0.2), (311, 0.6, 0.15), (523, 0.35, 0.1), (830, 0.16, 0.06)])
    return layers(0.75, (hiss / np.max(np.abs(hiss)), -4, 0), (thump, -3, 0), (spring * (1 - np.exp(-t / 0.01)), -17, 0.05), (steel(1.9 - 0.2 * i, 1.2), -13, 0.19))

def land(i):
    """Tracks first, then the body coming down on its shocks."""
    t = seconds(0.35)
    thud = sweep(62 + 110 * np.exp(-t / 0.05)) * bump(t, 0.003, 0.07)
    settle = band(rng.normal(size=len(t)), 250, 1100) * bump(t, 0.03, 0.07)
    rattle = [(steel(rng.uniform(0.6, 0.9), 0.8), -20 - 3 * k, 0.03 + 0.055 * k + rng.uniform(0, 0.015)) for k in range(3)]
    tail = np.minimum(1, (0.35 - t) / 0.08)
    # The two tracks never touch at quite the same moment.
    return layers(
        0.6,
        (rubber(1.9 + 0.12 * i), 0, 0), (rubber(1.6 + 0.12 * i), -4, rng.uniform(0.012, 0.022)),
        (steel(2.2 - 0.15 * i, 1.3), -10, 0.004), (thud * tail, -7, 0),
        (settle * tail / np.max(np.abs(settle)), -13, 0.05), *rattle,
    )


# ---- files ------------------------------------------------------------------------------------

def measure(path):
    """Loudest momentary loudness (LUFS) with silence padded on, and the true peak (dBTP)."""
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'apad=pad_dur=0.6,ebur128=peak=true:framelog=verbose', '-v', 'verbose', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return max(float(v) for v in re.findall(r'\bM:\s*(-?[\d.]+)', log)), float(re.findall(r'Peak:\s*(-?[\d.]+)', log)[-1])

def write(name, x, target, loop):
    x = x - np.mean(x)
    if not loop:
        x = sosfilt(butter(2, 40, 'highpass', fs=SR, output='sos'), x)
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
    loops = {name: {'file': write(name, make(), level, True), 'start': PAD, 'length': 2} for name, make, level in [('motor', motor, -27), ('tracks', tracks, -26), ('scrub', scrub, -27)]}
    loops['tracks']['links'] = LINKS
    shots = {
        'crouch': [write('crouch', crouch(), -30, False)],
        'plant': [write(f'plant-{i + 1}', plant(i), -27, False) for i in range(2)],
        'launch': [write(f'launch-{i + 1}', launch(i), -23, False) for i in range(2)],
        'land': [write(f'land-{i + 1}', land(i), -22, False) for i in range(3)],
    }
    with open(os.path.join(OUT, 'sounds.json'), 'w') as f:
        json.dump({'loops': loops, 'shots': shots}, f, indent=2)
        f.write('\n')
