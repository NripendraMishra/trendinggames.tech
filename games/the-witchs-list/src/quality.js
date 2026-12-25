// How sharp the picture may be on this machine: nearly all the work here is per pixel. It starts at the best and steps down while
// frames take too long; it never climbs back, so the picture does not change to and fro. Plain logic, no picture.
export const SHARPNESS = [1.5, 1.25, 1, 0.85, 0.7]; // the most pixels per CSS pixel
const TOO_SLOW = 0.021; // seconds a frame
const OPEN_DOOR = 1.25; // so much more work is a second room behind an open door than the one that settle() draws
const LOOK_AT = 30; // frames, judged by the one in the middle: a single hiccup does not count
const SETTLE = 12; // frames left out after a change

/** onChange() is called after every step down. Returns { most, settle(measure), note(seconds of a frame) }: settle once before the game. */
export function createQuality(onChange) {
  let step = 0;
  let toSkip = SETTLE;
  let times = [];

  const canStepDown = () => step < SHARPNESS.length - 1;

  function stepDown() {
    step += 1;
    toSkip = SETTLE;
    onChange();
  }

  /** measure() draws at the sharpness of now and returns the seconds a frame takes. */
  function settle(measure) {
    while (canStepDown() && measure() * OPEN_DOOR > TOO_SLOW) stepDown();
  }

  function note(seconds) {
    if (toSkip > 0) {
      toSkip -= 1;
      return;
    }
    times.push(seconds);
    if (times.length < LOOK_AT) return;
    const middle = times.sort((a, b) => a - b)[LOOK_AT / 2];
    times = [];
    if (middle > TOO_SLOW * 1.3 && canStepDown()) stepDown(); // a screen of 50 or 60 pictures a second is not slow
  }

  return { get most() { return SHARPNESS[step]; }, settle, note };
}
