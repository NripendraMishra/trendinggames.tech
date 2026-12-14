// The jump scares: where on the road each one waits and how long it lasts. Plain logic, no Three.js or DOM
// (the game and the Node checks use it); scare-view.js draws them and sound.js gives them their sound.
// Kinds:
//   fake       - the headlights flicker and a thud sounds, and nothing is there: the player never knows
//                which flicker is the real one
//   roadGhost  - she stands on the road ahead in the car's path, still, facing the car. Steered round, she is
//                left behind, turning to watch the car go (seen in the mirror); hit, she becomes a ghostHit
//   ghostHit   - she has leapt onto the windscreen: a scream, cracked glass and real damage to the car
//   windscreen - her face slams onto the windscreen with a scream
//   sideWindow - she slams against the driver's window, on the right: the driver's head whips round to her
//   backSeat   - for a moment she is right behind the car, filling the rear mirror
//   reverseGhost - after the car has reversed, she is on the road just ahead the moment it is back straight on
//                it: a road ghost, close, with a jump sound. Not on every reverse, so it cannot be learnt
// By day the scares are fewer and lighter: no face on the glass, no flicker (no headlights), no scream.
import { seededRandom } from './random.js';
import { createDetours, isInDetour } from './detours.js';

const PLAN = {
  horror: {
    basti: ['fake', 'roadGhost', 'sideWindow', 'backSeat'],
    khet: ['roadGhost', 'fake', 'windscreen'],
    shamshaan: ['backSeat', 'sideWindow', 'windscreen', 'roadGhost'],
    nadi: ['fake', 'sideWindow', 'roadGhost'],
    pul: ['windscreen', 'backSeat'],
    highway: ['roadGhost', 'sideWindow', 'windscreen'],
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
  // seconds at most; a road ghost waits until the car has hit her or gone past (this only ends a car that never comes)
  duration: { fake: 0.6, roadGhost: 15, reverseGhost: 15, ghostHit: 1.2, windscreen: 0.7, sideWindow: 1.3, backSeat: 1.4 },
  ghostAhead: 22, // metres ahead of the car where she stands: in the headlights, out of the fog (at 28 she was too small)
  // metres she may stand to either side of the car's own line: always in its path, so it must be steered round
  ghostOffset: 0.8,
  ghostReach: 1.15, // metres between her and the car's line that is a hit: the car's half width (0.85) + hers
  carFront: 1.7, // metres from the car's point (the driver's eye) to its front, as in animals.js
  ghostWatches: 25, // metres the car goes past her while she stays, turning to watch it go: seen in the mirror
  ghostHit: { damage: 15, slowdown: 6 }, // a knock (car.js), harder than any animal's: one hit costs, but does not end the run
  flicker: 0.5, // seconds the headlights flicker as a fake or a road ghost starts, and as the ghost goes
  // seconds of quiet after a scare before the next can start: a road ghost waits on the car, so the next one's
  // place can already be passed when she is done (two scares 1.3 s apart blur into one)
  rest: 5,
  levelMargin: 60, // metres kept clear at each end of a level (the first scare never comes in the first seconds)
  reverse: {
    reversing: 1, // seconds of reversing that arm her: a tap of R by mistake does not
    forwardSpeed: 0.5, // m/s forward again: the car is moving off, not still rolling back
    aligned: (10 * Math.PI) / 180, // radians from the road's heading: the car is straight on it again
    ahead: 6, // metres ahead: very close, as the user asked, yet 4 m from the bonnet, so a quick steer misses her
    chance: 0.5, // she comes on about one reverse in two
    rest: 20, // seconds after one before the next
  },
};

// the scares that are her standing on the road, to be steered round
const STANDING_KINDS = ['roadGhost', 'reverseGhost'];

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
  return {
    list: list.filter((scare) => scare.at > startS),
    next: 0,
    active: null,
    flickerLeft: 0,
    restLeft: 0, // seconds of quiet left after the last scare
    random: seededRandom(617), // where each road ghost stands across the road, and whether a reverse brings her
    detours, // a scare held back by the rest must still not start in a gali
    reversedFor: 0, // seconds the car has been reversing
    isReverseArmed: false, // it reversed long enough: she may come when it is straight on the road again
    reverseRestLeft: 0,
  };
}

/**
 * Starts the scare the car has reached (or her, after a reverse), turns a road ghost the car runs into into a
 * ghostHit, and ends the scare that is over. car: { s, lateral } on the road, speed (m/s, < 0 reversing),
 * headingError (radians off the road's heading) and isOnRoad. Returns the scare just started (a ghostHit
 * included: the caller damages the car with SCARE.ghostHit), or null.
 */
export function stepScares(scares, car, dt) {
  scares.flickerLeft = Math.max(0, scares.flickerLeft - dt);
  scares.restLeft = Math.max(0, scares.restLeft - dt);
  scares.reverseRestLeft = Math.max(0, scares.reverseRestLeft - dt);
  trackReversing(scares, car, dt);
  const isStraightened = hasStraightenedAfterReversing(scares, car);
  if (isStraightened) scares.isReverseArmed = false; // this reverse has had its one chance
  const active = scares.active;
  if (active) return stepActive(scares, active, car, dt);
  if (isStraightened && scares.random() < SCARE.reverse.chance && canStartReverseGhost(scares, car.s)) {
    scares.reverseRestLeft = SCARE.reverse.rest;
    return startScare(scares, 'reverseGhost', car, SCARE.reverse.ahead);
  }
  const waiting = scares.list[scares.next];
  if (!waiting || car.s < waiting.at || scares.restLeft > 0 || isNearGali(scares.detours, car.s, SCARE.ghostAhead)) return null;
  scares.next++;
  if (waiting.kind === 'fake' || waiting.kind === 'roadGhost') scares.flickerLeft = SCARE.flicker;
  return startScare(scares, waiting.kind, car, SCARE.ghostAhead);
}

// ahead: metres ahead of the car where she stands, if this is a road ghost
function startScare(scares, kind, car, ahead) {
  const ghostLateral = car.lateral + (scares.random() * 2 - 1) * SCARE.ghostOffset;
  scares.active = { kind, age: 0, ghostS: car.s + ahead, ghostLateral, isPassed: false };
  return scares.active;
}

function trackReversing(scares, car, dt) {
  if (car.speed < 0) {
    scares.reversedFor += dt;
    return;
  }
  if (scares.reversedFor >= SCARE.reverse.reversing) scares.isReverseArmed = true;
  scares.reversedFor = 0;
}

function hasStraightenedAfterReversing(scares, car) {
  return (
    scares.isReverseArmed &&
    car.isOnRoad &&
    car.speed >= SCARE.reverse.forwardSpeed &&
    Math.abs(car.headingError) <= SCARE.reverse.aligned
  );
}

function canStartReverseGhost(scares, carS) {
  return scares.reverseRestLeft === 0 && scares.restLeft === 0 && !isNearGali(scares.detours, carS, SCARE.reverse.ahead);
}

// the car in a gali, or a road ghost's place, ahead metres on, in one
function isNearGali(detours, carS, ahead) {
  return isInDetour(detours, carS) || isInDetour(detours, carS + ahead);
}

function stepActive(scares, active, car, dt) {
  active.age += dt;
  const isStanding = STANDING_KINDS.includes(active.kind);
  if (isStanding && !active.isPassed && car.s + SCARE.carFront >= active.ghostS) {
    if (Math.abs(car.lateral - active.ghostLateral) < SCARE.ghostReach) {
      scares.active = { kind: 'ghostHit', age: 0 };
      return scares.active;
    }
    active.isPassed = true; // steered round her
  }
  const isGone = isStanding && car.s >= active.ghostS + SCARE.ghostWatches;
  if (isGone || active.age >= SCARE.duration[active.kind]) {
    if (isStanding) scares.flickerLeft = SCARE.flicker;
    scares.active = null;
    scares.restLeft = SCARE.rest;
  }
  return null;
}
