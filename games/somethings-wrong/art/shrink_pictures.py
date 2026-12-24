# Makes the pictures on the models as small as the screen allows, before shrink_models.mjs packs the files.
# Usage: python shrink_pictures.py   (needs Pillow; leaves packed files alone)
# picture_sizes.json says for every file which pictures get smaller, and how large their longer side stays. It was measured in the
# game on a 1920x1080 screen, with every change made once: a colour picture keeps at least 1.5 points for each point of
# the screen, one for bumps or shine at least 1. What is not in the list keeps its size.
import io, json, os, struct
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, "..", "public", "models")
NO_LIMIT = 4096
QUALITY = 75


def padded(data, filler=b"\0"):
    return data + filler * (-len(data) % 4)


def uses_of(gltf):
    """For every picture: "colour", "bumps" (or shine), or "nothing": the game has a glass of its own for all things of glass."""
    uses = {}
    for material in gltf["materials"]:
        surface = material.get("pbrMetallicRoughness", {})
        is_glass = "glass" in material["name"].lower()
        for texture, use in ((material.get("normalTexture"), "bumps"), (surface.get("metallicRoughnessTexture"), "bumps"),
                             (surface.get("baseColorTexture"), "colour"), (material.get("emissiveTexture"), "colour")):
            if texture:
                source = gltf["textures"][texture["index"]]["extensions"]["EXT_texture_webp"]["source"]
                uses.setdefault(source, set()).add("nothing" if is_glass else use)
    return [next(use for use in ("colour", "bumps", "nothing") if use in uses.get(i, {"nothing"})) for i in range(len(gltf["images"]))]


def smaller(data, side, use):
    picture = Image.open(io.BytesIO(data))
    share = min(1, (1 if use == "nothing" else side) / max(picture.size))
    out = io.BytesIO()
    picture.resize([max(1, round(n * share)) for n in picture.size], Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)
    return out.getvalue() if share < 1 or len(out.getvalue()) < len(data) else data


def shrink(path, sides):
    with open(path, "rb") as file:
        glb = file.read()
    length = struct.unpack("<I", glb[12:16])[0]
    gltf, data = json.loads(glb[20:20 + length]), glb[28 + length:]
    if "EXT_meshopt_compression" in gltf.get("extensionsUsed", []):
        return
    unknown = set(sides) - {image["name"] for image in gltf["images"]}
    if unknown:
        raise SystemExit(f"{path} has no picture called {', '.join(sorted(unknown))}")
    pictures = {image["bufferView"]: (sides.get(image["name"], NO_LIMIT), use) for image, use in zip(gltf["images"], uses_of(gltf))}
    new = b""
    for number, view in enumerate(gltf["bufferViews"]):
        start = view.get("byteOffset", 0)
        part = data[start:start + view["byteLength"]]
        if number in pictures:
            part = smaller(part, *pictures[number])
        view["byteOffset"], view["byteLength"] = len(new), len(part)
        new += padded(part)
    gltf["buffers"][0]["byteLength"] = len(new)
    text = padded(json.dumps(gltf, separators=(",", ":")).encode(), b" ")
    with open(path, "wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(new)))
        file.write(struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(new), b"BIN\0") + new)
    print(os.path.basename(path), len(glb) >> 10, "->", os.path.getsize(path) >> 10, "KB")


with open(os.path.join(HERE, "picture_sizes.json"), encoding="utf8") as file:
    SIZES = json.load(file)
for name in sorted(os.listdir(MODELS)):
    shrink(os.path.join(MODELS, name), SIZES.get(name.removesuffix(".glb"), {}))
