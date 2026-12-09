// What the browser remembers between visits: the best solo length, how many solo matches were played and how many
// ended in the top 3 (party keeps no record), whether the sound is off, and the name last used online.

export const NAME_MAX = 14; // the server cuts names to this too

/** A clean progress from whatever was stored (anything broken or missing counts as 0). */
export function readProgress(raw) {
  const fresh = { best: 0, played: 0, top3: 0, muted: false, name: '' };
  try {
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return fresh;
    const count = (n) => (Number.isInteger(n) && n >= 0 ? n : 0);
    const name = typeof saved.name === 'string' ? saved.name.slice(0, NAME_MAX) : '';
    return { best: count(saved.best), played: count(saved.played), top3: count(saved.top3), muted: saved.muted === true, name };
  } catch {
    return fresh;
  }
}

export function loadProgress(key) {
  try {
    return readProgress(localStorage.getItem(key));
  } catch {
    return readProgress(null); // storage blocked: start fresh
  }
}

export function saveProgress(key, progress) {
  try {
    localStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // private mode / storage full: the game still works, it just won't remember
  }
}

/** Adds a finished solo match. length = the player's final length. Returns whether it is a new best. */
export function recordSolo(progress, match, length) {
  progress.played += 1;
  if (match.outcome === 'won') progress.top3 += 1;
  const isNewBest = length > progress.best;
  if (isNewBest) progress.best = length;
  return isNewBest;
}
