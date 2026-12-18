// Is the car standing with its nose against something? Plain logic, no Three.js or DOM.
// It drives forward by itself and the brake never stops it: one that does not come forward is stuck, and only reverse helps.
const AFTER = 2; // seconds without getting anywhere
const FREE = 1.5; // metres: less is only a bounce off the rock

/** Returns { is(), step(dt, car, tries: it wants to go forward), reset() }. */
export function createStuck() {
  let from = null; // metres along, where it last got anywhere
  let lasts = 0; // seconds since then

  function reset() {
    from = null;
    lasts = 0;
  }

  function step(dt, car, tries) {
    if (!tries || from === null || Math.abs(car.s - from) > FREE) {
      from = car.s;
      lasts = 0;
    } else lasts += dt;
  }

  return { is: () => lasts > AFTER, step, reset };
}
