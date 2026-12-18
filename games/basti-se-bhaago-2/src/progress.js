// How far the player has come, kept from one visit to the next. Plain logic: the storage is given to it.
import { createMemory } from './memory.js';

/** storage: as localStorage. levels: how many there are. */
export function createProgress(storage, levels) {
  const memory = createMemory(storage, 'basti-se-bhaago-2:level');
  const kept = Number(memory.read());
  let open = Number.isInteger(kept) && kept >= 1 && kept <= levels ? kept : 1; // the highest level that may be played

  function keep(level) {
    open = level;
    memory.write(String(open));
  }

  return {
    open: () => open,
    /** A level was driven to its end: the next one may be played. */
    finish(level) {
      if (level >= open && level < levels) keep(level + 1);
    },
    clear: () => keep(1),
  };
}
