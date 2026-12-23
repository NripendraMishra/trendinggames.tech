"""Makes the game's sounds (public/sounds).
usage: python art/sounds.py <folder with the raw recordings> public/sounds
The crowd, the appeal and the umpire are ElevenLabs recordings (paid plan: free to use in a game, not to be handed on by
themselves, so the raw ones stay out of the repository). What is hit, bounces or falls is made here out of nothing.
How loud each is in the game is in src/sounds.js. Needs ffmpeg.
"""
import pathlib, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, firwin2, sosfilt, welch

RATE = 44100
random = np.random.default_rng(11)
count = lambda seconds: int(seconds * RATE)
clock = lambda seconds: np.arange(count(seconds)) / RATE


def band(sound, kind, hz):
    return sosfilt(butter(2, hz, kind, fs=RATE, output="sos"), sound, axis=0)


def fade(sound, rise, fall):
    up, down = np.linspace(0, 1, count(rise)), np.linspace(1, 0, count(fall)) ** 2
    shape = np.ones(len(sound))
    shape[: len(up)] *= up
    shape[len(shape) - len(down):] *= down
    return sound * (shape[:, None] if sound.ndim == 2 else shape)


# --- made here ---
def ring(length, tones):
    """tones: (hz, how loud, seconds until it is nearly gone)."""
    t = clock(length)
    return sum(loud * np.sin(2 * np.pi * hz * t + random.uniform(0, 0.6)) * np.exp(-5 * t / gone) for hz, loud, gone in tones)


def burst(length, gone, kind, hz):
    return band(random.normal(size=count(length)), kind, hz) * np.exp(-5 * clock(length) / gone)


def outdoors(sound, share, length=0.7):
    """The open ground around it: a little of it comes back from the stands, late and dull."""
    t = clock(length)
    tail = band(random.normal(size=(len(t), 2)), "lowpass", 2400) * (np.exp(-6 * t / length) * (t > 0.045))[:, None]
    tail /= np.sqrt((tail**2).sum(0))
    dry = np.pad(sound, (0, len(t)))
    return np.stack([dry + share * fftconvolve(dry, tail[:, ear])[: len(dry)] for ear in (0, 1)], 1)


def thump(length, hz, drop, gone):
    """A low knock whose tone falls by drop hz."""
    t = clock(length)
    return np.sin(2 * np.pi * (hz * t + drop * (1 - np.exp(-t * 60)) / 60)) * np.exp(-5 * t / gone)


def on_the_bat(brightness):
    """Leather on willow: the crack, the blade ringing for an instant, the weight under it."""
    crack = burst(0.3, 0.010, "highpass", 1200) * 0.55 * brightness
    blade = ring(0.3, [(430, 0.5, 0.075), (980, 1.1 * brightness, 0.055), (1720, 0.95 * brightness, 0.038), (2650, 0.6 * brightness, 0.024), (4100, 0.35 * brightness, 0.015)])
    return crack + blade + thump(0.3, 190, 130, 0.08) * 0.7


def in_a_row(length, hits):
    whole = np.zeros(count(length))
    for time, loud, sound in hits:
        start = count(time)
        whole[start : start + len(sound)] += loud * sound[: len(whole) - start]
    return whole


def stick(hz):
    return ring(0.22, [(hz, 1, 0.09), (hz * 2.71, 0.6, 0.05), (hz * 5.1, 0.3, 0.025)]) + burst(0.22, 0.008, "highpass", 1500) * 0.5


MADE = {
    "bat-hard": lambda: outdoors(on_the_bat(1), 0.35),
    "bat-soft": lambda: outdoors(band(on_the_bat(0.45), "lowpass", 2600), 0.2),
    "edge": lambda: outdoors(ring(0.15, [(2350, 0.6, 0.02), (3900, 0.5, 0.013)]) + burst(0.15, 0.007, "highpass", 2200), 0.15),
    "bounce": lambda: outdoors(thump(0.25, 130, 110, 0.08) * 0.7 + burst(0.25, 0.03, "bandpass", (150, 1300)) * 1.8, 0.08),
    "pads": lambda: outdoors(thump(0.3, 130, 90, 0.1) * 0.7 + burst(0.3, 0.05, "bandpass", (200, 1400)) * 2.2, 0.12),
    "catch": lambda: outdoors(burst(0.25, 0.03, "bandpass", (500, 2600)) * 1.6 + thump(0.25, 170, 90, 0.06) * 0.7, 0.15),
    "stumps": lambda: outdoors(in_a_row(0.9, [
        (0, 1, stick(620)), (0.004, 0.8, thump(0.2, 160, 120, 0.08)), (0.035, 0.7, stick(710)), (0.07, 0.45, stick(1480)),
        (0.13, 0.4, stick(560)), (0.21, 0.3, stick(1610)), (0.34, 0.2, stick(1390)), (0.41, 0.16, stick(660)), (0.50, 0.08, stick(1540)),
    ]), 0.25),
}

# --- recorded ---
RECORDED = {  # where it starts and ends in the raw recording, in seconds, and how it is let go
    "appeal": (0, 2.45, 0.6), "four": (0.16, 5, 1.5), "six": (1.72, 8, 1.5), "wicket": (0.5, 6, 1.5), "ohhh": (0, 2.6, 0.6),
    "applause": (0.2, 5, 1.5), "win": (0, 10, 2.5), "out": (0, 0.8, 0.15), "no-ball": (0, 1.15, 0.15), "wide": (0, 1.1, 0.12),
}
UMPIRE = ("out", "no-ball", "wide")
VOICES = (*UMPIRE, "appeal")
SWELL = 0.22  # seconds in which a cheer rises: at full strength at once it hurts
# What a big crowd sounds like from the pitch, dB in each third of an octave. As they come, the recordings are a narrow hump at 800 to 2000 Hz
# with no body under it, and that is sharp on the ears.
CROWD = {100: -18, 160: -12, 250: -8, 400: -6, 500: -6, 630: -7, 800: -8.5, 1000: -10.5, 1250: -12.5, 1600: -15, 2000: -17.5, 2500: -20.5, 3150: -24, 4000: -28, 5000: -33, 8000: -44}
MOST_UP, MOST_DOWN = 11, 14  # dB
JOIN = 1.0  # seconds: the end of the murmur goes over into its beginning
SPARE = 0.2  # seconds of the loop repeated at either end, for browsers that add silence to an mp3. src/sounds.js loops between them


def load(folder, name):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(folder / f"{name}.mp3"), "-ac", "2", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def like_a_crowd(sound, share):
    """share: 1 = all the way to the tones of CROWD, 0 = as it is."""
    hz = np.array(list(CROWD))
    f, power = welch(sound.mean(1), RATE, nperseg=min(8192, len(sound)))
    has = np.array([10 * np.log10(power[(f >= h / 1.12) & (f < h * 1.12)].sum() / power.sum() + 1e-9) for h in hz])
    change = share * np.clip(np.array(list(CROWD.values())) - has, -MOST_DOWN, MOST_UP)
    change[hz < 160] = np.minimum(change[hz < 160], 0)  # no rumble
    grid = np.geomspace(40, RATE / 2, 200)
    shape = 10 ** (np.interp(np.log(grid), np.log(hz), change) / 20)
    taps = firwin2(2047, [0, *grid[:-1], RATE / 2], [shape[0], *shape], fs=RATE)
    return np.stack([fftconvolve(sound[:, ear], taps, "same") for ear in (0, 1)], 1)


def recorded(folder, name):
    start, end, fall = RECORDED[name]
    sound = load(folder, name)[count(start) : count(end)]
    if name in UMPIRE:
        sound = outdoors(band(sound.mean(1), "highpass", 140), 0.3)
    return fade(like_a_crowd(sound, 0.45 if name in VOICES else 1), 0.006 if name in VOICES else SWELL, fall)


def without_knocks(sound, over=1.8):
    """A clap or knock that stands out would be heard again each time round: brought down to over times the usual peak."""
    size = count(0.02)
    peaks = np.abs(sound).max(1)
    peaks = np.pad(peaks, (0, -len(peaks) % size)).reshape(-1, size).max(1)
    peaks = np.maximum(peaks, np.maximum(np.roll(peaks, 1), np.roll(peaks, -1)))
    gain = np.minimum(1, over * np.median(peaks) / peaks)
    return sound * np.interp(np.arange(len(sound)), (np.arange(len(gain)) + 0.5) * size, gain)[:, None]


def endless(sound):
    n = count(JOIN)
    over = np.linspace(0, np.pi / 2, n)[:, None]
    loop = sound[n:].copy()
    loop[-n:] = loop[-n:] * np.cos(over) + sound[:n] * np.sin(over)
    spare = count(SPARE)
    return np.concatenate([loop[-spare:], loop, loop[:spare]])


def loudest(sound):
    """dB: of its loudest 0.3 seconds, or of the whole of it if it is shorter."""
    power = (sound**2).mean(1)
    n = min(len(power), count(0.3))
    total = np.concatenate([[0], np.cumsum(power)])
    return 10 * np.log10((total[n:] - total[:-n]).max() / n)


def save(folder, name, sound, target):
    sound = sound * 10 ** ((target - loudest(sound)) / 20)
    sound *= min(1, 0.9 / np.abs(sound).max())  # turned down as a whole: cutting off the peaks makes it harsh
    data = (sound * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-b:a", "96k", str(folder / f"{name}.mp3")], input=data, check=True)


def main(raw, out):
    raw, out = pathlib.Path(raw), pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for name, make in MADE.items():
        save(out, name, band(make(), "lowpass", 5200), -19)
    for name in RECORDED:
        save(out, name, recorded(raw, name), -20)
    save(out, "murmur", endless(without_knocks(like_a_crowd(load(raw, "murmur"), 1))), -28)


if __name__ == "__main__":
    main(*sys.argv[1:])
