# Paints the skin of an old dead woman: for every point of a face its colour and how deep it lies, as two pictures.
# Plain numpy, nothing of Blender: mistress_head.py gives the places and puts the pictures on her.
# All places are in centimetres from the middle between her eyes: x to the side, y to the back, z up.
import math
import numpy as np

PALE = np.array((.50, .51, .47))  # colours are linear
VEIN = np.array((.16, .15, .24))
SPOT = np.array((.20, .12, .07))
BRUISE = np.array((.045, .022, .026))
LIP = np.array((.085, .045, .05))


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def noise(p, scale, seed=0):
    """Soft noise, -1 to 1, with `scale` bumps to a centimetre."""
    q = p * scale + seed * 17.31
    cell = np.floor(q).astype(np.int64)
    f = q - cell
    f = f * f * (3 - 2 * f)
    total = np.zeros(len(p))
    for corner in range(8):
        step = np.array([corner >> 2 & 1, corner >> 1 & 1, corner & 1])
        c = cell + step
        h = (c[:, 0] * 374761393 + c[:, 1] * 668265263 + c[:, 2] * 1274126177 + seed * 974711) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        value = ((h ^ (h >> 16)) & 0xFFFF) / 32767.5 - 1
        total += value * np.prod(np.where(step, f, 1 - f), axis=1)
    return total


def clouds(p, scale, seed=0, layers=4):
    return sum(noise(p, scale * 2 ** i, seed + i) / 2 ** i for i in range(layers)) / 1.6


def groove(phase, sharp=5):
    """Lines at whole numbers: -1 in the line, 0 between them."""
    return -(1 - np.abs(np.sin(math.pi * phase))) ** sharp


def wrinkles(p, mouth_z):
    """How deep the skin lies, in centimetres."""
    x, z, side = p[:, 0], p[:, 2], np.abs(p[:, 0])
    wave = clouds(p, .45, 1, 2)
    wave2 = clouds(p, .9, 5, 2)
    broken = .35 + .65 * smooth(-.35, .35, noise(p, 1.1, 9))  # no line goes on for ever
    depth = np.zeros(len(p))

    def add(lines, where, deep):
        nonlocal depth
        depth += lines * where * broken * deep

    add(groove(z * 1.05 + .9 * wave + .04 * side ** 2), smooth(1.6, 2.6, z) * (1 - smooth(6, 8, z)) * (1 - smooth(4, 6, side)), .10)
    add(groove(x * 1.15 + .5 + .5 * wave), (1 - smooth(.6, 1.3, side)) * smooth(.2, 1, z) * (1 - smooth(2.4, 3.6, z)), .09)
    out, up = side - 4.2, z + .2
    far = np.hypot(out, up)
    add(groove(np.arctan2(up, np.maximum(out, .01)) * 3.4 + .8 * wave2), smooth(.1, .5, far) * (1 - smooth(1.6, 3.4, far)) * (out > 0), .09)
    round_eye = np.hypot((side - 2.84) / 1.35, z)
    add(groove(round_eye * 1.9 + .6 * wave2), (1 - smooth(-.9, -.4, z)) * smooth(1.1, 1.5, round_eye) * (1 - smooth(2.4, 3.4, round_eye)), .07)
    from_lips = np.abs(z - mouth_z)
    add(groove(x * 1.9 + .5 * wave2 + .12 * x * from_lips, 4), smooth(.15, .5, from_lips) * (1 - smooth(1.3, 2.4, from_lips)) * (1 - smooth(2.2, 3.6, side)), .10)
    add(groove(side * 1.05 + .33 * z + .9 * wave), smooth(2.8, 4, side) * (1 - smooth(6, 7.5, side)) * smooth(-10, -8, z) * (1 - smooth(-2.6, -1.4, z)), .085)
    add(groove(np.arctan2(x, 6 - p[:, 1]) * 5 + .7 * wave), 1 - smooth(-12, -10.5, z), .12)
    creases = 1 - np.abs(clouds(p, 2.6, 21, 3))
    depth -= .010 * smooth(.80, 1, creases)
    return depth + .012 * noise(p, 9, 31) + .008 * noise(p, 17, 37)


def colours(p, depth, photo, mouth_z):
    """photo: the free skin's own colour there, 1 being its usual brightness."""
    z, side = p[:, 2], np.abs(p[:, 0])
    light = photo.mean(1, keepdims=True)
    base = PALE * (.55 + .45 * light) * (photo / light) ** .12
    base *= (1 + .16 * clouds(p, .5, 41))[:, None]

    def mix(colour, share):
        nonlocal base
        base = base + (colour - base) * np.clip(share, 0, 1)[:, None]

    bent = p + 1.1 * np.stack([noise(p, .5, s) for s in (51, 52, 53)], 1)
    vein = 1 - np.abs(noise(bent, .55, 61))
    thin = 1 - np.abs(noise(bent, 1.3, 62))
    mix(VEIN, .62 * smooth(.93, 1, vein) * smooth(-.3, .4, noise(p, .3, 63)) + .38 * smooth(.94, 1, thin))
    mix(SPOT, .55 * smooth(.42, .62, clouds(p, 1.1, 71, 2)))
    mix(SPOT * .7, .5 * smooth(.62, .75, noise(p, 2.6, 73)))
    hollow = np.hypot((side - 2.84) / 1.35, (z + .1) / 1.05) + .35 * clouds(p, .9, 81, 3)
    mix(BRUISE, .96 * (1 - smooth(1.0, 2.7, hollow)))
    cheek = np.hypot((side - 5.0) / 1.7, (z - mouth_z - 1.6) / 2.9) + .25 * clouds(p, .7, 83, 2)
    mix(BRUISE * 1.6, .5 * (1 - smooth(.3, 1.3, cheek)))
    lips = np.hypot(side / 2.9, (z - mouth_z) / .85) + .22 * clouds(p, 1.6, 85, 3)
    mix(LIP, .9 * (1 - smooth(.55, 1.15, lips)))
    run = groove(side * 1.6 + .5 * noise(p, .8, 87), 3) * -1  # dried black, run down from the mouth
    mix(BRUISE * .5, .85 * run * smooth(mouth_z - 4.2, mouth_z - .6, z) * (z < mouth_z) * (1 - smooth(1.6, 2.6, side)) * smooth(-.2, .3, noise(p, .7, 89)))
    scalp = smooth(5.2, 7.5, z + .32 * p[:, 1] + .5 * clouds(p, .8, 91, 2))
    mix(PALE * .3, .7 * scalp)
    return base * (1 + 6.5 * np.minimum(depth, 0))[:, None].clip(.25, 1)


def paint_eye(size):
    """Clouded: a pale iris that has nearly gone. The picture is the ball seen from the front."""
    y, x = np.mgrid[0:size, 0:size] / (size - 1) * 2 - 1
    r, a = np.hypot(x, y), np.arctan2(y, x)
    p = np.stack([x.ravel() * 3, y.ravel() * 3, np.zeros(size * size)], 1)
    veins = smooth(.90, 1, 1 - np.abs(clouds(p + .4 * noise(p, 2, 3)[:, None], 1.1, 5, 3))).reshape(size, size)
    out = np.array((.50, .46, .36)) * np.ones((size, size, 1))
    out += (np.array((.20, .035, .02)) - out) * (veins * smooth(.42, .8, r) * .85)[..., None]
    out += (np.array((.10, .05, .04)) - out) * smooth(.72, 1, r)[..., None]
    fibres = .85 + .15 * np.sin(a * 46 + 3 * np.sin(a * 7))
    iris = 1 - smooth(.40, .47, r)
    out += (np.array((.40, .45, .46)) * fibres[..., None] - out) * iris[..., None]
    out *= (1 - .55 * smooth(.33, .42, r) * (1 - smooth(.42, .50, r)))[..., None]
    out += (np.array((.05, .055, .06)) - out) * ((1 - smooth(.09, .15, r)) * .9)[..., None]
    return out


def paint_hair(size):
    """From left to right the shades of the locks, from the bottom up their length: dirty at the roots."""
    y, x = np.mgrid[0:size, 0:size] / (size - 1)
    shade = .55 + .45 * np.abs(np.sin(x * 37) * np.sin(x * 11 + 1))
    return np.array((.50, .49, .45)) * (shade * (.35 + .65 * smooth(0, .35, y)))[..., None]


def paint_tooth(size):
    """Round the tooth from left to right, from the gum up to its edge: black at the gum, brown streaks, a rotten patch."""
    y, x = np.mgrid[0:size, 0:size] / (size - 1)
    round_it = np.stack([np.cos(x * 2 * math.pi).ravel(), np.sin(x * 2 * math.pi).ravel(), y.ravel()], 1)
    streaks = clouds(round_it * (3, 3, .7), 1, 3, 3).reshape(size, size)
    rot = clouds(round_it * (1.2, 1.2, 2.6), 1, 8, 3).reshape(size, size)
    out = np.array((.27, .20, .10)) * (1 + .35 * streaks)[..., None]
    for share in (.95 * (1 - smooth(.02, .42, y + .16 * streaks)), .85 * smooth(.18, .5, rot), .5 * smooth(.9, 1, y)):
        out += (np.array((.022, .012, .007)) - out) * share[..., None]
    return out


def places_on_picture(size, uv, triangles):
    """Which triangle covers each point of the picture, and where in it. uv: of the corners, [n, 3, 2]."""
    owner = np.full((size, size), -1)
    weight = np.zeros((size, size, 3))
    for t, corners in enumerate(uv * size - .5):
        lo = np.maximum(np.floor(corners.min(0)).astype(int) - 1, 0)
        hi = np.minimum(np.ceil(corners.max(0)).astype(int) + 2, size)
        (ax, ay), (bx, by), (cx, cy) = corners
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(area) < 1e-9 or (hi <= lo).any():
            continue
        y, x = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]]
        b = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area
        c = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area
        w = np.stack([1 - b - c, b, c], -1)
        inside = w.min(-1) > -.02
        owner[lo[1]:hi[1], lo[0]:hi[0]][inside] = t
        weight[lo[1]:hi[1], lo[0]:hi[0]][inside] = w[inside]
    return owner, weight


def spread(picture, known, steps=12):
    """Lets the colours run over the edges, so that no seam shows from far away."""
    picture, known = picture.copy(), known.copy()
    for _ in range(steps):
        total, count = np.zeros_like(picture), np.zeros(known.shape)
        for axis, way in ((0, 1), (0, -1), (1, 1), (1, -1)):
            near = np.roll(known, way, axis)
            total += np.roll(picture, way, axis) * near[..., None]
            count += near
        new = ~known & (count > 0)
        picture[new] = total[new] / count[new][:, None]
        known |= new
    picture[~known] = picture[known].mean(0)
    return picture


def normals(depth, place, known):
    """The picture of how the skin is tilted, from its depth; place: in centimetres."""
    def slope(axis):
        rise = np.roll(depth, -1, axis) - np.roll(depth, 1, axis)
        way = np.linalg.norm(np.roll(place, -1, axis) - np.roll(place, 1, axis), axis=-1)
        fine = known & np.roll(known, -1, axis) & np.roll(known, 1, axis) & (way > 1e-6) & (way < .5)
        return np.where(fine, rise / np.maximum(way, 1e-6), 0).clip(-1.6, 1.6)

    n = np.stack([-slope(1), -slope(0), np.ones_like(depth)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
