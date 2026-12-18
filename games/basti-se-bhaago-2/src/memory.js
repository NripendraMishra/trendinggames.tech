// One piece of text kept from one visit to the next. A browser may refuse it (private windows): then it is simply not kept.

/** storage: as localStorage. place: its name there. Returns { read(): text or null, write(text) }. */
export function createMemory(storage, place) {
  return {
    read() {
      try {
        return storage.getItem(place);
      } catch {
        return null;
      }
    },
    write(text) {
      try {
        storage.setItem(place, text);
      } catch { /* see above */ }
    },
  };
}
