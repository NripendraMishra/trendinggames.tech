# Prints the car's registration paper, for the normal ending: the old owner's address is the last thing the player reads.
# Usage: python make_car_papers.py [english or spanish]
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from print_words import PRINT

PRINTED = PRINT[sys.argv[1] if len(sys.argv) > 1 else "hindi"]
WORDS = PRINTED["car"]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "textures", PRINTED["folder"], "car_papers.webp")
FONTS = "C:/Windows/Fonts/"
W, H = 900, 1200
INK, PEN = (44, 40, 58), (24, 34, 104)
rng = np.random.default_rng(4)


def font(face, size):
    return ImageFont.truetype(FONTS + face, size)


page = Image.new("RGB", (W, H), (214, 216, 188))
draw = ImageDraw.Draw(page)
draw.rectangle((28, 28, W - 28, H - 28), outline=INK, width=5)
draw.text((W / 2, 62), WORDS["heading"], font=font("timesbd.ttf", 78), fill=INK, anchor="mt")
draw.text((W / 2, 152), WORDS["office"], font=font("times.ttf", 42), fill=INK, anchor="mt")
draw.line((60, 214, W - 60, 214), fill=INK, width=4)
draw.line((60, 222, W - 60, 222), fill=INK, width=2)

for (what, value), y in zip(WORDS["rows"], (262, 384, 506)):
    draw.text((74, y), what, font=font("times.ttf", 42), fill=INK)
    draw.text((420, y - 14), value, font=font("Inkfree.ttf", 72), fill=PEN, stroke_width=1, stroke_fill=PEN)
    draw.line((410, y + 70, W - 70, y + 70), fill=INK, width=2)

# the name has been under water: it has run, and nobody can read it any more
name = page.crop((412, 494, 840, 574))
for size in (5, 9):
    name = Image.blend(name, name.filter(ImageFilter.GaussianBlur(size)), .8)
smear = Image.blend(name, name.transform(name.size, Image.AFFINE, (1, 0, 0, 0, 1, -16), fillcolor=(214, 216, 188)), .5)
page.paste(smear, (412, 494))
draw = ImageDraw.Draw(page)

draw.text((74, 660), WORDS["address"], font=font("timesbd.ttf", 50), fill=INK)
draw.rectangle((70, 730, W - 70, 950), outline=INK, width=4)
draw.text((W / 2, 838), "Basti", font=font("Inkfree.ttf", 190), fill=PEN, anchor="mm", stroke_width=4, stroke_fill=PEN)

stamp = Image.new("RGBA", (300, 300), (0, 0, 0, 0))
ring = ImageDraw.Draw(stamp)
for r in (140, 112):
    ring.ellipse((150 - r, 150 - r, 150 + r, 150 + r), outline=(130, 30, 40, 190), width=7)
ring.text((150, 150), WORDS["sold"], font=font("arialbd.ttf", 42), fill=(130, 30, 40, 190), anchor="mm")
stamp = stamp.rotate(17, Image.BICUBIC)
page.paste(stamp, (540, 900 + 10), stamp)
draw.text((74, 1070), WORDS["signature"], font=font("times.ttf", 42), fill=INK)
draw.line((260, 1112, 520, 1112), fill=INK, width=2)

a = np.asarray(page.filter(ImageFilter.GaussianBlur(.6))) / 255
small = Image.fromarray((rng.random((9, 7)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
a = a * (.82 + .18 * np.asarray(small)[..., None] / 255)
yy, xx = np.mgrid[0:H, 0:W]
for fold in (H / 3, H * 2 / 3):
    a = a * (1 - .2 * np.exp(-((yy - fold) / 4) ** 2))[..., None]
for cx, cy, r in ((690, 520, 190), (180, 1010, 120), (790, 1130, 150)):  # where drops have dried: a darker rim
    d = np.hypot(xx - cx, (yy - cy) * 1.15) / r
    a = a * (1 - .1 * (d < 1) - .16 * np.exp(-((d - 1) / .035) ** 2))[..., None]
edge = np.minimum.reduce([xx, yy, W - 1 - xx, H - 1 - yy])
a = a * np.clip(.66 + edge / 70, 0, 1)[..., None]
Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(OUT, quality=84)
print(os.path.getsize(OUT) // 1024, "KB")
