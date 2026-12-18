// What the player has to do now, for the words at the top of the screen. Plain logic, no Three.js or DOM.
// course.missions: { start, after }: the words at first, and once the tank is full, or the brakes have gone.
import { finishOf } from './drive.js';
import { safeSpeedAt } from './brakes.js';
import { CAR } from './car.js';
import { WORDS } from './words.js';

const ARROW = { fork: { before: 75, after: 12 }, pump: 62, heap: 60 }; // metres before (and after) at which the arrow shows
const MISSED = 4; // metres past the pump
const LOW = 0.35; // share of the bar

/**
 * Returns null (the level has no mission), or { text, metres (null: not told), gauge (what the bar shows), share (of it, 0 to 1), isAlarm (the bar is red),
 * arrow (-1 left, 1 right, 0 none), note, isGood (the note is no warning) }.
 */
export function missionOf(course, run, road) {
  if (!course.missions) return null;
  const toEnd = Math.max(0, finishOf(course, road) - run.car.s);
  return course.fuel ? petrolMission(course, run, toEnd) : brakeMission(course, run, road, toEnd);
}

function petrolMission(course, run, toEnd) {
  const { car, tank } = run;
  const [gauge, share] = [WORDS.mission.petrol, tank.gauge()];
  if (tank.isFilled()) return { text: course.missions.after, metres: toEnd, gauge, share, isAlarm: false, arrow: 0, note: '' };
  const isLost = run.course !== course; // on a wrong road
  const isMissed = !isLost && !tank.isHolding() && car.s > course.fuel.pump + MISSED;
  return {
    text: course.missions.start,
    metres: isLost || isMissed || tank.isHolding() ? null : Math.max(0, course.fuel.pump - car.s),
    gauge, share,
    isAlarm: share < LOW && !tank.isHolding(),
    arrow: isLost || tank.isHolding() ? 0 : arrowAt(course, car.s),
    note: tank.isHolding() ? WORDS.mission.isFilling : isLost ? WORDS.mission.isWrongRoad : isMissed ? WORDS.mission.isPumpMissed : '',
    isGood: tank.isHolding(),
  };
}

function brakeMission(course, { car, brakes }, road, toEnd) {
  const isGone = brakes.areGone();
  const isTooFast = car.speed > safeSpeedAt(road, car.s);
  const heap = isGone ? brakes.heaps.find(({ s }) => s > car.s && s < car.s + ARROW.heap) : null;
  return {
    text: isGone ? course.missions.after : course.missions.start,
    metres: toEnd,
    gauge: WORDS.mission.speed,
    share: Math.min(1, Math.max(0, car.speed / CAR.runawaySpeed)),
    isAlarm: isGone && isTooFast,
    arrow: heap?.side ?? 0,
    note: !isGone ? '' : heap ? WORDS.mission.gravel(heap.side < 0 ? WORDS.sides.left : WORDS.sides.right) : isTooFast ? WORDS.mission.isTooFast : '',
    isGood: !!heap,
  };
}

function arrowAt({ forks = [], fuel }, s) {
  const fork = forks.find(({ at }) => s > at - ARROW.fork.before && s < at + ARROW.fork.after);
  if (fork) return -fork.side;
  return s > fuel.pump - ARROW.pump && s < fuel.pump ? fuel.side : 0;
}
