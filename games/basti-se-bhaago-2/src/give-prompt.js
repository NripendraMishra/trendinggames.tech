// What the player has to do in the secret ending: give Naina this thing. And where it was found.
import { WORDS } from './words.js';

/** levels: all the courses. Returns update(kind or null, isTouch: played with fingers). */
export function createGivePrompt(levels) {
  const prompt = document.getElementById('give');
  const [what, where] = ['b', 'span'].map((tag) => prompt.querySelector(tag));
  return function update(kind, isTouch) {
    prompt.hidden = !kind;
    if (!kind) return;
    const found = levels.findIndex(({ keepsake }) => keepsake?.kind === kind);
    what.textContent = (isTouch ? WORDS.give.withFinger : WORDS.give.withKey)(WORDS.things[kind]);
    where.textContent = WORDS.give.foundIn(found + 1, levels[found].name);
  };
}
