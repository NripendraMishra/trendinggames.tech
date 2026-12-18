// Keeps the game smooth on weak graphics chips: when frames come too slowly the picture is drawn at fewer pixels, and
// at more again when there is room. Plain logic, no Three.js.
const SHARPEST = 1.5; // canvas pixels per CSS pixel: more costs a lot and shows little at night
const SOFTEST = 0.7;
const TOO_SLOW = 42; // frames per second
const ROOM_TO_SPARE = 57;
const STEP = 1.15;
const CALM_CHECKS = 6; // good checks in a row before it goes sharper, so it does not swing back and forth

export function createSharpness(devicePixelRatio) {
  const most = Math.min(devicePixelRatio, SHARPEST);
  let ratio = Math.min(most, 1);
  let goodChecks = 0;

  /** framesPerSecond: the rate since the last check. Returns true when the ratio has changed. */
  function adjust(framesPerSecond) {
    const before = ratio;
    goodChecks = framesPerSecond >= ROOM_TO_SPARE ? goodChecks + 1 : 0;
    if (framesPerSecond < TOO_SLOW) ratio = Math.max(SOFTEST, ratio / STEP);
    if (goodChecks >= CALM_CHECKS) {
      ratio = Math.min(most, ratio * STEP);
      goodChecks = 0;
    }
    return ratio !== before;
  }

  return { ratio: () => ratio, adjust };
}
