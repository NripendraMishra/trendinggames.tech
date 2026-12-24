# "Woh": the bungalow's old mistress: a long black gown, long pale hands, an old dead face (mistress_head.py), a black lace veil over it.
# Usage: blender -b --factory-startup --python mistress.py     (writes ../public/models/mistress.glb)
# She stands on her origin and looks towards -y here, +z in the game. The veil is an object of its own, so that it can come off.
import bpy, math, os, sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mistress_head import make_head

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "models", "mistress.glb")
STEPS = 72  # round her


def material(name, colour, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    s = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    s.inputs['Base Color'].default_value = (*colour, 1)
    s.inputs['Roughness'].default_value = rough
    return m, s


def shell(name, rings, mat, uv_repeat=(1, 1)):
    """rings: from top to bottom, each a list of STEPS points round her."""
    points = [p for ring in rings for p in ring]
    faces, uvs = [], []
    for j in range(len(rings) - 1):
        for k in range(STEPS):
            n = (k + 1) % STEPS
            faces.append((j * STEPS + k, (j + 1) * STEPS + k, (j + 1) * STEPS + n, j * STEPS + n))
            for a, b in ((k, j), (k, j + 1), (k + 1, j + 1), (k + 1, j)):
                uvs.append((a / STEPS * uv_repeat[0], 1 - b / (len(rings) - 1) * uv_repeat[1]))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    for loop, uv in zip(mesh.uv_layers.new(name="uv").data, uvs):
        loop.uv = uv
    mesh.materials.append(mat)
    mesh.shade_smooth()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def along(table, z):
    """The other columns of a table of (z, a, b, ...) at the height z, softly."""
    zs = [row[0] for row in table]
    return [float(np.interp(z, zs, [row[i] for row in table])) for i in range(1, len(table[0]))]


def ring(z, half_x, half_y, middle_y=0, folds=0, depth=0, lift=None):
    points = []
    for k in range(STEPS):
        a = 2 * math.pi * k / STEPS
        fold = 1 + depth * (math.sin(folds * a) + .5 * math.sin(folds * 1.62 * a + 2) * math.sin(a / 2) ** 2)
        points.append((half_x * fold * math.cos(a), middle_y + half_y * fold * math.sin(a), z + (lift(a) if lift else 0)))
    return points


bpy.ops.wm.read_factory_settings(use_empty=True)
cloth, _ = material("gown", (.012, .011, .014), .72)
skin, _ = material("skin", (.40, .39, .36), .6)

# z, half width, half depth, middle (to the back), how deep the folds are
GOWN = [(0, .40, .42, .08, .055), (.12, .37, .385, .07, .06), (.5, .29, .29, .05, .055), (.9, .205, .20, .035, .04), (1.05, .165, .15, .02, .025),
        (1.15, .118, .095, 0, .004), (1.3, .148, .108, -.01, 0), (1.42, .165, .105, -.005, 0), (1.5, .155, .09, 0, 0), (1.55, .114, .075, .004, 0),
        (1.595, .064, .058, .010, 0), (1.645, .056, .054, .014, .01), (1.660, .059, .057, .014, .05), (1.678, .067, .065, .012, .09)]  # a frill at the top
under_chin = lambda z: lambda a: -.35 * max(0, z - 1.62) * max(0, -math.sin(a))
heights = [*np.linspace(1.678, 1.636, 9), *np.linspace(1.62, 0, 68)]
gown = [shell("gown", [ring(z, x, y, m, 17, d, under_chin(z)) for z in heights for x, y, m, d in [along(GOWN, z)]], cloth)]


def limb(name, path, mat):
    """A round limb through (x, y, z, thickness) points."""
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u, curve.use_fill_caps = '3D', 1, 3, 6, True
    line = curve.splines.new('BEZIER')
    line.bezier_points.add(len(path) - 1)
    for point, (x, y, z, thick) in zip(line.bezier_points, path):
        point.co, point.radius = (x, y, z), thick
        point.handle_left_type = point.handle_right_type = 'AUTO'
    curve.materials.append(mat)
    o = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    o.data.shade_smooth()
    return o


body = []
for s in (-1, 1):
    gown.append(limb("sleeve", [(s * .125, 0, 1.49, .05), (s * .185, .005, 1.42, .06), (s * .235, .03, 1.17, .042), (s * .25, -.03, .93, .034), (s * .251, -.036, .905, .040)], cloth))
    body.append(limb("hand", [(s * .25, -.03, .93, .018), (s * .252, -.04, .875, .022), (s * .254, -.05, .82, .026), (s * .254, -.054, .795, .018)], skin))
    for i, length in enumerate((.115, .135, .13, .10)):  # far too long for a hand of that size
        y = -.085 + i * .0215
        body.append(limb("finger", [(s * .254, y * .75 - .012, .815, .0085), (s * (.262 + .004 * i), y, .815 - length * .55, .0075), (s * .252, y - .006, .815 - length, .0045)], skin))
    body.append(limb("thumb", [(s * .243, -.07, .865, .0095), (s * .232, -.096, .825, .008), (s * .23, -.103, .785, .005)], skin))


def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = parts[0].data.name = name
    return parts[0]


join(gown + body, "figure")
make_head(eyes_at=(0, -.077, 1.797))

# lace: a fine net with flowers, thicker towards the hem
N = 512
y, x = np.mgrid[0:N, 0:N] / N
net = np.maximum(np.abs(np.sin((x + y) * 24 * math.pi)), np.abs(np.sin((x - y) * 24 * math.pi))) > .93
alpha = np.where(net, 1, .955)
for cx in range(5):
    for cy in range(5):
        fx, fy = ((x * 4 - cx - (cy % 2) * .5 + .5) % 4) - .5, y * 4 - cy
        r, a = np.hypot(fx, fy), np.arctan2(fy, fx)
        alpha = np.where((r < .17 + .13 * np.abs(np.cos(2.5 * a))) & (r > .06), 1, alpha)
pixels = np.zeros((N, N, 4), np.float32)
pixels[..., :3] = .012
pixels[..., 3] = alpha
picture = bpy.data.images.new("lace", N, N, alpha=True)
picture.pixels.foreach_set(pixels.ravel())
picture.pack()
lace, shader = material("lace", (.012, .012, .012), .85)
lace.use_backface_culling = False
node = lace.node_tree.nodes.new('ShaderNodeTexImage')
node.image = picture
lace.node_tree.links.new(node.outputs['Alpha'], shader.inputs['Alpha'])
lace.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
VEIL = [(1.0, .355, .26, .02, .07), (1.2, .335, .225, .015, .06), (1.4, .305, .185, .005, .045), (1.52, .235, .165, 0, .04), (1.62, .135, .14, 0, .05), (1.75, .118, .138, 0, .03),
        (1.86, .107, .127, .012, .012), (1.92, .072, .085, .035, 0), (1.948, .03, .035, .05, 0), (1.953, .001, .001, .05, 0)]
uneven = lambda z: (lambda a: -max(0, 1.3 - z) * (.35 * math.sin(a) + .18 * math.sin(3 * a + 1)))
shell("veil", [ring(z, x, y, m, 11, d, uneven(z)) for z in np.linspace(1.953, 1.02, 60) for x, y, m, d in [along(VEIL, z)]], lace, (6, 4))

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_image_format='WEBP', export_image_quality=80)
print("MADE", round(os.path.getsize(OUT) / 1e3), "kB", sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons), "triangles")
