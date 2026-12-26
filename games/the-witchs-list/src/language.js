// Which language the game is read in: English, until the player chooses another. Plain logic.
import { createStore } from './store.js';

const PLACE = 'the-witchs-list:language';

/** storage: see store.js. names: all there are; the first is taken until the player chooses. Returns { name, choose(name) }. */
export function createLanguage(storage, names) {
  const store = createStore(storage, PLACE);
  const kept = store.read();
  let name = names.includes(kept) ? kept : names[0];

  return {
    get name() { return name; },
    choose(chosen) {
      name = chosen;
      store.write(name);
    },
  };
}
