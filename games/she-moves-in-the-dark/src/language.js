// Which language the game speaks: English, until the player chooses another. Plain logic: the storage is given to it.
const PLACE = 'she-moves-in-the-dark:language';

/** storage(): gives something like localStorage; a browser may refuse it, and even throw at the asking. names: all there are, the first is spoken until the player chooses. */
export function createLanguage(storage, names) {
  let name = kept() ?? names[0];

  function kept() {
    try {
      const saved = storage().getItem(PLACE);
      return names.includes(saved) ? saved : null;
    } catch {
      return null;
    }
  }

  return {
    get name() { return name; },
    choose(chosen) {
      name = chosen;
      try {
        storage().setItem(PLACE, name);
      } catch { /* refused: it is remembered until the page closes */ }
    },
  };
}
