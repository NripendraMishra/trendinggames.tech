"""Has the raw recordings made by ElevenLabs (paid plan).
usage: python art/record_sounds.py <folder outside the project> [name ...] [--spend <credits>]
Without names: whatever is not in the folder yet. Without --spend it only says what it would cost: THE OWNER MUST SAY YES
TO THAT NUMBER FIRST, for every new take too. With it, it stops before it costs more. Needs ELEVENLABS_API_KEY.
 The paid plan allows them in a game, not handing them on by themselves:
keep them out of the repository. art/sounds.py makes the game's sounds out of them. Short plain descriptions came out best,
and the second or third take was often better than the first.
"""
import argparse, concurrent.futures, json, math, os, pathlib, sys, time, urllib.error, urllib.request

URL = "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128"
AT_ONCE = 3
CREDITS_A_SECOND = 10
DRY = ", recorded close in a quiet room, realistic field recording, no music, no voice"

# name: (seconds, what is heard)
PLACES = {
    "drip": (20, "Single water drops falling slowly into a half full metal bucket in an empty stone kitchen at night, widely spaced, quiet, no music"),
    "old-house": (12, "Creaking wooden house at night"),
    "attic-wind": (20, "Thin airy wind whistling steadily through gaps between old roof tiles, heard from inside a dry attic, a wooden beam creaking now and then, no music"),
    "menu": (26, "Dark eerie ambience of an abandoned mansion at night, low slow drone, very soft detuned music box far away, unsettling, no drums"),
}
# What is heard in the 3.5 seconds of darkness
NOISES = {
    "drag-wood": (3, "Wooden chair legs scraping and juddering loudly across a wooden floor, one slow drag" + DRY),
    "drag-stone": (3, "Heavy stone statue grinding slowly across a stone floor" + DRY),
    "door": (3, "Old wooden door creaking open slowly, rusty hinge squeak"),
    "drawer": (2.5, "Old wooden desk drawer pulled open slowly, wood sliding on wood, small rattle at the end" + DRY),
    "cloth": (3, "Heavy bed sheet moving as somebody slowly turns under it, cloth rustling" + DRY),
    "rocking-chair": (3, "Old wooden rocking chair rocking slowly by itself, creak, pause, creak" + DRY),
    "frame": (2.5, "Wooden frame scraping slowly along a rough wall"),
    "clock": (3, "Old grandfather clock mechanism whirring and slipping, then one dull detuned chime" + DRY),
    "china": (2.5, "Porcelain cup sliding on a wooden table and rattling on its saucer" + DRY),
    "metal": (2.5, "Old brass pot scraping and knocking dully against another metal pot" + DRY),
    "blade": (2.5, "Long steel blade drawn slowly along wood and metal, thin ringing" + DRY),
    "books": (2.5, "Old heavy books sliding along a wooden shelf, pages rustling, one falls over" + DRY),
    "suitcase": (2.5, "Old leather suitcase sliding on top of a wooden wardrobe, then a dull thud" + DRY),
    "sticks": (2.5, "Two wooden sticks fall and clatter on a wooden floor"),
    "fire": (3, "Fire igniting with a whoosh, then a wood fire crackling loudly"),
    "water": (3, "Water splashing in a bathtub"),
    "trunk": (3, "Lid of an old wooden trunk creaking open slowly, fingernails scratching on wood" + DRY),
    "receiver": (2.5, "Old rotary telephone handset lifted off, a faint ding of its bell, laid down on a wooden desk" + DRY),
    "chess": (2.5, "Wooden chess pieces toppling and rolling on a wooden board" + DRY),
    "wheelchair": (3, "Squeaky wheels of an old wheelchair rolling slowly"),
    "spinning-wheel": (3, "Old wooden spinning wheel turning by itself, soft whirr and rhythmic wooden squeak, slowing down" + DRY),
    "cage": (2.5, "Bird wings flapping in panic inside a rattling metal cage"),
    "doll": (3, "Quick small child footsteps running on a wooden floor, then stopping"),
    "rat": (2.5, "Mouse squeaking"),
    "gramophone": (3, "Old gramophone playing a scratchy slow waltz with vinyl crackle, slowing down"),
    "timber": (3, "Wood creaking"),
    # and these say nothing about what has changed
    "steps-above": (3, "Three slow footsteps on creaking wooden floorboards upstairs" + DRY),
    "scratching": (3, "Fingernails scratching slowly on a wooden door"),
    "window": (3, "Old window shutter banging and rattling in the wind"),
}
HERS = {
    "her-breath": (6, "Old woman breathing slowly, close to the ear, raspy inhale and exhale"),
    "her-steps": (5, "Slow footsteps of a woman wearing ghungroo anklet bells, walking on a wooden floor, jingle at each step"),
    "her-dress": (4, "Long heavy silk gown dragging slowly over a wooden floor" + DRY),
}
EVENTS = {
    "power-out": (1.5, "Old electric fuse box switch falling off with a heavy dull clunk, a small spark crackle, the electric hum dying down" + DRY),
    "power-back": (1.5, "Old electric fuse box switch thrown on with a heavy clunk, a light bulb buzzing back to life" + DRY),
    "wrong": (3, "One single low dissonant piano note with a dark deep rumble under it, dying away slowly, horror"),
    "morning": (9, "Early morning in an Indian village: a rooster crows, then a small brass temple bell is rung clearly a few times while birds sing, peaceful, no music"),
    "lost": (4, "Huge heavy wooden door slamming shut in an empty mansion, deep boom with a long echo, no music, no voice"),
}
RECORDINGS = {**PLACES, **NOISES, **HERS, **EVENTS}


def record(name, folder, key):
    seconds, text = RECORDINGS[name]
    body = json.dumps({"text": text, "duration_seconds": seconds, "prompt_influence": 0.5}).encode()
    request = urllib.request.Request(URL, body, {"xi-api-key": key, "Content-Type": "application/json"})
    for wait in (4, 8, 16, None):
        try:
            with urllib.request.urlopen(request, timeout=120) as answer:
                (folder / f"{name}.mp3").write_bytes(answer.read())
                return f"{name}: {answer.headers.get('character-cost', '?')} credits"
        except urllib.error.HTTPError as error:
            if error.code != 429 or wait is None:  # 429: too many at once
                return f"{name}: FAILED {error.code} {error.read()[:200]}"
            time.sleep(wait)


def main(arguments):
    folder = pathlib.Path(arguments.folder)
    wanted = arguments.names or [name for name in RECORDINGS if not (folder / f"{name}.mp3").exists()]
    cost = sum(math.ceil(RECORDINGS[name][0] * CREDITS_A_SECOND) for name in wanted)
    print(f"{len(wanted)} recordings, about {cost} credits")
    if arguments.spend is None or cost > arguments.spend:
        sys.exit("Nothing recorded: ask the owner first, then give --spend with the number they said yes to.")
    folder.mkdir(parents=True, exist_ok=True)
    key = os.environ["ELEVENLABS_API_KEY"]
    with concurrent.futures.ThreadPoolExecutor(AT_ONCE) as pool:
        for line in pool.map(lambda name: record(name, folder, key), wanted):
            print(line, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder")
    parser.add_argument("names", nargs="*")
    parser.add_argument("--spend", type=int)
    main(parser.parse_args())
