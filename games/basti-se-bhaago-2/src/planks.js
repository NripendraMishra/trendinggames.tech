// What an old bridge does under a car: it groans as the car rolls from one panel onto the next, and gives way where it is
// broken. Plain logic, no Three.js.
const EVERY = 5; // metres

/** road: the one the car is on. Returns { step(car): [{ name: 'creaks' or 'breaks', kind: 'bridge' }], goTo(carS) }. */
export function createPlanks(road) {
  let last = 0; // metres along

  function goTo(carS) {
    last = carS;
  }

  function step({ s }) {
    const from = last;
    last = s;
    const has = (place) => from < place && s >= place;
    if (has(road.breaksAt - 2)) return [{ name: 'breaks', kind: 'bridge' }];
    const isNext = road.bridgeAt(s) > 0.5 && Math.floor(s / EVERY) > Math.floor(from / EVERY);
    return isNext ? [{ name: 'creaks', kind: 'bridge' }] : [];
  }
  return { step, goTo };
}
