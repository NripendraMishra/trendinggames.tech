// GA4 game events, the same as the site's other games: level_start / level_end with the game and the version.
// Midnight Wicket has no levels, so one "level" is one match (one run chase); a 2 Player duel is level_name
// "online-2p", against a real player or the computer ghost (opponent). window.gtag only exists on the real
// domain, where scripts/build-site.mjs adds the GA tag; elsewhere nothing is sent.
const GAME = 'midnight-wicket';
const VERSION = 'horror'; // horror only, no classic page
const LEVEL = { level_name: 'match', level: 1 };
let startedAt = 0;

function send(name, params) {
  const p = { game: GAME, version: VERSION, ...LEVEL, ...params };
  if (typeof globalThis.gtag === 'function') globalThis.gtag('event', name, p); // globalThis: the Node checks run this too
  if (import.meta.env?.DEV) console.debug('[track]', name, p);
}

export function matchStart() {
  startedAt = performance.now();
  send('level_start', {});
}

/** The match is decided: won = target chased; reason = allOut | oversDone when lost. */
export function matchEnd(match) {
  const seconds = Math.round((performance.now() - startedAt) / 1000);
  const { runs, wickets } = match.innings;
  send('level_end', { success: match.status === 'won', seconds, reason: match.reason ?? 'chased', runs, wickets, target: match.target });
}

const DUEL = { level_name: 'online-2p', level: 1 };
let duelStartedAt = 0;

/** A 2 Player duel starts (also each rematch). opponent: 'player' | 'computer'. */
export function duelStart(opponent) {
  duelStartedAt = performance.now();
  send('level_start', { ...DUEL, opponent });
}

/** A 2 Player duel ends. reason: runs (decided on runs) | tie | left (the opponent left) | lost (the connection) |
 *  quit (you left); runs = [yours, theirs]. */
export function duelEnd(opponent, success, reason, runs) {
  const seconds = Math.round((performance.now() - duelStartedAt) / 1000);
  send('level_end', { ...DUEL, opponent, success, reason, seconds, runs: runs[0], opponent_runs: runs[1] });
}

/** 2 Player found no game: the server is full or cannot be reached. */
export function duelUnavailable(reason) {
  send('online_unavailable', { ...DUEL, reason });
}
