# A smooth curve through the key moments of a move.


def smooth(keys, t, is_loose, holds=()):
    """The value at second t on a curve through the keys. is_loose: swing through the keys; else settle on each. At `holds` it stops."""
    times = sorted(keys)
    values = [keys[k] if isinstance(keys[k], tuple) else (keys[k],) for k in times]
    if t <= times[0]:
        return values[0]
    if t >= times[-1]:
        return values[-1]
    i = max(k for k in range(len(times) - 1) if times[k] <= t)
    step = times[i + 1] - times[i]
    u = (t - times[i]) / step

    def slope(k, c):
        if k in (0, len(times) - 1) or times[k] in holds:
            return 0
        a, b = times[k] - times[k - 1], times[k + 1] - times[k]
        before, after = (values[k][c] - values[k - 1][c]) / a, (values[k + 1][c] - values[k][c]) / b
        if is_loose:
            return (before * b + after * a) / (a + b)
        return 0 if before * after <= 0 else 2 * before * after / (before + after)

    out = []
    for c in range(len(values[0])):
        a, b, m, n = values[i][c], values[i + 1][c], slope(i, c) * step, slope(i + 1, c) * step
        out.append(a + u * (m + u * (3 * (b - a) - 2 * m - n + u * (2 * (a - b) + m + n))))
    return tuple(out)
