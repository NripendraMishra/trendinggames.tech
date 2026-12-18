"""Makes the game's recorded sounds (public/sounds) out of raw recordings from Pixabay.
usage: python art/sounds.py <folder with the raw files> public/sounds
Pixabay's licence allows changing them and using them in a game, without a credit, but not handing the raw files on:
keep those out of the repository. Their names there (maker, title, number):
  freesound_community demonic-woman-scream 6333, creepy-distant-laughter 104680, ghost-whispers 6030
  universfield scared-woman-scream 191977, horror-suspense-riser 636236      phobiix frantic-screaming 213549
  scottishperson halloween-scared-woman-scream-01 253233                     neo_panda_25 creepy-woman-cry 407580
  fadingembersaudio creepy-female-ghost-whispers 430175                      pantoman dog-growl 487817
  alesiadavina sharp-ghost-breath 540883, creepy-girl-thank-you-laugh 555970
  mrvailen angry-pitbull-dog-barking 313317                                  fronbondi_skegs reversed-cursed-church-bell 497358
How loud each is in the game, and when it is heard, is in src/recordings.js and src/scares.js.
"""
import subprocess, sys, pathlib
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

RATE = 44100
RAW, OUT = map(pathlib.Path, sys.argv[1:3])
OUT.mkdir(exist_ok=True)
random = np.random.default_rng(7)

def load(part):
    path = next(RAW.glob(f'*{part}*.mp3'))
    data = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    sound = np.frombuffer(data, np.float32).astype(float)
    loud = np.flatnonzero(np.abs(sound) > np.abs(sound).max() * 0.04)
    sound = sound[loud[0]:loud[-1]]  # no silence before the attack
    return sound / np.abs(sound).max()

seconds = lambda n: int(n * RATE)
def cut(x, start, end): return fade(x[seconds(start):seconds(end)].copy(), 0.01, 0.15)
def fade(x, rise, fall):
    a, b = min(seconds(rise), len(x)), min(seconds(fall), len(x))
    x[:a] *= np.linspace(0, 1, a); x[len(x) - b:] *= np.linspace(1, 0, b) ** 2
    return x
def slower(x, times): return resample_poly(x, int(times * 100), 100)  # longer and deeper: a bigger throat
def band(x, kind, hz): return sosfilt(butter(2, hz, kind, fs=RATE, output='sos'), x)
def torn(x, drive): return np.tanh(x * drive) / np.tanh(drive)

def at_ear(x, pan):
    """pan -1 left to 1 right: the far ear hears it later, quieter and duller. pan can change along x."""
    pan = np.broadcast_to(pan, x.shape)
    late = np.pad(band(x, 'lowpass', 1800), (seconds(0.0006), 0))[:len(x)]
    ears = [x * np.sqrt((1 - p) / 2) + late * 0.55 * np.sqrt((1 + p) / 2) for p in (pan, -pan)]
    return np.stack(ears, 1)

def hall(x, length, share):
    t = np.arange(seconds(length)) / RATE
    tail = np.stack([band(random.normal(size=len(t)), 'lowpass', 3500) * np.exp(-5 * t / length) for _ in range(2)], 1)
    tail /= np.sqrt((tail ** 2).sum(0))
    x = np.pad(x, ((0, len(t)), (0, 0)))
    return x + share * np.stack([fftconvolve(x[:, e], tail[:, e])[:len(x)] for e in (0, 1)], 1)

def boom(length=1.3):
    t = np.arange(seconds(length)) / RATE
    return fade(np.sin(2 * np.pi * (34 * t + 60 * (1 - np.exp(-t * 9)) / 9)) * np.exp(-3 * t), 0.003, 0.1)

class Mix:
    def __init__(self, length): self.out = np.zeros((seconds(length), 2))
    def add(self, time, x, gain=1, pan=0, room=None):
        x = at_ear(x, pan) if x.ndim == 1 else x
        if room: x = hall(x, *room)
        start = seconds(time); n = min(len(x), len(self.out) - start)
        self.out[start:start + n] += gain * x[:n]
        return self
    def save(self, name, peak):
        out = self.out / np.abs(self.out).max()
        out = np.tanh(out * 1.3) if peak > 0.6 else out  # rounds off the highest peaks of a scare
        out *= peak / np.abs(out).max()
        pcm = (fade(out[:, 0], 0.01, 0.2), fade(out[:, 1], 0.01, 0.2))
        data = (np.stack(pcm, 1) * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-b:a', '112k', str(OUT / f'{name}.mp3')], input=data, check=True)

demon, scared, frantic, halloween = map(load, ['demonic', 'scared-woman-scream-19', 'frantic', 'halloween'])
cry, whispers, voices, breath = map(load, ['woman-cry', 'ghost-whispers-43', 'ghost-whispers-60', 'ghost-breath'])
distant, girl, growl, pitbull, riser, bell = map(load, ['distant-laughter', 'thank-you', 'dog-growl', 'pitbull', 'suspense-riser', 'church-bell'])
def shriek(mix, time, voice, gain=1, pan=0, depth=1.7):
    """The scream, the same scream from a far bigger throat under it, and a hit in the chest."""
    mix.add(time, torn(voice, 2.5), gain, pan, (1.8, 0.35))
    mix.add(time, torn(slower(voice, depth), 3), gain * 0.6, -pan * 0.5)
    return mix.add(time, boom(), gain * 1.1)

def drawn_in(voice, length): # the scream backwards, swelling: it is sucked towards the listener
    back = hall(at_ear(cut(voice, 0, 1.2), 0), 1.5, 0.8)[::-1][-seconds(length):]
    return back * np.linspace(0, 1, len(back))[:, None] ** 2

knock = band(boom(0.25), 'highpass', 60) + 0.5 * band(fade(random.normal(size=seconds(0.25)), 0.001, 0.24), 'lowpass', 900) * np.exp(-30 * np.arange(seconds(0.25)) / RATE)

def even(x): # quiet sobs brought up near the loud ones
    level = np.sqrt(np.convolve(x[::100] ** 2, np.ones(220) / 220, 'same'))
    return x * np.interp(np.arange(len(x)), np.arange(len(level)) * 100, 1 / (level + 0.03)) * 0.1

SCARE, QUIET = 0.75, 0.5  # peaks

# --- the screams: each begins with its attack, the game plays it the moment she is there ---
shriek(Mix(3.6), 0, scared, 1, 0.7).save('scream-window', SCARE)
shriek(Mix(4.6), 0, scared, 1, 0, 2.2).save('scream-ahead', SCARE)
shriek(Mix(6), 0, demon).add(3.6, cut(breath, 0, 1.8), 0.12, -0.9).save('scream-glass', SCARE)
m = Mix(8.6)
shriek(m, 0, frantic, 0.8, -0.4); shriek(m, 0.8, demon, 0.9, 0.5, 2.1)
m.add(2.1, torn(cut(halloween, 0, 3.6), 1.5), 0.5, 0, (1.5, 0.3)).add(5.9, slower(girl, 1.5), 0.35, -0.9, (2, 0.5)).save('scream-caught', SCARE)

# --- what leads up to them, started at a place on the road ---
m = Mix(3.2).add(0, cut(whispers, 0, 2), 0.3, 0.9)
for i, t in enumerate((2.3, 2.55, 2.7)): m.add(t, knock, 0.6 + 0.2 * i, 0.8)
m.save('knock', QUIET)
Mix(1.6).add(0, drawn_in(demon, 1.6)).save('drawn-in', QUIET)
Mix(0.95).add(0, drawn_in(scared, 0.95)).save('drawn-in-dark', QUIET)
Mix(12).add(0, bell[-seconds(12):], 0.5, 0, (0.4, 0.1)).save('bell', QUIET)
Mix(10).add(0, riser, 0.8, 0, (1.2, 0.2)).add(7.3, cut(breath, 0, 2.5), 0.14, -0.97).save('false-alarm', QUIET)
cry = even(cry)
n = min(len(cry), seconds(16)); near = np.linspace(0, 1, n)
walk = band(cry[:n], 'lowpass', 700) * (1 - near) * 0.45 + cry[:n] * near ** 1.5
Mix(16).add(0, hall(at_ear(walk, np.sin(near * 5) * 0.95), 2.2, 0.35)).save('cry', QUIET)

# --- her voice ---
Mix(4.6).add(0, slower(cut(breath, 0, 4), 1.15), 0.5, -0.97).save('breath-left', QUIET)
Mix(5).add(0, slower(cut(breath, 5, 9), 1.25), 0.6, 0.97).save('breath-right', QUIET)
w = cut(whispers, 0, 11)
Mix(12).add(0, w, 0.6, np.linspace(-0.95, 0.95, len(w))).add(2.2, slower(cut(voices, 0, 7), 1.2), 0.25, 0.8, (2, 0.5)).save('whispers', QUIET)
Mix(6).add(0, distant, 0.4, -0.8, (3, 0.9)).save('laugh-far', QUIET)
Mix(3.4).add(0, slower(girl, 1.35), 0.6, 0).save('giggle', QUIET)

# --- the dogs: heard growling as they come into view, at the car 1.8 s later ---
bark = slower(cut(pitbull, 0, 4), 1.25)
Mix(7).add(0, slower(growl, 1.35), 0.5, -0.6).add(0.6, slower(growl, 1.6), 0.6, 0.7) \
    .add(1.8, torn(bark, 1.5), 0.8, np.linspace(-0.7, 0.4, len(bark))).add(2.2, torn(slower(cut(pitbull, 4, 7), 1.4), 2), 0.6, 0.8).save('dogs', SCARE)
