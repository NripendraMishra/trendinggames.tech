// Naina's wet footprints, straight across the road before a fork. Her feet are on backwards: the toes point towards the
// wrong road, and she went the other way. At the first fork the prints come while one looks, step after step, with nobody
// there to make them. Plain logic, no Three.js.
export const TRAIL = {
  steps: 5,
  seenFrom: 38, // metres before a trail at which she starts to walk: it ends while it is still well ahead of the car
  perStep: 0.3, // seconds
};

/** forks: the course's. Returns { list: [{ s, side (the toes point there: -1 left, 1 right), walks, shown (steps so far) }], step(dt, carS), goTo(carS) }. */
export function createTrails(forks = []) {
  const list = forks.flatMap(({ at, side, trails = [], walks = false }) => trails.map((before) => ({ s: at - before, side, walks, age: 0, shown: 0 })));

  const isBegun = (trail, carS) => carS > trail.s - TRAIL.seenFrom;

  function goTo(carS) {
    for (const trail of list) Object.assign(trail, { age: 0, shown: trail.walks && carS < trail.s ? 0 : TRAIL.steps });
  }

  /** Returns what happened: [{ name: 'falls', kind: 'step' }]. */
  function step(dt, carS) {
    const events = [];
    for (const trail of list) {
      if (trail.shown === TRAIL.steps || !isBegun(trail, carS)) continue;
      trail.age += dt;
      const shown = Math.min(TRAIL.steps, Math.floor(trail.age / TRAIL.perStep));
      if (shown > trail.shown) events.push({ name: 'falls', kind: 'step' });
      trail.shown = shown;
    }
    return events;
  }

  goTo(0);
  return { list, step, goTo };
}
