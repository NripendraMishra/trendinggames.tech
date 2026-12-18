// The search for Naina's five things, for the board at the left of the screen and the words before a level. Plain logic, no Three.js or DOM.
import { KEEPSAKES } from './keepsakes.js';
import { WORDS } from './words.js';

const NEAR = 85; // metres before it
const MISSED = 4; // metres past it

/** What has not been found yet: [{ kind, name, level: where it lies }]. */
export const missingOf = (levels, has) => levels.flatMap(({ keepsake }, i) => (keepsake && !has(keepsake.kind) ? [{ kind: keepsake.kind, name: WORDS.things[keepsake.kind], level: i + 1 }] : []));

/** All five: [{ name, isFound }]. has(kind): is it found. */
export const findsOf = (has) => KEEPSAKES.map((kind) => ({ name: WORDS.things[kind], isFound: has(kind) }));

/**
 * run: the level's. isLost: the car is on a wrong road. has(kind): is it found.
 * Returns { things: [{ name, isFound }], note, arrow (-1 left, 1 right, 0 none), isAlarm, isGood }.
 */
export function huntOf(run, isLost, has) {
  const words = WORDS.hunt;
  const things = findsOf(has);
  const { keepsake, car } = run;
  const plain = { things, note: '', arrow: 0, isAlarm: false, isGood: false };
  if (!keepsake) return things.every(({ isFound }) => isFound) ? { ...plain, note: words.hasAll, isGood: true } : { ...plain, note: words.hasNotAll, isAlarm: true };
  const name = WORDS.things[keepsake.kind];
  if (keepsake.isTaken) return { ...plain, note: words.isFound(name), isGood: true };
  const ahead = isLost ? Infinity : keepsake.s - car.s; // on a wrong road it is nowhere near
  if (ahead < -MISSED) return { ...plain, note: words.isMissed(name), isAlarm: true };
  if (ahead < NEAR) return { ...plain, note: words.isNear(name, keepsake.offset < 0 ? WORDS.sides.left : WORDS.sides.right), arrow: Math.sign(keepsake.offset) };
  return { ...plain, note: words.isHere(name) };
}

/** What is at stake, before a level begins: { warning, how }, or null once everything is found. */
export function stakesOf(levels, level, has) {
  const words = WORDS.stakes;
  const missing = missingOf(levels, has);
  if (!missing.length) return null;
  const count = `${KEEPSAKES.length - missing.length}/${KEEPSAKES.length}`;
  const own = levels[level - 1]?.keepsake?.kind;
  if (level === 1) return words.first;
  if (own) return { warning: words.warning(count), how: has(own) ? words.isFound(WORDS.things[own]) : words.isHere(WORDS.things[own]) };
  return { warning: words.last(count), how: words.missing(missing) };
}
