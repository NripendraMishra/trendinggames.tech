"""Makes the witch's laugh (public/sounds/witch-laugh.mp3) out of a girl's: every "ha" of it slower and deeper, hoarse, and in a crooked time.
usage: python art/witch_laugh.py <folder with the raw file> public/sounds
The raw file is "creepy-girl-thank-you-laugh" (555970) by alesiadavina on Pixabay, whose licence allows changing and using it without a credit,
but not handing the raw file on: keep it out of the repository. A stand-in until she has a voice of her own (step 7).
"""
import pathlib, subprocess, sys
import numpy as np
from scipy.signal import butter, resample_poly, sosfilt

RATE = 44100
RAW, OUT = map(pathlib.Path, sys.argv[1:3])
PLACES = [.645, .8, .955, 1.115, 1.275, 1.43, 1.585]  # seconds: where each "ha" begins in the raw file
LONG = .15
# (which "ha", how many times slower, seconds until the next one, how loud): she takes a run, tumbles down, and has a last one left
LAUGH = [(2, 1.75, .40, .7), (3, 1.7, .27, .9), (2, 1.65, .23, 1), (4, 1.7, .21, 1), (3, 1.75, .22, .95), (5, 1.85, .25, .85), (4, 1.95, .29, .75), (5, 2.1, .36, .6), (6, 2.3, .62, .5), (3, 2.05, .33, .55), (6, 2.5, .8, .4)]
random = np.random.default_rng(5)
seconds = lambda n: int(n * RATE)

path = next(RAW.glob("*thank-you-laugh*.mp3"))
data = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
girl = np.frombuffer(data, np.float32).astype(float)


def slower(sound, times):
    return resample_poly(sound, round(times * 100), 100)


def ha(which, times):
    sound = girl[seconds(PLACES[which]):seconds(PLACES[which] + LONG)].copy()
    sound = slower(sound / np.abs(sound).max(), times)
    rise, fall = seconds(.012), seconds(.09)
    sound[:rise] *= np.linspace(0, 1, rise)
    sound[-fall:] *= np.linspace(1, 0, fall) ** 2
    level = np.sqrt(np.convolve(sound ** 2, np.ones(400) / 400, "same"))
    breath = sosfilt(butter(2, [900, 3200], "bandpass", fs=RATE, output="sos"), random.normal(size=len(sound))) * level * .55
    crackle = 1 + .35 * np.sign(np.sin(2 * np.pi * 47 * np.arange(len(sound)) / RATE))  # the voice of an old throat breaks up
    return np.tanh((sound * crackle + breath) * 2.2) / np.tanh(2.2)


out = np.zeros(seconds(sum(gap for *_, gap, _ in LAUGH) + 1.2))
at = 0
for which, times, gap, loud in LAUGH:
    sound = ha(which, times) * loud
    out[seconds(at):seconds(at) + len(sound)] += sound
    at += gap
tail = random.normal(size=seconds(.5)) * np.exp(-9 * np.arange(seconds(.5)) / seconds(.5))  # a room round her
out = out + .12 * np.convolve(out, sosfilt(butter(2, 2500, "lowpass", fs=RATE, output="sos"), tail / np.sqrt((tail ** 2).sum())), "full")[:len(out)] * 2
out *= .8 / np.abs(out).max()
data = (out * 32767).astype("<i2").tobytes()
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "80k", str(OUT / "witch-laugh.mp3")], input=data, check=True)
