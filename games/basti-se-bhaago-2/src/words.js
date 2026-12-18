// The words of the game in the language it is made for: LANGUAGE=english npm run build (vite.config.js passes it on).
import { HINDI } from './words/hindi.js';
import { ENGLISH } from './words/english.js';
import { SPANISH } from './words/spanish.js';

export const LANGUAGES = { hindi: HINDI, english: ENGLISH, spanish: SPANISH };

export const WORDS = LANGUAGES[process.env.LANGUAGE ?? 'hindi'];
if (!WORDS) throw new Error(`No words for LANGUAGE=${process.env.LANGUAGE}`);
