# Poses the cricketer from a few plain facts per frame: where the hips, chest, feet, hands and bat are. The limbs are solved
# from those, so feet stay on the ground and both hands stay on the bat. Used by moves.py, inside Blender.
# World: the bowler's end is -Y, the leg side of a right-handed batter +X, up +Z.
import math
from mathutils import Matrix, Vector

FINGERS = ("index", "middle", "ring", "pinky")
TOP_HAND, BOTTOM_HAND = -0.075, 0.045  # along the bat from its bone: the left hand nearer the knob, the right nearer the blade
GRIP_SLANT = math.radians(40)  # the handle runs slantwise through the fist
FIST = 0.088  # wrist to the middle of the closed fist
PALM = {"l": -165, "r": -15}  # degrees round the handle from the face of the bat: the back of the top hand looks at the bowler, and the palm of the bottom one
EASY_BEND = 45  # degrees a wrist bends without strain


def frame(main, second):
    """The axes of a thing whose main direction is kept and whose second is squared up to it."""
    x = main.normalized()
    z = x.cross(second).normalized()
    return Matrix((x, z.cross(x), z)).transposed()


def turned(main0, second0, main, second):
    """The turn that takes one pair of directions to another."""
    return frame(main, second) @ frame(main0, second0).transposed()


def upright(yaw, up):
    """Turn a body part that stands upright facing -Y: yaw in degrees (positive to his left), then lean along up."""
    face = Vector((math.sin(math.radians(yaw)), -math.cos(math.radians(yaw)), 0))
    return turned(Vector((0, 0, 1)), Vector((0, -1, 0)), Vector(up), face)


class Body:
    def __init__(self, rig):
        self.rig = rig
        self.rest = {b.name: b.matrix_local.copy() for b in rig.data.bones}
        self.head = {b.name: b.head_local.copy() for b in rig.data.bones}
        self.parent = {b.name: b.parent.name if b.parent else None for b in rig.data.bones}
        self.order = [b.name for b in rig.data.bones]  # parents come first
        self.held = {}  # elbow and palm of each arm in the frame before, so that nothing jumps
        self.misses = {}  # the farthest each hand and foot fell short of its goal, to tune the moves by

    def pose(self, p):
        """p: the facts of one frame (see moves.py). Returns bone -> its matrix in the rig."""
        turn, at = {"Root": Matrix.Identity(3)}, {"Root": Vector((0, 0, 0))}

        def place(name, delta):
            up = self.parent[name]
            at[name] = at[up] + turn[up] @ (self.head[name] - self.head[up])
            turn[name] = delta

        hips, chest = upright(p["hips_yaw"], p["hips_up"]), upright(p["chest_yaw"], p["chest_up"])
        at["pelvis"], turn["pelvis"] = Vector(p["hips"]), hips
        a, b = hips.to_quaternion(), chest.to_quaternion()
        for name, share in (("spine_01", 0.3), ("spine_02", 0.65), ("spine_03", 1.0)):
            place(name, a.slerp(b, share).to_matrix())
        # the neck shares the way from the chest to where he looks
        place("neck_01", chest)
        gaze = Vector(p["look"]) - (at["neck_01"] + Vector((0, 0, 0.12)))
        head = turned(Vector((0, -1, 0)), Vector((0, 0, 1)), gaze, Vector((0, 0, 0.75)) + Vector(p["chest_up"]) * 0.25)
        turn["neck_01"] = b.slerp(head.to_quaternion(), 0.45).to_matrix()
        place("head", head)

        for side in "lr":
            self.leg(side, p, place, at, turn)
        if "bat" in p:
            at["bat"] = Vector(p["bat"])
            turn["bat"] = turned(Vector((0, 0, -1)), Vector((0, -1, 0)), Vector(p["bat_way"]), Vector(p["bat_face"]))
        for side in "lr":
            self.arm(side, p, place, at, turn)
        for name in self.order:
            if name not in at:
                place(name, turn[self.parent[name]])
        return {n: Matrix.Translation(at[n]) @ (turn[n] @ self.rest[n].to_3x3()).to_4x4() for n in self.order}

    def two_bones(self, name, start, a, b, goal, pole):
        """Directions of two linked bones, a and b long, from start to goal, bending towards the pole."""
        way = goal - start
        far = way.length
        reach = min(far, (a + b) * 0.998)
        if name:
            self.misses[name] = max(self.misses.get(name, 0), far - reach)
        way.normalize()
        side = (pole - way * pole.dot(way)).normalized()
        cos = max(-1, min(1, (a * a + reach * reach - b * b) / (2 * a * reach)))
        first = way * cos + side * math.sqrt(1 - cos * cos)
        second = (way * reach - first * a).normalized()
        return first, second

    def leg(self, side, p, place, at, turn):
        thigh, calf, foot, ball = (f"{n}_{side}" for n in ("thigh", "calf", "foot", "ball"))
        place(thigh, turn["pelvis"])
        yaw, lift = math.radians(p[f"foot_{side}_yaw"]), math.radians(p[f"foot_{side}_lift"])
        toes = Vector((math.sin(yaw), -math.cos(yaw), 0))
        flat = turned(Vector((0, -1, 0)), Vector((0, 0, 1)), toes, Vector((0, 0, 1)))
        solid = Matrix.Rotation(lift, 3, flat @ Vector((1, 0, 0))) @ flat  # a lifted heel tips the foot about its ball
        ball_at = Vector(p["foot_" + side]) + Vector((0, 0, self.head[ball].z))
        ankle = ball_at + solid @ (self.head[foot] - self.head[ball])
        u0, v0 = self.head[calf] - self.head[thigh], self.head[foot] - self.head[calf]
        knee = toes + turn["pelvis"] @ Vector((0, -0.6, 0)) + Vector(p.get(f"knee_{side}", (0, 0, 0)))
        first, second = self.two_bones("leg_" + side, at[thigh], u0.length, v0.length, ankle, knee)
        hinge0, hinge = Vector((1, 0, 0)), knee.cross(first)
        turn[thigh] = turned(u0, hinge0, first, hinge)
        place(calf, turned(v0, hinge0, second, hinge))
        place(foot, solid)
        place(ball, flat if lift > 0 else solid)  # the toes stay flat on the ground

    def arm(self, side, p, place, at, turn):
        clavicle, upper, lower, hand = (f"{n}_{side}" for n in ("clavicle", "upperarm", "lowerarm", "hand"))
        place(clavicle, turn["spine_03"])
        u0, v0 = self.head[lower] - self.head[upper], self.head[hand] - self.head[lower]
        long = u0.length + v0.length
        pole = Vector(p["elbow_" + side])
        holds = "bat" in p
        shoulder0 = self.head[upper] - self.head[clavicle]
        shoulder = at[clavicle] + turn[clavicle] @ shoulder0
        if holds:
            toe = Vector(p["bat_way"]).normalized()
            fist = Vector(p["bat"]) + toe * (TOP_HAND if side == "l" else BOTTOM_HAND)
            wrist = fist + (shoulder - fist).normalized() * FIST
        else:
            wrist = Vector(p["wrist_" + side])
        need = (wrist - shoulder).length - long * (0.88 if holds else 0.93)
        if need > 0:  # a far reach takes the shoulder along
            turn[clavicle] = self.swing(turn[clavicle], shoulder0, wrist - at[clavicle], min(need, 0.12))
        place(upper, turn[clavicle])
        if holds:
            wrist, along, thumb, pole = self.hold(side, at[upper], u0.length, v0.length, fist, toe, turn["bat"] @ self.rest["bat"].to_3x3(), pole)
        first, second = self.two_bones("arm_" + side, at[upper], u0.length, v0.length, wrist, pole)
        hinge0, hinge = u0.cross(v0), first.cross(second)
        if hinge.length < 0.05:
            hinge = pole.cross(first)  # a straight arm: as if it bent a little towards the pole
        turn[upper] = turned(u0, hinge0, first, hinge)
        place(lower, turned(v0, hinge0, second, hinge))
        knuckles = (self.head["index_01_" + side] + self.head["pinky_01_" + side]) / 2 - self.head[hand]
        spread = (self.head["index_01_" + side] - self.head["pinky_01_" + side]).normalized()
        if holds:
            place(hand, turned(knuckles, spread, along, thumb))
            # the forearm takes a third of the wrist's twist
            twist = turn[lower].to_quaternion().slerp(turn[hand].to_quaternion(), 0.35).to_matrix()
            turn[lower] = turned(twist @ v0, twist @ hinge0, second, twist @ hinge0) @ twist
        else:
            place(hand, turn[lower])
        curl = p.get("curl_" + side, 1.0 if holds else 0.3) * (-1 if side == "l" else 1)
        for finger in FINGERS:
            total = 0
            for k, bend in ((1, 62), (2, 78), (3, 45)):
                total += math.radians(bend) * curl
                place(f"{finger}_0{k}_{side}", turn[hand] @ Matrix.Rotation(total, 3, spread))
        for k, bend in ((1, 12), (2, 28), (3, 35)):
            place(f"thumb_0{k}_{side}", turn[hand] @ Matrix.Rotation(math.radians(bend) * curl, 3, spread))

    def hold(self, side, shoulder, a, b, fist, toe, bat, pole):
        """The least strained way to hold the bat: tries turns of the elbow and of the palm round the handle, close to the frame before."""
        before = self.held.get(side)
        steps = (-18, -9, -4, 0, 4, 9, 18) if before else range(-60, 61, 10)
        elbow0, palm0 = before or (0, PALM[side])
        best = None
        for palm in (palm0 + s for s in steps):
            level = bat @ Vector((math.sin(math.radians(palm)), 0, math.cos(math.radians(palm))))
            along = toe * math.sin(GRIP_SLANT) + level * math.cos(GRIP_SLANT)
            wrist = fist - along * FIST
            way = (wrist - shoulder).normalized()
            short = max(0, (wrist - shoulder).length - (a + b) * 0.995)
            for elbow in (elbow0 + s for s in steps):
                turned_pole = Matrix.Rotation(math.radians(elbow), 3, way) @ pole
                _, second = self.two_bones(None, shoulder, a, b, wrist, turned_pole)
                bend = math.degrees(second.angle(along))
                cost = (max(0, bend - EASY_BEND) / 25) ** 2 + (elbow / 50) ** 2 + ((palm - PALM[side]) / 35) ** 2 + (short / 0.01) ** 2
                if before:
                    cost += ((elbow - elbow0) / 25) ** 2 + ((palm - palm0) / 25) ** 2
                if best is None or cost < best[0]:
                    thumb = toe * math.cos(GRIP_SLANT) - level * math.sin(GRIP_SLANT)
                    best = (cost, elbow, palm, wrist, along, thumb, turned_pole)
        self.held[side] = best[1:3]
        return best[3:]

    def swing(self, now, bone, goal, metres):
        """Turn a bone towards a goal, moving its far end by so many metres at most."""
        have = now @ bone
        axis = have.cross(goal)
        if axis.length < 1e-5:
            return now
        return Matrix.Rotation(min(have.angle(goal), metres / bone.length), 3, axis) @ now

    def key(self, frame_number, matrices):
        """Write one frame of the current action."""
        for name in self.order:
            up = self.parent[name]
            base = matrices[up] @ self.rest[up].inverted() @ self.rest[name] if up else self.rest[name]
            basis = base.inverted() @ matrices[name]
            bone = self.rig.pose.bones[name]
            spin = basis.to_quaternion()
            if frame_number and spin.dot(bone.rotation_quaternion) < 0:
                spin.negate()  # else the bone spins the long way round between two frames
            bone.rotation_mode = "QUATERNION"
            bone.rotation_quaternion = spin
            bone.keyframe_insert("rotation_quaternion", frame=frame_number)
            if name in ("pelvis", "bat"):
                bone.location = basis.to_translation()
                bone.keyframe_insert("location", frame=frame_number)
