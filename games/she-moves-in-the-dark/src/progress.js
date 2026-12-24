// How far the player has come, kept from one visit to the next. Plain logic: the storage is given to it.
const PLACE = 'she-moves-in-the-dark:progress';

/**
 * storage(): gives something like localStorage. A browser may refuse it, and even throw at the asking (cookies blocked):
 * then all is remembered only until the page closes. nights: how many there are, cuts: how many a night has.
 */
export function createProgress(storage, nights, cuts) {
  let { best, lost } = kept();

  function isGood(saved) {
    const isCount = (number, most) => Number.isInteger(number) && number >= 0 && number <= most;
    return Array.isArray(saved?.best) && saved.best.length <= nights && saved.best.every((found) => isCount(found, cuts)) && isCount(saved.lost, Infinity);
  }

  function kept() {
    try {
      const saved = JSON.parse(storage().getItem(PLACE));
      if (isGood(saved)) return saved;
    } catch { /* see above */ }
    return { best: [], lost: 0 };
  }

  /** The game may be open in another tab as well: nothing that was reached there is lost. */
  function catchUp() {
    const other = kept();
    best = Array.from({ length: Math.max(best.length, other.best.length) }, (_, at) => Math.max(best[at] ?? 0, other.best[at] ?? 0));
    lost = Math.max(lost, other.lost);
  }

  function keep() {
    try {
      storage().setItem(PLACE, JSON.stringify({ best, lost }));
    } catch { /* see above */ }
  }

  return {
    /** For each night won, in their order: the most cuts answered right in it. */
    get best() { return best; },
    /** How many nights were lost on the way; one that was won before and is played again does not count. */
    get lost() { return lost; },
    /** How many nights are won; the places before it, and this one itself, may be played. */
    get won() { return best.length; },
    /** The place of the night to go on with: after the last one, the first again. */
    get next() { return best.length < nights ? best.length : 0; },
    /** at: the place of the night, found: how many cuts were answered right. */
    win(at, found) {
      catchUp();
      best = Array.from({ length: Math.max(best.length, at + 1) }, (_, place) => Math.max(best[place] ?? 0, place === at ? found : 0));
      keep();
    },
    lose(at) {
      catchUp();
      if (at >= best.length) lost += 1;
      keep();
    },
  };
}
