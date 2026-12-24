"""Makes the game's sounds.
usage: python art/sounds.py <raw recordings> <where to>
The recordings are by art/record_sounds.py and may not be handed on as they are: keep them out of the repository.
Crickets, clocks, hum, heart and bells are made here out of nothing. scream.mp3 is scream-glass.mp3 of Basti Se Bhaago 2.
The noises in the dark have one channel: the game puts them to the left or right. Needs ffmpeg.
"""
import concurrent.futures, pathlib, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

RATE = 44100
random = np.random.default_rng(12)
count = lambda seconds: int(round(seconds * RATE))
clock = lambda seconds: np.arange(count(seconds)) / RATE


def band(sound, kind, hz):
    return sosfilt(butter(2, hz, kind, fs=RATE, output="sos"), sound, axis=0)


def fade(sound, rise, fall):
    up, down = np.linspace(0, 1, count(rise)), np.linspace(1, 0, count(fall)) ** 2
    shape = np.ones(len(sound))
    shape[: len(up)] *= up
    shape[len(shape) - len(down):] *= down
    return sound * (shape[:, None] if sound.ndim == 2 else shape)


def in_a_room(sound, share, length):
    """Heard in an empty room: a dull tail, different in each ear."""
    t = clock(length)
    tail = band(random.normal(size=(len(t), 2)), "lowpass", 2600) * np.exp(-6 * t / length)[:, None]
    tail /= np.sqrt((tail**2).sum(0))
    dry = np.pad(sound, (0, len(t)))
    return np.stack([dry + share * fftconvolve(dry, tail[:, ear])[: len(dry)] for ear in (0, 1)], 1)


# --- made here ---
def ring(length, tones):
    """tones: (hz, how loud, seconds until it is nearly gone)."""
    t = clock(length)
    return sum(loud * np.sin(2 * np.pi * hz * t) * np.exp(-5 * t / gone) for hz, loud, gone in tones)


def burst(length, gone, kind, hz):
    return band(random.normal(size=count(length)), kind, hz) * np.exp(-5 * clock(length) / gone)


def thump(length, hz, drop, gone):
    """A low knock whose tone falls by drop hz."""
    t = clock(length)
    return np.sin(2 * np.pi * (hz * t + drop * (1 - np.exp(-t * 60)) / 60)) * np.exp(-5 * t / gone)


def around(length, hits):
    """hits: (time, sound). What rings past the end is heard at the beginning, so it can go round and round."""
    whole = np.zeros((count(length), 2))
    for time, sound in hits:
        sound = sound if sound.ndim == 2 else np.stack([sound, sound], 1)
        np.add.at(whole, (count(time) + np.arange(len(sound))) % len(whole), sound)
    return whole


def tall_clock_beat(pitch):
    return ring(0.4, [(410 * pitch, 0.5, 0.06), (930 * pitch, 0.6, 0.035), (2150 * pitch, 0.35, 0.015)]) + burst(0.4, 0.006, "highpass", 1800) * 0.4 + thump(0.4, 105, 60, 0.09) * 0.5


def small_clock_beat(pitch):
    return ring(0.12, [(2700 * pitch, 0.6, 0.02), (4300 * pitch, 0.4, 0.012), (1250 * pitch, 0.3, 0.02)]) + burst(0.12, 0.004, "highpass", 3000) * 0.4


def crickets(length=24):
    """Seven of them, near and far, heard through a closed window, and a breath of wind."""
    pulse = clock(0.016)
    hits = []
    for _ in range(7):
        hz, every, loud, side = random.uniform(4000, 4900), random.uniform(0.45, 0.9), random.uniform(0.15, 1) ** 1.5, random.uniform(0.1, 0.9)
        beats = int(length / every)
        for beat in range(beats):
            start = (beat + random.uniform(-0.06, 0.06)) * length / beats
            for i in range(random.integers(3, 5)):
                chirp = np.sin(2 * np.pi * hz * (1 - 0.02 * pulse / 0.016) * pulse) * np.sin(np.pi * pulse / 0.016) ** 1.5
                hits.append(((start + i * 0.034) % length, chirp[:, None] * loud * random.uniform(0.8, 1) * np.array([1 - side, side])))
    t = clock(length)
    wind = np.stack([band(random.normal(size=len(t) + count(JOIN)), "bandpass", (180, 700)) for _ in range(2)], 1)
    gusts = 0.6 + 0.4 * np.sin(2 * np.pi * 2 * t / length) * np.sin(2 * np.pi * 3 * t / length)
    return band(around(length, hits), "lowpass", 3800) + goes_over(wind) * gusts[:, None] * 0.055


def hum(length=4):
    """An old bulb on mains of 50 Hz: the tones a small speaker can play are the ones above 200 Hz."""
    t = clock(length)
    tones = {100: 0.7, 200: 0.5, 300: 0.42, 400: 0.2, 500: 0.24, 700: 0.13, 900: 0.08, 1300: 0.04}
    sound = sum(loud * np.sin(2 * np.pi * hz * t + hz) for hz, loud in tones.items()) * (1 + 0.12 * np.sin(2 * np.pi * t * 0.75))
    return np.stack([sound, sound], 1)


def heart():
    beat = thump(0.9, 52, 60, 0.24) + 0.5 * burst(0.9, 0.09, "bandpass", (70, 240)) * 2
    second = np.pad(0.65 * beat, (count(0.27), 0))[: len(beat)]
    return beat + second


def bell(hz, length):
    return ring(length, [(hz, 1, 1.6), (hz * 2.01, 0.45, 1.0), (hz * 2.42, 0.3, 0.7), (hz * 3.98, 0.16, 0.35), (hz * 5.4, 0.08, 0.2)])


def right():
    return in_a_room(fade(bell(587, 1.6) * 0.8 + np.pad(bell(880, 1.45), (count(0.15), 0)), 0.002, 0.3), 0.4, 0.8)


MADE = {
    "heart": (-20, lambda: fade(heart(), 0.002, 0.1)),
    "right": (-22, right),
    "hurry": (-20, lambda: in_a_room(tall_clock_beat(0.8) + thump(0.4, 75, 60, 0.2) * 0.9, 0.3, 0.5)),
    "button": (-26, lambda: ring(0.12, [(620, 0.7, 0.03), (1480, 0.4, 0.018)]) + burst(0.12, 0.006, "highpass", 1500) * 0.3),
}
MADE_LOOPS = {
    "night": (-34, crickets),
    "hum": (-36, hum),
    "tall-clock": (-30, lambda: around(4, [(at, in_a_room(tall_clock_beat(pitch), 0.35, 0.6)) for at, pitch in ((0, 1), (1, 0.89), (2, 1), (3, 0.89))])),
    "small-clock": (-34, lambda: around(4, [(at / 4, small_clock_beat(1 if at % 2 else 0.93)) for at in range(16)])),
}

# --- recorded ---
LOOPS = {"drip": (-32, 0, 20, 300), "old-house": (-36, 0, 12, 120), "attic-wind": (-32, 0, 18.5, 160), "menu": (-28, 1, 19, 30)}  # dB, start, end, no lower than hz
IN_THE_DARK = (
    "drag-wood", "drag-stone", "door", "drawer", "cloth", "rocking-chair", "frame", "clock", "china", "metal", "blade", "books", "suitcase", "sticks", "fire", "water",
    "trunk", "receiver", "chess", "wheelchair", "spinning-wheel", "cage", "doll", "rat", "gramophone", "timber", "steps-above", "scratching", "window",
)
LONGEST = 3.1  # seconds: the darkness is 3.5
EVENTS = {"her-steps": (-22, 5, 0.6), "her-dress": (-24, 4, 0.6), "power-out": (-20, 1.5, 0.3), "power-back": (-22, 1.5, 0.3), "wrong": (-20, 3, 0.8), "morning": (-20, 9, 1.5), "scream": (-10, 1.35, 0.15), "lost": (-15, 4, 1)}  # dB, longest, fall
JOIN = 1.0  # seconds: the end of a loop goes over into its beginning
SPARE = 0.2  # seconds of a loop repeated at either end, for browsers that add silence to an mp3. The game loops between them


def load(path, channels=1):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", str(channels), "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    sound = np.frombuffer(raw, np.float32).astype(float)
    return sound.reshape(-1, channels) if channels > 1 else sound


def from_its_start(sound):
    """Without the quiet before it: in the dark there is no time to lose."""
    loud = np.abs(sound) if sound.ndim == 1 else np.abs(sound).max(1)
    return sound[max(0, np.flatnonzero(loud > loud.max() * 0.05)[0] - count(0.02)):]


def goes_over(sound):
    n = count(JOIN)
    over = np.linspace(0, np.pi / 2, n)[:, None]
    loop = sound[n:].copy()
    loop[-n:] = loop[-n:] * np.cos(over) + sound[:n] * np.sin(over)
    return loop


def with_spare(loop):
    return np.concatenate([loop[-count(SPARE):], loop, loop[: count(SPARE)]])


def loudness(sound, longest):
    """dB: of its loudest 0.3 seconds, or of the whole of a loop. The deep tones, which a small speaker cannot play, count for less."""
    power = 0.85 * band(sound, "highpass", 250) ** 2 + 0.15 * sound**2
    power = power if power.ndim == 1 else power.mean(1)
    n = min(len(power), count(longest))
    total = np.concatenate([[0], np.cumsum(power)])
    return 10 * np.log10((total[n:] - total[:-n]).max() / n)


def save(folder, name, sound, target, longest=0.3):
    sound = sound * 10 ** ((target - loudness(sound, longest)) / 20)
    sound *= min(1, 0.9 / np.abs(sound).max())  # turned down as a whole: cutting off the peaks makes it harsh
    channels = 1 if sound.ndim == 1 else 2
    data = (sound * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", str(channels), "-i", "-", "-b:a", f"{48 * channels}k", str(folder / f"{name}.mp3")], input=data, check=True)


def breaths(sound):
    """Hers: outside the window, and at the player's left ear, there slower and deeper."""
    sound = band(sound, "highpass", 90)
    outside = fade(band(sound, "lowpass", 1100), 0.05, 0.4)
    near = fade(resample_poly(sound, 115, 100), 0.05, 0.4)
    far_ear = np.pad(band(near, "lowpass", 1800), (count(0.0006), 0))[: len(near)]
    return outside, np.stack([near, far_ear * 0.2], 1)


def main(raw, out):
    raw, out = pathlib.Path(raw), pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    jobs = [(name, make(), loud) for name, (loud, make) in MADE.items()]
    jobs += [(name, with_spare(make()), loud, 60) for name, (loud, make) in MADE_LOOPS.items()]
    jobs += [(name, with_spare(goes_over(band(load(raw / f"{name}.mp3", 2)[count(start) : count(end)], "highpass", lowest))), loud, 60) for name, (loud, start, end, lowest) in LOOPS.items()]
    for name in IN_THE_DARK:
        sound = from_its_start(band(load(raw / f"{name}.mp3"), "highpass", 90))[: count(LONGEST)]
        jobs.append((name, fade(sound, 0.01, 0.35), -22))
    for name, (loud, longest, fall) in EVENTS.items():
        jobs.append((name, fade(from_its_start(band(load(raw / f"{name}.mp3", 2), "highpass", 40))[: count(longest)], 0.004, fall), loud))
    outside, near = breaths(load(raw / "her-breath.mp3"))
    jobs += [("her-breath-outside", outside, -26), ("her-breath-near", near, -22)]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda job: save(out, *job), jobs))


if __name__ == "__main__":
    main(*sys.argv[1:])
