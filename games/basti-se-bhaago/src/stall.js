// The engine stalling in the shamshaan (both versions): plain logic, no Three.js or DOM.
// At 2 or 3 places the engine coughs and dies; the car rolls to a stop with her still coming, and only three taps
// of the starter (Space) bring it back.
import { seededRandom } from './random.js';
import { createDetours, isInDetour } from './detours.js';

export const STALL = {
  counts: [2, 3], // times it stalls, one of these at random
  apart: 120, // metres at least between two stalls
  margin: 60, // metres kept from the level's start and end
  tapsToStart: 3,
};
const SEED = 313;
const TRIES = 200; // random places tried for each stall: far more than are ever needed

/** startS: where the car starts (stalls behind it never happen). Returns { points: [s], next, isStalled, taps }. */
export function createStalls(course, startS) {
  const levelIndex = course.levels.findIndex((level) => level.id === 'shamshaan');
  const from = course.levelStarts[levelIndex] + STALL.margin;
  const to = course.levelStarts[levelIndex + 1] - STALL.margin;
  const { detours } = createDetours(course);
  const random = seededRandom(SEED);
  const count = STALL.counts[Math.floor(random() * STALL.counts.length)];
  const points = [];
  for (let i = 0; i < TRIES * count && points.length < count; i++) {
    const s = from + random() * (to - from);
    const isClear = !isInDetour(detours, s) && points.every((point) => Math.abs(point - s) >= STALL.apart);
    if (isClear) points.push(s);
  }
  points.sort((a, b) => a - b);
  const next = points.findIndex((point) => point > startS);
  return { points, next: next < 0 ? points.length : next, isStalled: false, taps: 0 };
}

/**
 * carS: the car's distance along the course. starterTaps: Space presses since the last call.
 * Returns what happened, for its sound: 'stall', 'tap', 'start' (the engine caught), or null.
 */
export function stepStalls(stalls, carS, starterTaps) {
  if (stalls.isStalled) return crank(stalls, starterTaps);
  if (stalls.next >= stalls.points.length || carS < stalls.points[stalls.next]) return null;
  stalls.next++;
  stalls.isStalled = true;
  stalls.taps = 0;
  return 'stall';
}

function crank(stalls, starterTaps) {
  if (starterTaps === 0) return null;
  stalls.taps += starterTaps;
  if (stalls.taps < STALL.tapsToStart) return 'tap';
  stalls.isStalled = false;
  return 'start';
}
