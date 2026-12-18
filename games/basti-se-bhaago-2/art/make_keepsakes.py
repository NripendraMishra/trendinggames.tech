# Prints the paper ones of Naina's five things, side by side: the bus ticket, the letter and the photo.
# Usage: python make_keepsakes.py [english or spanish]      (the photo's face comes from posters.webp, see poster_faces.py)
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps
from print_words import PRINT

PRINTED = PRINT[sys.argv[1] if len(sys.argv) > 1 else "hindi"]
TEXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "textures")
FONTS = "C:/Windows/Fonts/"
SIZE = 512
rng = np.random.default_rng(8)


def font(face, size):
    return ImageFont.truetype(FONTS + face, size)


def sheet(wide, tall, colour):
    page = Image.new("RGB", (wide, tall), colour)
    return page, ImageDraw.Draw(page)


def ticket():
    company, rows, number = PRINTED["ticket"]
    page, draw = sheet(850, 510, (226, 178, 168))
    draw.rectangle((18, 18, 832, 492), outline=(110, 30, 30), width=6)
    draw.text((425, 34), company, font=font("arialbd.ttf", 68), fill=(110, 24, 24), anchor="mt")
    draw.line((40, 122, 810, 122), fill=(110, 30, 30), width=4)
    for k, (what, value) in enumerate(rows):
        draw.text((50, 146 + k * 84), what, font=font("arial.ttf", 46), fill=(70, 30, 30))
        draw.text((330, 140 + k * 84), value, font=font("arialbd.ttf", 58), fill=(50, 16, 16))
    draw.text((50, 410), number, font=font("cour.ttf", 56), fill=(40, 30, 60))
    for k in range(9):  # torn off along these
        draw.ellipse((838, 10 + k * 56, 862, 34 + k * 56), fill=(60, 30, 30))
    return page


def letter():
    page, draw = sheet(680, 850, (232, 222, 196))
    for y in range(120, 820, 70):
        draw.line((40, y, 640, y), fill=(168, 178, 200), width=2)
    for k, text in enumerate(PRINTED["letter"]):
        draw.text((54, 62 + k * 70), text, font=font("Inkfree.ttf", 66), fill=(26, 34, 92), stroke_width=1, stroke_fill=(26, 34, 92))
    return page


def photo():
    page, draw = sheet(680, 850, (236, 230, 214))
    posters = Image.open(os.path.join(TEXTURES, "posters.webp")).convert("RGB")
    wide = posters.width // 4  # the first is the one on which she is alive
    face = ImageOps.autocontrast(posters.crop((int(wide * .14), int(posters.height * .24), int(wide * .86), int(posters.height * .72))), cutoff=1)
    page.paste(ImageOps.fit(face, (600, 660), Image.LANCZOS), (40, 40))
    draw.text((340, 768), "Naina", font=font("Inkfree.ttf", 72), fill=(40, 36, 60), anchor="mm", stroke_width=1, stroke_fill=(40, 36, 60))
    return page


def age(page):
    page = page.resize((SIZE, SIZE), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.4))
    stains = Image.fromarray((rng.random((7, 7)) * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.BICUBIC)
    a = np.asarray(page) / 255 * (.8 + .2 * np.asarray(stains)[..., None] / 255)
    yy, xx = np.mgrid[0:SIZE, 0:SIZE]
    edge = np.minimum.reduce([xx, yy, SIZE - 1 - xx, SIZE - 1 - yy])
    return Image.fromarray((a * np.clip(.62 + edge / 40, 0, 1)[..., None] * 255).astype(np.uint8))


strip = Image.new("RGB", (SIZE * 3, SIZE))
for i, make in enumerate((ticket, letter, photo)):
    strip.paste(age(make()), (i * SIZE, 0))
out = os.path.join(TEXTURES, PRINTED["folder"], "keepsakes.webp")
strip.save(out, quality=84)
print(os.path.getsize(out) // 1024, "KB")
