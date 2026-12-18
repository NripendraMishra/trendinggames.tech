# Naina's actions and the glb export. Loops: "Lift" (arm out, head tilted), "Walk" (a stiff walk on the spot), "Run"
# (bent forward, arms trailing), "Sit" (upright on a car seat, hands on her knees). Once: "Grab" (the lunge at the
# driver), "Press" (both palms slapped flat on a pane before her face). "Stare" (loop): arms hanging, the neck broken to
# one side. For the secret ending, as she was alive: "WalkHome" (loop, on the spot), "Stand" (loop, her hands held out a little for what she is given) and "Farewell" (once: her hands meet and
# her head bows). Her hips stay at standing height in Sit, Grab and Press: the game puts her where she belongs.
# Run inside Blender on naina.blend after naina_mouth.py, naina_dread.py and naina_feet.py. She faces -Y; her left is +X.
import bpy, math, os
from mathutils import Matrix, Vector

OUT = os.path.join(os.path.dirname(bpy.data.filepath), "..", "public", "models", "naina.glb")
rig = bpy.data.objects["Naina_Body.rig"]
pose = rig.pose.bones
scene = bpy.context.scene
scene.render.fps = 24
for b in pose:
    b.rotation_mode = 'QUATERNION'


def turn(name, x=0, y=0, z=0):
    """Rotate a bone by degrees about the rig's own axes (on top of its parent's turn)."""
    rest = rig.data.bones[name].matrix_local.to_3x3()
    q = Matrix.Rotation(math.radians(z), 3, 'Z') @ Matrix.Rotation(math.radians(y), 3, 'Y') @ Matrix.Rotation(math.radians(x), 3, 'X')
    pose[name].rotation_quaternion = (rest.inverted() @ q @ rest).to_quaternion()


def point(name, *way):
    """Turn a bone the shortest way until it points along way (x to her left, -y forward, z up)."""
    bpy.context.view_layer.update()
    bone = pose[name]
    now = bone.matrix.to_3x3().normalized()
    swing = now.col[1].rotation_difference(Vector(way).normalized()).to_matrix()
    bone.matrix = Matrix.Translation(bone.head) @ (swing @ now).to_4x4()
    bone.location = (0, 0, 0)


def lift_hips(metres):
    rest = rig.data.bones["pelvis"].matrix_local.to_3x3()
    pose["pelvis"].location = rest.inverted() @ Vector((0, 0, metres))


def fingers(side, curl):
    sign = 1 if side == "l" else -1
    for f in ("index", "middle", "ring", "pinky"):
        for k in (1, 2, 3):
            turn(f"{f}_0{k}_{side}", y=sign * curl)


def make(name, frames, pose_at):
    old = bpy.data.actions.get(name)
    if old:
        bpy.data.actions.remove(old)
    rig.animation_data_create()
    rig.animation_data.action = bpy.data.actions.new(name)
    rig.animation_data.action.use_fake_user = True
    for frame in range(frames + 1):
        pose_at(frame / frames)
        for b in pose:
            b.keyframe_insert("rotation_quaternion", frame=frame)
        pose["pelvis"].keyframe_insert("location", frame=frame)


def wave(t, cycles=1, offset=0.0):
    return math.sin(2 * math.pi * (t * cycles + offset))


def lift(t):
    sway = wave(t)
    lift_hips(0)
    turn("spine_01", y=1.5 * sway)
    turn("spine_02", x=4 + wave(t, 2, .1))
    turn("neck_01", x=6, y=7)
    twitch = 9 * max(0, 1 - abs(t - .62) / .012)  # one quick jerk of the head in each loop
    turn("head", x=5, y=14 + 1.5 * wave(t, 1, .3) + twitch)
    turn("upperarm_r", y=38 + 2 * wave(t, 1, .2), z=12)  # the arm held out to the road
    turn("lowerarm_r", y=6)
    turn("hand_r", y=-14 + 5 * wave(t, 2))
    fingers("r", 7)
    turn("upperarm_l", y=33)
    turn("lowerarm_l", y=8)
    fingers("l", -9)


def walk(t):
    heads = {}
    for side, offset in (("l", 0), ("r", .5)):
        phase = (t + offset) % 1
        thigh = -17 * math.cos(2 * math.pi * phase)  # - = forward
        knee = 4 + 30 * max(0, math.sin(2 * math.pi * (phase - .5))) ** 2  # bends only as the leg comes forward
        turn(f"thigh_{side}", x=thigh)
        turn(f"calf_{side}", x=knee)
        turn(f"foot_{side}", x=-(thigh + knee) * .9)  # the sole stays level
    turn("pelvis", y=2.5 * wave(t), z=4 * math.cos(2 * math.pi * t))
    turn("spine_01", y=-2 * wave(t))
    turn("spine_03", x=9, z=-5 * math.cos(2 * math.pi * t))
    turn("neck_01", x=-4, y=8)
    turn("head", x=-2, y=13 + 2 * wave(t))
    turn("upperarm_r", y=-36, x=3 * math.cos(2 * math.pi * t))  # arms hang nearly still
    turn("upperarm_l", y=36, x=-3 * math.cos(2 * math.pi * t))
    turn("lowerarm_r", x=-8)
    turn("lowerarm_l", x=-8)
    fingers("r", 9)
    fingers("l", -9)
    lift_hips(0)
    bpy.context.view_layer.update()
    lowest = min(pose[f"foot_{s}"].head.z - rig.data.bones[f"foot_{s}"].head_local.z for s in "lr")
    lift_hips(-lowest)  # the standing foot stays on the ground


def walk_home(t):
    """Nothing stiff or broken in it."""
    swing = math.cos(2 * math.pi * t)
    for side, offset in (("l", 0), ("r", .5)):
        phase = (t + offset) % 1
        thigh = -3 - 19 * math.cos(2 * math.pi * phase)
        knee = 5 + 38 * max(0, math.sin(2 * math.pi * (phase - .5))) ** 2
        turn(f"thigh_{side}", x=thigh)
        turn(f"calf_{side}", x=knee)
        turn(f"foot_{side}", x=-(thigh + knee) * .75)
    turn("pelvis", y=2 * wave(t), z=4 * swing)
    turn("spine_01", y=-2 * wave(t))
    turn("spine_03", z=-6 * swing)
    turn("neck_01", x=3)
    turn("head", x=2)
    for side, sign in (("l", 1), ("r", -1)):
        ahead = -.05 - .24 * swing * -sign  # each arm goes with the other side's leg
        point(f"upperarm_{side}", .24 * sign, ahead + .05, -1)
        point(f"lowerarm_{side}", .1 * sign, ahead - .16, -1)
        point(f"hand_{side}", .02 * sign, ahead - .16, -1)
    fingers("r", 10)
    fingers("l", 10)
    lift_hips(0)
    bpy.context.view_layer.update()
    lowest = min(pose[f"foot_{s}"].head.z - rig.data.bones[f"foot_{s}"].head_local.z for s in "lr")
    lift_hips(-lowest)


def stand(t):
    turn("spine_02", x=2 + .8 * wave(t))
    turn("neck_01", x=2)
    turn("head", x=4 + wave(t, 1, .3))
    for side, sign in (("l", 1), ("r", -1)):
        point(f"upperarm_{side}", .2 * sign, -.12, -1)
        point(f"lowerarm_{side}", -.2 * sign, -1, -.12 + .03 * wave(t, 1, .2))
        point(f"hand_{side}", -.3 * sign, -1, .05)
        fingers(side, 12 * sign)


def farewell(t):
    meet = ease(.1, .5, t)
    bow = ease(.4, .62, t) - .75 * ease(.78, 1, t)
    turn("spine_03", x=4 * bow)
    turn("neck_01", x=6 * bow)
    turn("head", x=13 * bow)
    for side, sign in (("l", 1), ("r", -1)):
        point(f"upperarm_{side}", (.22 + .1 * meet) * sign, -.1 - .25 * meet, -1)
        point(f"lowerarm_{side}", (.12 - 1.62 * meet) * sign, -.2 - .75 * meet, -1 + 1.55 * meet)
        point(f"hand_{side}", (.05 - .1 * meet) * sign, -.15 - .3 * meet, -1 + 2 * meet)
        fingers(side, 8 * (1 - meet) * sign)


def rest():
    for b in pose:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)


def run(t):
    for side, offset in (("l", 0), ("r", .5)):
        phase = (t + offset) % 1
        thigh = -12 - 34 * math.cos(2 * math.pi * phase)
        knee = 14 + 62 * max(0, math.sin(2 * math.pi * (phase - .5))) ** 2
        turn(f"thigh_{side}", x=thigh)
        turn(f"calf_{side}", x=knee)
        turn(f"foot_{side}", x=-(thigh + knee) * .6)
    swing = math.cos(2 * math.pi * t)
    turn("pelvis", x=10, y=4 * wave(t), z=8 * swing)
    turn("spine_01", x=10, y=-4 * wave(t))
    turn("spine_03", x=12, z=-12 * swing)
    turn("neck_01", x=-16, y=10)
    turn("head", x=-18, y=16 + 5 * wave(t, 2, .1))  # the face stays up, lolling to one side
    turn("upperarm_r", x=42 + 8 * swing, y=-20)  # thrown back: nobody runs like that
    turn("upperarm_l", x=42 - 8 * swing, y=20)
    turn("lowerarm_r", x=-10)
    turn("lowerarm_l", x=-10)
    fingers("r", 12)
    fingers("l", -12)
    lift_hips(-.06 + .035 * abs(wave(t)))


def sit(t):
    for side, sign in (("l", 1), ("r", -1)):
        turn(f"thigh_{side}", x=-84, z=-4 * sign)
        turn(f"calf_{side}", x=80)
        turn(f"foot_{side}", x=4)
        fingers(side, 10 * sign)
    turn("spine_02", x=3 + .6 * wave(t))
    turn("neck_01", x=2, y=3)
    turn("head", y=9 + 1.2 * wave(t, 1, .3))
    for side, sign in (("l", 1), ("r", -1)):
        point(f"upperarm_{side}", .12 * sign, -.42, -1)
        point(f"lowerarm_{side}", -.42 * sign, -1, -.38)
        point(f"hand_{side}", -.25 * sign, -1, -.45)


def ease(a, b, t):
    k = max(0, min(1, (t - a) / (b - a)))
    return k * k * (3 - 2 * k)


def grab(t):
    reach = ease(0, .3, t)
    shake = reach * 3 * wave(t, 9)
    turn("spine_01", x=16 * reach)
    turn("spine_03", x=18 * reach, z=shake)
    turn("neck_01", x=-14 * reach)
    turn("head", x=-16 * reach, y=8 + 10 * reach + shake, z=shake)
    for side, sign in (("l", 1), ("r", -1)):
        out = .5 * sign
        point(f"upperarm_{side}", out, .4 - 1.2 * reach, -1 + .75 * reach)
        point(f"lowerarm_{side}", out * (.6 - .7 * reach), -1, -.3 + .75 * reach)
        point(f"hand_{side}", -.2 * sign * reach, -1, .9 * reach)
        fingers(side, (8 + 14 * reach) * sign)


def press(t):
    slap = ease(0, .12, t)
    slide = ease(.35, 1, t)  # the palms drag down the glass
    shake = 2.5 * wave(t, 7) * slap
    turn("spine_01", x=8 * slap)
    turn("spine_03", x=8 * slap)
    turn("neck_01", x=-6 * slap, y=10 * slap)
    turn("head", x=-8 * slap, y=24 * slap + shake)
    for side, sign in (("l", 1), ("r", -1)):
        point(f"upperarm_{side}", .55 * sign, -.75 * slap, -1 + .55 * slap)
        point(f"lowerarm_{side}", .12 * sign, -.62, 1 - .45 * slide)
        point(f"hand_{side}", .10 * sign, -.10, 1)
        fingers(side, -4 * sign)


def stare(t):
    twitch = 16 * max(0, 1 - abs(t - .4) / .02) - 11 * max(0, 1 - abs(t - .47) / .015)
    turn("spine_02", x=7 + wave(t))
    turn("spine_03", y=-5)
    turn("neck_01", x=8, y=22)
    turn("head", x=10, y=26 + twitch)
    turn("upperarm_r", y=-40)
    turn("upperarm_l", y=40)
    turn("lowerarm_r", x=-6)
    turn("lowerarm_l", x=-3)
    fingers("r", 14)
    fingers("l", -14)


for name, frames, pose_at in (("Press", 48, press), ("Stare", 72, stare), ("Lift", 120, lift), ("Walk", 30, walk), ("Run", 16, run), ("Sit", 96, sit), ("Grab", 36, grab), ("WalkHome", 28, walk_home), ("Stand", 96, stand), ("Farewell", 72, farewell)):
    rest()
    make(name, frames, pose_at)
rest()


def export():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_animations=True,
                              export_animation_mode='ACTIONS', export_vertex_color='ACTIVE', export_image_format='WEBP',
                              export_image_quality=80, export_skins=True, export_morph=True, export_morph_normal=True, export_morph_animation=False, export_optimize_animation_size=True)
    print("glb", round(os.path.getsize(OUT) / 1e6, 2), "MB")


export()
bpy.ops.wm.save_mainfile()  # the actions too
