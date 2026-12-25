// The words the player reads, in the language that is spoken now. The words themselves are in words/.
import { ENGLISH } from './words/english.js';
import { HINGLISH } from './words/hinglish.js';
import { SPANISH } from './words/spanish.js';

export const TITLE = 'She Moves in the Dark'; // the same in every language
/** The first is the one a new player gets. */
export const LANGUAGES = { english: ENGLISH, hinglish: HINGLISH, spanish: SPANISH };
export let WORDS = ENGLISH;

/** Whoever imports WORDS has the new ones at once; but what is on the screen already must be written again. */
export function speak(name) {
  WORDS = LANGUAGES[name];
}

/** minutes: since midnight. */
export function clockAt(minutes) {
  const hour = Math.floor(minutes / 60) || 12;
  return `${hour}:${String(minutes % 60).padStart(2, '0')}`;
}
