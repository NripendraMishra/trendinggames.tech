// What to do with a car that is stuck, see stuck.js: the words, and on a touch screen the button that it takes.
import { WORDS } from './words.js';

export function createStuckHint() {
  const hint = document.getElementById('stuck');
  const [heading, how] = ['b', 'span'].map((tag) => hint.querySelector(tag));
  heading.textContent = WORDS.stuck.heading;

  return function update(isStuck, isTouch) {
    hint.hidden = !isStuck;
    if (isStuck) how.textContent = isTouch ? WORDS.stuck.fingers : WORDS.stuck.keys;
    document.body.classList.toggle('is-stuck', isStuck);
  };
}
