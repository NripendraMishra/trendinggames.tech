// GA4 game events: Google's recommended level_start / level_end, plus the game and the version, as in the other games.
// window.gtag only exists on the real domain, where scripts/build-site.mjs adds the GA tag; elsewhere nothing is sent.
// One "level" here is a match at one difficulty; online matches are a level of their own.
import { LEVELS } from './progress.js';

const GAME = 'boxyard-brawl';
const VERSION = 'normal';
const NAMES = [...LEVELS, 'online'];
let startedAt = 0;

function send(name, params) {
  const all = { game: GAME, version: VERSION, ...params };
  if (typeof window.gtag === 'function') window.gtag('event', name, all);
  if (import.meta.env.DEV) console.debug('[track]', name, all);
}

const describe = (level) => ({ level_name: level, level: NAMES.indexOf(level) + 1 });

export function matchStart(level) {
  startedAt = performance.now();
  send('level_start', describe(level));
}

/** place: 1 for the winner. wrecks: cars the player wrecked. wrecked: times the player's own car was. */
export function matchEnd(level, { place, wrecks, wrecked }) {
  const seconds = Math.round((performance.now() - startedAt) / 1000);
  send('level_end', { ...describe(level), success: place === 1, place, wrecks, wrecked, seconds });
}
