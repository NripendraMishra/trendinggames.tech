// The words the player reads, in the language that is chosen now. The words themselves are in words/.
import { ENGLISH } from './words/english.js';
import { HINGLISH } from './words/hinglish.js';
import { SPANISH } from './words/spanish.js';

export const TITLE = 'The Witch’s List'; // the same in every language
/** The first is the one a new player gets. */
export const LANGUAGES = { english: ENGLISH, hinglish: HINGLISH, spanish: SPANISH };
export let WORDS = ENGLISH;

/** A phone has no keys: 'E – open' is 'Open' there. */
export const withoutKeys = (text) => text.replace(/^[A-Z] – (.)/gm, (all, first) => first.toUpperCase());

/** Whoever imports WORDS has the new ones at once; but what is on the screen already must be written again. */
export function setWords(name) {
  WORDS = LANGUAGES[name];
}
