// The mains: burning, stuttering out, dark, stuttering back. Plain logic, no picture.
const STUTTER_OUT = [[0, 1], [0.06, 0.25], [0.12, 0.9], [0.3, 0.8], [0.34, 0.1], [0.44, 0.55], [0.5, 0]]; // [seconds, brightness]
const STUTTER_BACK = [[0, 0], [0.05, 0.5], [0.1, 0.05], [0.42, 0.05], [0.46, 0.75], [0.56, 0.3], [0.7, 1.12], [1.1, 1]];
const DARK = 3.5; // seconds
const OUT_ENDS = STUTTER_OUT.at(-1)[0];
const DARK_ENDS = OUT_ENDS + DARK;
const BACK_ENDS = DARK_ENDS + STUTTER_BACK.at(-1)[0];

function brightnessAt(curve, time) {
  const next = curve.findIndex(([at]) => at > time);
  if (next < 0) return curve.at(-1)[1];
  if (next === 0) return curve[0][1];
  const [[t0, b0], [t1, b1]] = [curve[next - 1], curve[next]];
  return b0 + ((b1 - b0) * (time - t0)) / (t1 - t0);
}

/** Returns { cut(), step(dt), brightness (0 dark, 1 burning), isDark, isBurning }. */
export function createPower() {
  let since = null; // seconds since the cut, null while the mains are fine
  const power = { brightness: 1, isDark: false, isBurning: true, cut, step };

  function cut() {
    if (since === null) since = 0;
  }

  function step(dt) {
    if (since !== null) since += dt;
    if (since >= BACK_ENDS) since = null;
    power.isBurning = since === null;
    power.isDark = since !== null && since >= OUT_ENDS && since < DARK_ENDS;
    if (power.isBurning) power.brightness = 1;
    else if (power.isDark) power.brightness = 0;
    else power.brightness = since < OUT_ENDS ? brightnessAt(STUTTER_OUT, since) : brightnessAt(STUTTER_BACK, since - DARK_ENDS);
  }

  return power;
}
