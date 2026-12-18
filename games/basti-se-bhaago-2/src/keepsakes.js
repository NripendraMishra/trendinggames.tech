// Naina's five things: one lies on the road of each level but the last, and the car takes it by driving over it or close by.
// Which of them have been found is kept in collection.js. Plain logic, no Three.js.

/** In the order of the levels. What they are called is in the words. */
export const KEEPSAKES = ['payal', 'chunri', 'ticket', 'chitthi', 'photo'];
export const REACH = { along: 2.2, across: 1.3 }; // metres from the car's middle
const CHIMES = { from: 85, every: 1.1 }; // metres before it, seconds: it can be heard
export const SHOWN_FOR = 3.8; // seconds that a find is held up to the driver

/**
 * keepsake: the course's, { kind, s, offset, says }, or undefined. isTaken: it was found in an earlier game.
 * Returns { kind, s, offset, says, isTaken, age (seconds since it was taken), step(dt, car), putBack() }, or null.
 * step returns what happened. A try that starts further back does not bring it again: what is found stays found.
 */
export function createKeepsake(keepsake, isTaken = false) {
  if (!keepsake) return null;
  const side = Math.sign(keepsake.offset);
  const says = { ...keepsake.says, pan: side * 0.5 }; // her voice comes from where it lay
  const one = { ...keepsake, says, isTaken, age: Infinity, step, putBack };
  let sinceChime = CHIMES.every;

  function step(dt, car) {
    one.age += dt;
    const ahead = one.s - car.s;
    const isHeard = !one.isTaken && ahead > 0 && ahead < CHIMES.from;
    sinceChime = isHeard ? sinceChime + dt : CHIMES.every;
    const chimes = isHeard && sinceChime >= CHIMES.every;
    if (chimes) sinceChime = 0;
    if (one.isTaken || Math.abs(car.s - one.s) > REACH.along || Math.abs(car.offset - one.offset) > REACH.across) return chimes ? [{ name: 'chimes', kind: 'keepsake', pan: side * 0.6 }] : [];
    Object.assign(one, { isTaken: true, age: 0 });
    return [{ name: 'takes', kind: 'keepsake', of: one.kind }];
  }

  function putBack() {
    Object.assign(one, { isTaken: false, age: Infinity });
  }

  return one;
}

export const isShown = (keepsake) => !!keepsake && keepsake.age < SHOWN_FOR;
