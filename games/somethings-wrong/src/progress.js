// How many nights the player got through, kept from one visit to the next. Plain logic: the storage is given to it.
const PLACE = 'somethings-wrong:nights-won';

/**
 * storage(): gives something like localStorage. A browser may refuse it, and even throw at the asking (cookies blocked):
 * then the nights are remembered only until the page closes. nights: how many there are.
 */
export function createProgress(storage, nights) {
  let won = kept();

  function kept() {
    try {
      const number = Number(storage().getItem(PLACE));
      return Number.isInteger(number) && number >= 0 && number <= nights ? number : 0;
    } catch {
      return 0;
    }
  }

  return {
    /** How many nights are won; the places before it, and this one itself, may be played. */
    get won() { return won; },
    /** The place of the night to go on with: after the last one, the first again. */
    get next() { return won < nights ? won : 0; },
    /** at: the place of the night that was won. */
    win(at) {
      won = Math.max(won, kept(), at + 1); // kept(): the game may be open in another tab as well
      try {
        storage().setItem(PLACE, String(won));
      } catch { /* see above */ }
    },
  };
}
