# Tileable ground textures and the deodar branch card, drawn from noise. Usage: python make_textures.py
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "textures")
os.makedirs(OUT, exist_ok=True)
SIZE = 1024
BUMPS = 70  # webp quality of the normal maps: the noise in them packs badly, and more of it is not seen
rng = np.random.default_rng(7)


def noise(power, low=1, high=SIZE, stretch=(1, 1)):
    """Tileable noise 0..1: random phases with a 1/f^power spectrum between two frequencies."""
    fy = np.fft.fftfreq(SIZE)[:, None] * SIZE * stretch[0]
    fx = np.fft.rfftfreq(SIZE)[None, :] * SIZE * stretch[1]
    f = np.hypot(fy, fx)
    spectrum = np.where((f >= low) & (f <= high), 1 / np.maximum(f, 1) ** power, 0)
    n = np.fft.irfft2(spectrum * np.exp(2j * np.pi * rng.random(spectrum.shape)), s=(SIZE, SIZE))
    lo, hi = np.percentile(n, [1, 99])
    return np.clip((n - lo) / (hi - lo), 0, 1)


def normal_map(height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(height)])
    return n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5


def save(name, a, quality=82):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name + ".webp"), quality=quality)


def colour(k, dark, light):
    return np.array(dark) * (1 - k[..., None]) + np.array(light) * k[..., None]


# asphalt: gravel grain, worn patches, thin cracks
grain, patches = noise(.3, 90), noise(1.6, 1, 40)
crack = np.abs(noise(1.5, 2, 200) - .5)
cracks = np.clip(1 - crack / .006, 0, 1) * (noise(1.5, 1, 8) > .6)
save("asphalt", colour(np.clip(.25 + .4 * grain + .35 * patches, 0, 1), (.10, .10, .11), (.34, .33, .32)) * (1 - .75 * cracks[..., None]))
save("asphalt_n", normal_map(grain * .5 + patches * .6 - cracks * .9, 2.2), BUMPS)

# rock: ridged layers, tilted strata
ridged = 1 - np.abs(noise(1.7, 2) * 2 - 1)
strata = 1 - np.abs(noise(1.5, 2, 400, (1, 4)) * 2 - 1)
rock = np.clip(.55 * ridged + .45 * strata, 0, 1) ** 1.3
moss = np.clip((noise(1.6, 2, 120) - .58) * 5, 0, 1) * .6
base = colour(rock, (.12, .11, .10), (.50, .47, .43))
save("rock", base * (1 - moss[..., None]) + np.array([.15, .18, .09]) * moss[..., None] * (.6 + .6 * rock[..., None]))
save("rock_n", normal_map(rock + .12 * noise(.5, 80), 9), BUMPS)

# soil: pine needles and dirt
soil = noise(1.1, 4)
card = Image.new("RGB", (SIZE, SIZE))
card.paste(Image.fromarray((colour(soil, (.09, .07, .05), (.30, .24, .16)) * 255).astype(np.uint8)))
draw = ImageDraw.Draw(card)
for _ in range(9000):
    x, y = rng.random(2) * SIZE
    a, l = rng.random() * np.pi, rng.uniform(8, 26)
    tone = rng.uniform(.5, 1.2)
    for ox in (-SIZE, 0, SIZE):
        draw.line([x + ox, y, x + ox + np.cos(a) * l, y + np.sin(a) * l], fill=tuple(int(c * tone) for c in (96, 70, 40)), width=1)
save("soil", np.asarray(card) / 255)

# deodar branch card: a drooping stem with side twigs full of needles, seen from above; stem along x from the left
W, H = 1024, 512
branch = Image.new("RGBA", (W * 2, H * 2), (26, 38, 26, 0))
draw = ImageDraw.Draw(branch)


def needles(x0, y0, x1, y1, length):
    steps = int(np.hypot(x1 - x0, y1 - y0) / 3.2)
    along = np.arctan2(y1 - y0, x1 - x0)
    for i in range(steps):
        t = i / max(steps, 1)
        for side in (-1, 1):
            a = along + side * rng.uniform(.5, 1.25)
            l = length * rng.uniform(.6, 1.1) * (1 - .45 * t)
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            g = rng.uniform(.65, 1.35)
            draw.line([x, y, x + np.cos(a) * l, y + np.sin(a) * l], fill=(int(44 * g), int(68 * g), int(48 * g), 255), width=3)


mid = H
draw.line([0, mid, W * 2 - 60, mid], fill=(62, 48, 36, 255), width=12)
needles(80, mid, W * 2 - 40, mid, 46)
for x in np.arange(90, W * 2 - 120, 62):
    reach = (H - 60) * np.sin(np.pi * min(1, (x / (W * 2)) ** .7 * .93 + .07)) ** .8 * rng.uniform(.75, 1.0)
    for side in (-1, 1):
        start = x + rng.uniform(-18, 18)
        ex, ey = start + reach * .75, mid + side * reach * .95
        ex = min(ex, W * 2 - 30)
        draw.line([start, mid, ex, ey], fill=(58, 46, 34, 255), width=6)
        needles(start, mid, ex, ey, 44)
        for t in (.35, .6, .8):
            bx, by = start + (ex - start) * t, mid + (ey - mid) * t
            needles(bx, by, min(bx + reach * .3, W * 2 - 10), by + side * reach * .05, 34)
branch = branch.resize((W, H), Image.LANCZOS)
branch.save(os.path.join(OUT, "deodar_branch.webp"), quality=85, exact=True)
# the old tunnel's masonry: rough stones in courses, black damp in patches and lime run out of the joints
COURSES = 8
gap = np.ones((SIZE, SIZE))  # 0 in the joints
tones = np.zeros((SIZE, SIZE))
wobble = ((noise(1.6, 3, 60) - .5) * 14).astype(int)
for row in range(COURSES):
    top, bottom = row * SIZE // COURSES, (row + 1) * SIZE // COURSES
    joints = np.cumsum(rng.uniform(110, 260, 12))
    joints = (np.append(joints[joints < SIZE - 90], SIZE) + rng.integers(0, SIZE)) % SIZE
    x = np.arange(SIZE)
    away = np.min([np.minimum(abs(x - j), SIZE - abs(x - j)) for j in joints], axis=0)
    y = np.arange(top, bottom)
    up = np.minimum(y - top, bottom - 1 - y)
    gap[top:bottom] = np.clip((np.minimum(away[None, :], up[:, None]) - 3) / 11, 0, 1)
    stone_of = np.searchsorted(np.sort(joints), x) % len(joints)
    tones[top:bottom] = rng.random(len(joints))[stone_of]
yy, xx = np.mgrid[0:SIZE, 0:SIZE]
gap = gap[(yy + wobble) % SIZE, (xx + np.roll(wobble, 300, 1)) % SIZE]
rough = noise(1.2, 6)
stone = colour(np.clip(.15 + .35 * tones + .5 * rough, 0, 1), (.13, .125, .12), (.42, .39, .35)) * (.35 + .65 * gap[..., None])
damp = np.clip((noise(1.7, 1, 60) - .45) * 4, 0, 1)[..., None]
lime = (np.clip((noise(1.4, 2, 300, (3, .3)) - .72) * 5, 0, 1) * .5)[..., None]
save("masonry", stone * (1 - .55 * damp) * (1 - lime) + np.array([.5, .49, .44]) * lime)
save("masonry_n", normal_map(gap * 1.1 + rough * .5, 5), BUMPS)

print({f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in sorted(os.listdir(OUT))})
