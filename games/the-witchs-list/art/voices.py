"""Makes the game's recordings of the voices (public/voices) out of the spoken ones (art/voices, see speak.py), and tells src/voice-lengths.json
how long each is. Costs nothing.
usage: python art/voices.py
What the candle or the open door does to a voice happens in the game, see src/voices.js. Needs ffmpeg.
"""
import concurrent.futures, json, pathlib, subprocess
import numpy as np
from voice_lines import LINES

HERE = pathlib.Path(__file__).parent
SPOKEN, GAME, LENGTHS = HERE / "voices", HERE.parent / "public" / "voices", HERE.parent / "src" / "voice-lengths.json"
RATE = 44100
FRAME = RATE // 100
LOUD, SOFT = -20, 0.45  # as in sounds.py
QUIET = -40  # dB beside the loudest hundredth of a second: here nobody speaks
AROUND = 0.05  # seconds that stay before and after the voice
PAUSE = 0.38  # seconds: longer ones between two sentences are cut down to that, for the scenes wait for nobody
FADE = 0.03  # seconds at each cut


def sound_of(path):
    data = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(data, np.float32).astype(float)


def spoken_parts(sound):
    """[(from, to)] in frames: where somebody speaks, with all pauses shorter than PAUSE."""
    frames = sound[: len(sound) // FRAME * FRAME].reshape(-1, FRAME)
    levels = 10 * np.log10((frames**2).mean(1) + 1e-12)
    parts = []
    for at in np.flatnonzero(levels > levels.max() + QUIET):
        if parts and at - parts[-1][1] < PAUSE * 100:
            parts[-1][1] = at + 1
        else:
            parts.append([at, at + 1])
    return [(first, last) for first, last in parts if last - first > 4]  # a click is no word


def cut(sound, first, last, around):
    piece = sound[max(0, int((first / 100 - around) * RATE)) : int((last / 100 + around) * RATE)].copy()
    n = int(FADE * RATE)
    piece[:n] *= np.linspace(0, 1, n)
    piece[-n:] *= np.linspace(1, 0, n)
    return piece


def make(name):
    sound = sound_of(SPOKEN / f"{name}.mp3")
    parts = spoken_parts(sound)
    out = np.concatenate([piece for first, last in parts for piece in (cut(sound, first, last, AROUND), np.zeros(int((PAUSE - 2 * AROUND) * RATE)))][:-1])
    for _ in range(3):  # softening the peaks takes some of the loudness away again
        heard = out[np.abs(out) > 0.004]
        out *= 10 ** (LOUD / 20) / np.sqrt((heard**2).mean())
        out = np.where(np.abs(out) > SOFT, np.sign(out) * (SOFT + (1 - SOFT) * np.tanh((np.abs(out) - SOFT) / (1 - SOFT))), out)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "64k", str(GAME / f"{name}.mp3")], input=out.astype(np.float32).tobytes(), check=True)
    return name, round(len(out) / RATE, 2), len(parts)


if __name__ == "__main__":
    GAME.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        made = list(pool.map(make, LINES))
    LENGTHS.write_text(json.dumps({name: seconds for name, seconds, _ in made}, indent=2) + "\n", encoding="utf-8", newline="\n")
    for name, seconds, parts in made:
        print(f"{name:20} {seconds:5.2f} s in {parts} parts")
