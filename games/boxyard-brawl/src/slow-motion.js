// A short slow moment when the player wrecks someone. It only changes how fast the steps are played, not the steps.
const SLOW = { time: 0.6, back: 0.25, share: 0.35 }; // seconds it lasts, seconds of it spent speeding up again, share of full speed

export function createSlowMotion() {
  let left = 0;
  return {
    start() { left = SLOW.time; },
    /** Real seconds in, game seconds out. */
    step(dt) {
      left = Math.max(0, left - dt);
      const slowness = Math.min(1, left / SLOW.back);
      return dt * (1 - (1 - SLOW.share) * slowness);
    },
  };
}
