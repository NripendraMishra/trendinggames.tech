# The simple shapes and materials that room.py and made_*.py build with. Blender: x right, y into the room, z up, metres.
import bpy, math
from mathutils import Vector

BRASS = ("brass", (.62, .42, .17), .35, 1)


def material(name, colour=(1, 1, 1), rough=.8, metal=0, picture=None, normal=None, roughness=None, glow=0, both_sides=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not both_sides
    nodes, links = m.node_tree.nodes, m.node_tree.links
    s = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    s.inputs['Base Color'].default_value = (*colour, 1)
    s.inputs['Roughness'].default_value = rough
    s.inputs['Metallic'].default_value = metal

    def image(path, is_colour):
        n = nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(path)
        if not is_colour:
            n.image.colorspace_settings.name = 'Non-Color'
        return n

    if picture:
        n = image(picture, True)
        links.new(n.outputs['Color'], s.inputs['Base Color'])
        if glow:
            links.new(n.outputs['Color'], s.inputs['Emission Color'])
    elif glow:
        s.inputs['Emission Color'].default_value = (*colour, 1)
    s.inputs['Emission Strength'].default_value = glow
    if normal:
        n = nodes.new('ShaderNodeNormalMap')
        links.new(image(normal, False).outputs['Color'], n.inputs['Color'])
        links.new(n.outputs['Normal'], s.inputs['Normal'])
    if roughness:
        n = nodes.new('ShaderNodeSeparateColor')
        links.new(image(roughness, False).outputs['Color'], n.inputs['Color'])
        links.new(n.outputs['Green'], s.inputs['Roughness'])
    return m


def add(name, points, faces, uvs, mat, smooth=False):
    """uvs: one (u, v) for every corner of every face, in order."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    layer = mesh.uv_layers.new(name="uv")
    for loop, uv in zip(layer.data, uvs):
        loop.uv = uv
    mesh.materials.append(mat)
    if smooth:
        mesh.shade_smooth()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def quads(name, list_of_quads, mat, uv):
    points = [p for q in list_of_quads for p in q]
    faces = [tuple(range(i, i + 4)) for i in range(0, len(points), 4)]
    return add(name, points, faces, [uv(p) for p in points], mat)


def boxes(name, list_of_boxes, mat, bevel=.006, tile=1.0, turn=None):
    """Boxes given by two corners each, as one object; the wood's grain follows the longest side."""
    points, faces, uvs = [], [], []
    for (x0, y0, z0), (x1, y1, z1) in list_of_boxes:
        n = len(points)
        points += [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        sides = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)]
        size = (x1 - x0, y1 - y0, z1 - z0)
        grain = size.index(max(size))
        for side in sides:
            corners = [points[n + i] for i in side]
            flat = next(a for a in range(3) if len({c[a] for c in corners}) == 1)
            along = grain if grain != flat else (flat + 1) % 3
            across = 3 - flat - along
            uvs += [(c[across] / tile + n * .137, c[along] / tile + n * .071) for c in corners]
            faces.append(tuple(n + i for i in side))
    o = add(name, points, faces, uvs, mat)
    if bevel:
        m = o.modifiers.new("bevel", 'BEVEL')
        m.width, m.segments = bevel, 2
        m.harden_normals = True
    return o


def tube(name, path, radii, mat, sides=10, is_open=False):
    """A round bar along points; its ends are closed, unless it is_open."""
    path = [Vector(p) for p in path]
    points, faces = [], []
    for i, (p, r) in enumerate(zip(path, radii)):
        along = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        across = along.cross(Vector((0, 1, 0)) if abs(along.y) < .8 else Vector((1, 0, 0))).normalized()
        other = along.cross(across)
        points += [p + r * (across * math.cos(2 * math.pi * k / sides) + other * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
    for i in range(len(path) - 1):
        for k in range(sides):
            n = (k + 1) % sides
            faces.append((i * sides + k, i * sides + n, (i + 1) * sides + n, (i + 1) * sides + k))
    if not is_open:
        faces += [tuple(range(sides))[::-1], tuple(range(len(points) - sides, len(points)))]
    corners = sum(len(f) for f in faces)
    return add(name, points, faces, [(k % 7 / 7, k % 5 / 5) for k in range(corners)], mat, smooth=True)


def ball(name, at, size, mat, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=rings * 2, ring_count=rings, radius=1, location=at)
    o = bpy.context.object
    o.name, o.scale = name, size
    o.data.shade_smooth()
    o.data.materials.append(mat)
    return o


def grow_together(parts, voxel, smooth, keep):
    """Joins parts that touch into one soft body. voxel: how fine, in metres; keep: the share of its triangles that stays."""
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.join()
    body = bpy.context.object
    for kind, values in [('REMESH', dict(mode='VOXEL', voxel_size=voxel, use_smooth_shade=True)), ('SMOOTH', dict(factor=.5, iterations=smooth)), ('DECIMATE', dict(ratio=keep))]:
        m = body.modifiers.new(kind, kind)
        for key, value in values.items():
            setattr(m, key, value)
        bpy.ops.object.modifier_apply(modifier=m.name)
    return body
