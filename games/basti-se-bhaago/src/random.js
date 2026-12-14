// A seeded random number generator: the same seed gives the same textures and the same village every visit
// (repeatable screenshots and checks).

/** Returns a function giving numbers in [0, 1). */
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
