# Paints the witch's skin: old like her dead sister's (old_skin.py of She Moves in the Dark), but alive: weathered, red round nose and eyes, spots and moles.
# Plain numpy, nothing of Blender. All places are in centimetres from the middle between her eyes: x to the side, y to the back, z up.
import numpy as np
from old_skin import *  # what does not differ: noise, teeth, pictures
from old_skin import paint_tooth as sister_tooth, wrinkles as sister_wrinkles

WEATHERED = np.array((.47, .305, .22))  # colours are linear
RED = np.array((.36, .085, .055))
SPOT = np.array((.13, .062, .032))
SHADE = np.array((.10, .045, .04))
LIP = np.array((.20, .075, .062))
IN_THE_GAME = {'face': .5, 'eye': .8, 'eye_blind': .7, 'tooth': .8, 'hair': .62, 'hand': .6}  # of these colours: her own candle burns right before her
MOLES = [((2.1, -4.5), .34), ((-3.9, -5.6), .22), ((-1.5, 3.3), .20), ((4.9, -2.6), .16)]  # x, z and half their width


def colours(p, depth, photo, mouth_z):
    """photo: the free skin's own colour there, 1 being its usual brightness."""
    x, z, side = p[:, 0], p[:, 2], np.abs(p[:, 0])
    light = photo.mean(1, keepdims=True)
    base = WEATHERED * (.35 + .65 * light) * (photo / light) ** .4
    base *= (1 + .20 * clouds(p, .5, 41))[:, None]

    def mix(colour, share):
        nonlocal base
        base = base + (colour - base) * np.clip(share, 0, 1)[:, None]

    in_front = 1 - smooth(-3, 1, p[:, 1])
    nose = np.hypot(side / 1.5, (z + 3.4) / 1.7) + .25 * clouds(p, .9, 43, 2)
    mix(RED, .62 * (1 - smooth(.4, 1.5, nose)) * in_front)
    cheek = np.hypot((side - 4.4) / 2, (z + 3.0) / 1.6) + .35 * clouds(p, .8, 45, 3)
    mix(RED, .42 * (1 - smooth(.3, 1.4, cheek)))
    bent = p + .8 * np.stack([noise(p, .7, s) for s in (51, 52, 53)], 1)
    mix(RED * .7, .5 * smooth(.95, 1, 1 - np.abs(noise(bent, 1.7, 62))) * (1 - smooth(1, 1.8, np.minimum(cheek, nose))))  # burst veins
    mix(SPOT, .45 * smooth(.50, .66, clouds(p, 1.1, 71, 2)))
    mix(SPOT, .5 * smooth(.70, .82, noise(p, 2.6, 73)))
    hollow = np.hypot((side - 2.9) / 1.3, (z + .25) / 1.0) + .3 * clouds(p, .9, 81, 3)
    mix(SHADE, .72 * (1 - smooth(.95, 2.1, hollow)))
    rim = np.hypot((side - 3.0) / 1.55, z / .75)
    mix(RED, .55 * (1 - smooth(.75, 1.15, rim)))
    lips = np.hypot(side / 2.7, (z - mouth_z) / .8) + .2 * clouds(p, 1.6, 85, 3)
    mix(LIP, .8 * (1 - smooth(.6, 1.2, lips)))
    for (mx, mz), half in MOLES:
        mix(SPOT * .6, .92 * (1 - smooth(half * .75, half * 1.1, np.hypot(x - mx, z - mz))) * in_front)
    return base * (1 + 7.5 * np.minimum(depth, 0))[:, None].clip(.16, 1) * IN_THE_GAME['face']


def wrinkles(p, mouth_z):
    """Softer than those of the dead one, whose lines look cut into wood under a near flame; a fine net between them."""
    fine = 1 - np.abs(clouds(p, 4.2, 25, 2))
    return .78 * sister_wrinkles(p, mouth_z) + .02 * clouds(p, 1.4, 33, 2) - .008 * smooth(.82, 1, fine)


def paint_eye(size, is_blind=False):
    """The ball seen from the front: yellowed, red veins, an amber iris; the blind one is clouded over."""
    y, x = np.mgrid[0:size, 0:size] / (size - 1) * 2 - 1
    r, a = np.hypot(x, y), np.arctan2(y, x)
    p = np.stack([x.ravel() * 3, y.ravel() * 3, np.zeros(size * size)], 1)
    veins = smooth(.90, 1, 1 - np.abs(clouds(p + .4 * noise(p, 2, 3)[:, None], 1.1, 5, 3))).reshape(size, size)
    out = np.array((.55, .46, .31)) * np.ones((size, size, 1))
    out += (np.array((.34, .04, .02)) - out) * (veins * smooth(.42, .8, r) * .8)[..., None]
    out += (np.array((.22, .07, .045)) - out) * smooth(.74, 1, r)[..., None]
    fibres = .72 + .28 * np.sin(a * 40 + 3 * np.sin(a * 7)) * smooth(.12, .3, r)
    outer, inner = (np.array((.42, .47, .48)), np.array((.60, .64, .62))) if is_blind else (np.array((.13, .075, .012)), np.array((.62, .33, .035)))
    iris = inner + (outer - inner) * smooth(.14, .42, r)[..., None]
    out += (iris * fibres[..., None] - out) * (1 - smooth(.42, .46, r))[..., None]
    out *= (1 - (.35 if is_blind else .8) * smooth(.36, .44, r) * (1 - smooth(.44, .50, r)))[..., None]
    pupil, black = (.12, .30) if is_blind else (.16, .97)
    out += (np.array((.006, .005, .005)) - out) * ((1 - smooth(pupil - .02, pupil + .02, r)) * black)[..., None]
    return out * IN_THE_GAME['eye_blind' if is_blind else 'eye']


def paint_tooth(size):
    return sister_tooth(size) * IN_THE_GAME['tooth']


def paint_hair(size):
    """From left to right the shades of the locks, from the bottom up their length: white, yellowed, a few still dark."""
    y, x = np.mgrid[0:size, 0:size] / (size - 1)
    shade = .5 + .5 * np.abs(np.sin(x * 37) * np.sin(x * 11 + 1))
    white = np.array((.86, .82, .74)) * (shade * (.45 + .55 * smooth(0, .3, y)))[..., None]
    return white * np.where(x > .9, .25, 1)[..., None] * IN_THE_GAME['hair']


def paint_hand(size):
    """Skin of the backs of her hands, to be repeated: spots, veins, fine lines."""
    y, x = np.mgrid[0:size, 0:size] / size
    p = np.stack([np.cos(x * 2 * math.pi).ravel(), np.sin(x * 2 * math.pi).ravel(), y.ravel() * 5], 1) * 2
    out = WEATHERED * .8 * (1 + .25 * clouds(p, .8, 3))[:, None]
    for colour, share in ((SHADE, .5 * smooth(.88, 1, 1 - np.abs(noise(p, .5, 5)))), (SPOT, .6 * smooth(.45, .6, clouds(p, 1.1, 7, 2)))):
        out += (colour - out) * share[:, None]
    return (IN_THE_GAME['hand'] * out * (1 - .35 * smooth(.8, 1, 1 - np.abs(clouds(p * (1, 1, 3), 1.8, 9, 2))))[:, None]).reshape(size, size, 3)
