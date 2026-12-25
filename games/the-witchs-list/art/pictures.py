# Makes the pictures of the library, the store and the cellar. The others come from She Moves in the Dark (its art/make_textures.py).
# Usage: python pictures.py <folder with castle_brick_07_*.jpg and monastery_stone_floor_*.jpg from polyhaven.com (CC0)>
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "pictures")
DARKER = {"castle_brick_07": .62, "monastery_stone_floor": .85}  # no sun ever comes down there


def save(name, image, quality=80):
    image.save(os.path.join(OUT, name + ".webp"), quality=quality, method=6)


def surfaces(source):
    for name, dark in DARKER.items():
        bring = lambda kind: Image.open(os.path.join(source, f"{name}_{kind}.jpg")).convert("RGB")
        a = np.asarray(bring("Diffuse")).astype(float) / 255
        grey = a.mean(axis=2, keepdims=True)
        save(name + "_diffuse", Image.fromarray(((grey + (a - grey) * .72) * dark * 255).clip(0, 255).astype(np.uint8)), 76)
        save(name + "_nor_gl", bring("nor_gl"), 70)
        save(name + "_rough", bring("Rough").convert("L").convert("RGB"), 50)


def wallpaper_plum():
    """The wallpaper of the sitting room in the colour of dried plums, for the library."""
    r, g, b = np.moveaxis(np.asarray(Image.open(os.path.join(OUT, "wallpaper.webp")).convert("RGB")).astype(float), 2, 0)
    save("wallpaper_plum", Image.fromarray(np.stack([g * .98, r * .68, b * .86], -1).clip(0, 255).astype(np.uint8)))


def sacking(size=512, threads=64):
    """Coarse cloth: threads over and under each other, none as thick as the next."""
    rng = np.random.default_rng(5)
    y, x = np.mgrid[0:size, 0:size] / size * threads
    row, column = y.astype(int) % threads, x.astype(int) % threads
    thick = rng.uniform(.72, 1.1, (2, threads))
    across, along = np.sin(np.pi * (y % 1)) * thick[0][row], np.sin(np.pi * (x % 1)) * thick[1][column]
    k = np.where((row + column) % 2, across, along) * rng.normal(1, .10, (size, size))
    stains = np.asarray(Image.fromarray((rng.random((8, 8)) * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)) / 255
    colour = np.array([.47, .36, .22]) * (.42 + .62 * k)[..., None] * (.72 + .4 * stains)[..., None]
    save("sacking", Image.fromarray((colour * 255).clip(0, 255).astype(np.uint8)), 70)


def cobweb(size=512):
    """Spun from the corner at the top left."""
    chance, big = random.Random(9), size * 2
    image = Image.new("L", (big, big), 0)
    draw = ImageDraw.Draw(image)
    spokes = [(math.pi / 2 * t, big * chance.uniform(.78, .98)) for t in (0, .09, .21, .34, .46, .58, .70, .82, .92, 1)]
    at = lambda i, share: (math.cos(spokes[i][0]) * spokes[i][1] * share, math.sin(spokes[i][0]) * spokes[i][1] * share)
    for i in range(len(spokes)):
        draw.line([(0, 0), at(i, 1)], fill=235, width=5)
    for ring in range(1, 15):
        for i in range(len(spokes) - 1):
            if chance.random() < .16:
                continue  # torn
            a, b = at(i, ring / 15 + chance.uniform(-.012, .012)), at(i + 1, ring / 15 + chance.uniform(-.012, .012))
            sag = .93
            draw.line([(a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t) if t in (0, 1) else tuple((a[k] * (1 - t) + b[k] * t) * (1 - (1 - sag) * 4 * t * (1 - t)) for k in (0, 1)) for t in (0, .25, .5, .75, 1)], fill=200, width=4)
    threads = np.asarray(image.resize((size, size), Image.LANCZOS)).astype(float) / 255
    dust = np.asarray(image.filter(ImageFilter.GaussianBlur(26)).resize((size, size))).astype(float) / 255
    alpha = (threads * .8 + dust * .7).clip(0, .85)
    alpha[[0, -1], :] = alpha[:, [0, -1]] = 0  # or its edge would run on
    save("cobweb", Image.fromarray((np.dstack([np.full((size, size, 3), .8), alpha]) * 255).astype(np.uint8)), 80)


surfaces(sys.argv[1])
wallpaper_plum()
sacking()
cobweb()
print({name: os.path.getsize(os.path.join(OUT, name)) >> 10 for name in sorted(os.listdir(OUT))})
