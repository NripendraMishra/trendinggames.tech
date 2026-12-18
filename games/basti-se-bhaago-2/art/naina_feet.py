# Naina's feet the right way round. They were turned about (the leg twists half a turn between calf and ankle); this undoes
# the same twist, as two shape keys on her body: "FeetForward" is all the way round. Straight from one to the other the feet would
# shrink to nothing halfway: "FeetSide" is what is missing at a quarter turn. The game mixes them (naina.js, turnFeet).
# And the shape key "Calm" on her eyebrows: the scowl out of them.
# Run inside Blender on naina.blend after naina_mouth.py, before naina_anim.py.
import bpy, math
from mathutils import Vector

ANKLE, CALF = .085, .17  # metres up: the twist lies between them
TWISTED = -1  # both legs were twisted the same way round; undone the other way, an ankle gets a whole turn
body = bpy.data.objects["Naina_Body"]
bones = bpy.data.objects["Naina_Body.rig"].data.bones


def smooth(a, b, x):
    k = max(0, min(1, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)


def outwards(co):
    """The way round in which the toes do not go through the other foot."""
    return -1 if co.x > 0 else 1


def turned(co, share, way):
    """Where this point is once the feet have come that share of the way round."""
    if co.z > CALF:
        return co.copy()
    ankle = bones["foot_l" if co.x > 0 else "foot_r"].head_local
    back = way * share * math.pi * (1 - smooth(ANKLE, CALF, co.z))
    dx, dy = co.x - ankle.x, co.y - ankle.y
    return Vector((ankle.x + dx * math.cos(back) - dy * math.sin(back), ankle.y + dx * math.sin(back) + dy * math.cos(back), co.z))


for name in ("FeetForward", "FeetSide"):
    old = body.data.shape_keys.key_blocks.get(name)
    if old:
        body.shape_key_remove(old)
forward = body.shape_key_add(name="FeetForward", from_mix=False)
aside = body.shape_key_add(name="FeetSide", from_mix=False)
for v, a, b in zip(body.data.vertices, forward.data, aside.data):
    a.co = turned(v.co, 1, TWISTED)
    b.co = v.co + turned(v.co, .5, outwards(v.co)) - (v.co + a.co) / 2
feet = [k.co.y for k, v in zip(forward.data, body.data.vertices) if v.co.z < .06]
quarter = [k.co.x for k, v in zip(aside.data, body.data.vertices) if v.co.z < .06 and v.co.x > 0]
print("toes at", round(min(feet), 3), "heels at", round(max(feet), 3), "| quarter turn, x up to", round(max(quarter), 3))

for side in (1, -1):
    ends = [e.vertices for e in body.data.edges if all(v.co.x * side > 0 and ANKLE < v.co.z < CALF for v in (body.data.vertices[i] for i in e.vertices))]
    print("ankle", side, "longest edge", round(max((forward.data[a].co - forward.data[b].co).length for a, b in ends), 4))

brow = bpy.data.objects["Naina_Body.eyebrow002"]
brow.shape_key_clear()
brow.shape_key_add(name="Basis")
calm = brow.shape_key_add(name="Calm", from_mix=False)
widest = max(abs(v.co.x) for v in brow.data.vertices)
for v, k in zip(brow.data.vertices, calm.data):
    inner = 1 - abs(v.co.x) / widest
    k.co = v.co + Vector((math.copysign(.002 * inner, v.co.x), 0, .0105 * inner - .002))
print("brows", len(calm.data), "reach", round(widest, 3), "lowest inside", round(min(abs(v.co.x) for v in brow.data.vertices), 3))
