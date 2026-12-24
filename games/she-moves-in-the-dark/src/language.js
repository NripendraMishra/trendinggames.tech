// Which language the game speaks: the player's own choice, or else what the browser tells of them. Plain logic: the storage is given to it.
const PLACE = 'she-moves-in-the-dark:language';
const INDIA = ['Asia/Kolkata', 'Asia/Calcutta']; // browsers use either name

/**
 * languages: the browser's, the dearest first. The same rule as on the homepage (site/index.html, languageFor):
 * many phones in India are set to English, so the time zone counts too.
 */
export function languageFor(languages, timeZone) {
  if (/^es\b/i.test(languages[0])) return 'spanish';
  const knowsHindi = languages.some((language) => /^hi\b/i.test(language));
  return knowsHindi || INDIA.includes(timeZone) ? 'hinglish' : 'english';
}

/** storage(): gives something like localStorage; a browser may refuse it, and even throw at the asking. names: all there are. guess: the one until the player chooses. */
export function createLanguage(storage, names, guess) {
  let name = kept() ?? guess;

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
