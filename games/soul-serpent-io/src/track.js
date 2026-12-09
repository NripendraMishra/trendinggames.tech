// GA4 game events, the same as the site's other games: level_start / level_end with the game and the version.
// There are no levels, so one "level" is one match: solo, or a party match of n players; online, one life in a room.
// online_unavailable: Play Online found no room (every room full, or no server), and the page played solo instead.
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

/** A life online starts: on joining a room, and on each Play again. */
export function onlineStart() {
  send('level_start', ONLINE);
}

/** A life online ends: your snake died (outcome 'lost') or the link broke ('disconnected'). r = the result card's data. */
export function onlineEnd(r) {
  const outcome = r.isLinkLost ? 'disconnected' : 'lost';
  send('level_end', { ...ONLINE, seconds: Math.round(r.time), success: false, outcome, length: r.length, kills: r.kills, best_rank: r.bestRank ?? 0 });
}

/** Play Online led to solo instead. isFull: every room was full; else no server answered in time. */
export function onlineUnavailable(isFull) {
  send('online_unavailable', { reason: isFull ? 'full' : 'no_server' });
}

const ONLINE = { level_name: 'online', level: 1 };

/** The match is decided. Solo: success = not lost (top 3 or survived); party: which player won. */
export function matchEnd(game) {
  const seconds = Math.round((performance.now() - startedAt) / 1000);
  const { match, playerCount } = game;
  const extra = game.mode === 'solo' ? { success: match.outcome !== 'lost', outcome: match.outcome, rank: match.rank ?? 0 } : { success: true, winner: match.winner + 1 };
  send('level_end', { ...levelOf(playerCount), seconds, ...extra });
}
