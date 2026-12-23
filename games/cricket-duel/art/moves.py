# Writes all the cricketer's moves into the file. The shots are in shots.py; bowling and standing are here.
# Second 0 of a shot is bat on ball; second 0 of a delivery is the release.
# Usage: blender -b player.blend --python moves.py -- <out.blend>
import bpy, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from body import Body
from curve import smooth
from fielding import FIELDING
from shots import SHOTS, WAIT_ENDS

OUT = sys.argv[sys.argv.index("--") + 1]
FPS = 60
bpy.context.scene.render.fps = FPS

# Bowling, right arm. The run comes down -Y; the front foot lands at y = 0. landings: side, second, place along the run. leaves: when
# a foot stays longer than an ordinary step. first: when each foot leaves the mark. stride, leap: how high a foot comes and how far its heel
# tips. slow: how much longer the turn of the arm takes than a fast bowler's; arms: how far they swing in the run; bend: how far he leans.
FAST = {
    "landings": (("l", -2.62, 12.35), ("r", -2.24, 11.25), ("l", -1.9, 9.95), ("r", -1.58, 8.5), ("l", -1.27, 6.95), ("r", -0.97, 5.3),
                 ("l", -0.66, 3.55), ("r", -0.27, 1.35), ("l", -0.11, 0.0), ("r", 0.33, -1.45), ("l", 0.72, -2.5), ("r", 1.1, -3.0), ("l", 1.4, -3.1)),
    "leaves": {("l", -0.11): 0.4, ("r", -0.27): -0.06, ("r", 0.33): 0.78, ("l", 0.72): 1.1},
    "step": 0.15, "start": 13.1, "first": {"l": -2.95, "r": -2.55}, "stride": (0.24, 60), "leap": (0.36, 82),
    "hips": {-3.6: (0, 13.1, 0.96), -2.95: (0, 13.05, 0.94), -2.62: (0, 12.55, 0.91), -2.24: (0, 11.5, 0.93), -1.9: (0, 10.2, 0.93), -1.58: (0, 8.75, 0.93), -1.27: (0, 7.2, 0.93), -0.97: (0, 5.55, 0.93),
             -0.66: (0, 3.8, 0.91), -0.46: (0, 2.65, 1.06), -0.27: (0, 1.5, 0.93), -0.2: (0, 1.08, 0.89), -0.11: (0, 0.62, 0.92), 0: (0, 0.2, 0.95), 0.15: (0.02, -0.35, 0.9), 0.33: (0.02, -1.0, 0.86), 0.72: (0, -2.15, 0.88), 1.1: (0, -2.75, 0.93), 1.7: (0, -3.0, 0.95)},
    "slow": 1, "arms": 1, "bend": 1,
}
SPIN = {
    "landings": (("l", -2.25, 5.35), ("r", -1.86, 4.6), ("l", -1.48, 3.75), ("r", -1.13, 2.8), ("l", -0.78, 1.8),
                 ("r", -0.33, 0.78), ("l", -0.13, 0.0), ("r", 0.36, -0.72), ("l", 0.8, -1.05), ("r", 1.15, -1.15)),
    "leaves": {("l", -0.78): -0.56, ("r", -0.33): -0.04, ("l", -0.13): 0.5, ("r", 0.36): 0.85},
    "step": 0.24, "start": 5.9, "first": {"l": -2.6, "r": -2.2}, "stride": (0.17, 45), "leap": (0.2, 50),
    "hips": {-3.6: (0, 5.9, 0.96), -2.6: (0, 5.85, 0.95), -2.25: (0, 5.45, 0.93), -1.86: (0, 4.75, 0.94), -1.48: (0, 3.92, 0.94), -1.13: (0, 3.0, 0.94), -0.78: (0, 2.0, 0.93), -0.55: (0, 1.42, 0.99),
             -0.33: (0, 0.92, 0.94), -0.13: (0, 0.42, 0.93), 0: (0, 0.18, 0.95), 0.18: (0.02, -0.16, 0.93), 0.4: (0.02, -0.52, 0.91), 0.8: (0, -0.95, 0.93), 1.2: (0, -1.12, 0.95), 1.7: (0, -1.15, 0.96)},
    "slow": 1.25, "arms": 0.6, "bend": 0.55,
}


def footwork(side, run):
    """The keys of one foot: standing, then swinging through to every landing."""
    x = 0.07 if side == "l" else -0.07
    start_y, first_leave = run["start"], run["first"][side]
    place, lift = {-3.6: (x, start_y, 0), first_leave: (x, start_y, 0)}, {-3.6: 0, first_leave - 0.15: 0, first_leave: 35}
    left_at, left_y = first_leave, start_y
    for s, t, y in run["landings"]:
        if s != side:
            continue
        middle = (left_at + t) / 2
        height, lift[middle] = run["leap" if t - left_at > 0.35 else "stride"]
        place[middle] = (x, (left_y + y) / 2 + 0.1, height)
        place[t], lift[t] = (x, y, 0), 0
        left_at, left_y = run["leaves"].get((s, t), t + run["step"]), y
        if t < 1.05:
            place[left_at], lift[left_at] = (x, y, 0), 42
    return place, lift


def bowling(run):
    left, left_lift = footwork("l", run)
    right, right_lift = footwork("r", run)
    arms, bend = run["arms"], run["bend"]

    def act(keys):
        """The delivery itself, as a fast bowler does it, stretched about the release to this bowler's pace."""
        return {(t * run["slow"] if -0.7 < t < 1 else t): value for t, value in keys.items()}

    def lean(keys):
        return {t: (x, y * bend, z) for t, (x, y, z) in act(keys).items()}

    swing = {"l": {-3.6: (0.24, -0.1, 0.02)}, "r": {-3.6: (-0.2, -0.22, 0.2)}}
    sway = {-3.6: 0}
    for side, t, _ in run["landings"]:
        if t < -0.7 * run["slow"] or t > 0.5:
            other = "r" if side == "l" else "l"
            out = 1 if side == "l" else -1
            swing[side][t] = (out * 0.28, 0.24 * arms, 0.12 * arms)
            swing[other][t] = (-out * (0.29 - 0.12 * arms), -0.34 * arms, 0.34 * arms)
            sway[t] = out * 12 * arms
    swing["r"].update(act({-0.66: (-0.16, -0.28, 0.42), -0.46: (-0.1, -0.3, 0.62), -0.33: (-0.2, -0.3, 0.3), -0.25: (-0.3, 0.02, -0.05), -0.17: (-0.32, 0.6, 0.2), -0.1: (-0.38, 0.75, 0.75),
                       -0.05: (-0.4, 0.3, 1.25), 0: (-0.32, -0.22, 1.3), 0.05: (-0.15, -0.8, 0.9), 0.12: (0.1, -0.75, 0.2), 0.22: (0.38, -0.35, -0.15), 0.4: (0.3, -0.2, 0.05)}))
    swing["l"].update(act({-0.66: (0.16, -0.25, 0.4), -0.46: (0.08, -0.4, 0.75), -0.27: (0.05, -0.45, 1.1), -0.18: (0.1, -0.6, 0.85), -0.1: (0.22, -0.55, 0.4), 0: (0.26, 0.0, 0.08), 0.12: (0.3, 0.4, 0.3), 0.3: (0.35, 0.3, 0.35)}))
    return {
        "hips": run["hips"],
        "hips_yaw": {**sway, **act({-0.66: -8, -0.46: -42, -0.27: -62, -0.11: -30, 0: 8, 0.15: 30, 0.4: 18, 1.7: 0})},
        "hips_up": lean({-3.6: (0, -0.03, 1), -2.4: (0, -0.14, 1), -0.8: (0, -0.1, 1), -0.46: (0.03, 0.06, 1), -0.11: (0.1, 0.05, 1), 0: (0.12, -0.12, 1), 0.15: (0.06, -0.4, 1), 0.5: (0.03, -0.25, 1), 1.7: (0, -0.03, 1)}),
        "chest_yaw": {**{t: -v for t, v in sway.items()}, **act({-0.66: -12, -0.46: -55, -0.27: -72, -0.14: -58, 0: 22, 0.12: 58, 0.3: 42, 0.6: 12, 1.7: 0})},
        "chest_up": lean({-3.6: (0, -0.06, 1), -2.4: (0, -0.24, 1), -0.8: (0, -0.16, 1), -0.46: (0.08, 0.12, 1), -0.27: (0.14, 0.2, 1), -0.11: (0.3, 0.1, 1), 0: (0.36, -0.3, 1), 0.13: (0.24, -1.0, 1), 0.3: (0.1, -0.8, 1), 0.7: (0, -0.25, 1), 1.7: (0, -0.06, 1)}),
        "look": {-3.6: (0, -19, 0.9), 1.7: (0, -19, 0.9)},
        "foot_l": left, "foot_l_lift": left_lift, "foot_l_yaw": {-3.6: 6, -0.3: 6, -0.11: -8, 1.7: 6},
        "foot_r": right, "foot_r_lift": right_lift, "foot_r_yaw": act({-3.6: -6, -0.6: -6, -0.3: -62, -0.06: -50, 0.3: -6, 1.7: -6}),
        "wrist_l_from_hips": swing["l"], "wrist_r_from_hips": swing["r"],
        "elbow_l": act({-3.6: (0.4, 1, -0.4), -0.6: (0.4, 1, -0.4), -0.3: (0.9, -0.2, -0.3), 0: (0.5, 1, 0), 1.7: (0.4, 1, -0.4)}),
        "elbow_r": act({-3.6: (-0.4, 1, -0.4), -0.5: (-0.6, 0.8, -0.4), -0.2: (-1, 0.2, 0), 0: (-1, 0.1, 0.2), 0.3: (-0.5, 0.6, 0.4), 1.7: (-0.4, 1, -0.4)}),
        "curl_r": {-3.6: 0.6, -0.02: 0.6, 0.03: 0.15, 1.7: 0.35}, "curl_l": {-3.6: 0.4, 1.7: 0.4},
    }


def waiting(hips_z, lean, wrist, width):
    """A loop of standing about: a slow shift of weight and a breath."""
    def there_and_back(a, b):
        return {0: a, 1.5: b, 3: a}
    x, y, z = wrist
    return {
        "hips": there_and_back((-0.012, 0.05, hips_z), (0.012, 0.05, hips_z - 0.008)), "hips_yaw": there_and_back(-2, 2),
        "hips_up": there_and_back((0, -lean * 0.5, 1), (0, -lean * 0.52, 1)), "chest_yaw": there_and_back(2, -2), "chest_up": there_and_back((0, -lean, 1), (0, -lean * 0.95, 1)),
        "look": there_and_back((0, -20, 1.0), (0.4, -20, 1.0)),
        "foot_l": {0: (width, -0.05, 0), 3: (width, -0.05, 0)}, "foot_r": {0: (-width, -0.05, 0), 3: (-width, -0.05, 0)},
        "foot_l_yaw": {0: 14, 3: 14}, "foot_r_yaw": {0: -14, 3: -14}, "foot_l_lift": {0: 0, 3: 0}, "foot_r_lift": {0: 0, 3: 0},
        "wrist_l_from_hips": there_and_back((x, y, z), (x, y, z - 0.01)), "wrist_r_from_hips": there_and_back((-x, y, z), (-x, y, z - 0.01)),
        "elbow_l": {0: (0.8, 0.8, -0.3), 3: (0.8, 0.8, -0.3)}, "elbow_r": {0: (-0.8, 0.8, -0.3), 3: (-0.8, 0.8, -0.3)},
    }


MOVES = {**SHOTS, "Bowl": bowling(FAST), "BowlSpin": bowling(SPIN), **FIELDING, "Ready": waiting(0.8, 0.62, (0.2, -0.42, -0.06), 0.27), "Stand": waiting(0.965, 0.05, (0.25, -0.03, -0.12), 0.13)}
LOOSE = {"bat", "bat_way", "bat_face", "wrist_l_from_hips", "wrist_r_from_hips"}  # these swing through their keys, the rest settles on each


rig = bpy.data.objects["Player"]
rig.animation_data_create()
body = Body(rig)
for name, move in MOVES.items():
    start, end = min(move["hips"]), max(move["hips"])
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    rig.animation_data.action = action
    body.misses, body.held = {}, {}
    holds = {WAIT_ENDS} if name in SHOTS else ()
    for f in range(round((end - start) * FPS) + 1):
        facts = {}
        for key, keys in move.items():
            value = smooth(keys, start + f / FPS, key in LOOSE, holds)
            facts[key] = value if len(value) > 1 else value[0]
        for side in "lr":
            if f"wrist_{side}_from_hips" in facts:
                facts[f"wrist_{side}"] = Vector(facts["hips"]) + Vector(facts[f"wrist_{side}_from_hips"])
        body.key(f, body.pose(facts))
    print("MOVE", name, f + 1, "frames; second 0 is frame", round(-start * FPS), "misses", {k: round(v, 3) for k, v in body.misses.items()})
bpy.ops.wm.save_as_mainfile(filepath=OUT)
