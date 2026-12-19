// A player who has driven the levels of the itch.io build goes on here where that ended: its last button writes what was
// found into the link, and the game on our site reads it. Both are here, so that they agree. Plain logic, no browser.
import { LEVELS } from './courses/index.js';
import { ITCH_LEVELS, FULL_GAME_URL } from './itch.js';

const LIES_THERE = LEVELS.slice(0, ITCH_LEVELS).flatMap(({ keepsake }) => (keepsake ? [keepsake.kind] : []));

/** has(kind): is this thing of Naina's found. */
export const goOnUrl = (has) => `${FULL_GAME_URL}&found=${LIES_THERE.filter(has).join('.')}`;

/** search: the address's. Returns the kinds found on itch.io, or null: the player does not come from the end of that build. Anything else in the link is left out. */
export function arrivalFrom(search) {
  const found = new URLSearchParams(search).get('found');
  return found === null ? null : LIES_THERE.filter((kind) => found.split('.').includes(kind));
}

/** The address without it: after "New game", a reload must not bring it all back. The utm_ words stay for the statistics. */
export function withoutArrival(href) {
  const address = new URL(href);
  address.searchParams.delete('found');
  return address.href;
}
