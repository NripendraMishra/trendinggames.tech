# Naina's open mouth: the shape key "MouthOpen" on her body, from MPFB's jawOpen target, and the dark inside it.
# Run inside Blender on naina.blend after naina_dress.py, before naina_anim.py. Some of the base body's vertices were
# deleted under her clothes, so the target's vertex numbers no longer fit: each vertex is found again by its place in
# the UV map. Where two share a place, the one that keeps the numbers rising is right (deleting keeps the order).
import bpy, glob, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree

WIDER = 1.25  # more than a living jaw would go
body = bpy.data.objects["Naina_Body"]
data = glob.glob(os.path.join(bpy.utils.user_resource('EXTENSIONS'), "blender_org", "mpfb", "data"))[0]
units = glob.glob(os.path.join(bpy.utils.user_resource('EXTENSIONS'), ".user", "blender_org", "mpfb", "data", "targets", "faceunits"))[0]


def base_numbers():
    """{ uv: the base body's vertex numbers there }"""
    uvs, found = [], {}
    for line in open(os.path.join(data, "3dobjs", "base.obj")):
        word = line.split()
        if not word:
            continue
        if word[0] == "vt":
            uvs.append((round(float(word[1]), 4), round(float(word[2]), 4)))
        elif word[0] == "f":
            for corner in word[1:]:
                v, t = corner.split("/")[:2]
                found.setdefault(uvs[int(t) - 1], set()).add(int(v) - 1)
    return found


def moves():
    """{ the base body's vertex number: how far it moves, in metres }"""
    out = {}
    for line in open(os.path.join(units, "jawOpen.target")):
        word = line.split()
        if len(word) == 4 and not line.startswith("#"):
            x, y, z = map(float, word[1:])
            out[int(word[0])] = (x * .1, -z * .1, y * .1)  # decimetres, y up -> metres, z up
    return out


def match(mesh):
    """The base body's number of each of her vertices, or None."""
    numbers = base_numbers()
    uv = mesh.uv_layers[0].data
    could_be = [set() for _ in mesh.vertices]
    for loop in mesh.loops:
        u = uv[loop.index].uv
        could_be[loop.vertex_index] |= numbers.get((round(u.x, 4), round(u.y, 4)), set())
    sure = [(i, *c) for i, c in enumerate(could_be) if len(c) == 1]
    # a wrong single match breaks the rising order: keep only those that fit their neighbours
    sure = [b for a, b, c in zip(sure, sure[1:], sure[2:]) if a[1] < b[1] < c[1]]
    out = [None] * len(could_be)
    for (i, n), (j, m) in zip(sure, sure[1:]):
        out[i], out[j] = n, m
        last = n
        for k in range(i + 1, j):
            fits = [c for c in could_be[k] if last < c < m]
            if m - n == j - i:  # nothing was deleted in between
                out[k] = n + k - i
            elif fits:
                out[k] = last = min(fits)
    return out


def darken_inside(mesh):
    """With the mouth closed, its inside is what the lips hide from the front."""
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices for p in mesh.polygons])
    colour = mesh.color_attributes["Col"].data
    count = 0
    for v in mesh.vertices:
        if abs(v.co.x) > .04 or not -.032 < v.co.z - MOUTH.z < .026 or v.co.y > MOUTH.y + .09:
            continue
        if tree.ray_cast(v.co + Vector((0, -.002, 0)), Vector((0, -1, 0)), .2)[0]:
            colour[v.index].color = (.012, .004, .004, 1)
            count += 1
    return count


mesh = body.data
moved = moves()
numbers = match(mesh)
if mesh.shape_keys:
    body.shape_key_clear()
body.shape_key_add(name="Basis")
key = body.shape_key_add(name="MouthOpen", from_mix=False)
furthest = (0, None)
for i, n in enumerate(numbers):
    if n in moved:
        move = WIDER * Vector(moved[n])
        key.data[i].co = mesh.vertices[i].co + move
        if move.length > furthest[0] and abs(mesh.vertices[i].co.x) < .004:
            furthest = (move.length, i)
# the lips: the foremost points of the face below the nose that part when the jaw drops
front = [v for v in mesh.vertices if abs(v.co.x) < .004 and v.co.y < 0 and (key.data[v.index].co - v.co).length > .015]
MOUTH = max((v.co.copy() for v in front if v.co.y < min(f.co.y for f in front) + .012), key=lambda c: c.z)
print("matched", sum(n is not None for n in numbers), "of", len(numbers), "| moved", sum(n in moved for n in numbers), "| furthest", furthest, "| mouth", MOUTH, "| dark", darken_inside(mesh))
