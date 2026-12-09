// GA4 game events, the same as the site's other games: level_start / level_end with the game and the version.
// There are no levels, so one "level" is one match: solo, or a party match of n players.
// window.gtag only exists on the real domain, where scripts/build-site.mjs adds the GA tag; elsewhere nothing is sent.
import { HORROR } from './theme.js';

const GAME = 'soul-serpent-io';
const VERSION = HORROR ? 'horror' : 'normal'; // normal = Snake Mela .io
let startedAt = 0;

function send(name, params) {
  const p = { game: GAME, version: VERSION, ...params };
  if (typeof window.gtag === 'function') window.gtag('event', name, p);
  if (import.meta.env.DEV) console.debug('[track]', name, p);
}

const levelOf = (players) => ({ level_name: players === 1 ? 'solo' : `party ${players}`, level: players });

export function matchStart(players) {
  startedAt = performance.now();
  send('level_start', levelOf(players));
}

/** The match is decided. Solo: success = not lost (top 3 or survived); party: which player won. */
export function matchEnd(game) {
  const seconds = Math.round((performance.now() - startedAt) / 1000);
  const { match, playerCount } = game;
  const extra = game.mode === 'solo' ? { success: match.outcome !== 'lost', outcome: match.outcome, rank: match.rank ?? 0 } : { success: true, winner: match.winner + 1 };
  send('level_end', { ...levelOf(playerCount), seconds, ...extra });
}
