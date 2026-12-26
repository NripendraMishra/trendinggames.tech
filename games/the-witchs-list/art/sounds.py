"""Makes the sounds of the house: feet, doors, things, clocks, water and wind (public/sounds).
usage: python art/sounds.py <raw recordings> ../she-moves-in-the-dark/public/sounds public/sounds
raw recordings: three folders. kenney: "RPG sounds" by Kenney Vleugels (www.kenney.nl), CC0, https://opengameart.org/content/50-rpg-sound-effects;
fantozzi: "Fantozzi's Footsteps", CC0, https://opengameart.org/content/fantozzis-footsteps-grasssand-stone; she-moves: door, timber, trunk, drawer
and clock out of the raw recordings of She Moves in the Dark (art/record_sounds.py there), which may not be handed on: keep them out of the repository.
Needs ffmpeg. The witch's laugh: art/witch_laugh.py. All others are the files of She Moves in the Dark as they are.
"""
import concurrent.futures, pathlib, shutil, subprocess, sys
import numpy as np
from scipy.signal import butter, resample_poly, sosfiltfilt

RATE = 44100
RAW, SHE_MOVES, OUT = map(pathlib.Path, sys.argv[1:4])
LOUD = -20  # dB, all alike: how loud each is in the game stands in src/foley.js
SOFT = 0.45  # from here on, see softened
SLOT = 0.5  # seconds: a file of steps has one in each, see STEPS in src/foley.js
AHEAD = 0.06  # seconds of silence before each of them, for browsers that add some to an mp3
count = lambda seconds: int(round(seconds * RATE))

# name: layers [(file, from, to: seconds in the raw file, at: second in the new one, speed, loudness)]. Slower is deeper and bigger.
# All raw files are made equally loud first.
THINGS = {
    "door-open": [("kenney/doorOpen_1", 0, 0.92, 0, 0.95, 1), ("she-moves/door", 0.05, 1.25, 0.16, 1, 0.55)],
    "door-open-old": [("kenney/doorOpen_2", 0.2, 1.4, 0, 1, 0.9), ("she-moves/timber", 0.1, 1.35, 0.12, 0.95, 0.6)],
    "door-open-heavy": [("kenney/doorOpen_2", 0.2, 1.4, 0, 0.62, 1), ("she-moves/trunk", 0.1, 1.5, 0.2, 0.72, 0.8), ("she-moves/timber", 0.1, 1.1, 0.25, 0.6, 0.35)],
    "door-swings": [("she-moves/door", 1.75, 2.75, 0, 1.05, 1)],
    "door-shut": [("kenney/doorClose_4", 0.12, 0.6, 0, 1, 1), ("kenney/metalLatch", 0, 0.26, 0.05, 0.9, 0.16)],
    "door-shut-heavy": [("kenney/doorClose_3", 0.2, 0.7, 0, 0.6, 0.8), ("kenney/doorClose_4", 0.12, 0.6, 0.02, 0.6, 1), ("kenney/metalLatch", 0, 0.26, 0.12, 0.7, 0.2)],
    "locked": [("kenney/metalClick", 0.05, 0.3, 0, 1, 0.35)] + [("kenney/doorClose_2", 0, 0.16, at, 0.9, loud) for at, loud in [(0.06, 0.8), (0.24, 1), (0.37, 0.5)]],
    "unlocked": [("kenney/beltHandle1", 0, 0.28, 0, 1, 0.3), ("kenney/metalClick", 0.05, 0.45, 0.2, 0.85, 0.6), ("kenney/metalLatch", 0, 0.26, 0.55, 0.75, 1)],
    "clock-case": [("kenney/metalLatch", 0, 0.26, 0, 1.25, 0.35), ("kenney/creak2", 0, 0.83, 0.08, 0.85, 1), ("she-moves/clock", 0.2, 1.2, 0.5, 1, 0.4)],
    "drawer": [("she-moves/drawer", 0.12, 1.7, 0, 1.25, 1)],
    "diary": [("kenney/bookPlace3", 0, 0.26, 0, 0.9, 0.35), ("kenney/bookFlip2", 0, 0.43, 0.25, 0.8, 1), ("kenney/bookFlip1", 0.35, 0.77, 0.62, 0.85, 0.8)],
    "comb": [("kenney/bookPlace1", 0, 0.28, 0, 1.7, 0.4), ("kenney/bookFlip3", 0, 0.23, 0.12, 0.8, 1), ("kenney/bookFlip2", 0.1, 0.43, 0.4, 0.9, 0.7)],
    "doll": [("kenney/cloth2", 0, 0.42, 0, 0.9, 1), ("kenney/cloth3", 0, 0.48, 0.3, 1, 0.9), ("kenney/beltHandle1", 0, 0.28, 0.72, 1, 0.3)],
    "key": [("kenney/beltHandle1", 0, 0.28, 0, 1, 1), ("kenney/beltHandle2", 0.05, 0.48, 0.16, 1.1, 0.7)],
    "coins": [("kenney/handleCoins", 0.1, 0.85, 0, 1, 1), ("kenney/handleCoins2", 0, 0.34, 0.3, 0.95, 0.5)],
    "pocket_watch": [("kenney/beltHandle2", 0.05, 0.48, 0, 0.8, 1), ("kenney/metalClick", 0.05, 0.3, 0.32, 1.5, 0.3)],
    "goblet": [("kenney/metalPot3", 0.05, 0.91, 0, 1.55, 1)],
    "candlestick": [("kenney/metalPot2", 0.25, 0.94, 0, 1.1, 1)],
    "elephant": [("kenney/bookPlace2", 0, 0.35, 0, 0.9, 1), ("kenney/metalPot2", 0.3, 0.94, 0.03, 0.8, 0.45)],
    "clock": [("kenney/bookPlace1", 0, 0.28, 0, 0.7, 1), ("she-moves/clock", 0.2, 1.8, 0.05, 1, 0.8)],
    "jewel_box": [("kenney/bookPlace2", 0, 0.35, 0, 1.1, 0.6), ("kenney/metalLatch", 0, 0.26, 0.16, 1, 0.5), ("kenney/handleCoins2", 0, 0.34, 0.26, 1.05, 0.8)],
    "lion": [("kenney/bookPlace3", 0, 0.26, 0, 0.55, 1), ("kenney/metalPot1", 0.05, 1.2, 0.04, 0.65, 0.6)],
    "sack": [("kenney/clothBelt2", 0, 0.75, 0, 0.9, 1), ("kenney/handleCoins", 0.1, 0.85, 0.25, 0.9, 0.6)],
    "wardrobe": [("kenney/creak1", 0.15, 0.66, 0, 0.8, 0.6), ("kenney/cloth1", 0.1, 0.66, 0.25, 0.9, 0.5), ("kenney/doorClose_4", 0.12, 0.6, 0.62, 1.1, 1)],
    "under": [("kenney/cloth1", 0.1, 0.66, 0, 0.85, 0.9), ("kenney/dropLeather", 0, 0.42, 0.3, 0.9, 1), ("kenney/cloth3", 0, 0.48, 0.6, 0.85, 0.8)],
}
WOOD = [("kenney/footstep%02d" % i, 1) for i in range(8)]
STONE = [("fantozzi/Fantozzi-Stone" + which, 0.95) for which in ("L1", "R1", "L2", "R2", "L3", "R3")]
STEPS = {  # name: (files with their speed, no higher than hz)
    "steps-wood": (WOOD, 3500),
    "steps-stone": (STONE, 7000),
    "steps-carpet": ([(file, 0.88) for file, _ in WOOD], 420),
}
LOOPS = {"drip": "drip", "attic-wind": "attic-wind"}  # they come from one place, so one channel is enough
AS_THEY_ARE = ["tall-clock", "small-clock", "china", "drag-wood", "timber", "steps-above", "scratching", "rat", "rocking-chair", "books", "metal", "window", "doll"]
NEW_NAMES = {"doll": "small-feet"}  # there it is what the doll does


def load(path):
    data = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(data, np.float32).astype(float)


def band(sound, kind, hz):
    return sosfiltfilt(butter(2, hz, kind, fs=RATE, output="sos"), sound)


def loudness(sound, longest=0.3):
    """dB of its loudest moments. The deep tones, which a small speaker cannot play, count for less; as in She Moves in the Dark."""
    power = 0.85 * band(sound, "highpass", 250) ** 2 + 0.15 * sound**2
    n = min(len(power), count(longest))
    total = np.concatenate([[0], np.cumsum(power)])
    return 10 * np.log10((total[n:] - total[:-n]).max() / n)


def levelled(sound, longest=0.3):
    return sound * 10 ** ((LOUD - loudness(sound, longest)) / 20)


def faded(sound, rise=0.004, fall=0.06):
    sound = sound.copy()
    fall = min(count(fall), len(sound) // 2)
    sound[: count(rise)] *= np.linspace(0, 1, count(rise))
    sound[-fall:] *= np.linspace(1, 0, fall) ** 2
    return sound


def piece(file, start, end, speed):
    path = next((RAW / file).parent.glob(pathlib.Path(file).name + ".*"))
    sound = faded(band(load(path), "highpass", 45)[count(start) : count(end)])
    return levelled(resample_poly(sound, 100, round(100 * speed)))


def mixed(layers):
    pieces = [(count(at), piece(file, start, end, speed) * loud) for file, start, end, at, speed, loud in layers]
    whole = np.zeros(max(at + len(sound) for at, sound in pieces))
    for at, sound in pieces:
        whole[at : at + len(sound)] += sound
    return whole


def steps(files, highest):
    whole = np.zeros(count(SLOT) * len(files))
    for i, (file, speed) in enumerate(files):
        path = next((RAW / file).parent.glob(pathlib.Path(file).name + ".*"))
        sound = resample_poly(band(band(load(path), "highpass", 60), "lowpass", highest), 100, round(100 * speed))
        begins = np.flatnonzero(np.abs(sound) > 0.05 * np.abs(sound).max())[0]
        sound = sound[max(0, begins - count(0.004)) :][: count(SLOT - 2 * AHEAD)]
        at = count(i * SLOT + AHEAD)
        whole[at : at + len(sound)] = levelled(faded(sound, 0.003, 0.08), 0.12)
    return whole


def softened(sound):
    """The first moment of a knock is so much louder than the rest that it would be cut off: it is pressed down gently, and the rest stays as it is."""
    over = np.maximum(0, np.abs(sound) - SOFT)
    return np.sign(sound) * (np.minimum(np.abs(sound), SOFT) + (0.92 - SOFT) * np.tanh(over / (0.92 - SOFT)))


def save(name, sound, rate="64k"):
    sound = softened(sound)
    data = (sound * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", rate, str(OUT / f"{name}.mp3")], input=data, check=True)
    print(f"{name:16s} {len(sound) / RATE:5.2f} s  {loudness(sound):6.1f} dB  peak {np.abs(sound).max():.2f}")


jobs = [lambda n=name, l=layers: save(n, levelled(mixed(l))) for name, layers in THINGS.items()]
jobs += [lambda n=name, s=one: save(n, steps(*s)) for name, one in STEPS.items()]
jobs += [lambda n=name, f=file: save(n, load(SHE_MOVES / f"{f}.mp3"), "48k") for name, file in LOOPS.items()]
with concurrent.futures.ThreadPoolExecutor(6) as pool:
    list(pool.map(lambda job: job(), jobs))
for name in AS_THEY_ARE:
    shutil.copyfile(SHE_MOVES / f"{name}.mp3", OUT / f"{NEW_NAMES.get(name, name)}.mp3")
