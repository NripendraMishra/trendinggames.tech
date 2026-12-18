// How loud the player wants the game, kept from one visit to the next. Plain logic: the storage is given to it.
import { createMemory } from './memory.js';

/** Returns { share(): 0 to 1, set(share) }. */
export function createVolume(storage) {
  const memory = createMemory(storage, 'basti-se-bhaago-2:volume');
  const kept = memory.read();
  let share = kept !== null && kept !== '' && Number(kept) >= 0 && Number(kept) <= 1 ? Number(kept) : 1;
  return {
    share: () => share,
    set(value) {
      share = value;
      memory.write(String(share));
    },
  };
}
