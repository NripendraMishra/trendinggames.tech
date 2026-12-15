// GA4 game events: Google's recommended level_start / level_end, plus the game and the version (normal / horror).
// window.gtag only exists on the real domain, where scripts/build-site.mjs adds the GA tag; elsewhere nothing is sent.
// One "level" here is a run: from the level it starts in (the start, or a retried level) to the win or the loss.
const GAME = 'basti-se-bhaago';
const VERSION = location.pathname.includes('/horror') ? 'horror' : 'normal';

function send(name, params) {
  const p = { game: GAME, version: VERSION, ...params };
  if (typeof window.gtag === 'function') window.gtag('event', name, p);
  if (import.meta.env.DEV) console.debug('[track]', name, p);
}

/** A run has started in the level levelIndex (counted from 0), named levelId. */
export function runStart(levelIndex, levelId) {
  send('level_start', { level_name: levelId, level: levelIndex + 1 });
}

/**
 * A run has ended. startLevelId: the level it started in; reachedLevelId: the level it ended in;
 * reason: 'caught' | 'fell' when lost; seconds: the run's time; damage: the car's 0..100.
 */
export function runEnd(startLevelId, reachedLevelId, success, reason, seconds, damage) {
  send('level_end', {
    level_name: startLevelId,
    success,
    reason: success ? 'escaped' : reason,
    reached: reachedLevelId,
    seconds: Math.round(seconds),
    damage: Math.round(damage),
  });
}
