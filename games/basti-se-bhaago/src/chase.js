// The one who follows the car: the chudail at night, a woman in a red saree under a ghoonghat by day.
// Plain logic, no Three.js or DOM (the game and the Node checks use it).
// She is a ghost: walls and blocks mean nothing to her, she comes straight down the road. She is kept as a
// distance along the road (s), so whatever slows the car's progress down the road brings her closer: a crash,
// braking, a slow gali, the wrong gali, the mud.
import { levelIndexAt } from './course.js';

// metres from the car's point (the driver's eye) back to its rear bumper: collisions.js's back circle (0.5 m
// behind the eye) and its radius (0.85)
const CAR_REAR = 1.35;

export const CHASE = {
  startGap: 50, // metres behind the car at the start
  // metres behind on a retry of a level (Enter on the lost screen): with 50 the shamshaan, whose first block is
  // just past its start, could not be won even by a clean driver (npm run check-run)
  retryGap: 90,
  // she never falls further behind, so a lead is never safe; at night the fog hides her past ~45 m anyway.
  // 150: a right gali costs ~50 m of lead, and two of them come 140 m apart in the basti
  maxGap: 150,
  catchGap: CAR_REAR + 1, // metres: she has the car 1 m behind its rear bumper (the user's choice)
  // seconds after the car stops going backwards that she still cannot take it: let go of R, the car is almost
  // still, and she is right there; this lets it drive off first. Reversing itself is always safe: she stays
  // at catchGap, however hard the car backs into her
  reverseGrace: 1.5,
  // m/s along the road per level: well under the car's cruise (14) at first, as a gali is slow going (the car
  // gets down the road at 5-7 m/s in one) and the right gali must cost only part of the lead; on the highway
  // faster than cruise, so only boosting (22) gets away
  speeds: { basti: 9, khet: 8.5, shamshaan: 9, nadi: 11, pul: 12, highway: 18 },
  closeIn: 15, // metres: from here she leaves the road's centre and comes at the car itself
};

/** carS: the car's distance along the road at the start. */
export function createChaser(carS, gap = CHASE.startGap) {
  return { s: carS - gap, lateral: 0, isCaught: false, graceLeft: 0 };
}

/** Moves her along the road towards the car. car: { s, lateral } on the road, and speed (m/s, < 0 reversing). */
export function stepChaser(chaser, course, car, dt) {
  chaser.graceLeft = car.speed < 0 ? CHASE.reverseGrace : Math.max(0, chaser.graceLeft - dt);
  const speed = CHASE.speeds[course.levels[levelIndexAt(course, Math.max(chaser.s, 0))].id];
  chaser.s = Math.max(chaser.s + speed * dt, car.s - CHASE.maxGap);
  const gap = car.s - chaser.s;
  if (gap <= CHASE.catchGap) {
    chaser.s = car.s - CHASE.catchGap; // right behind the car, never in it
    if (chaser.graceLeft === 0) chaser.isCaught = true; // what catching does comes with the lose screen (step 7c)
  }
  const towardsCar = Math.min(1, Math.max(0, 1 - (gap - CHASE.catchGap) / (CHASE.closeIn - CHASE.catchGap)));
  chaser.lateral = car.lateral * towardsCar;
}


const HEARD_FROM = 60; // metres: her payal and the driver's heartbeat start here (past the night fog's 45 m)

/**
 * The fear needle: 0 while she cannot be seen (seeDistance: metres the fog lets one see, so it never finds her
 * hidden in it), rising to 1 as she reaches the car.
 */
export function chaserFear(chaser, carS, seeDistance) {
  const gap = carS - chaser.s;
  return Math.min(1, Math.max(0, (seeDistance - gap) / (seeDistance - CHASE.catchGap)));
}

/** 0 when she is HEARD_FROM metres or more behind the car, 1 when she has it: how loud and how fast the fear is. */
export function chaserNearness(chaser, carS) {
  const gap = carS - chaser.s;
  return Math.min(1, Math.max(0, (HEARD_FROM - gap) / (HEARD_FROM - CHASE.catchGap)));
}
