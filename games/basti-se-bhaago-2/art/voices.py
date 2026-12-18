# Has the lines of voice_lines*.py spoken by ElevenLabs (paid: one credit a letter), and makes the game's recordings of them.
#   python art/voices.py <file with ELEVENLABS_API_KEY=...> <hindi or english> [a part of a line: have that one spoken again]
# art/voices/: as they were spoken; what is there already is not paid for again. public/voices/: trimmed, all equally loud, and
# what comes out of the radio sounds like it. English has its own folder, en, in both. Needs ffmpeg.
import json, pathlib, re, subprocess, sys, urllib.error, urllib.request
import voice_lines, voice_lines_english
from voice_lines import DRIVER, NAINA, ON_RADIO, RADIO

HERE = pathlib.Path(__file__).parent
SPOKEN, GAME = HERE / "voices", HERE.parent / "public" / "voices"
VOICES = {  # in the ElevenLabs voice library
    DRIVER: "Vx92lKCnyuKTN8MuaXUv",  # Prayan
    NAINA: "LuqP7aL2xycOjWn1nlOK",  # Purni
    ON_RADIO: "LuqP7aL2xycOjWn1nlOK",
    RADIO: "DtdYW7dGGwsNbkafJ1i0",  # Maahir
}
SILENCE = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03"
TRIM = f"{SILENCE},areverse,{SILENCE},areverse,apad=pad_dur=0.08"
SHORT_PAUSES = "silenceremove=stop_periods=-1:stop_threshold=-36dB:stop_duration=0.3:stop_silence=0.3"  # at each "..." the English voices wait (and breathe) up to 2 s: longer than the endings do
OUT_OF_THE_RADIO = "highpass=f=350,lowpass=f=3000,acompressor=threshold=-20dB:ratio=6:makeup=4,acrusher=bits=9:mix=0.25"
LOUDNESS = -18  # dB, on average: the whispers too
CEILING = "alimiter=limit=0.84:level=disabled"
LANGUAGES = {  # its folder, its code at ElevenLabs, its lines, what else is done to its recordings
    "hindi": ("", "hi", voice_lines.LINES, []),
    "english": ("en", "en", voice_lines_english.LINES, [SHORT_PAUSES]),
}


def slug(text):
    """The name of a line's recording. The same rule as in src/voices.js."""
    return re.sub("[^a-z0-9]+", "-", text.lower()).strip("-")


def key_in(path):
    for line in open(path, encoding="utf-8-sig"):
        found = re.match(r"\s*(?:export )?ELEVENLABS_API_KEY\s*=\s*(.+)", line)
        if found:
            return found[1].strip().strip("\"'")
    sys.exit("no ELEVENLABS_API_KEY in that file")


def speak(voice, text, code, key):
    request = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128",
        data=json.dumps({"text": text, "model_id": "eleven_v3", "language_code": code}).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as answer:
            return answer.read()
    except urllib.error.HTTPError as error:
        sys.exit(f"ElevenLabs says {error.code}: {error.read()[:300]}")


def loudness_of(raw, filters):
    heard = subprocess.run(["ffmpeg", "-i", raw, "-af", f"{filters},volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.search(r"mean_volume: (\S+) dB", heard)[1])


def make(raw, recording, is_by_radio, more):
    filters = ",".join([TRIM, *more, *([OUT_OF_THE_RADIO] if is_by_radio else [])])
    for _ in range(3):  # the ceiling takes some of it away again
        louder = LOUDNESS - loudness_of(raw, filters)
        filters += f",volume={louder:.1f}dB,{CEILING}"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", filters, "-ac", "1", "-ar", "44100", "-b:a", "64k", recording], check=True)


def main(key_file, language, again=None):
    key = key_in(key_file)
    folder, code, lines, more = LANGUAGES[language]
    for place in (SPOKEN, GAME):
        (place / folder).mkdir(parents=True, exist_ok=True)
    paid = 0
    for who, line, spoken in lines:
        raw = SPOKEN / folder / f"{slug(line)}.mp3"
        if not raw.exists() or (again and again in line):
            raw.write_bytes(speak(VOICES[who], spoken, code, key))
            paid += len(spoken)
        make(raw, GAME / folder / raw.name, who in (RADIO, ON_RADIO), more)
    print(len(lines), "lines,", paid, "letters paid for")


if __name__ == "__main__":
    main(*sys.argv[1:])
