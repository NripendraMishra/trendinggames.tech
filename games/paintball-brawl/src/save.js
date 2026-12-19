// What the browser remembers between visits. Some browsers forbid it, above all inside another site: then the game
// simply starts fresh.
const PREFIX = 'paintball-brawl-';

export function remember(name, value) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch { /* forbidden or full: not worth a word to the player */ }
}

export function recall(name, otherwise) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name)) ?? otherwise;
  } catch {
    return otherwise;
  }
}
