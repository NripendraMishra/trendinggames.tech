# Naina's pallu, colours and materials. Run inside Blender on the fitted, rigged body (naina.blend).
import bpy, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

rig = bpy.data.objects["Naina_Body.rig"]
body = bpy.data.objects["Naina_Body"]
part = lambda name: bpy.data.objects["Naina_Body." + name]
blouse, lower, hair, eyes, brow = part("Saree_Blouse"), part("Saree_Lower"), part("long01"), part("high-poly"), part("eyebrow002")
pallu = bpy.data.objects["Naina_Pallu"]
NS, NW = 72, 14  # the pallu's grid, made with the mesh


def smooth(a, b, x):
    k = max(0, min(1, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


def blot(c, f):  # cheap soft noise, 0..1
    return .5 + .25 * math.sin(c.x * f + 1.3 * math.sin(c.z * f * .7)) + .25 * math.sin(c.z * f * 1.3 + c.y * f + 2)


def curve(p, t):  # Catmull-Rom
    n = len(p) - 1
    i = min(int(t * n), n - 1)
    u = t * n - i
    q = lambda j: p[max(0, min(n, j))]
    a, b, c, d = q(i - 1), q(i), q(i + 1), q(i + 2)
    return 0.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)


def drape_pallu():
    verts, faces = [], []
    for o in (body, blouse, lower, hair):
        n = len(verts)
        verts += [v.co.copy() for v in o.data.vertices]
        # torso only: without the arms, or the cloth catches on a hand
        faces += [[i + n for i in p.vertices] for p in o.data.polygons if all(abs(o.data.vertices[i].co.x) < 0.2 for i in p.vertices)]
    bvh = BVHTree.FromPolygons(verts, faces)
    top = rig.data.bones["upperarm_l"].head_local.z
    W = max(v.co.z for v in lower.data.vertices)
    upper = [Vector(p) for p in [(-.13, -.05, W - .02), (-.06, -.16, W + .09), (.02, -.17, W + .20), (.075, -.13, W + .33), (.10, -.03, top + .06), (.10, .10, top - .02), (.095, .14, W + .2), (.095, .15, W), (.10, .16, W - .25)]]
    under = [Vector(p) for p in [(-.10, -.12, W - .04), (.0, -.17, W), (.09, -.15, W + .09), (.135, -.11, W + .25), (.145, -.02, top + .04), (.17, .10, top - .06), (.185, .12, W + .15), (.19, .14, W - .03), (.20, .15, W - .28)]]
    grid = []
    for i in range(NS + 1):
        s = i / NS
        a, b = curve(upper, s), curve(under, s)
        row = []
        for j in range(NW + 1):
            w = j / NW
            p = a.lerp(b, w)
            axis = Vector((0.05 * smooth(0, .4, s), -0.01, min(p.z, top - .09)))
            d = (p - axis).normalized()
            hit = bvh.ray_cast(axis + d * 0.5, -d)[0]
            wanted = (p - axis).length
            r = min((hit - axis).length + 0.016 if hit else wanted, wanted + 0.06)
            row.append(axis + d * (r + 0.004 * math.sin(w * math.pi * 7)))
        grid.append(row)
    for j in range(NW + 1):  # the back hangs straight down from its furthest-out point
        far = 0
        for i in range(int(NS * .6), NS + 1):
            far = max(far, grid[i][j].y)
            grid[i][j].y = far
    for _ in range(7):
        old = [[c.copy() for c in r] for r in grid]
        for i in range(1, NS):
            for j in range(NW + 1):
                grid[i][j] = old[i][j] * .5 + (old[i - 1][j] + old[i + 1][j]) * .25
    for k, v in enumerate(pallu.data.vertices):
        v.co = grid[k // (NW + 1)][k % (NW + 1)]
    pallu.data.update()


def paint(o, colour_at):
    layer = o.data.color_attributes.get("Col") or o.data.color_attributes.new("Col", 'FLOAT_COLOR', 'POINT')
    for v, d in zip(o.data.vertices, layer.data):
        d.color = (*colour_at(v.co), 1)
    o.data.color_attributes.active_color = layer


EYES = [Vector(np.mean([v.co[:] for v in eyes.data.vertices if v.co.x * s > 0], axis=0)) for s in (1, -1)]


def skin(c):
    k = mix((.46, .44, .41), (.32, .32, .34), .45 * blot(c, 38))
    if c.y < -.04 and c.z > 1.35:  # sunken, dark eye sockets
        r = min(math.hypot((c.x - e.x) / 1.25, c.z - e.z + .003) for e in EYES)
        k = mix(k, (.035, .02, .024), .93 * (1 - smooth(.010, .030, r)))
    k = mix(k, (.05, .04, .03), .9 * (1 - smooth(0, .16, c.z)))  # muddy feet
    if abs(c.x) > .40:
        k = mix(k, (.04, .03, .025), .85 * smooth(.42, .50, abs(c.x)))  # dirty fingers
    return k


def cloth(c):
    k = mix((.78, .76, .70), (.5, .47, .41), .6 * blot(c, 17))
    return mix(k, (.07, .05, .035), .92 * (1 - smooth(.16, .41 + .16 * blot(c, 24), c.z)))  # mud soaked up from the hem


def image_of(o):
    return next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)


def recolour(source, name, change):
    w, h = source.size
    a = np.empty(w * h * 4, np.float32)
    source.pixels.foreach_get(a)
    image = bpy.data.images.new(name, w, h, alpha=True)
    image.pixels.foreach_set(change(a.reshape(-1, 4)).ravel().astype(np.float32))
    image.pack()
    return image


def faded(a):  # red with gold -> washed-out white with rust-red pattern
    g = np.clip(a[:, 1] / max(a[:, 1].max(), .01), 0, 1)
    k = np.clip((g - .35) / .4, 0, 1)[:, None] * .75
    out = a.copy()
    out[:, :3] = np.array([.92, .90, .86]) * (1 - k) + np.array([.50, .20, .17]) * k
    return out


def cloudy(a):  # dead eyes: the iris almost as pale as the white
    light = a[:, :3].mean(1)
    v = np.where(light < .07, .03, np.clip(.45 + light * .6, 0, .95))
    out = a.copy()
    out[:, 0] = out[:, 1] = v
    out[:, 2] = v * .96
    return out


def material(name, image=None, rough=.8, alpha=False, double=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    shader = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = rough
    vertex = nt.nodes.new('ShaderNodeVertexColor')
    vertex.layer_name = "Col"
    if image:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = image
        x = nt.nodes.new('ShaderNodeMix')
        x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
        x.inputs[0].default_value = 1
        a, b = [i for i in x.inputs if i.type == 'RGBA']
        nt.links.new(t.outputs['Color'], a)
        nt.links.new(vertex.outputs['Color'], b)
        nt.links.new(next(i for i in x.outputs if i.type == 'RGBA'), shader.inputs['Base Color'])
        if alpha:
            nt.links.new(t.outputs['Alpha'], shader.inputs['Alpha'])
    else:
        nt.links.new(vertex.outputs['Color'], shader.inputs['Base Color'])
    m.use_backface_culling = not double
    return m


drape_pallu()
paint(body, skin)
for o in (blouse, lower, pallu):
    paint(o, cloth)
paint(hair, lambda c: (.06, .055, .06))
paint(brow, lambda c: (.05, .04, .04))
paint(eyes, lambda c: (1, 1, 1))
looks = (
    (body, material("Skin", rough=.55)), (blouse, material("Blouse", rough=.9, double=True)),
    (lower, material("Saree", recolour(image_of(lower), "naina_saree", faded), .85, double=True)),
    (pallu, material("Pallu", rough=.85, double=True)), (hair, material("Hair", image_of(hair), .4, True, True)),
    (eyes, material("Eyes", recolour(image_of(eyes), "naina_eye", cloudy), .15, True)),
    (brow, material("Brow", image_of(brow), .8, True, True)),
)
for o, m in looks:
    o.data.materials.clear()
    o.data.materials.append(m)
print("dressed")
