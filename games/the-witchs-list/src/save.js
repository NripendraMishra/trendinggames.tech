// The night that one can go on with, kept from one visit to the next. Plain logic: the storage is given to it, and what a night consists of is told by night.js.
import { IDS } from './chain.js';
import { VALUABLES } from './loot.js';
import { TIMES } from './night.js';
import { ROOMS } from './plan.js';
import SIZES from './prop-sizes.json' with { type: 'json' };

const PLACE = 'the-witchs-list:night';
const VERSION = 1; // another one when an older night would not fit into the house any more, or lie in the wrong places

/** storage(): gives something like localStorage. A browser may refuse it, and even throw at the asking: then nothing is kept.
 * Returns { kept(): the state (see night.js), or null, keep(state): did it work?, forget() }. */
export function createSave(storage) {
  return {
    kept() {
      try {
        const saved = JSON.parse(storage().getItem(PLACE));
        return isGood(saved) ? saved.state : null;
      } catch { return null; }
    },
    keep(state) {
      try {
        storage().setItem(PLACE, JSON.stringify({ version: VERSION, state }));
        return true;
      } catch { return false; }
    },
    forget() {
      try {
        storage().removeItem(PLACE);
      } catch { /* then there is nothing to forget */ }
    },
  };
}

const isCount = (number) => Number.isInteger(number) && number >= 0;
const isListOf = (list, isRight) => Array.isArray(list) && list.every(isRight);
const isText = (one) => typeof one === 'string';
const isValuable = (thing) => Object.hasOwn(VALUABLES, thing?.what) && Object.hasOwn(SIZES, thing.prop) && Number.isFinite(thing.turn);

function isLying(thing) {
  if (!ROOMS.some(({ id }) => id === thing?.room) || ![thing.x, thing.z, thing.low, thing.high, thing.turn].every(Number.isFinite) || !Object.hasOwn(SIZES, thing.prop)) return false;
  return isValuable(thing) || thing.what === 'matches' || (thing.what === 'sack' && isListOf(thing.holds, isValuable));
}

/** Half a night, or one from an older version, would break the game later on. */
function isGood(saved) {
  if (saved?.version !== VERSION) return false;
  const { has, opened, unlocked, candle, times, lying, bag } = saved.state;
  return isListOf(has, (id) => IDS.includes(id)) && isListOf(opened, isText) && isListOf(unlocked, isText)
    && candle.secondsLeft > 0 && isCount(candle.matches) && isCount(times) && times < TIMES
    && isListOf(lying, isLying) && isListOf(bag, isValuable);
}
