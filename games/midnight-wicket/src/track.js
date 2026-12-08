// GA4 game events, the same as the site's other games: level_start / level_end with the game and the version.
// Midnight Wicket has no levels, so one "level" is one match (one run chase). window.gtag only exists on the real
// domain, where scripts/build-site.mjs adds the GA tag; elsewhere nothing is sent.
const GAME = 'midnight-wicket';
const VERSION = 'horror'; // horror only, no classic page
const LEVEL = { level_name: 'match', level: 1 };
let startedAt = 0;

function send(name, params) {
  const p = { game: GAME, version: VERSION, ...LEVEL, ...params };
  if (typeof window.gtag === 'function') window.gtag('event', name, p);
  if (import.meta.env.DEV) console.debug('[track]', name, p);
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
