"""Makes the music (public/music) out of nothing but numbers, so it is ours and costs nothing, and tells src/music-lengths.json how long each piece is.
usage: python art/music.py [name ...]
One lullaby, as if from an old music box, runs through all of it: whole in the menu, broken after a death, dark when the mistress has to
follow the witch, and in a major key when she is free. The hunt has no tune, only drums and low strings: high up one hears her dress, and that
must stay clear. When what is played, and how loud: src/tension.js, src/score.js, src/card-music.js. Needs ffmpeg.
"""
import concurrent.futures, json, pathlib, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, sosfiltfilt

HERE = pathlib.Path(__file__).parent
OUT, LENGTHS = HERE.parent / "public" / "music", HERE.parent / "src" / "music-lengths.json"
RATE = 44100
LOUD = -20  # dB, all alike, as in sounds.py
SPARE = 0.2  # seconds of an endless piece that are repeated at either end, see src/score.js
SEMITONES = {"C": -9, "D": -7, "E": -5, "F": -4, "G": -2, "A": 0, "B": 2}
count = lambda seconds: int(round(seconds * RATE))


def hertz(note):
    """'A4', 'C#5', 'Bb3'"""
    sharp = {"#": 1, "b": -1}.get(note[1], 0)
    return 440 * 2 ** ((SEMITONES[note[0]] + sharp) / 12 + int(note[-1]) - 4)


def band(sound, kind, hz):
    return sosfiltfilt(butter(2, hz, kind, fs=RATE, output="sos"), sound)


class Piece:
    """seconds: how long. An endless one goes on at its start: what sounds beyond the end is heard there."""

    def __init__(self, seconds, is_endless=False, seed=7):
        self.sound = np.zeros((2, count(seconds)))
        self.is_endless, self.dice = is_endless, np.random.default_rng(seed)

    def add(self, sound, at, side=0.0):
        """side: -1 left to 1"""
        ears = np.outer([np.sqrt((1 - side) / 2), np.sqrt((1 + side) / 2)], sound)
        length = self.sound.shape[1]
        at = count(at)
        while ears.shape[1]:
            n = min(length - at, ears.shape[1])
            self.sound[:, at : at + n] += ears[:, :n]
            if not self.is_endless:
                return
            at, ears = 0, ears[:, n:]

    def tine(self, note, at, loud=1.0, rings=1.7):
        """One tooth of a music box, a little out of tune, as old ones are."""
        t = np.arange(count(rings * 2.2)) / RATE
        pitch = hertz(note) * 2 ** (self.dice.uniform(-9, 9) / 1200)
        wavers = 0.0009 * np.sin(2 * np.pi * 0.7 * (t + at))  # the old spring
        sound = sum(share * np.sin(2 * np.pi * pitch * times * (t + wavers)) * np.exp(-t / (rings * lasts)) for times, share, lasts in [(1, 1, 0.42), (2.004, 0.22, 0.3), (3.01, 0.09, 0.16), (6.27, 0.1, 0.035)])
        click = band(self.dice.normal(size=count(0.02)), "bandpass", [1800, 5200]) * np.linspace(1, 0, count(0.02)) ** 3
        sound[: len(click)] += 0.12 * click
        sound[: count(0.002)] *= np.linspace(0, 1, count(0.002))
        self.add(loud * sound, max(0, at + self.dice.uniform(0, 0.022)), 0.35 * np.sin(pitch))

    def strings(self, note, at, seconds, loud=1.0, rises=0.8, falls=1.0, dull=900, slides_to=None, trembles=0.0, side=0.0):
        """A few bows on one note. dull: hertz, from here on they lose their edge. slides_to: a note that they have reached at the end."""
        t = np.arange(count(seconds + falls)) / RATE
        low = hertz(note)
        slide = 0 if slides_to is None else np.log2(hertz(slides_to) / low) * np.clip(t / seconds, 0, 1) ** 2.2
        sound = np.zeros((2, len(t)))
        for i, apart in enumerate([-11, -4, 3, 10]):
            sway = self.dice.uniform(4.6, 5.6)
            pitch = low * 2 ** (apart / 1200 + slide + 0.0035 * np.sin(2 * np.pi * (sway * t + self.dice.uniform())) * np.clip(t / 1.5, 0, 1))
            turns = 2 * np.pi * (np.cumsum(pitch) / RATE + self.dice.uniform())
            for k in range(1, int(min(28, 3.5 * dull / low)) + 1):
                sound[i % 2] += np.sin(k * turns) / k / (1 + (k * low / dull) ** 3)
        shape = np.clip(t / rises, 0, 1) ** 1.5 * np.clip((seconds + falls - t) / falls, 0, 1) ** 1.5
        if trembles:
            shape = shape * (1 - 0.45 * (0.5 + 0.5 * np.sin(2 * np.pi * trembles * t)))
        for ear, where in ((0, -0.5), (1, 0.5)):
            self.add(0.25 * loud * shape * sound[ear], at, np.clip(where + side, -1, 1))

    def drum(self, at, loud=1.0, deep=46):
        t = np.arange(count(0.7)) / RATE
        skin = np.sin(2 * np.pi * np.cumsum(deep + 75 * np.exp(-t * 26)) / RATE) * np.exp(-t * 6.5)
        stick = band(self.dice.normal(size=len(t)), "bandpass", [120, 620]) * np.exp(-t * 34) * 2.6
        self.add(loud * (skin + stick) * np.clip(t / 0.002, 0, 1), at)

    def in_a_hall(self, share, seconds=3.2, dull=2600):
        """What comes back from the walls of a big empty room."""
        t = np.arange(count(seconds)) / RATE
        for ear in (0, 1):
            walls = band(self.dice.normal(size=len(t)), "lowpass", dull) * np.exp(-t * 5 / seconds) * np.clip(t / 0.02, 0, 1)
            walls /= np.sqrt((walls**2).sum())
            length = self.sound.shape[1]
            back = fftconvolve(self.sound[ear], walls)
            if self.is_endless:
                back = sum(np.pad(part, (0, length - len(part))) for part in np.split(back, range(length, len(back), length)))
            self.sound[ear] += share * back[:length]

    def fade(self, rises=0.01, falls=0.05):
        self.sound[:, : count(rises)] *= np.linspace(0, 1, count(rises))
        self.sound[:, -count(falls) :] *= np.linspace(1, 0, count(falls)) ** 1.5


# The lullaby: three beats a bar. [(note or None, beats)] a bar, and what the left hand has under it.
TUNE = [
    [("E5", 2), ("A5", 1)], [("C6", 2), ("B5", 1)], [("A5", 2), ("C6", 1)], [("F5", 3)],
    [("D5", 2), ("F5", 1)], [("A5", 2), ("F5", 1)], [("E5", 2), ("G#5", 1)], [("B5", 3)],
    [("E5", 2), ("A5", 1)], [("C6", 2), ("E6", 1)], [("C6", 2), ("A5", 1)], [("D6", 2), ("A5", 1)],
    [("C6", 1), ("B5", 1), ("A5", 1)], [("G#5", 2), ("E5", 1)], [("A5", 3)], [(None, 2), ("Bb5", 1)],  # the last one is wrong, and leads back to the start
]
UNDER = ["Am", "Am", "F", "F", "Dm", "Dm", "E", "E", "Am", "C", "F", "Dm", "Am", "E", "Am", "Am"]
CHORDS = {"Am": ("A3", "E4", "C5"), "F": ("F3", "C4", "A4"), "Dm": ("D4", "A4", "F4"), "E": ("E4", "B4", "G#4"), "C": ("C4", "G4", "E5"), "A": ("A3", "E4", "C#5"), "F#m": ("F#3", "C#4", "A4"), "D": ("D4", "A4", "F#4")}
DEEP = {"Am": ("A2", "E3"), "F": ("F2", "C3"), "Dm": ("D3", "A3"), "E": ("E2", "B2"), "C": ("C3", "G3"), "A": ("A2", "E3", "C#4"), "F#m": ("F#2", "C#3", "A3"), "D": ("D3", "A3", "F#4")}


def play_box(piece, tune, under, beats, loud=1.0):
    """beats: when each beat comes, in seconds."""
    at = 0
    for bar, chord in zip(tune, under):
        for note, long in bar:
            if note:
                piece.tine(note, beats[at], loud * (1 if at % 3 == 0 else 0.82), rings=1.2 + 0.35 * long)
            at += long
        for i, note in enumerate(CHORDS[chord]):
            piece.tine(note, beats[at - 3 + i], loud * (0.4 if i == 0 else 0.26))


def lullaby():
    """Menu: the box somewhere in the house, and something low that breathes under it."""
    beat = 60 / 72
    piece = Piece(48 * beat, is_endless=True)
    play_box(piece, TUNE, UNDER, [i * beat for i in range(48)], 0.62)
    for i in range(0, 16, 2):
        for note in DEEP[UNDER[i]][:2]:
            piece.strings(note, i * 3 * beat, 6 * beat - 1.2, 0.5, rises=2.2, falls=2.4, dull=420)
    piece.strings("Bb3", 27 * beat, 7, 0.1, rises=3, falls=3, dull=600, trembles=6)  # it rubs against the tune, hardly to be heard
    piece.in_a_hall(0.55)
    return piece


def breaks():
    """After a death: the box runs down, stops at a wrong note, and only the low tone is left."""
    piece = Piece(20)
    beats, at = [], 0.6
    for i in range(15):
        beats.append(at)
        at += 0.58 * 1.055**i
    play_box(piece, TUNE[:4] + [[("E5", 3)]], UNDER[:4] + ["Am"], beats, 0.6)
    piece.tine("Bb5", at + 0.5, 0.5, rings=2.4)
    piece.strings("A2", 0, 13, 0.5, rises=4, falls=5, dull=300)
    piece.strings("Bb2", 9, 5, 0.32, rises=3, falls=4, dull=300)
    piece.in_a_hall(0.6, 4)
    piece.fade(0.01, 2)
    return piece


def stalks():
    """She looks for the thief: two low tones that rub against each other, and bows that tremble far away."""
    seconds = 16
    piece = Piece(seconds, is_endless=True)
    t = np.arange(count(seconds)) / RATE
    for pitch, share, breaths in ((55, 1, 2), (58.25, 0.8, 3), (82.5, 0.6, 1), (110, 0.35, 3), (116.5, 0.3, 2)):  # whole waves in 16 seconds
        tone = sum(np.sin(2 * np.pi * pitch * k * t) / k for k in range(1, 7))
        piece.add(share * tone * (0.62 + 0.38 * np.sin(2 * np.pi * breaths * t / seconds + pitch)), 0, 0.3 * np.sin(pitch))
    for note, at, side in (("A3", 0, -0.4), ("Bb3", 4, 0.4), ("Eb4", 8, -0.3), ("A3", 11, 0.4)):
        piece.strings(note, at, 4.5, 1.9, rises=2.4, falls=2.5, dull=620, trembles=11, side=side)
    piece.in_a_hall(0.4)
    return piece


def chase():
    """She hunts: drums like a heart that races, and bows that climb. Eight bars of eight."""
    eighth = 60 / 138 / 2
    piece = Piece(64 * eighth, is_endless=True)
    lines = ["A A A Bb A A Eb D", "A A A Bb A A Eb D", "A A Bb A C A Eb E", "A A A Bb A A Eb D", "D D D Eb D D Ab G", "D D D Eb D D Ab G", "E E F E E F F# F", "F# F# G F# G G# G# G#"]
    lower = {"A", "Bb", "Ab", "G", "G#"}  # in the lowest octave they stand before C
    for bar, line in enumerate(lines):
        for i, name in enumerate(line.split()):
            at = (bar * 8 + i) * eighth
            loud = 1 if i % 3 == 0 and i < 7 else 0.66
            octave = 2 if name in lower else 3
            for one, share in ((octave, 0.95), (octave - 1, 0.62)):
                piece.strings(f"{name}{one}", at, 0.07, loud * share, rises=0.012, falls=0.13, dull=680)
            if i in (0, 3, 6):
                piece.drum(at, {0: 1.0, 3: 0.72, 6: 0.85}[i])
            elif bar == 7:
                piece.drum(at, 0.35 + 0.06 * i, deep=58)
    for note, side in (("A3", -0.3), ("Bb3", 0.3), ("E4", 0)):
        piece.strings(note, 40 * eighth, 23 * eighth, 0.34, rises=4.6, falls=0.35, dull=640, slides_to={"A3": "C4", "Bb3": "Db4", "E4": "G4"}[note], trembles=9.2, side=side)
    piece.in_a_hall(0.22, 1.6, 1800)
    return piece


def rises():
    """Seven seconds up to something terrible, and then not a sound: what comes then is heard alone. As long as RISES in src/scene.js."""
    piece = Piece(7)
    for note, to, at, side in (("A2", "D3", 0, 0), ("Bb2", "Eb3", 0.4, -0.4), ("E3", "Bb3", 1.4, 0.4), ("F3", "C4", 2.2, -0.6), ("A3", "F4", 3.2, 0.6)):
        piece.strings(note, at, 7 - at, 0.8, rises=7 - at, falls=0.01, dull=1100, slides_to=to, trembles=5 + at, side=side)
    t = np.arange(count(7)) / RATE
    wind = band(piece.dice.normal(size=len(t)), "bandpass", [300, 1400]) * (t / 7) ** 5
    piece.add(1.4 * wind, 0)
    piece.in_a_hall(0.35, 2)
    piece.fade(0.3, 0.02)
    piece.sound[:, -count(0.12) :] *= 0
    piece.sound[:, -count(0.14) : -count(0.12)] *= np.linspace(1, 0, count(0.14) - count(0.12))
    return piece


def bound():
    """The mistress follows the witch out: the lullaby, down in the cellos, and it finds no end."""
    piece = Piece(10)
    for i, chord in enumerate(["Am", "F", "Dm", "E"]):
        for note in DEEP[chord]:
            piece.strings(note, i * 2.2, 2.1, 0.6, rises=0.8, falls=1.3, dull=420)
    for note, at, long in (("E3", 0, 1.3), ("A3", 1.4, 0.7), ("C4", 2.2, 1.3), ("B3", 3.6, 0.7), ("A3", 4.4, 1.3), ("F3", 5.8, 0.7), ("E3", 6.6, 1.9)):
        piece.strings(note, at, long, 1.0, rises=0.25, falls=0.5, dull=800)
    piece.tine("A5", 8.1, 0.5, rings=2.2)
    piece.tine("Bb5", 8.8, 0.42, rings=2.2)
    piece.in_a_hall(0.5)
    piece.fade(0.05, 0.9)
    return piece


def free():
    """The mistress is free: the lullaby in a major key, and this once it comes home."""
    piece = Piece(8.4)
    beats = [0.3 + i * 0.58 * (1 + 0.012 * i) for i in range(12)]  # it takes its time at the end
    tune = [[("E5", 2), ("A5", 1)], [("C#6", 2), ("B5", 1)], [("A5", 2), ("F#5", 1)], [("A5", 3)]]
    under = ["A", "F#m", "D", "A"]
    play_box(piece, tune, under, beats, 0.62)
    for i, chord in enumerate(under):
        for note in DEEP[chord]:
            piece.strings(note, beats[3 * i] - 0.1, 1.8, 0.42, rises=0.9, falls=1.2, dull=700)
    piece.in_a_hall(0.6)
    piece.fade(0.05, 1.4)
    return piece


PIECES = [lullaby, breaks, stalks, chase, rises, bound, free]


def loudness(sound, longest=0.3):
    """dB of the loudest moments, as in sounds.py: the deep tones, which a small speaker cannot play, count for less."""
    power = sum(0.85 * band(ear, "highpass", 250) ** 2 + 0.15 * ear**2 for ear in sound) / 2
    n = count(longest)
    total = np.concatenate([[0], np.cumsum(power)])
    return 10 * np.log10((total[n:] - total[:-n]).max() / n)


def make(compose):
    piece = compose()
    sound = piece.sound * 10 ** ((LOUD - loudness(piece.sound)) / 20)
    sound = np.where(np.abs(sound) > 0.6, np.sign(sound) * (0.6 + 0.35 * np.tanh((np.abs(sound) - 0.6) / 0.35)), sound)
    seconds = sound.shape[1] / RATE
    jump = np.abs(sound[:, 0] - sound[:, -1]).max()
    if piece.is_endless:
        sound = np.concatenate([sound[:, -count(SPARE) :], sound, sound[:, : count(SPARE)]], 1)
    path = OUT / f"{compose.__name__}.mp3"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-b:a", "64k", str(path)], input=sound.T.astype(np.float32).tobytes(), check=True)
    print(f"{compose.__name__:9} {seconds:5.2f} s  {loudness(sound):6.1f} dB  peak {np.abs(sound).max():.2f}  {path.stat().st_size // 1024} KB{f'  jump at the seam {jump:.3f}' if piece.is_endless else ''}")
    return compose.__name__, round(seconds, 4)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    known = json.loads(LENGTHS.read_text(encoding="utf-8")) if LENGTHS.exists() else {}
    with concurrent.futures.ProcessPoolExecutor(4) as pool:
        known |= dict(pool.map(make, [one for one in PIECES if not sys.argv[1:] or one.__name__ in sys.argv[1:]]))
    LENGTHS.write_text(json.dumps({one.__name__: known[one.__name__] for one in PIECES if one.__name__ in known}, indent=2) + "\n", encoding="utf-8", newline="\n")
