# The moves of the fielders and of the runners, all on the spot: the game moves the man. Used by moves.py; facts as in body.py.
# Seconds the game knows of: Run and RunBat are one loop of two steps at 6 metres a second; Pick has the ball at 0.35 and throws at
# 0.95; the catches have it at 0.4.
STEP = 0.3  # seconds from one foot to the other
STANCE = 0.15  # seconds a foot is on the ground


def steps(side):
    """One foot over the loop and a little past both ends: under him it goes back as fast as he runs."""
    x = 0.06 if side == "l" else -0.06
    place, lift = {}, {}
    first = -STANCE / 2 - 4 * STEP + (0 if side == "l" else STEP)
    for n in range(4):
        t = first + n * 2 * STEP
        place.update({t: (x, -0.42, 0), t + STANCE: (x, 0.48, 0), t + 0.3: (x, 0.42, 0.42), t + 0.46: (x, -0.28, 0.3)})
        lift.update({t: 0, t + STANCE * 0.5: 0, t + STANCE: 48, t + 0.3: 95, t + 0.46: 25})
    return place, lift


def swinging(a, b):
    """a at the middle of the left foot's step, b at the right one's, over and over."""
    return {n * STEP: (a if n % 2 == 0 else b) for n in range(-3, 6)}


def running(has_bat):
    left, left_lift = steps("l")
    right, right_lift = steps("r")
    move = {
        "hips": {0: (0, 0, 0.88), 0.15: (0, 0, 0.95), 0.3: (0, 0, 0.88), 0.45: (0, 0, 0.95), 0.6: (0, 0, 0.88)},
        "hips_yaw": swinging(-7, 7), "hips_up": {0: (0, -0.12, 1), 0.6: (0, -0.12, 1)}, "chest_yaw": swinging(11, -11), "chest_up": {0: (0, -0.24, 1), 0.6: (0, -0.24, 1)},
        "look": {0: (0, -20, 1.3), 0.6: (0, -20, 1.3)},
        "foot_l": left, "foot_l_lift": left_lift, "foot_l_yaw": {0: 3, 0.6: 3}, "foot_r": right, "foot_r_lift": right_lift, "foot_r_yaw": {0: -3, 0.6: -3},
        "elbow_l": {0: (0.5, 1, -0.3), 0.6: (0.5, 1, -0.3)}, "elbow_r": {0: (-0.5, 1, -0.3), 0.6: (-0.5, 1, -0.3)},
    }
    if has_bat:  # both hands on it, across his body
        move.update({"bat": swinging((-0.1, -0.38, 1.12), (0.0, -0.4, 1.12)), "bat_way": swinging((0.75, -0.3, -0.45), (0.68, -0.42, -0.5)), "bat_face": swinging((0.2, -1, 0.5), (0.3, -1, 0.5))})
        move["elbow_l"], move["elbow_r"] = {0: (1, 0.5, -0.6), 0.6: (1, 0.5, -0.6)}, {0: (-1, 0.5, -0.5), 0.6: (-1, 0.5, -0.5)}
    else:  # the arm goes forward with the other leg
        move.update({"wrist_l_from_hips": swinging((0.24, 0.02, 0.1), (0.2, 0.02, 0.12)), "wrist_r_from_hips": swinging((-0.2, 0.02, 0.12), (-0.24, 0.02, 0.1))})
        for n in range(-2, 4):
            is_left = n % 2 == 0  # just after the left foot's step the right leg comes forward, and the left arm with it
            move["wrist_l_from_hips"][n * STEP + 0.15] = (0.17, -0.36, 0.36) if is_left else (0.27, 0.32, 0.12)
            move["wrist_r_from_hips"][n * STEP + 0.15] = (-0.27, 0.32, 0.12) if is_left else (-0.17, -0.36, 0.36)
    return move


def still(value, end):
    return {0: value, end: value}


def picking():
    """Down on the ball, up, and a throw over the shoulder."""
    end = 1.6
    return {
        "hips": {0: (0, 0.1, 0.9), 0.2: (0, 0.02, 0.66), 0.35: (0, -0.05, 0.52), 0.5: (0, -0.06, 0.68), 0.72: (0, 0.02, 0.92), 0.95: (0, -0.22, 0.93), 1.2: (0, -0.34, 0.9), end: (0, -0.34, 0.93)},
        "hips_yaw": {0: 0, 0.35: 12, 0.72: -62, 0.95: -5, 1.15: 22, end: 0}, "hips_up": {0: (0, -0.15, 1), 0.35: (0, -0.65, 1), 0.72: (0.05, 0.05, 1), 0.95: (0.08, -0.15, 1), 1.2: (0, -0.4, 1), end: (0, -0.05, 1)},
        "chest_yaw": {0: 0, 0.35: 20, 0.72: -82, 0.95: 12, 1.12: 45, end: 5}, "chest_up": {0: (0, -0.3, 1), 0.35: (0, -1.7, 1), 0.5: (0, -1, 1), 0.72: (-0.1, 0.18, 1), 0.95: (0.25, -0.25, 1), 1.15: (0.1, -0.8, 1), end: (0, -0.1, 1)},
        "look": {0: (0, -2, 0.1), 0.35: (-0.1, -0.9, 0), 0.6: (0, -20, 1.4), end: (0, -20, 1.4)},
        "foot_l": {0: (0.13, 0.1, 0), 0.12: (0.13, -0.15, 0.08), 0.22: (0.14, -0.42, 0), 0.6: (0.14, -0.42, 0), 0.72: (0.14, -0.5, 0.08), 0.84: (0.13, -0.66, 0), end: (0.13, -0.66, 0)},
        "foot_l_lift": {0: 0, 0.12: 15, 0.22: 0, 0.6: 0, 0.72: 10, 0.84: 0, end: 0}, "foot_l_yaw": still(4, end),
        "foot_r": {0: (-0.13, 0.35, 0), 0.95: (-0.13, 0.35, 0), 1.12: (-0.13, -0.05, 0.12), 1.3: (-0.14, -0.5, 0), end: (-0.14, -0.5, 0)},
        "foot_r_lift": {0: 30, 0.35: 50, 0.6: 15, 0.72: 0, 0.88: 25, 0.95: 45, 1.12: 40, 1.3: 0, end: 0}, "foot_r_yaw": {0: -10, 0.45: -15, 0.72: -65, 0.95: -45, 1.2: -8, end: -8},
        "wrist_l_from_hips": {0: (0.25, -0.2, 0.05), 0.35: (0.12, -0.5, -0.3), 0.55: (0.15, -0.35, 0.15), 0.74: (0.1, -0.5, 0.62), 0.95: (0.28, -0.1, 0.25), 1.15: (0.28, 0.25, 0.2), end: (0.25, -0.05, 0.02)},
        "wrist_r_from_hips": {0: (-0.22, -0.15, 0.05), 0.35: (-0.08, -0.52, -0.4), 0.55: (-0.12, -0.3, 0.2), 0.72: (-0.28, 0.5, 0.55), 0.82: (-0.42, 0.3, 0.82), 0.95: (-0.3, -0.32, 0.88), 1.05: (0.0, -0.62, 0.45), 1.18: (0.24, -0.4, 0.02), end: (-0.2, -0.1, 0.02)},
        "elbow_l": still((0.9, 0.5, -0.4), end), "elbow_r": {0: (-0.9, 0.6, -0.3), 0.6: (-0.9, 0.6, -0.2), 0.8: (-1, 0.1, -0.1), 1: (-0.9, 0.3, 0.2), end: (-0.8, 0.6, -0.4)},
        "curl_r": {0: 0.2, 0.33: 0.25, 0.42: 0.7, 0.93: 0.7, 1.0: 0.15, end: 0.35}, "curl_l": still(0.3, end),
    }


def catching(hips_z, lean, wrist, look_z):
    """Both hands to the ball, in to the chest, then up with it for all to see."""
    end = 2.0
    x, y, z = wrist
    give = (x, y + 0.08, z - 0.08)

    def both(keys):
        return {t: v for t, v in keys.items()}, {t: (-a, b, c) for t, (a, b, c) in keys.items()}
    left, right = both({0: (0.25, -0.25, 0.1), 0.28: (x + 0.03, y, z), 0.4: wrist, 0.52: give, 0.8: (0.07, -0.26, 0.34)})
    left.update({1.15: (0.3, -0.2, 0.5), end: (0.42, -0.12, 0.72)})
    right.update({1.15: (-0.22, -0.1, 0.95), end: (-0.24, -0.05, 1.08)})
    return {
        "hips": {0: (0, 0, 0.88), 0.4: (0, -0.02, hips_z), 0.55: (0, 0, hips_z - 0.04), 0.95: (0, 0, 0.93), end: (0, 0, 0.965)}, "hips_yaw": still(0, end),
        "hips_up": {0: (0, -0.2, 1), 0.4: (0, -lean * 0.45, 1), 0.95: (0, -0.02, 1), end: (0, 0.04, 1)}, "chest_yaw": still(0, end), "chest_up": {0: (0, -0.35, 1), 0.4: (0, -lean, 1), 0.95: (0, -0.05, 1), end: (0, 0.1, 1)},
        "look": {0: (0, -8, look_z * 2), 0.3: (0, -1.2, look_z), 0.55: (0, -1.2, look_z), 0.95: (0, -20, 2), end: (0, -20, 2.5)},
        "foot_l": still((0.19, -0.12, 0), end), "foot_r": still((-0.19, 0.06, 0), end), "foot_l_lift": still(0, end), "foot_r_lift": still(0, end), "foot_l_yaw": still(12, end), "foot_r_yaw": still(-14, end),
        "wrist_l_from_hips": left, "wrist_r_from_hips": right,
        "elbow_l": still((0.9, 0.4, -0.7), end), "elbow_r": still((-0.9, 0.4, -0.7), end),
        "curl_l": {0: 0.1, 0.38: 0.1, 0.46: 0.55, end: 0.9}, "curl_r": {0: 0.1, 0.38: 0.1, 0.46: 0.6, end: 0.6},
    }


FIELDING = {
    "Run": running(False), "RunBat": running(True), "Pick": picking(),
    "CatchHigh": catching(0.95, 0.02, (0.06, -0.24, 1.02), 2.2), "Catch": catching(0.9, 0.2, (0.06, -0.44, 0.36), 1.3), "CatchLow": catching(0.56, 0.95, (0.06, -0.52, -0.1), 0.4),
}
