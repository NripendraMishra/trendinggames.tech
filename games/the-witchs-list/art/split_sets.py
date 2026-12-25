# Gives every thing a file of its own, so that a room brings only what stands in it: <room>-props.glb becomes <room>/<thing>.glb.
# After shrink_models.mjs, before measure_props.mjs. Usage: python split_sets.py
import json, os, struct

MODELS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models")
SUFFIX = "-props.glb"
PACKING = "EXT_meshopt_compression"


def read(path):
    with open(path, "rb") as file:
        glb = file.read()
    length = struct.unpack_from("<I", glb, 12)[0]
    return json.loads(glb[20:20 + length]), glb[28 + length:]


def padded(data, filler=b"\0"):
    return data + filler * (-len(data) % 4)


def write(path, gltf, data):
    text = padded(json.dumps(gltf, separators=(",", ":")).encode(), b" ")
    with open(path, "wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(data)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(data), b"BIN\0") + data)


def texture_places(material):
    """The parts of a material that name a texture."""
    found = []
    for value in material.values():
        if isinstance(value, dict):
            found += [value] if "index" in value else texture_places(value)
    return found


class Thing:
    """One thing of a set, with only those parts of the file that it needs."""

    def __init__(self, gltf, data, node):
        self.old, self.data = gltf, data
        self.new = {kind: [] for kind in ("materials", "textures", "samplers", "images", "accessors", "bufferViews")}
        self.taken = {}
        self.chunks, self.length, self.unpacked = [], 0, 0
        mesh = json.loads(json.dumps(gltf["meshes"][node["mesh"]]))
        for part in mesh["primitives"]:
            part["indices"] = self.take("accessors", part["indices"])
            part["attributes"] = {kind: self.take("accessors", number) for kind, number in part["attributes"].items()}
            part["material"] = self.take("materials", part["material"])
        self.gltf = {**{key: gltf[key] for key in ("asset", "extensionsUsed", "extensionsRequired")}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{**node, "mesh": 0}], "meshes": [mesh],
                     **{kind: some for kind, some in self.new.items() if some}, "buffers": [{"byteLength": self.length}, {"byteLength": self.unpacked, "extensions": {PACKING: {"fallback": True}}}]}

    def take(self, kind, number):
        if (kind, number) not in self.taken:
            one = json.loads(json.dumps(self.old[kind][number]))
            getattr(self, "take_" + kind)(one)
            self.new[kind].append(one)
            self.taken[kind, number] = len(self.new[kind]) - 1
        return self.taken[kind, number]

    def take_materials(self, material):
        for place in texture_places(material):
            place["index"] = self.take("textures", place["index"])

    def take_textures(self, texture):
        if "sampler" in texture:
            texture["sampler"] = self.take("samplers", texture["sampler"])
        for place in (texture, *texture.get("extensions", {}).values()):
            if "source" in place:
                place["source"] = self.take("images", place["source"])

    def take_samplers(self, sampler):
        pass

    def take_images(self, image):
        image["bufferView"] = self.take("bufferViews", image["bufferView"])

    def take_accessors(self, accessor):
        accessor["bufferView"] = self.take("bufferViews", accessor["bufferView"])

    def take_bufferViews(self, view):
        packed = view.get("extensions", {}).get(PACKING)
        if packed:
            view["byteOffset"] = self.unpacked
            self.unpacked += -(-view["byteLength"] // 4) * 4
        place = packed or view
        bytes_of = padded(self.bytes_of(place))
        place["byteOffset"] = self.length
        self.chunks.append(bytes_of)
        self.length += len(bytes_of)

    def bytes_of(self, place):
        start = place.get("byteOffset", 0)
        return self.data[start:start + place["byteLength"]]


for name in sorted(os.listdir(MODELS)):
    if not name.endswith(SUFFIX):
        continue
    path = os.path.join(MODELS, name)
    gltf, data = read(path)
    if PACKING not in gltf.get("extensionsUsed", []):
        raise SystemExit(f"{name} is not packed yet: shrink_models.mjs comes first")
    folder = path[:-len(SUFFIX)]
    os.makedirs(folder, exist_ok=True)
    things = [gltf["nodes"][number] for number in gltf["scenes"][0]["nodes"]]
    for node in things:
        thing = Thing(gltf, data, node)
        write(os.path.join(folder, node["name"] + ".glb"), thing.gltf, b"".join(thing.chunks))
    os.remove(path)
    print(f"{name}: {len(things)} things")
