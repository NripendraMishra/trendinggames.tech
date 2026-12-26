# Has the lines of voice_lines.py spoken by ElevenLabs. PAID: one credit a letter.
#   python art/speak.py <file with ELEVENLABS_API_KEY=...> <credits the owner has agreed to>
# art/voices/: as they were spoken. What is there already is not paid for again; to have a line spoken anew, delete its recording.
# The recordings of the game are made out of them by voices.py, which costs nothing.
import json, pathlib, re, sys, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from voice_lines import LINES, MISTRESS, WITCH

SPOKEN = pathlib.Path(__file__).parent / "voices"
VOICES = {WITCH: "InPfT8SCsBWmxrEUIkkQ", MISTRESS: "KoVIHoyLDrQyd4pGalbs"}  # in the ElevenLabs voice library: Ann Hawes, Autumn Veil
AT_ONCE = 3  # more the plan does not allow


def key_in(path):
    for line in open(path, encoding="utf-8-sig"):
        found = re.match(r"\s*(?:export )?ELEVENLABS_API_KEY\s*=\s*(.+)", line)
        if found:
            return found[1].strip().strip("\"'")
    sys.exit("no ELEVENLABS_API_KEY in that file")


def speak(name, key):
    """Returns what it cost, or what went wrong."""
    who, text = LINES[name]
    request = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICES[who]}?output_format=mp3_44100_128",
        data=json.dumps({"text": text, "model_id": "eleven_v3", "language_code": "en"}).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as answer:
            (SPOKEN / f"{name}.mp3").write_bytes(answer.read())
            return int(answer.headers["character-cost"])
    except urllib.error.HTTPError as error:
        return f"{name}: ElevenLabs says {error.code}: {error.read()[:300]}"


def main(key_file, agreed):
    SPOKEN.mkdir(exist_ok=True)
    wanted = [name for name in LINES if not (SPOKEN / f"{name}.mp3").exists()]
    letters = sum(len(LINES[name][1]) for name in wanted)
    if letters > int(agreed):
        sys.exit(f"{len(wanted)} lines have {letters} letters, more than the {agreed} agreed: nothing was sent")
    key = key_in(key_file)
    with ThreadPoolExecutor(AT_ONCE) as pool:
        answers = list(pool.map(lambda name: speak(name, key), wanted))
    print(len(wanted), "lines asked for,", sum(a for a in answers if isinstance(a, int)), "credits spent")
    print(*[a for a in answers if isinstance(a, str)], sep="\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
