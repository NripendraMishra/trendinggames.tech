// One place in the browser's memory that lasts from one visit to the next. Plain logic: the storage is given to it.

/** storage(): gives something like localStorage. A browser may refuse it, and even throw at the asking: then nothing is kept.
 * Returns { read(): what was written, or null, write(value): did it work?, forget() }. */
export function createStore(storage, place) {
  return {
    read() {
      try {
        return JSON.parse(storage().getItem(place));
      } catch { return null; }
    },
    write(value) {
      try {
        storage().setItem(place, JSON.stringify(value));
        return true;
      } catch { return false; }
    },
    forget() {
      try {
        storage().removeItem(place);
      } catch { /* then there is nothing to forget */ }
    },
  };
}
