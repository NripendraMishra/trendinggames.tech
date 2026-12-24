// The itch.io build (vite build --mode itch, see scripts/build-itch.mjs) has only the first nights, and links that open the
// whole game on our site. What was won there comes along in the link, so that the player goes on where that build ended.
// Both ends of the link are here, so that they agree. Plain logic: the checks run it without a browser.
export const IS_ITCH = import.meta.env?.MODE === 'itch';
export const ITCH_NIGHTS = 2;
export const SITE_URL = 'https://trendinggames.tech/she-moves-in-the-dark/?utm_source=itch&utm_medium=game&utm_campaign=she-moves-in-the-dark';

/** best: for each night won, how many cuts were answered right. */
export const goOnUrl = (best) => (best.length ? `${SITE_URL}&won=${best.join('.')}` : SITE_URL);

/** search: the address's, cuts: how many a night has. Returns best as above; empty for every other visit, and for a link somebody has written wrongly. */
export function arrivalFrom(search, cuts) {
  const won = new URLSearchParams(search).get('won');
  if (!won) return [];
  const best = won.split('.').map((found) => (/^\d+$/.test(found) ? Number(found) : Infinity));
  return best.length <= ITCH_NIGHTS && best.every((found) => found <= cuts) ? best : [];
}

/** The address without it, for a reload or a bookmark. The utm_ words stay for the statistics. */
export function withoutArrival(href) {
  const address = new URL(href);
  address.searchParams.delete('won');
  return address.href;
}
