# The witch's head: the mistress's sister, so the same way to build it, but alive, with a hooked nose and a crooked smile.
# Shape key "laugh": the mouth wide open. The tools are those of the mistress's head in She Moves in the Dark; witch_skin.py paints the skin.
import math, os, random, sys
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "she-moves-in-the-dark", "art"))
import mistress_head as sister
import witch_skin

sister.old_skin = witch_skin
sister.MACRO = sister.MACRO | {'weight': .3, 'race': {'asian': .35, 'caucasian': .65, 'african': 0.}}
sister.REST = {  # "*" stands for both sides
    "head-age-incr": 1, "head-fat-decr": .5, "*-cheek-volume-decr": .8, "*-cheek-inner-decr": .5, "*-cheek-bones-incr": 1, "forehead-temple-decr": .6,
    "*-eye-bag-incr": 1, "*-eye-push1-in": .3, "l-eye-height2-decr": .5, "r-eye-height2-incr": .25, "eyebrows-angle-down": .8, "eyebrows-trans-down": .4,
    "chin-prominent-incr": 1, "chin-prognathism-incr": .5, "chin-height-incr": .3, "chin-width-decr": .5,
    "nose-hump-incr": 1, "nose-point-down": .8, "nose-scale-depth-incr": .35, "nose-scale-vert-incr": .5, "nose-volume-incr": .5, "nose-point-width-incr": .5, "nose-curve-convex": .6,
    "mouth-upperlip-volume-decr": .9, "mouth-lowerlip-volume-decr": .7, "mouth-laugh-lines-in": .9, "mouth-scale-horiz-incr": .4,
    "mouthSmileLeft": .95, "mouthSmileRight": .30, "mouthDimpleLeft": .5, "mouthUpperUpLeft": .55, "cheekSquintLeft": .6, "browOuterUpRight": .5, "browDownLeft": .5,
    "jawOpen": .13}
sister.SCREAM = {"jawOpen": .95, "mouthSmileLeft": .35, "mouthSmileRight": .85, "mouthUpperUp*": .5, "mouthLowerDown*": .5, "noseSneer*": .5, "eyeWide*": .6, "cheekSquint*": .4}
LOOK = (.0, -.03)  # where the irises stand: a little down, at who is before her


def add_eyes(parts, middles, radius):
    """The left one is blind."""
    for middle, name, is_blind in zip(middles, ("eye_blind", "eye"), (True, False)):
        ball = sister.material(name, .08, image=sister.picture(name, witch_skin.paint_eye(256, is_blind), True))
        rows, around = 16, 24
        points = [(math.sin(a) * math.cos(b), -math.cos(a), math.sin(a) * math.sin(b)) for a in np.linspace(.001, math.pi * .62, rows) for b in np.linspace(0, 2 * math.pi, around, endpoint=False)]
        faces = [(j * around + k, (j + 1) * around + k, (j + 1) * around + (k + 1) % around, j * around + (k + 1) % around) for j in range(rows - 1) for k in range(around)]
        flat = [(.5 + (x - LOOK[0]) * .5, .5 + (z - LOOK[1]) * .5) for x, _, z in points]
        places = middle + radius * np.array(points)
        parts.add(places, places, faces, [[flat[v] for v in f] for f in faces], None, [ball])


def lighter(hair):
    """Every second place along each ribbon will do, and neighbours share them: a quarter of the file."""
    steps = 26  # places along a ribbon of add_hair, two points each
    points = hair.rest[0].reshape(-1, steps, 2, 3)
    shades = np.array(hair.uvs).reshape(len(points), steps - 1, 4, 2)[:, 0, 0, 0]
    rows = [*range(0, steps - 1, 2), steps - 1]
    kept = points[:, rows].reshape(-1, 3)
    corner = lambda ribbon, row, side: (ribbon * len(rows) + row) * 2 + side
    faces, uvs = [], []
    for ribbon, shade in enumerate(shades):
        for row in range(1, len(rows)):
            faces.append((corner(ribbon, row - 1, 0), corner(ribbon, row - 1, 1), corner(ribbon, row, 1), corner(ribbon, row, 0)))
            uvs.append([(shade, rows[row - 1] / (steps - 1))] * 2 + [(shade, rows[row] / (steps - 1))] * 2)
    parts = sister.Parts()
    parts.add(kept, kept, faces, uvs, None, hair.materials)
    return parts


def make_head():
    """The middle between her eyes is at 0, she looks towards -y. Returns the objects "head", with the shape key, and "hair"."""
    rest, laugh, faces, groups = sister.human()
    eye_groups = [groups['helper-l-eye'], groups['helper-r-eye']]
    middles = [rest[g].mean(0) for g in eye_groups]
    radius = np.ptp(rest[eye_groups[0]][:, 0]) / 2
    eyes_middle = np.mean(middles, axis=0)
    lips = rest[groups['lips']]
    mouth_z, lips_front = lips[:, 2].mean(), lips[:, 1].min()
    places, corners, uvs = sister.finer(rest, faces)
    open_places, _, _ = sister.finer(laugh, faces)
    is_face = [min(u for u, _ in uv) > .63 and .14 < uv[0][1] < .83 for uv in uvs]  # as in mistress_head.py
    is_skin = [face or min(v for _, v in uv) > .5 for face, uv in zip(is_face, uvs)]
    neck = iter(sister.round_neck(places, [c for c, face, skin in zip(corners, is_face, is_skin) if skin and not face]))
    new_uvs = [sister.wide_face(np.array(uv)) if face else next(neck) if skin else np.zeros((len(uv), 2)) for uv, face, skin in zip(uvs, is_face, is_skin)]
    only_skin = lambda values: [value for value, skin in zip(values, is_skin) if skin]
    colour, tilt = sister.paint(places, only_skin(corners), only_skin(uvs), only_skin(new_uvs), eyes_middle, (mouth_z - eyes_middle[2]) * 100)
    parts = sister.Parts()
    parts.add(places, open_places, corners, [[tuple(p) for p in uv] for uv in new_uvs], [0 if skin else 1 for skin in is_skin],
              [sister.material("face", .5, image=sister.picture("face", colour, True), tilt=sister.picture("face_tilt", tilt, False)), sister.material("mouth", 1, (.03, .006, .005), shine=0)])
    chin = [v for v, p in enumerate(places) if abs(p[0]) < .025 and p[2] < mouth_z - .022 and p[1] < lips_front + .02]
    sister.add_teeth(parts, lips_front, mouth_z, sister.jaw_turn(places, open_places, chin))
    add_eyes(parts, middles, radius)
    hair = sister.Parts()
    sister.add_hair(hair, places, corners, eyes_middle)
    head = parts.build("head", -eyes_middle)
    head.data.shape_keys.key_blocks["scream"].name = "laugh"
    return head, lighter(hair).build("hair", -eyes_middle)
