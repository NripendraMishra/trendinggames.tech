# Makes Naina frightening: dead white eyes in black hollows, black tears, a mouth torn at the corners, blood on her blouse
# and hands, and wet strands of hair over half of her face.
# Usage: blender -b naina.blend --python naina_dread.py     (then naina_anim.py in the same run; it exports the glb)
# Run once: it adds the strands and paints over the colours of naina_dress.py.
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

rig = bpy.data.objects["Naina_Body.rig"]
body = bpy.data.objects["Naina_Body"]
eyes = bpy.data.objects["Naina_Body.high-poly"]
blouse = bpy.data.objects["Naina_Body.Saree_Blouse"]
pallu = bpy.data.objects["Naina_Pallu"]
BLOOD = (.075, .006, .004)
BLACK = (.012, .006, .006)


def smooth(a, b, x):
    k = max(0, min(1, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


EYES = [Vector(np.mean([v.co[:] for v in eyes.data.vertices if v.co.x * s > 0], axis=0)) for s in (1, -1)]
moved = body.data.shape_keys.key_blocks["MouthOpen"].data
# the lips part where the face's middle line starts to follow the jaw
front = [v.co for v in body.data.vertices if abs(v.co.x) < .006 and v.co.y < EYES[0].y and v.co.z < EYES[0].z - .04 and (moved[v.index].co - v.co).length > .015]
MOUTH = max(front, key=lambda c: c.z).copy()


def repaint(o, change):
    for v, d in zip(o.data.vertices, o.data.color_attributes["Col"].data):
        d.color = (*change(v.co, tuple(d.color)[:3]), 1)


def skin(c, k):
    if c.z > EYES[0].z - .17 and c.y < EYES[0].y + .10:
        pale = .5 + .5 * noise.noise(c * 30)
        k = mix(k, (.40, .42, .41), .5 * (1 - pale * .5) if sum(k) > .5 else 0)
        for e in EYES:
            hollow = math.hypot((c.x - e.x) / 1.35, (c.z - e.z + .004) / 1.05) + .004 * noise.noise(c * 90)
            k = mix(k, BLACK, .97 * (1 - smooth(.016, .036, hollow)))
            # tears: two ragged lines down the cheek
            for aside, lasts, wide in ((-.004, .085, .0042), (.011, .05, .003)):
                down = e.z - c.z
                x = e.x + math.copysign(aside, e.x) + .005 * math.sin(down * 70 + aside * 900)
                if c.y < -.02 and .005 < down < lasts:
                    k = mix(k, BLACK, .95 * (1 - smooth(wide * .5, wide * 1.5, abs(c.x - x))))
        # the mouth goes on, torn, towards the ears
        x = abs(c.x)
        line = MOUTH.z + max(0, x - .02) * .55 + .002 * math.sin(x * 420)
        if x < .058 and c.y < MOUTH.y + .075:
            wide = .0075 * (1 - smooth(.03, .058, x)) + .001
            k = mix(k, BLOOD, .97 * (1 - smooth(wide * .6, wide * 1.9, abs(c.z - line))))
        # veins
        vein = abs(noise.noise(Vector((c.x * 34, 1.7, c.z * 34))))
        k = mix(k, (.10, .085, .13), .6 * (1 - smooth(.0, .06, vein)))
    if abs(c.x) > .52:
        k = mix(k, BLOOD, .85 * smooth(.52, .60, abs(c.x)))
    return k


def blouse_blood(c, k):
    top = max(v.co.z for v in blouse.data.vertices)
    spread = .07 + .05 * noise.noise(c * 14)
    soaked = 1 - smooth(spread, spread + .05, abs(c.x) + .25 * max(0, top - .04 - c.z) * (.6 + noise.noise(c * 9)))
    return mix(k, BLOOD, .9 * soaked) if c.y < 0 else k


repaint(body, skin)
repaint(blouse, blouse_blood)
repaint(pallu, lambda c, k: mix(k, BLOOD, .55 * smooth(.05, .35, noise.noise(c * 8)) * smooth(1.0, 1.25, c.z)))

# the eyes: white all over, a pin-prick of a pupil
image = bpy.data.images["naina_eye"]
w, h = image.size
a = np.empty(w * h * 4, np.float32)
image.pixels.foreach_get(a)
a = a.reshape(-1, 4)
light = a[:, :3].mean(1)
pupil = light < .05
a[:, 0] = np.where(pupil, .02, .93)
a[:, 1] = np.where(pupil, .02, .95)
a[:, 2] = np.where(pupil, .02, .92)
image.pixels.foreach_set(a.ravel())
image.pack()


def strands():
    """Flat, tapering locks from the parting down over one half of the face, a little off the skin."""
    name = "Naina_Strands"
    if name in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[name])
    rnd = random.Random(7)
    tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [p.vertices for p in body.data.polygons])
    top = max(v.co.z for v in body.data.vertices)
    bm = bmesh.new()
    for k in range(34):
        x0 = rnd.uniform(-.030, .026)
        # most of them over her right half; a few stray ones across the other eye
        x1 = rnd.uniform(-.085, -.012) if k < 26 else rnd.uniform(.0, .075)
        length = rnd.uniform(.22, .40)
        wide = rnd.uniform(.0016, .0042)
        phase = rnd.uniform(0, 6)
        rows = []
        for i in range(19):
            t = i / 18
            z = top - .012 - length * t
            x = x0 + (x1 - x0) * smooth(0, .55, t) + .006 * math.sin(t * 7 + phase) * t
            hit = tree.ray_cast(Vector((x, -.6, z)), Vector((0, 1, 0)))[0]
            y = (hit.y if hit else rows[-1][2] + .004) - .006 - .004 * rnd.random()
            if rows:
                y = min(y, rows[-1][2] + .006)  # hangs off the brow and the nose, does not follow the skin
            half = wide * (1 - .75 * t)
            rows.append((x - half, x + half, y, z))
        pairs = [(bm.verts.new((l, y, z)), bm.verts.new((r, y - .0015, z))) for l, r, y, z in rows]
        for (p, q), (s, u) in zip(pairs, pairs[1:]):
            bm.faces.new((p, q, u, s))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    m = bpy.data.materials.new("Strands")
    m.use_nodes = True
    m.use_backface_culling = False
    shader = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (.006, .005, .006, 1)
    shader.inputs['Roughness'].default_value = .38
    mesh.materials.append(m)
    group = o.vertex_groups.new(name="head")
    group.add(range(len(mesh.vertices)), 1, 'REPLACE')
    o.modifiers.new("rig", 'ARMATURE').object = rig
    o.parent = rig


strands()
bpy.ops.wm.save_mainfile()
print("DREAD", EYES, MOUTH)
