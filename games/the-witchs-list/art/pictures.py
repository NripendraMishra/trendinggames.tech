# Makes the pictures of the library, the store, the cellar and the upper floor. The others come from She Moves in the Dark (its art/make_textures.py).
# Usage: python pictures.py <folder with <name>_Diffuse.jpg, _nor_gl.jpg and _Rough.jpg from polyhaven.com (CC0), for every name in DARKER>
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "pictures")
DARKER = {"castle_brick_07": .62, "monastery_stone_floor": .85, "old_planks_02": .8, "weathered_planks": .6}  # no sun ever comes there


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


def recoloured_wallpapers():
    """The wallpaper of the sitting room in other colours: of dried plums for the library, of moss for the stairs and the gallery."""
    r, g, b = np.moveaxis(np.asarray(Image.open(os.path.join(OUT, "wallpaper.webp")).convert("RGB")).astype(float), 2, 0)
    for name, channels in {"wallpaper_plum": (g * .98, r * .68, b * .86), "wallpaper_moss": (r * .40 + g * .34, g * .52 + r * .26, b * .40 + g * .28)}.items():
        save(name, Image.fromarray(np.stack(channels, -1).clip(0, 255).astype(np.uint8)))


def stains(size, seed, low, high):
    """Damp that came through a wall: large soft patches."""
    rough = np.random.default_rng(seed).random((7, 7))
    rough[-1], rough[:, -1] = rough[0], rough[:, 0]  # it repeats
    return low + (high - low) * np.asarray(Image.fromarray((rough * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)) / 255


def wallpaper_nursery(size=1024):
    """Little birds on twigs and stars between them, once blue and cheerful."""
    big = size * 2
    image = Image.new("RGB", (big, big), (150, 158, 138))
    draw = ImageDraw.Draw(image)

    def bird(x, y, look, k):
        at = lambda points: [(x + look * px * k, y + py * k) for px, py in points]
        draw.line(at([(-70, 62), (-10, 50), (70, 58)]), fill=(92, 78, 58), width=int(6 * k))
        for px, py in ((-62, 48), (40, 40), (66, 74)):
            draw.ellipse([*at([(px - look * 14, py - 8)])[0], *at([(px + look * 14, py + 8)])[0]], fill=(96, 116, 78))
        draw.polygon(at([(-88, 6), (-28, -6), (-30, 22)]), fill=(74, 92, 112))
        draw.ellipse([x - 40 * k, y - 24 * k, x + 40 * k, y + 40 * k], fill=(92, 112, 132))
        cx = x + look * 34 * k
        draw.ellipse([cx - 22 * k, y - 42 * k, cx + 22 * k, y + 2 * k], fill=(92, 112, 132))
        draw.polygon(at([(54, -26), (74, -18), (54, -12)]), fill=(150, 104, 50))
        draw.ellipse([x + look * 40 * k - 4, y - 28 * k, x + look * 40 * k + 5, y - 28 * k + 9], fill=(20, 18, 18))
        draw.polygon(at([(-30, 2), (14, 0), (-8, 26)]), fill=(118, 66, 58))

    step = big // 4
    for j in range(4):
        for i in range(4):
            x, y = i * step + step // 2, j * step + step // 2
            if (i + j) % 2:
                bird(x, y, 1 if j % 2 else -1, 1.35)
            else:
                draw.polygon([(x + math.sin(math.pi * k / 5) * (44 if k % 2 == 0 else 18), y - math.cos(math.pi * k / 5) * (44 if k % 2 == 0 else 18)) for k in range(10)], fill=(172, 142, 78))
    a = np.asarray(image.resize((size, size), Image.LANCZOS)).astype(float)
    damp = stains(size, 21, .76, 1.06)[..., None]
    grain = np.random.default_rng(3).normal(1, .035, (size, size, 1))
    save("wallpaper_nursery", Image.fromarray((a * damp * grain * np.array([.92, .88, .80])).clip(0, 255).astype(np.uint8)), 72)


def runner(w=512, h=1024):
    """One length of the long carpet of stairs and gallery; the next one joins on."""
    x, y = np.meshgrid(np.arange(w) + .5, np.arange(h) + .5)
    aside = np.abs(x - w / 2) / (w / 2)
    colour = np.empty((h, w, 3))
    colour[:] = (.24, .035, .035)
    diamond = np.abs(x - w / 2) / (w * .30) + np.abs((y % (h / 2)) - h / 4) / (h / 4 * .9)
    for limit, paint in ((1, (.40, .27, .11)), (.9, (.10, .03, .035)), (.55, (.40, .27, .11)), (.45, (.30, .05, .04))):
        colour[(diamond < limit) & (aside < .74)] = paint
    corner = np.abs(x - w / 2) / (w * .30) + np.abs(((y + h / 4) % (h / 2)) - h / 4) / (h / 4 * .9)
    colour[(corner < .3) & (aside < .74)] = (.40, .27, .11)
    colour[aside > .76] = (.06, .03, .04)
    colour[(aside > .79) & (aside < .83)] = (.42, .29, .12)
    colour[(aside > .86) & (aside < .93) & ((y // 32) % 2 == 0)] = (.34, .07, .05)
    weave = .86 + .14 * np.sin(y * math.pi / 2) * np.sin(x * math.pi / 2) + np.random.default_rng(8).normal(0, .06, (h, w))
    worn = 1 - .28 * np.exp(-((aside / .42) ** 2))  # where they all walked
    grey = colour.mean(axis=2, keepdims=True)
    colour = grey + (colour - grey) * (.55 + .45 * worn)[..., None]
    save("runner", Image.fromarray((colour * weave[..., None] * 255).clip(0, 255).astype(np.uint8)), 72)


def drawings(size=512):
    """Three sheets by a child, side by side: the house, the two of them hand in hand, and somebody tall in black."""
    chance = random.Random(12)
    sheet = Image.new("RGB", (size * 3, size))

    def crayon(draw, points, colour, width=7, times=2):
        for _ in range(times):
            draw.line([(x + chance.uniform(-3, 3), y + chance.uniform(-3, 3)) for x, y in points], fill=colour, width=width, joint="curve")

    def scribble(draw, box, colour, lines):
        x0, y0, x1, y1 = box
        crayon(draw, [(x0 + (x1 - x0) * (i % 2) + chance.uniform(-9, 9), y0 + (y1 - y0) * i / lines) for i in range(lines + 1)], colour, 7, 1)

    def ring(draw, x, y, r, colour):
        crayon(draw, [(x + r * math.cos(a / 9 * math.pi), y + r * math.sin(a / 9 * math.pi)) for a in range(19)], colour, 6)

    def person(draw, x, y, k, dress, hair):
        ring(draw, x, y - 95 * k, 30 * k, (60, 45, 35))
        scribble(draw, (x - 34 * k, y - 132 * k, x + 34 * k, y - 108 * k), hair, 7)
        for eye in (-10, 10):
            draw.ellipse([x + eye * k - 3, y - 102 * k, x + eye * k + 3, y - 96 * k], fill=(30, 25, 25))
        crayon(draw, [(x, y - 64 * k), (x - 48 * k, y + 60 * k), (x + 48 * k, y + 60 * k), (x, y - 64 * k)], dress)
        scribble(draw, (x - 22 * k, y - 20 * k, x + 24 * k, y + 55 * k), dress, 11)
        for leg in (-16, 16):
            crayon(draw, [(x + leg * k, y + 60 * k), (x + leg * k, y + 100 * k)], (60, 45, 35))
        return y - 30 * k

    for i in range(3):
        page = Image.new("RGB", (size, size), (196, 182, 146))
        draw = ImageDraw.Draw(page)
        if i == 0:
            crayon(draw, [(110, 430), (110, 230), (400, 230), (400, 430), (110, 430)], (92, 50, 34))
            crayon(draw, [(85, 232), (255, 110), (425, 232)], (140, 44, 36))
            scribble(draw, (170, 160, 340, 225), (140, 44, 36), 9)
            for wx, wy in ((150, 265), (315, 265), (150, 350)):
                crayon(draw, [(wx, wy), (wx + 48, wy), (wx + 48, wy + 48), (wx, wy + 48), (wx, wy)], (52, 70, 112), 6)
            scribble(draw, (300, 345, 350, 428), (62, 44, 30), 12)
            ring(draw, 440, 70, 34, (186, 138, 40))
            scribble(draw, (20, 440, 490, 480), (66, 96, 48), 13)
        elif i == 1:
            person(draw, 190, 300, 1.35, (128, 40, 60), (40, 26, 20))
            person(draw, 370, 360, .8, (60, 82, 128), (74, 44, 26))
            crayon(draw, [(205, 265), (300, 330), (365, 335)], (60, 45, 35))
            scribble(draw, (30, 450, 480, 485), (66, 96, 48), 11)
        else:
            scribble(draw, (200, 150, 320, 470), (18, 16, 18), 46)
            scribble(draw, (215, 60, 300, 165), (18, 16, 18), 22)
            for eye in (238, 276):
                draw.ellipse([eye - 8, 104, eye + 8, 120], fill=(214, 206, 180))
            for side, x in ((-1, 205), (1, 315)):
                crayon(draw, [(x, 230), (x + side * 80, 300), (x + side * 92, 380)], (18, 16, 18), 9)
                for finger in (-16, 0, 16):
                    crayon(draw, [(x + side * 92, 380), (x + side * 92 + finger, 430)], (18, 16, 18), 5)
            person(draw, 80, 420, .5, (60, 82, 128), (74, 44, 26))
        sheet.paste(page, (i * size, 0))
    a = np.asarray(sheet).astype(float) * np.hstack([stains(size, 31 + i, .72, 1.05) for i in range(3)])[..., None]
    save("drawings", Image.fromarray((a * np.random.default_rng(6).normal(1, .03, a.shape[:2])[..., None]).clip(0, 255).astype(np.uint8)), 72)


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


def writing(language, lines, size=(1024, 512)):
    """What the child wrote on her wall with charcoal, line by line."""
    chance, big = random.Random(5), (size[0] * 2, size[1] * 2)
    page = Image.new("L", big, 0)
    high = big[1] // len(lines)
    ink = lambda tall: ImageFont.truetype(os.path.join(os.environ["WINDIR"], "Fonts", "Inkfree.ttf"), int(tall))
    widest = max(ink(100).getlength(line) + 5 * len(line) for line in lines) * 1.05
    font = ink(min(high * .92, 100 * (big[0] - 170) / widest))
    for row, line in enumerate(lines):
        x = 60 + chance.uniform(0, 90)
        for letter in line:
            one = Image.new("L", (high * 2, high * 2), 0)
            ImageDraw.Draw(one).text((high, high), letter, 255, font, anchor="mm", stroke_width=5, stroke_fill=255)
            turned = one.rotate(chance.uniform(-9, 9), Image.BICUBIC)
            page.paste(255, (int(x - high + font.getlength(letter) / 2), int(high * (row + .5) - high + chance.uniform(-16, 16) + (x / big[0]) * 24)), turned)
            x += font.getlength(letter) * 1.04 + 5
    a = np.asarray(page.resize(size, Image.LANCZOS)).astype(float) / 255
    rng = np.random.default_rng(2)
    grain = np.asarray(Image.fromarray((rng.random((size[1] // 2, size[0] // 2)) * 255).astype(np.uint8)).resize(size, Image.BICUBIC)) / 255
    a = (a * (.45 + .95 * grain)).clip(0, .96)
    a[[0, -1], :] = a[:, [0, -1]] = 0
    colour = np.empty((size[1], size[0], 3))
    colour[:] = (.05, .035, .035)
    save("writing_" + language, Image.fromarray((np.dstack([colour, a]) * 255).astype(np.uint8)), 80)


surfaces(sys.argv[1])
recoloured_wallpapers()
wallpaper_nursery()
runner()
drawings()
sacking()
cobweb()
writing("english", ["MY DOLL IS", "LOCKED UP ABOVE", "THE KEY IS IN", "FATHER'S DESK"])
writing("hinglish", ["MERI GUDIYA", "OOPAR BAND HAI", "CHAABI PAPA KI", "MEZ MEIN HAI"])
writing("spanish", ["MI MUÑECA ESTÁ", "ENCERRADA ARRIBA", "LA LLAVE ESTÁ EN", "LA MESA DE PAPÁ"])
print({name: os.path.getsize(os.path.join(OUT, name)) >> 10 for name in sorted(os.listdir(OUT))})
