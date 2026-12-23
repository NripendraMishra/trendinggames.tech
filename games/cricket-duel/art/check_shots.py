# Measures every shot: does the bat go through the stumps, the head, the body or a leg; do the hands stay on it; do planted
# feet slide. Usage: blender -b moves.blend --python check_shots.py
import bpy, math, os, sys
from mathutils import Vector
from mathutils.geometry import intersect_line_line

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shots import SHOTS

BLADE = (0.24, 0.80)  # from between the hands to the shoulder and the toe of the bat
HALF_WIDTH, HALF_DEPTH = 0.054, 0.025
STUMP_TOP, STUMPS_Y, STUMP_HALF = 0.72, 1.22, 0.13
# the least room it must have, in metres; pads and cloth give a little
ROOM = {"stumps": 0.02, "ground": -0.01}
ROOM_AT_BODY = -0.03
MOST_SLIP = 0.05  # of a hand along the handle
MOST_OPEN = 0.03  # from the knuckles to the middle of the handle
MOST_TURN = 45  # degrees a hand turns round the bat in one frame
MOST_BENT = 95  # degrees between forearm and hand
rig = bpy.data.objects["Player"]


def gap(a, b, c, d):
    """The shortest way between two pieces of line."""
    best = min(min((p - near(p, c, d)).length for p in (a, b)), min((p - near(p, a, b)).length for p in (c, d)))
    hit = intersect_line_line(a, b, c, d)
    if hit:
        p, q = hit
        if 0 <= (p - a).dot(b - a) <= (b - a).length_squared and 0 <= (q - c).dot(d - c) <= (d - c).length_squared:
            best = min(best, (p - q).length)
    return best


def near(p, a, b):
    way = b - a
    return a + way * max(0, min(1, (p - a).dot(way) / way.length_squared))


def bone(name, end="head"):
    return getattr(rig.pose.bones[name], end).copy()


bad = 0
for name in SHOTS:
    rig.animation_data.action = bpy.data.actions[name]
    worst, slid, last = {}, {}, {}
    grip0, grip, opened, spin, bent, turns = None, 0, (0, 0), (0, 0), (0, 0), {}
    bpy.context.scene.frame_set(0)
    flat = {s: bone("ball_" + s).z for s in "lr"}
    for f in range(133):
        bpy.context.scene.frame_set(f)
        bat = rig.pose.bones["bat"].matrix
        way = ((bat @ Vector((0, 1, 0))) - bat.translation).normalized()
        a, b = bat.translation + way * BLADE[0], bat.translation + way * BLADE[1]
        head = bone("head") + Vector((0, 0, 0.12))
        things = {
            "head": ((head, head + Vector((0, 0, 0.02))), 0.13), "body": ((bone("spine_01"), bone("neck_01")), 0.13),
            **{f"thigh_{s}": ((bone("thigh_" + s), bone("calf_" + s)), 0.075) for s in "lr"},
            **{f"shin_{s}": ((bone("calf_" + s), bone("foot_" + s)), 0.085) for s in "lr"},
        }
        gaps = {k: gap(a, b, *line) - thick - HALF_DEPTH for k, (line, thick) in things.items()}
        for x in (-STUMP_HALF + 0.018, 0, STUMP_HALF - 0.018):
            gaps["stumps"] = min(gaps.get("stumps", 9), gap(a, b, Vector((x, STUMPS_Y, 0)), Vector((x, STUMPS_Y, STUMP_TOP))) - HALF_WIDTH - 0.018)
        gaps["ground"] = b.z
        for k, v in gaps.items():
            if v < worst.get(k, (9,))[0]:
                worst[k] = (v, round(f / 60 - 1.1, 2))
        hands = [(bat.inverted() @ bone("middle_01_" + s)).y for s in "lr"]
        grip0 = grip0 or hands
        grip = max(grip, *(abs(h - g) for h, g in zip(hands, grip0)))
        for s in "lr":
            second = round(f / 60 - 1.1, 2)
            knuckle = bat.inverted() @ bone("middle_01_" + s)
            opened = max(opened, (Vector((knuckle.x, knuckle.z)).length, second))
            turn = (bat.inverted() @ rig.pose.bones["hand_" + s].matrix).to_quaternion()
            if s in turns:
                angle = math.degrees(turn.rotation_difference(turns[s]).angle)
                spin = max(spin, (round(min(angle, 360 - angle)), second))
            turns[s] = turn
            bent = max(bent, (round(math.degrees((bone("hand_" + s) - bone("lowerarm_" + s)).angle(bone("middle_01_" + s) - bone("hand_" + s)))), second))
        for s in "lr":  # a foot is planted while its ball is on the ground in both frames
            at = bone("ball_" + s)
            if s in last and max(at.z, last[s].z) < flat[s] + 0.004:
                slid[s] = slid.get(s, 0) + (at - last[s]).to_2d().length
            last[s] = at
    faults = {k: v for k, v in worst.items() if v[0] < ROOM.get(k, ROOM_AT_BODY)}
    bad += bool(faults) or grip > MOST_SLIP or opened[0] > MOST_OPEN or spin[0] > MOST_TURN or bent[0] > MOST_BENT
    print("SHOT", name.ljust(14), "through:", {k: (round(-v[0] * 100), v[1]) for k, v in faults.items()} or "nothing", "| hand along the bat", round(grip * 100, 1), "cm | open", round(opened[0] * 100, 1), "cm", opened[1], "| turn", *spin, "| wrist bent", *bent, "| stumps", round(worst["stumps"][0] * 100), "cm away | feet slide", {k: round(v * 100, 1) for k, v in slid.items()})
print("SHOTS", "ok" if not bad else f"{bad} at fault")
