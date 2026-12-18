// The words beside a thing of Naina's that has just been found: its name, and how many there are so far.
import { isShown } from './keepsakes.js';
import { WORDS } from './words.js';

export function createFindCard() {
  const card = document.getElementById('found');
  const [name, count, why] = ['b', 'span', 'small'].map((tag) => card.querySelector(tag));

  /** keepsake: the run's, or null. */
  return function update(keepsake, collection) {
    card.hidden = !isShown(keepsake);
    if (card.hidden) return;
    name.textContent = WORDS.find.heading(WORDS.things[keepsake.kind]);
    count.textContent = `${collection.count()}/${collection.total}`;
    why.textContent = collection.isComplete() ? WORDS.find.isLast : WORDS.find.isNotLast;
  };
}
