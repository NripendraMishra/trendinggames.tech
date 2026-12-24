# The faded wallpapers, the panels' wood, the carpets, the view outside the window, the soot and so on, drawn from shapes and noise.
# Usage: python make_textures.py <output folder>      (room.py and props.py pack them)
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(3)


def noise(size, power, low=1, high=None, stretch=(1, 1)):
    """Tileable noise 0..1 with a 1/f^power spectrum."""
    fy = np.fft.fftfreq(size)[:, None] * size * stretch[0]
    fx = np.fft.rfftfreq(size)[None, :] * size * stretch[1]
    f = np.hypot(fy, fx)
    spectrum = np.where((f >= low) & (f <= (high or size)), 1 / np.maximum(f, 1) ** power, 0)
    n = np.fft.irfft2(spectrum * np.exp(2j * np.pi * rng.random(spectrum.shape)), s=(size, size))
    lo, hi = np.percentile(n, [1, 99])
    return np.clip((n - lo) / (hi - lo), 0, 1)


def mix(k, a, b):
    return np.array(a) * (1 - k[..., None]) + np.array(b) * k[..., None]


def save(name, a):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name + ".png"))


def petal(draw, cx, cy, angle, length, width, fill=255):
    t = np.linspace(0, np.pi, 24)
    x = np.concatenate([np.cos(t), np.cos(t[::-1])]) * length / 2 + length / 2
    y = np.concatenate([np.sin(t) ** 1.6, -np.sin(t) ** 1.6]) * width / 2
    c, s = np.cos(angle), np.sin(angle)
    draw.polygon([(cx + a * c - b * s, cy + a * s + b * c) for a, b in zip(x, y)], fill=fill)


def damask(size):
    """One ornament in the middle and one across the corners: the classic half-drop repeat."""
    big = Image.new("L", (size * 3, size * 3))
    d = ImageDraw.Draw(big)
    for cx, cy in [(size * (i + .5 * (j % 2)), size * j / 2) for i in range(4) for j in range(7)]:
        u = size / 100
        for side in (-1, 1):
            for lift, spread, length, width in [(-2, .35, 21, 8), (4, .8, 19, 8), (9, 1.35, 15, 7), (13, 2.0, 11, 5)]:
                petal(d, cx, cy + lift * u, -np.pi / 2 + side * spread, length * u, width * u)
            for a in np.linspace(.3, 2.6, 9):  # the scroll below
                r = (3 - a * .55) * u
                x, y = cx + side * (6 + 8 * np.sin(a)) * u, cy + (18 - 7 * np.cos(a)) * u
                d.ellipse([x - r, y - r, x + r, y + r], fill=255)
        petal(d, cx, cy + 2 * u, -np.pi / 2, 27 * u, 9 * u)
        petal(d, cx, cy + 14 * u, np.pi / 2, 13 * u, 6 * u)
        petal(d, cx, cy + 1 * u, -np.pi / 2, 17 * u, 3 * u, 0)
    return np.asarray(big.filter(ImageFilter.GaussianBlur(1.2)).crop((size, size, size * 2, size * 2))) / 255


def wallpaper(size=1024):
    pattern = np.tile(damask(size // 2), (2, 2))
    stains, streaks, grain = noise(size, 1.7, 1, 40), noise(size, 1.1, 2, 200, (.12, 1)), noise(size, .3, 60)
    a = mix(pattern, (.23, .29, .235), (.40, .42, .30))
    a *= (.80 + .28 * stains + .10 * (streaks - .5) + .07 * (grain - .5))[..., None]
    damp = np.clip((stains - .72) * 3, 0, 1)
    a = a * (1 - damp[..., None] * .30) + np.array([.24, .19, .11]) * damp[..., None] * .30
    save("wallpaper", a)


def carpet(w=1536, h=1024):
    red, navy, cream, gold = (106, 24, 22), (24, 26, 44), (176, 154, 116), (140, 98, 44)
    im = Image.new("RGB", (w, h), red)
    d = ImageDraw.Draw(im)
    for inset, fill in [(0, navy), (18, cream), (26, red), (44, gold), (50, navy), (138, gold), (144, cream), (152, red)]:
        d.rectangle([inset, inset, w - 1 - inset, h - 1 - inset], fill=fill)

    def flower(x, y, r, colours, n=8, turn=0):
        for k, colour in enumerate(colours):
            for i in range(n):
                petal(d, x, y, turn + (i + k / 2) * 2 * np.pi / n, r * (1 - k * .27), r * .5 * (1 - k * .2), colour)
        d.ellipse([x - r * .16, y - r * .16, x + r * .16, y + r * .16], fill=gold)

    for i in range(16):
        for y in (94, h - 94):
            flower(94 + i * (w - 188) / 15, y, 34, (red, cream) if i % 2 else (gold, red))
    for i in range(1, 9):
        for x in (94, w - 94):
            flower(x, 94 + i * (h - 188) / 9, 34, (red, cream) if i % 2 else (gold, red))
    for x in range(230, w - 200, 118):
        for j, y in enumerate(range(225, h - 200, 96)):
            flower(x + (j % 2) * 59, y, 20, (navy, gold), 6)
    for r, fill in [(1, navy), (.95, gold), (.92, navy), (.66, cream), (.63, red)]:
        t = np.linspace(0, 2 * np.pi, 161)
        k = 1 + .07 * np.cos(t * 16)
        d.polygon([(w / 2 + 400 * r * a, h / 2 + 260 * r * b) for a, b in zip(np.cos(t) * k, np.sin(t) * k)], fill=fill)
    flower(w / 2, h / 2, 150, (navy, cream, red), 12)
    for i in range(14):
        a = i * 2 * np.pi / 14
        flower(w / 2 + 318 * np.cos(a), h / 2 + 206 * np.sin(a), 38, (red, cream), 8, a)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.1))) / 255
    wear = np.asarray(Image.fromarray((noise(1024, 1.6, 1, 30) * 255).astype(np.uint8)).resize((w, h))) / 255
    weave = .86 + .14 * (np.indices((h, w)).sum(0) % 4 < 2)
    grey = a.mean(2, keepdims=True)
    a = a * (.72 + .28 * wear[..., None]) + grey * (.24 * (1 - wear[..., None]))
    save("carpet", a * weave[..., None])


def outside(w=768, h=1024):
    """Night garden: a bright haze behind bare trees."""
    y, x = np.mgrid[0:h, 0:w] / h
    clouds = np.asarray(Image.fromarray((noise(1024, 1.8, 1, 30) * 255).astype(np.uint8)).crop((0, 0, w, h))) / 255
    glow = np.exp(-(((x - .50) / .30) ** 2 + ((y - .20) / .28) ** 2))
    a = mix(np.clip(glow * .8 + clouds * .25 + .12 * (1 - y), 0, 1), (.02, .035, .06), (.40, .52, .66))
    im = Image.new("L", (w, h))
    d = ImageDraw.Draw(im)

    def branch(x, y, angle, length, width):
        if width < .8:
            return
        x2, y2 = x + np.cos(angle) * length, y + np.sin(angle) * length
        d.line([x, y, x2, y2], fill=255, width=max(1, round(width)))
        for _ in range(2 if width > 2 else 3):
            branch(x2, y2, angle + rng.normal(0, .48), length * rng.uniform(.68, .88), width * rng.uniform(.58, .76))

    for x0, size in [(90, 30), (420, 22), (650, 36)]:
        branch(x0, h, -np.pi / 2 + rng.normal(0, .08), h * .20, size)
    d.rectangle([0, h * .86, w, h], fill=255)
    trees = np.asarray(im.filter(ImageFilter.GaussianBlur(1.4))) / 255
    save("outside", a * (1 - trees[..., None] * .93))


def wood(size=1024):
    """Polished old mahogany, the grain upright."""
    bend = noise(size, 2, 1, 9, (4, 1))
    y, x = np.mgrid[0:size, 0:size] / size
    rings = .5 + .5 * np.sin(2 * np.pi * (9 * x + bend * 1.6))
    pores, tone = noise(size, .5, 30, 500, (9, 1)), noise(size, 1.4, 1, 60, (5, 1))
    k = np.clip(.22 * rings + .45 * tone + .33 * pores, 0, 1)
    save("wood", mix(k, (.13, .072, .043), (.36, .215, .135)))


def aged(a, size, damp_colour=(.24, .19, .11)):
    """Stains, streaks from above and damp patches on a wallpaper."""
    stains, streaks, grain = noise(size, 1.7, 1, 40), noise(size, 1.1, 2, 200, (.12, 1)), noise(size, .3, 60)
    a = a * (.80 + .28 * stains + .12 * (streaks - .5) + .07 * (grain - .5))[..., None]
    damp = np.clip((stains - .72) * 3, 0, 1)[..., None] * .34
    return a * (1 - damp) + np.array(damp_colour) * damp


def wallpaper_stripes(size=1024, stripes=4):
    """Bedroom: broad faded blue stripes with sprigs on the light ones."""
    im = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(im)
    wide = size // stripes
    for i in range(stripes):
        x = i * wide
        d.rectangle([x, 0, x + wide // 2, size], fill=(74, 88, 104))
        d.rectangle([x + wide // 2, 0, x + wide, size], fill=(118, 124, 122))
        for line in (6, wide // 2 - 10):
            d.rectangle([x + line, 0, x + line + 3, size], fill=(140, 126, 88))
        for j in range(4):
            cx, cy = x + wide * .75, (j + .5 * (i % 2) + .25) * size / 4
            for shift in (-size, 0, size):
                y = cy + shift
                d.line([cx, y - 26, cx + 3, y + 44], fill=(72, 88, 66), width=4)
                for side, lift in ((-1, 14), (1, 24)):
                    petal(d, cx + 1, y + lift, -np.pi / 2 + side * .95, 30, 12, (76, 94, 70))
                for k in range(6):
                    petal(d, cx, y - 26, k * np.pi / 3, 19, 13, (140, 74, 72))
                d.ellipse([cx - 5, y - 31, cx + 5, y - 21], fill=(176, 146, 88))
    save("wallpaper_stripes", aged(np.asarray(im.filter(ImageFilter.GaussianBlur(1.1))) / 255, size))


def carpet_blue(w=1536, h=1024):
    navy, blue, cream, rust = (20, 28, 48), (44, 66, 92), (170, 156, 124), (120, 62, 40)
    im = Image.new("RGB", (w, h), blue)
    d = ImageDraw.Draw(im)
    for inset, fill in [(0, cream), (12, navy), (96, cream), (104, rust), (118, cream), (124, blue)]:
        d.rectangle([inset, inset, w - 1 - inset, h - 1 - inset], fill=fill)
    for i in range(24):
        for y in (54, h - 54):
            x = 54 + i * (w - 108) / 23
            d.polygon([(x - 24, y), (x, y - 24), (x + 24, y), (x, y + 24)], fill=(cream, rust)[i % 2])
    for i in range(1, 15):
        for x in (54, w - 54):
            y = 54 + i * (h - 108) / 15
            d.polygon([(x - 24, y), (x, y - 24), (x + 24, y), (x, y + 24)], fill=(cream, rust)[i % 2])
    for cx in (w * .27, w * .5, w * .73):
        for r, fill in [(230, navy), (212, cream), (200, rust), (150, navy), (138, blue), (70, cream), (58, navy)]:
            r = r * (1 if cx == w * .5 else .72)
            d.polygon([(cx - r * .8, h / 2), (cx, h / 2 - r * 1.35), (cx + r * .8, h / 2), (cx, h / 2 + r * 1.35)], fill=fill)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.1))) / 255
    wear = np.asarray(Image.fromarray((noise(1024, 1.6, 1, 30) * 255).astype(np.uint8)).resize((w, h))) / 255
    weave = .86 + .14 * (np.indices((h, w)).sum(0) % 4 < 2)
    a = a * (.72 + .28 * wear[..., None]) + a.mean(2, keepdims=True) * (.24 * (1 - wear[..., None]))
    save("carpet_blue", a * weave[..., None])


def silhouette(w=640, h=800):
    """A woman's head cut from black paper, looking to the left."""
    outline = [(46, 80), (43, 73), (37, 71), (35.5, 67.5), (37, 65), (35, 63.2), (36.5, 60), (31, 57.5), (35, 50), (36, 45), (37, 37), (43, 28), (54, 23), (64, 26),
               (69, 25), (78, 27), (82, 34), (79, 41), (71, 43), (66, 50), (62, 60), (62, 72), (68, 80), (78, 86), (84, 95), (70, 101), (52, 103), (34, 100), (29, 95), (37, 88)]
    p = np.array(outline, float)
    curve = []
    for i in range(len(p)):  # a soft line through the points
        a, b, c, d_ = (p[(i + k) % len(p)] for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, 12, endpoint=False):
            curve.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d_) * t ** 2 + (3 * b - a - 3 * c + d_) * t ** 3)))
    big = Image.new("L", (w * 2, h * 2))
    scale = w * 2 / 100 * .86
    ImageDraw.Draw(big).polygon([((x - 56) * scale + w, (y - 62) * scale + h) for x, y in curve], fill=255)
    head = np.asarray(big.resize((w, h), Image.LANCZOS)) / 255
    stains = np.asarray(Image.fromarray((noise(1024, 1.7, 1, 40) * 255).astype(np.uint8)).resize((w, h))) / 255
    y, x = np.mgrid[0:h, 0:w]
    oval = np.clip((1 - np.hypot((x - w / 2) / (w * .44), (y - h / 2) / (h * .45))) * 60, 0, 1)
    paper = mix(oval, (.10, .075, .05), (.66, .58, .43)) * (.72 + .36 * stains)[..., None]
    save("silhouette", paper * (1 - (head * oval)[..., None] * .97))



def limewash(size=2048, height=3.3):
    """Kitchen: old limewash over a band of green oil paint, the plaster showing through; one picture is the whole wall."""
    y = np.linspace(height, 0, size)[:, None]  # metres above the floor
    stains, streaks, grain, flakes = noise(size, 1.7, 1, 40), noise(size, 1.1, 2, 200, (.12, 1)), noise(size, .3, 60), noise(size, 1.25, 3, 260)
    lime = mix(stains, (.40, .36, .27), (.56, .52, .41))
    green = mix(stains, (.115, .20, .165), (.17, .275, .225))
    band = np.clip((1.22 + .004 * (streaks - .5) - y) / .004, 0, 1)
    line = np.clip(1 - np.abs(y - 1.235) / .014, 0, 1) ** .3 * np.ones((1, size))
    a = mix(line, mix(band, lime, green), (.075, .055, .04))
    bare = np.clip((flakes + .16 * np.exp(-y / .35) + .10 * np.exp(-((y - 1.2) / .3) ** 2) - .87) * 26, 0, 1)  # flaked off near the floor and the line
    a = mix(bare, a, (.36, .285, .20))
    a *= (.78 + .20 * stains + .16 * (streaks - .5) + .09 * (grain - .5))[..., None]
    smoke = np.clip((y - 2.1) / 1.2, 0, 1) ** 1.5 * (.35 + .4 * streaks) + .35 * np.exp(-y / .10)
    save("limewash", a * (1 - np.clip(smoke, 0, .8))[..., None])


def soot(size=512):
    """The plaster of the hearth: black at the lower edge, where the smoke comes out."""
    up = np.linspace(1, 0, size)[:, None]
    stains, streaks = noise(size, 1.6, 1, 60), noise(size, 1.1, 2, 200, (.12, 1))
    a = mix(stains, (.40, .33, .23), (.55, .47, .34))
    black = np.clip(np.exp(-up / .22) * (.55 + .9 * streaks), 0, 1)
    save("soot", mix(black * .92, a * (.86 + .2 * streaks)[..., None], (.02, .017, .015)))


def hearth(w=1024, h=512):
    """The front of the chulha, 1.7 by 0.8 metres: hand-smoothed clay, burnt round and above its two fire holes."""
    y, x = np.mgrid[h - 1:-1:-1, 0:w] * (.8 / h)
    x = x * (1.7 / w) / (.8 / h)
    part = lambda n: np.asarray(Image.fromarray((n * 255).astype(np.uint8)).crop((0, 0, w, h))) / 255
    stains, strokes, grain = part(noise(1024, 1.6, 1, 60)), part(noise(1024, 1.1, 3, 200, (1, .25))), part(noise(1024, .4, 60))
    a = mix(stains, (.33, .235, .15), (.47, .36, .245)) * (.80 + .22 * strokes + .14 * (grain - .5))[..., None]
    black = np.zeros((h, w))
    for middle in (.43, 1.27):
        out = np.maximum(np.hypot((x - middle) * 1.05, np.maximum(y - .30, 0)) - .19, 0)
        rising = np.exp(-(((x - middle) / .20) ** 2)) * np.clip((y - .30) / .1, 0, 1)
        black = np.maximum(black, np.exp(-out / (.045 + .16 * rising)) * (.45 + .75 * strokes))
    black = np.maximum(black, .5 * np.exp(-y / .06))
    save("hearth", mix(np.clip(black, 0, .95), a, (.02, .017, .015)))


def embers(size=256):
    """What a fire throws on the walls of its hole: bright at the bottom."""
    up = np.linspace(1, 0, size)[:, None]
    k = np.clip(np.exp(-up / .30) * (.75 + .5 * noise(size, 1.4, 1, 40)), 0, 1)
    save("embers", np.stack([k, k ** 2 * .42, k ** 4 * .10], -1))



def wallpaper_trellis(size=1024, across=4):
    """Study: a gold trellis on dark red, a small flower in every field."""
    im = Image.new("RGB", (size, size), (64, 27, 24))
    d = ImageDraw.Draw(im)
    step = size // across
    for j in range(-1, across + 1):
        for i in range(-1, across + 1):
            for cx, cy in ((i * step, j * step), ((i + .5) * step, (j + .5) * step)):
                field = [(cx, cy - step / 2), (cx + step / 2, cy), (cx, cy + step / 2), (cx - step / 2, cy)]
                d.line(field + field[:1], fill=(98, 58, 36), width=4)
                d.line([(x + (cx - x) * .09, y + (cy - y) * .09) for x, y in field + field[:1]], fill=(82, 42, 30), width=2)
                for k in range(8):
                    petal(d, cx, cy, k * np.pi / 4, 32 if k % 2 else 46, 14, (96, 58, 36) if k % 2 else (114, 76, 46))
                d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=(64, 27, 24))
                for x, y in field:
                    d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=(114, 76, 46))
    save("wallpaper_trellis", aged(np.asarray(im.filter(ImageFilter.GaussianBlur(1.1))) / 255, size, (.13, .07, .04)))


def carpet_green(w=1536, h=1024):
    dark, green, cream, gold, red = (20, 30, 24), (38, 62, 46), (168, 154, 112), (142, 104, 48), (104, 34, 28)
    im = Image.new("RGB", (w, h), green)
    d = ImageDraw.Draw(im)
    for inset, fill in [(0, dark), (22, gold), (28, dark), (120, gold), (127, cream), (134, green)]:
        d.rectangle([inset, inset, w - 1 - inset, h - 1 - inset], fill=fill)

    def leafy(x, y, turn, size):
        for side, long in ((0, 1), (.7, .8), (-.7, .8)):
            petal(d, x, y, turn + side, size * long, size * .32, gold)
        d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=red)

    for i in range(19):
        x = 74 + i * (w - 148) / 18
        for y, turn in ((92, -np.pi / 2), (h - 92, np.pi / 2)):
            leafy(x, y, turn, 44)
    for i in range(1, 12):
        y = 74 + i * (h - 148) / 12
        for x, turn in ((92, np.pi), (w - 92, 0)):
            leafy(x, y, turn, 44)
    for i in range(9):
        for j in range(5):
            x, y = 240 + i * (w - 480) / 8, 220 + j * (h - 440) / 4
            for k in range(4):
                petal(d, x, y, k * np.pi / 2 + (np.pi / 4 if (i + j) % 2 else 0), 34, 14, (red, cream)[(i + j) % 2])
    for r, fill in [(1, dark), (.95, gold), (.92, red), (.70, gold), (.67, dark), (.36, cream), (.33, green)]:
        a = np.linspace(0, 2 * np.pi, 241)
        k = 1 + .10 * np.abs(np.cos(a * 6))
        d.polygon([(w / 2 + 330 * r * p, h / 2 + 235 * r * q) for p, q in zip(np.cos(a) * k, np.sin(a) * k)], fill=fill)
    for i in range(12):
        a = i * np.pi / 6
        leafy(w / 2 + 262 * np.cos(a), h / 2 + 186 * np.sin(a), a, 42)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.1))) / 255
    wear = np.asarray(Image.fromarray((noise(1024, 1.6, 1, 30) * 255).astype(np.uint8)).resize((w, h))) / 255
    weave = .86 + .14 * (np.indices((h, w)).sum(0) % 4 < 2)
    a = a * (.72 + .28 * wear[..., None]) + a.mean(2, keepdims=True) * (.24 * (1 - wear[..., None]))
    save("carpet_green", a * weave[..., None])


def spines(w=1024, h=512, books=16):
    """The backs of sixteen old books side by side."""
    leather = [(84, 30, 24), (52, 32, 20), (30, 44, 34), (34, 38, 56), (104, 70, 38), (66, 22, 30), (40, 36, 30), (120, 94, 62)]
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    wide = w // books
    for i in range(books):
        x = i * wide
        colour = leather[(i * 5) % len(leather)]
        d.rectangle([x, 0, x + wide, h], fill=colour)
        for y in ([40, 48, 130, 220, 380, 464, 472], [60, 150, 158, 350, 358, 450], [30, 250, 262, 480])[i % 3]:
            d.rectangle([x, y, x + wide, y + 4], fill=(150, 112, 54))
        if i % 4 != 3:  # the title: too worn to read
            label = [x + 7, 150 + 18 * (i % 3), x + wide - 7, 208 + 18 * (i % 3)]
            d.rectangle(label, fill=((40, 14, 12), (22, 26, 24), (150, 120, 76))[i % 3])
            for row in range(3):
                y = label[1] + 12 + row * 14
                d.line([x + 14 + 3 * ((i + row) % 3), y, x + wide - 14 - 4 * ((i * row) % 3), y], fill=(160, 124, 64) if i % 3 != 2 else (60, 40, 26), width=4)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(.8))) / 255
    across = ((np.arange(w) % wide) + .5) / wide * 2 - 1
    wear = np.asarray(Image.fromarray((noise(1024, 1.0, 2, 300) * 255).astype(np.uint8)).crop((0, 0, w, h))) / 255
    save("spines", a * ((1 - .62 * across ** 4)[None, :] * (.70 + .5 * wear))[..., None])


def globe(w=1024, h=512):
    """An old globe: the coasts are nobody's."""
    n = noise(1024, 1.75, 2, 200)[256:768]
    y, x = np.mgrid[0:h, 0:w]
    seam = np.clip(np.minimum(x, w - 1 - x) / 40, 0, 1)
    land = np.clip((n - .60) * 40, 0, 1)
    coast = np.exp(-((n - .60) / .012) ** 2)
    a = mix(land, (.13, .22, .21), (.50, .39, .20)) * (.82 + .3 * n)[..., None]
    lines = np.maximum((x % (w // 12) < 2), (y % (h // 6) < 2)) * .45
    a = mix(np.clip(np.maximum(coast * .85, lines), 0, 1) * seam, a, (.13, .08, .04))
    save("globe", a)


def family_photo(name, has_guest, w=900, h=640, cut=(300, 130, 1560, 1230)):
    """A family before their house, long ago. The guest stands behind them in a black veil."""
    big = Image.new("L", (w * 2, h * 2), 150)
    d = ImageDraw.Draw(big)
    d.rectangle([0, 0, w * 2, 250], fill=126)
    for x in range(80, w * 2, 330):  # the verandah
        d.rectangle([x, 120, x + 62, 940], fill=186)
        d.rectangle([x - 16, 104, x + 78, 150], fill=196)
        d.rectangle([x + 62, 150, x + 330, 930], fill=78)
    d.rectangle([0, 60, w * 2, 122], fill=200)
    d.rectangle([0, 930, w * 2, h * 2], fill=166)

    def person(x, y, size, coat, hair, is_seated=False, is_lady=False, has_turban=False):
        s = lambda v: v * size
        body = [(-.62, .55), (-.40, .34), (.40, .34), (.62, .55), (.74, 2.0), (.80, 3.2), (-.80, 3.2), (-.74, 2.0)] if not is_seated else \
               [(-.62, .55), (-.40, .34), (.40, .34), (.62, .55), (.78, 1.7), (1.0, 2.1), (.95, 3.4), (-.95, 3.4), (-1.0, 2.1), (-.78, 1.7)]
        d.polygon([(x + s(a), y + s(b)) for a, b in body], fill=coat)
        d.rectangle([x - s(.14), y + s(.10), x + s(.14), y + s(.45)], fill=170)
        if not is_lady:
            d.polygon([(x - s(.17), y + s(.36)), (x + s(.17), y + s(.36)), (x, y + s(1.1))], fill=214)
        if is_lady:  # the end of her sari over her hair
            d.ellipse([x - s(.42), y - s(.62), x + s(.42), y + s(.50)], fill=min(255, coat + 14))
        d.ellipse([x - s(.31), y - s(.48), x + s(.31), y + s(.30)], fill=188)
        d.chord([x - s(.33), y - s(.54), x + s(.33), y + s(.16)], 188, 352, fill=hair)
        if has_turban:
            d.ellipse([x - s(.46), y - s(.72), x + s(.46), y - s(.12)], fill=216)
            d.line([x - s(.40), y - s(.30), x + s(.30), y - s(.62)], fill=170, width=int(s(.05)))
        for side in (-1, 1):
            d.ellipse([x + side * s(.13) - s(.055), y - s(.12), x + side * s(.13) + s(.055), y - s(.04)], fill=52)
            d.ellipse([x + side * s(.62) - s(.12), y + s(1.95), x + side * s(.62) + s(.12), y + s(2.25)], fill=182)
        d.line([x - s(.09), y + s(.15), x + s(.09), y + s(.15)], fill=92, width=int(s(.045)))

    if has_guest:
        x, y = 1015, 330
        d.ellipse([x - 66, y - 92, x + 66, y + 90], fill=16)
        d.polygon([(x - 62, y - 10), (x + 62, y - 10), (x + 128, y + 170), (x + 150, y + 640), (x - 150, y + 640), (x - 128, y + 170)], fill=14)
        d.ellipse([x - 36, y - 56, x + 36, y + 42], fill=66)
        for side in (-1, 1):
            d.ellipse([x + side * 16 - 9, y - 20, x + side * 16 + 9, y - 4], fill=10)
    person(560, 420, 118, 58, 34, has_turban=True)
    person(1310, 410, 122, 44, 30)
    person(745, 610, 124, 74, 40, is_seated=True)
    person(1130, 625, 118, 208, 30, is_seated=True, is_lady=True)
    person(940, 850, 84, 120, 34)
    h = round(w * (cut[3] - cut[1]) / (cut[2] - cut[0]))
    a = np.asarray(big.filter(ImageFilter.GaussianBlur(3)).crop(cut).resize((w, h), Image.LANCZOS)) / 255
    y, x = np.mgrid[0:h, 0:w]
    fade = np.clip(1.25 - np.hypot((x / w - .5) * 1.5, (y / h - .5) * 1.5) ** 2 * 1.1, .25, 1)
    stains = PHOTO_STAINS[:h, :w]
    grey = np.clip(a * fade * (.80 + .30 * stains), 0, 1)
    border = np.minimum.reduce([x, y, w - 1 - x, h - 1 - y]) < 34
    save(name, np.where(border[..., None], np.array([.60, .52, .38]) * (.75 + .3 * stains)[..., None], mix(grey, (.05, .035, .02), (.74, .62, .44))))


def old_mirror(name, has_guest, w=512, h=1024):
    """A tall mirror gone blind: the room in it is only a haze. The guest stands in it, and nowhere else."""
    y, x = np.mgrid[0:h, 0:w]
    x, y = x / w * 2 - 1, y / h
    haze = mix(np.clip(1.15 * y + .1 * x, 0, 1), (.20, .20, .19), (.085, .066, .046))
    haze += np.exp(-(((x - .28) / .55) ** 2 + ((y - .13) / .13) ** 2))[..., None] * np.array([.34, .22, .10])
    if has_guest:
        big = Image.new("L", (w, h))
        d = ImageDraw.Draw(big)
        cx, top = w * .47, h * .22
        d.ellipse([cx - 78, top, cx + 78, top + 230], fill=255)
        d.polygon([(cx - 76, top + 100), (cx + 76, top + 100), (cx + 165, top + 340), (cx + 200, h), (cx - 200, h), (cx - 165, top + 340)], fill=255)
        veil = np.asarray(big.filter(ImageFilter.GaussianBlur(9))) / 255
        haze = mix(np.clip(veil * .97, 0, 1), np.zeros(3), np.zeros(3)) + haze * (1 - veil * .95)[..., None]
        face = Image.new("L", (w, h))
        d = ImageDraw.Draw(face)
        d.ellipse([cx - 46, top + 52, cx + 46, top + 186], fill=200)
        for side in (-1, 1):
            d.ellipse([cx + side * 20 - 14, top + 96, cx + side * 20 + 14, top + 122], fill=0)
        d.ellipse([cx - 13, top + 148, cx + 13, top + 168], fill=20)
        haze += (np.asarray(face.filter(ImageFilter.GaussianBlur(4))) / 255)[..., None] * np.array([.42, .38, .30])
    r = np.hypot(x, (y - .5) * 2)
    blind = np.clip((MIRROR_SPOTS[:h, :w] - 1.02 + .42 * r ** 3) * 9, 0, 1)
    save(name, mix(blind, haze * (.85 + .3 * MIRROR_SPOTS[:h, :w])[..., None], (.055, .038, .024)))


def dust_sheet(size=1024):
    """An old bed sheet over things nobody uses."""
    stains, grain = noise(size, 1.7, 1, 30), noise(size, .4, 60)
    a = mix(stains, (.50, .46, .37), (.66, .63, .55)) * (.92 + .12 * grain)[..., None]
    edge = np.exp(-((stains - .33) / .02) ** 2)[..., None] * .22
    save("dust_sheet", a * (1 - edge) + np.array([.30, .22, .12]) * edge)


wallpaper()
wood()
carpet()
outside()
wallpaper_stripes()
carpet_blue()
silhouette()
limewash()
soot()
embers()
hearth()
wallpaper_trellis()
carpet_green()
spines()
globe()
PHOTO_STAINS = noise(1024, 1.6, 1, 80)  # the same on both photos
family_photo("family_photo_paper", False)
family_photo("family_photo_with_her", True)
MIRROR_SPOTS = noise(1024, 1.15, 2, 200)  # the same on both glasses
old_mirror("old_mirror", False)
old_mirror("old_mirror_with_her", True)
dust_sheet()
