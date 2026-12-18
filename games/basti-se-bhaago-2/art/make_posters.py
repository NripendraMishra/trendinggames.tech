# Prints the LAPATA posters, four in a row in one picture: the same poster, changed a little each time.
# Usage: python make_posters.py <folder with 0.png to 3.png from poster_faces.py> [english or spanish]
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps
from print_words import PRINT

PRINTED = PRINT[sys.argv[2] if len(sys.argv) > 2 else "hindi"]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "textures", PRINTED["folder"], "posters.webp")
W, H = 512, 720
FONTS = "C:/Windows/Fonts/"
rng = np.random.default_rng(13)
# where the face is in each photo (its middle), so that it is in the same place on every poster
FACES = [(230, 250), (255, 285), (255, 285), (235, 285)]


def grain(low):
    small = Image.fromarray((rng.random((H // low, W // low)) * 255).astype(np.uint8))
    return np.asarray(small.resize((W, H), Image.BICUBIC)) / 255


def font_for(text, face, size):
    """As large as size, or smaller if the text would not fit on the paper."""
    font = ImageFont.truetype(FONTS + face, size)
    return font if font.getlength(text) <= W - 24 else ImageFont.truetype(FONTS + face, int(size * (W - 24) / font.getlength(text)))


def poster(folder, k):
    paper = Image.new("L", (W, H), 226)
    draw = ImageDraw.Draw(paper)

    def write(text, y, size, bold=True):
        font = font_for(text, "arialbd.ttf" if bold else "arial.ttf", size)
        draw.text((W / 2, y), text, font=font, fill=22, anchor="mt")

    head, name, small = PRINTED["posters"][k]
    draw.rectangle((0, 18, W, 128), fill=22)
    draw.text((W / 2, 74), head, font=font_for(head, "arialbd.ttf", 92), fill=232, anchor="mm")
    x, y = FACES[k]
    photo = ImageOps.grayscale(Image.open(os.path.join(folder, f"{k}.png")).convert("RGB")).crop((x - 165, y - 190, x + 165, y + 190)).resize((365, 420), Image.LANCZOS)
    paper.paste(ImageOps.autocontrast(photo, cutoff=2), ((W - 365) // 2, 148))
    write(name, 588, 50)
    write(small, 652, 24, False)
    a = np.asarray(paper.filter(ImageFilter.GaussianBlur(.7))) / 255
    a = a * (.80 + .2 * grain(3)) * (.72 + .28 * grain(60))  # photocopied, and years in the damp
    drips = np.clip((np.asarray(Image.fromarray((rng.random((3, W // 10)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)) / 255 - .72) * 3, 0, 1) * np.linspace(.2, 1, H)[:, None]
    a = a * (1 - .6 * drips)
    if k >= 2:  # something dark has run from the eyes
        ink = Image.new("L", (W, H), 0)
        pen = ImageDraw.Draw(ink)
        for at in rng.uniform(190, 330, 9):
            pen.line((at, 290 + rng.uniform(0, 30), at + rng.uniform(-6, 6), 420 + rng.uniform(0, 260)), fill=230, width=int(rng.integers(3, 8)))
        a = a * (1 - np.asarray(ink.filter(ImageFilter.GaussianBlur(1.6))) / 255)
    rgb = a[..., None] * np.array([1, .95, .82])
    alpha = np.ones((H, W))  # torn corners
    yy, xx = np.mgrid[0:H, 0:W]
    ragged = (grain(14) - .5) * 26
    for cx, cy, size in ((0, 0, rng.uniform(10, 70)), (W, 0, rng.uniform(10, 70)), (W, H, rng.uniform(20, 110)), (0, H, rng.uniform(10, 60))):
        alpha[abs(xx - cx) + abs(yy - cy) + ragged < size] = 0
    return Image.fromarray((np.dstack([rgb, alpha]) * 255).astype(np.uint8), "RGBA")


sheet = Image.new("RGBA", (W * 4, H))
for k in range(4):
    sheet.paste(poster(sys.argv[1], k), (W * k, 0))
sheet.save(OUT, quality=82)
print(os.path.getsize(OUT) // 1024, "KB")
