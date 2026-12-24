// How loud the player wants it, kept from one visit to the next. Plain logic: the storage is given to it.
const PLACE = 'she-moves-in-the-dark:volume';
const USUAL = { percent: 85, isMuted: false };

/** storage(): gives something like localStorage; a browser may refuse it, and even throw at the asking. */
export function createVolume(storage) {
  let { percent, isMuted } = kept();

  function kept() {
    try {
      const saved = JSON.parse(storage().getItem(PLACE));
      if (saved.percent >= 0 && saved.percent <= 100 && typeof saved.isMuted === 'boolean') return saved;
    } catch { /* see above */ }
    return USUAL;
  }

  function set(change) {
    ({ percent, isMuted } = { percent, isMuted, ...change });
    try {
      storage().setItem(PLACE, JSON.stringify({ percent, isMuted }));
    } catch { /* see above */ }
  }

  return {
    get percent() { return percent; },
    get isMuted() { return isMuted; },
    /** 0 to 1. Squared, because the ear hears it so: at 50 percent it sounds about half as loud. */
    get loudness() { return isMuted ? 0 : (percent / 100) ** 2; },
    /** Whoever moves it wants to hear it. */
    turnTo(value) { set({ percent: value, isMuted: false }); },
    /** From nothing at all it comes back at its usual loudness. */
    toggle() { set(isMuted || !percent ? { isMuted: false, percent: percent || USUAL.percent } : { isMuted: true }); },
  };
}
