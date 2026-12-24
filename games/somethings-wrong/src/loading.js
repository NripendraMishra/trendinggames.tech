// What is seen before the first room is there. It stands in index.html, so that it is seen at once.
import { WORDS } from './words.js';

const LEAST = 0.03; // of the bar: something is seen from the start

/** Returns { show(share), fail(error), end() }. share: of the files that have come, from 0 to 1. */
export function createLoading() {
  const page = document.getElementById('loading');
  const bar = page.querySelector('i');

  function show(share) {
    bar.style.transform = `scaleX(${Math.max(share, LEAST)})`;
  }

  /** Says so to the player, who can only try again; and passes the error on, as nothing can go on without the room. */
  function fail(error) {
    const text = document.createElement('p');
    text.textContent = WORDS.stuck.text;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = WORDS.stuck.button;
    button.addEventListener('click', () => location.reload());
    page.lastElementChild.replaceWith(text, button);
    throw error;
  }

  return { show, fail, end: () => page.remove() };
}
