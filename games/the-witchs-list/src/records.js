// What lasts over all nights: the best score, and which of the two endings the player has seen. Plain logic: the storage is given to it.
import { createStore } from './store.js';

const PLACE = 'the-witchs-list:records';
export const ENDINGS = ['gave', 'burned']; // see night.js: only who gets out alive has a score

/** storage: see store.js. Returns { best: the score, or null as long as nobody got out, found: how many endings, add(ending, score): is it a new record? }. */
export function createRecords(storage) {
  const store = createStore(storage, PLACE);
  const kept = store.read();
  let best = Number.isInteger(kept?.best) && kept.best >= 0 ? kept.best : null;
  const found = new Set(ENDINGS.filter((ending) => Array.isArray(kept?.found) && kept.found.includes(ending)));

  return {
    get best() { return best; },
    get found() { return found.size; },
    add(ending, score) {
      const isRecord = score > (best ?? 0); // an empty bag is nothing to be proud of
      best = Math.max(best ?? 0, score);
      found.add(ending);
      store.write({ best, found: [...found] });
      return isRecord;
    },
  };
}
