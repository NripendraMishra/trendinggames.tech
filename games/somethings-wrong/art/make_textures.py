# The faded wallpaper, the panels' wood, the carpet and the view outside the window, drawn from shapes and noise.
# Usage: python make_textures.py <output folder>      (room.py packs them into room.glb)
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


wallpaper()
wood()
carpet()
outside()
