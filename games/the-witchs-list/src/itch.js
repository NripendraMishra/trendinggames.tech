// The itch.io build (vite build --mode itch, see scripts/build-itch.mjs) ends with the second theft, and its last card has a link that
// opens the whole game on our site. The night comes along in that link, so that the thief goes on with all they had. Both ends of the
// link are here, so that they agree. Plain logic: the checks run it without a browser.
import { WANTED } from './chain.js';
import { pack, unpack } from './save.js';

export const IS_ITCH = import.meta.env?.MODE === 'itch';
export const ITCH_THEFTS = 2;
export const SITE_URL = 'https://trendinggames.tech/the-witchs-list/?utm_source=itch&utm_medium=game&utm_campaign=the-witchs-list';
const MARK = '#night='; // behind a # it stays in the browser: too long for a server, and none of its business

/** state: of the night, see night.js; language: its name, see words.js. */
export const goOnUrl = (state, language) => `${SITE_URL}${MARK}${encodeURIComponent(JSON.stringify({ language, night: pack(state) }))}`;

/** hash: the address's. Returns { state, language }, or null for every other visit, and for a link that is damaged. */
export function arrivalFrom(hash) {
  if (!hash.startsWith(MARK)) return null;
  try {
    const { night, language } = JSON.parse(decodeURIComponent(hash.slice(MARK.length)));
    const state = unpack(night);
    return state && { state, language };
  } catch { return null; }
}

/** Of the night kept on the site and the one that arrives, either may be null: the one that has come further, for an old link must not cost anybody their night. */
export function furtherOf(kept, arrived) {
  const thefts = (state) => (state ? WANTED.filter((id) => state.has.includes(id)).length : -1);
  return thefts(kept) > thefts(arrived) ? kept : arrived;
}
