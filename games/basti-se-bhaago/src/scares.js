// The jump scares: where on the road each one waits and how long it lasts. Plain logic, no Three.js or DOM
// (the game and the Node checks use it); scare-view.js draws them and sound.js gives them their sound.
// Kinds:
//   fake       - the headlights flicker and a thud sounds, and nothing is there: the player never knows
//                which flicker is the real one
//   roadGhost  - she stands on the road ahead, still, facing the car, and is gone just before the car reaches her
//   windscreen - her face slams onto the windscreen with a scream
//   backSeat   - for a moment she is right behind the car, filling the rear mirror
// By day the scares are fewer and lighter: no face on the windscreen, no flicker (no headlights), no scream.
import { seededRandom } from './random.js';
import { createDetours, isInDetour } from './detours.js';

const PLAN = {
  horror: {
    basti: ['fake', 'roadGhost', 'backSeat'],
    khet: ['roadGhost', 'fake', 'windscreen'],
    shamshaan: ['backSeat', 'windscreen', 'roadGhost'],
    nadi: ['fake', 'roadGhost'],
    pul: ['windscreen', 'backSeat'],
    highway: ['roadGhost', 'windscreen'],
  },
  day: {
    basti: ['roadGhost'],
    khet: ['backSeat'],
    shamshaan: ['roadGhost'],
    pul: ['backSeat'],
    highway: ['roadGhost'],
  },
};

export const SCARE = {
  duration: { fake: 0.6, roadGhost: 4, windscreen: 0.7, backSeat: 1.4 }, // seconds at most
  ghostAhead: 22, // metres ahead of the car where she stands: in the headlights, out of the fog (at 28 she was too small)
  ghostGoneAt: 5, // metres: she is gone when the car gets this close, her figure by then filling a third of the screen
  flicker: 0.5, // seconds the headlights flicker as a fake or a road ghost starts, and as the ghost goes
  levelMargin: 60, // metres kept clear at each end of a level (the first scare never comes in the first seconds)
};

/**
 * isDay: the day version's lighter plan. startS: where the car starts; scares behind it are left out (a ?level
 * test start would otherwise set them all off at once). Returns { list: [{ kind, at }], next, active, flickerLeft }.
 */
export function createScares(course, isDay, startS) {
  const plan = isDay ? PLAN.day : PLAN.horror;
  const { detours } = createDetours(course);
  const random = seededRandom(613);
  const list = [];
  course.levels.forEach((level, levelIndex) => {
    const kinds = plan[level.id] ?? [];
    const from = course.levelStarts[levelIndex] + SCARE.levelMargin;
    const to = (course.levelStarts[levelIndex + 1] ?? course.length) - SCARE.levelMargin;
    const share = (to - from) / kinds.length;
    kinds.forEach((kind, i) => {
      let at = from + share * (i + 0.2 + 0.6 * random()); // spread out, but not on a beat the player can learn
      while (isInDetour(detours, at)) at += 10; // in a gali the player is busy enough
      list.push({ kind, at });
    });
  });
  return { list: list.filter((scare) => scare.at > startS), next: 0, active: null, flickerLeft: 0 };
}

/** Starts the scare the car has reached and ends the one that is over. Returns the scare just started, or null. */
export function stepScares(scares, carS, dt) {
  scares.flickerLeft = Math.max(0, scares.flickerLeft - dt);
  const active = scares.active;
  if (active) {
    active.age += dt;
    const isPassed = active.kind === 'roadGhost' && carS >= active.ghostS - SCARE.ghostGoneAt;
    if (isPassed || active.age >= SCARE.duration[active.kind]) {
      if (active.kind === 'roadGhost') scares.flickerLeft = SCARE.flicker;
      scares.active = null;
    }
    return null;
  }
  const waiting = scares.list[scares.next];
  if (!waiting || carS < waiting.at) return null;
  scares.next++;
  scares.active = { kind: waiting.kind, age: 0, ghostS: carS + SCARE.ghostAhead };
  if (waiting.kind === 'fake' || waiting.kind === 'roadGhost') scares.flickerLeft = SCARE.flicker;
  return scares.active;
}
