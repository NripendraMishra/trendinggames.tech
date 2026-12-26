// The night that one can go on with, kept from one visit to the next. Plain logic: the storage is given to it, and what a night consists of is told by night.js.
import { IDS } from './chain.js';
import { VALUABLES } from './loot.js';
import { TIMES } from './night.js';
import { ROOMS } from './plan.js';
import SIZES from './prop-sizes.json' with { type: 'json' };
import { createStore } from './store.js';

const PLACE = 'the-witchs-list:night';
const VERSION = 1; // another one when an older night would not fit into the house any more, or lie in the wrong places

/** storage: see store.js. Returns { kept(): the state (see night.js), or null, keep(state): did it work?, forget() }. */
export function createSave(storage) {
  const store = createStore(storage, PLACE);
  return {
    kept() {
      return unpack(store.read());
    },
    keep: (state) => store.write(pack(state)),
    forget: store.forget,
  };
}

/** A night as it is kept, or sent along in a link (see itch.js). */
export const pack = (state) => ({ version: VERSION, state });

/** Returns the state, or null when it cannot be used. */
export function unpack(saved) {
  try {
    return isGood(saved) ? saved.state : null;
  } catch { return null; } // parts of it are missing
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
