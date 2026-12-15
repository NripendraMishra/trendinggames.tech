// GA4 game events: Google's recommended level_start / level_end, plus the game and the version (normal / horror).
// window.gtag only exists on the real domain, where scripts/build-site.mjs adds the GA tag; elsewhere nothing is sent.
// GamePix allows no outside analytics, so its build leaves the call out.
const GAME = 'tractor-haul';
const VERSION = location.pathname.includes('/horror') ? 'horror' : 'normal';
const UNIT = 'level'; // what one "level" is called in this game
let startedAt = 0;

export function send(name, params = {}) {
  const p = { game: GAME, version: VERSION, ...params };
  if (import.meta.env.MODE !== 'gamepix' && typeof window.gtag === 'function') window.gtag('event', name, p);
  if (import.meta.env.DEV) console.debug('[track]', name, p);
}

/** A level (or arena) n, counted from 1, has started. */
export function levelStart(n) {
  startedAt = performance.now();
  send('level_start', { level_name: `${UNIT} ${n}`, level: n });
}

/** Level n has ended; success = won. extra: stars, reason, place ... */
export function levelEnd(n, success, extra = {}) {
  const seconds = Math.round((performance.now() - startedAt) / 1000);
  send('level_end', { level_name: `${UNIT} ${n}`, level: n, success, seconds, ...extra });
}
