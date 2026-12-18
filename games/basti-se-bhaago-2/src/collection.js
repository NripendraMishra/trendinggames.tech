// Which of Naina's things have been found, kept from one visit to the next. Plain logic: the storage is given to it.
import { KEEPSAKES } from './keepsakes.js';
import { createMemory } from './memory.js';

/** storage: as localStorage. */
export function createCollection(storage) {
  const memory = createMemory(storage, 'basti-se-bhaago-2:keepsakes');
  const all = KEEPSAKES;
  let found = read();

  function read() {
    try {
      const kept = JSON.parse(memory.read());
      return Array.isArray(kept) ? all.filter((kind) => kept.includes(kind)) : [];
    } catch {
      return []; // spoilt
    }
  }

  function keep(kinds) {
    found = kinds;
    memory.write(JSON.stringify(found));
  }

  return {
    has: (kind) => found.includes(kind),
    count: () => found.length,
    total: all.length,
    isComplete: () => found.length === all.length,
    add: (kind) => keep(found.includes(kind) ? found : [...found, kind]),
    addAll: () => keep([...all]),
    clear: () => keep([]),
  };
}
