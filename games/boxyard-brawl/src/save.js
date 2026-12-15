// Keeps the progress in this browser. Without storage (blocked or full) the game still works; it just forgets.
import { readProgress } from './progress.js';

const KEY = 'boxyard-brawl';

export function loadProgress() {
  try {
    return readProgress(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return readProgress(null);
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // nothing to be done: see above
  }
}
