// How sharp the picture may be on this machine. It starts at the best and steps down while frames take too long; it never
// climbs back, so the picture does not change to and fro. Plain logic, no picture.
export const QUALITIES = [
  { most: 2, samples: 4, corners: true }, // most: pixels per CSS pixel, samples: smoothing of edges, corners: the soft dark in them
  { most: 1.25, samples: 4, corners: true },
  { most: 1, samples: 2, corners: true },
  { most: 1, samples: 2, corners: false },
  { most: 0.8, samples: 0, corners: false },
];
const TOO_SLOW = 0.026; // seconds a frame
const LOOK_AT = 30; // frames, judged by the one in the middle: a single hiccup does not count
const SETTLE = 12; // frames left out after a change

/**
 * onChange(quality) is called for every step down. Returns { quality, settle(measure), note(seconds of a frame) }: settle once
 * before the game, as a step down while playing makes the picture stop for a moment; note then watches every frame.
 */
export function createQuality(onChange) {
  let step = 0;
  let toSkip = SETTLE;
  let times = [];
  const chooser = { quality: QUALITIES[0], settle, note };

  /** measure() draws at the quality of now and returns the seconds a frame takes. */
  function settle(measure) {
    while (step < QUALITIES.length - 1 && measure() > TOO_SLOW) stepDown();
  }

  function stepDown() {
    step += 1;
    toSkip = SETTLE;
    chooser.quality = QUALITIES[step];
    onChange(chooser.quality);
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
    if (middle > TOO_SLOW && step < QUALITIES.length - 1) stepDown();
  }

  return chooser;
}
