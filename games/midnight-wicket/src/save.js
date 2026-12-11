// What the browser remembers between visits: the highest score, how many matches were played and won, the same for
// 2 Player online duels against a real opponent (design Q5), sound off.
import { TXT } from './theme.js';

export function loadProgress() {
  const fresh = { best: 0, played: 0, wins: 0, duelPlayed: 0, duelWins: 0, muted: false };
  try {
    const saved = JSON.parse(localStorage.getItem(TXT.saveKey));
    if (!saved || typeof saved !== 'object') return fresh;
    const count = (n) => (Number.isInteger(n) && n >= 0 ? n : 0);
    return {
      best: count(saved.best),
      played: count(saved.played),
      wins: count(saved.wins),
      duelPlayed: count(saved.duelPlayed),
      duelWins: count(saved.duelWins),
      muted: saved.muted === true,
    };
  } catch {
    return fresh;
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(TXT.saveKey, JSON.stringify(progress));
  } catch {
    // private mode / storage full: the game still works, it just won't remember
  }
}

/** Adds a finished match to the progress. Returns whether its score is a new best. */
export function recordMatch(progress, match) {
  const { runs } = match.innings;
  progress.played += 1;
  if (match.status === 'won') progress.wins += 1;
  const isNewBest = runs > progress.best;
  if (isNewBest) progress.best = runs;
  return { isNewBest };
}

/** Adds a finished 2 Player duel against a real opponent. */
export function recordDuel(progress, hasWon) {
  progress.duelPlayed += 1;
  if (hasWon) progress.duelWins += 1;
}
