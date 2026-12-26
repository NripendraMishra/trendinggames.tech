// The thief's bag: what is in it, how heavy it is and what it is worth. There is always room for more, but the heavier it is, the further one hears its bearer. Rules only, no picture.
import { VALUABLES } from './loot.js';

const HEAVY = 20; // kilograms: from here on it cannot rattle any louder; about what lies in the house in one night

const sum = (things, what) => things.reduce((all, thing) => all + VALUABLES[thing.what][what], 0);

/** Returns { things (the last one was taken last), weight (kilograms), worth, fullness (0 to 1), put(things), takeLast(): a thing, or undefined when it is empty, empty(): all of them }. */
export function createBag() {
  const things = [];
  return {
    things,
    get weight() { return sum(things, 'weight'); },
    get worth() { return sum(things, 'worth'); },
    get fullness() { return Math.min(1, sum(things, 'weight') / HEAVY); },
    put: (more) => { things.push(...more); },
    takeLast: () => things.pop(),
    empty: () => things.splice(0),
  };
}
