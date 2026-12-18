// The brakes that fail on the way down, and what slows the car without them: heaps of gravel at the road's edge, and the
// hillside (or the barrier) scraped along. Plain logic, no Three.js or DOM.
// The course says where: brakes: { failAt (metres along), heaps: [{ s (its middle), side (-1 left, 1 right) }] }.
import { CAR } from './car.js';

export const HEAP = { length: 15, reaches: 1.6 }; // metres; from the road's edge inwards
const PLOUGH = 12; // m/s² lost in a heap
const LEAST = 7; // m/s: a heap does not stop the car
const SCRAPE = { slows: 6, damage: 5, from: 7, lasts: 0.25 }; // m/s², points per second, m/s; seconds after a touch: the car shivers along the rock
const AGAIN = 0.14; // seconds between two sounds of the same thing
const PEDAL_AGAIN = 0.9; // the same, of a foot on a dead pedal
const SAFE = { grip: 0.8, sees: 60 }; // share of the tyres' grip; metres ahead

/** The fastest a car may be here for the bends it can see, in m/s. */
export function safeSpeedAt(road, s) {
  let safe = Infinity;
  for (let ahead = 0; ahead <= SAFE.sees; ahead += 4) safe = Math.min(safe, Math.sqrt((CAR.grip * SAFE.grip) / Math.max(1e-4, Math.abs(road.curvatureAt(s + ahead)))));
  return safe;
}

/** Returns { heaps, areGone(), step(dt, car, isTrying), goTo(s) }. isTrying: the driver's foot is on the pedal. step answers what happened: [{ name, kind, pan }]. */
export function createBrakes(road, course) {
  const heaps = course?.heaps ?? [];
  let isGone = false;
  let quiet = {}; // seconds until each sound may come again

  function goTo(s) {
    isGone = !!course && s >= course.failAt;
    quiet = {};
  }

  function step(dt, car, isTrying) {
    if (!course) return [];
    const events = [];
    const tell = (name, kind, pan, every = AGAIN) => {
      if (quiet[name] > 0) return;
      quiet[name] = every;
      events.push({ name, kind, pan });
    };
    for (const name of Object.keys(quiet)) quiet[name] -= dt;
    if (!isGone && car.s >= course.failAt) {
      isGone = true;
      tell('snaps', 'brakes');
    }
    const heap = heaps.find((one) => isIn(car, one));
    if (heap) {
      if (car.speed > LEAST) car.speed = Math.max(LEAST, car.speed - PLOUGH * dt);
      tell('ploughs', 'gravel', heap.side * 0.5);
    }
    if (!isGone) return events;
    if (isTrying) tell('gives', 'pedal', 0, PEDAL_AGAIN);
    if (car.sinceTouch < SCRAPE.lasts && car.speed > SCRAPE.from) {
      car.speed -= SCRAPE.slows * dt;
      car.damage = Math.min(CAR.maxDamage, car.damage + SCRAPE.damage * dt);
      tell('scrapes', 'side', Math.sign(car.offset) * 0.7);
    }
    return events;
  }

  const isIn = ({ s, offset }, heap) => Math.abs(s - heap.s) < HEAP.length / 2 && offset * heap.side > road.halfWidthAt(s) - HEAP.reaches;

  return { heaps, areGone: () => isGone, step, goTo };
}
