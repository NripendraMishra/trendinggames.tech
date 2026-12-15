// Keeps the game smooth on a weak graphics chip: when frames take too long it draws fewer pixels. After a smooth
// while it tries more again; each try that fails doubles the wait for the next, so it does not keep jumping.
const SLOW_FRAME = 1 / 57; // seconds
const FRAMES = 100; // looked at together: a single hitch changes nothing
const STEP = 0.87;
const LEAST = 0.75; // of the screen's own sharpness
const FIRST_WAIT = 6; // smooth looks in a row before it tries more pixels

export function createSharpness(renderer) {
  const full = Math.min(devicePixelRatio, 2);
  let share = 1;
  let times = [];
  let smoothLooks = 0;
  let wait = FIRST_WAIT;
  let isFixed = false;
  renderer.setPixelRatio(full);

  function change(newShare) {
    share = Math.min(1, Math.max(LEAST, newShare));
    smoothLooks = 0;
    renderer.setPixelRatio(full * share);
  }

  return {
    /** isLow: the fewest pixels, always; else as many as the chip keeps up with. */
    setLow(isLow) {
      if (isLow === isFixed) return;
      isFixed = isLow;
      wait = FIRST_WAIT;
      change(isLow ? LEAST : 1);
    },
    /** dt: the real length of the last frame, in seconds. */
    step(dt) {
      if (isFixed) return;
      times.push(dt);
      if (times.length < FRAMES) return;
      const usual = times.sort((a, b) => a - b)[FRAMES / 2];
      times = [];
      if (usual > SLOW_FRAME) {
        if (share <= LEAST) return;
        wait *= 2;
        change(share * STEP);
      } else if (share < 1 && ++smoothLooks >= wait) {
        change(share / STEP);
      }
    },
  };
}
