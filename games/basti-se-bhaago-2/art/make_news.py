# Prints the front page of the old newspaper that flies onto the windscreen in Level 5.
# Usage: python make_news.py <folder with news_photo.png from news_photo.py> [english or spanish]
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps
from print_words import PRINT

PRINTED = PRINT[sys.argv[2] if len(sys.argv) > 2 else "hindi"]
PAPER, DAY, HEADLINE, MORE, WANTED, WHO = PRINTED["news"]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "textures", PRINTED["folder"], "news.webp")
W, H = 768, 1152
FONTS = "C:/Windows/Fonts/"
rng = np.random.default_rng(5)
page = Image.new("L", (W, H), 222)
draw = ImageDraw.Draw(page)


def write(text, y, size, face="timesbd.ttf", fill=20):
    draw.text((W / 2, y), text, font=ImageFont.truetype(FONTS + face, size), fill=fill, anchor="mt")


write(PAPER, 36, 64)
draw.line((30, 116, W - 30, 116), fill=20, width=3)
write(DAY, 124, 26, "times.ttf")
draw.line((30, 158, W - 30, 158), fill=20, width=3)
write(HEADLINE, 182, 50)
write(MORE, 246, 50)
photo = ImageOps.autocontrast(ImageOps.grayscale(Image.open(os.path.join(sys.argv[1], "news_photo.png")).convert("RGB")), cutoff=1)
photo = photo.resize((708, 503), Image.LANCZOS)
a = np.asarray(photo).astype(float)
yy, xx = np.mgrid[0:503, 0:708]
dots = 18 * (np.sin((xx + yy) * 1.1) * np.sin((xx - yy) * 1.1))  # printed in dots
page.paste(Image.fromarray(np.clip(255 * (a / 255) ** .7 + dots, 0, 255).astype(np.uint8)), (30, 318))
write(WANTED, 836, 48)
write(WHO, 896, 33, "times.ttf")
for column in range(3):  # what else was news that day: too small to read
    x = 36 + column * 238
    for k in range(17):
        wide = 216 if k % 6 != 5 else int(rng.integers(60, 180))
        at = x
        while at < x + wide:
            word = int(rng.integers(9, 34))
            draw.rectangle((at, 954 + k * 11, min(at + word, x + wide), 958 + k * 11), fill=96)
            at += word + 6


def grain(low):
    small = Image.fromarray((rng.random((H // low, W // low)) * 255).astype(np.uint8))
    return np.asarray(small.resize((W, H), Image.BICUBIC)) / 255


a = np.asarray(page.filter(ImageFilter.GaussianBlur(.6))) / 255
a = a * (.86 + .14 * grain(3)) * (.74 + .26 * grain(90))
yy, xx = np.mgrid[0:H, 0:W]
for at in (H / 2, ):  # it has lain folded
    a = a * (1 - .28 * np.exp(-((yy - at) / 4) ** 2))
a = a * (1 - .2 * np.exp(-((xx - W / 2) / 4) ** 2))
rgb = a[..., None] * np.array([1, .93, .76])
ragged = (grain(12) - .5) * 24
edge = np.minimum.reduce([xx, yy, W - 1 - xx, H - 1 - yy]) + ragged
alpha = (edge > 6).astype(float)
for cx, cy, size in ((W, 0, 90), (0, H, 120), (W, H, 60)):
    alpha[abs(xx - cx) + abs(yy - cy) + ragged * 2 < size] = 0
Image.fromarray((np.dstack([rgb, alpha]) * 255).astype(np.uint8), "RGBA").save(OUT, quality=84)
print(os.path.getsize(OUT) // 1024, "KB")
