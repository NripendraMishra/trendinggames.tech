// How much of the game has been fetched, shown while there is nothing else to see.
import { WORDS } from './words.js';

export function createLoading() {
  const panel = document.getElementById('loading');
  const [bar, share] = ['.bar i', 'p span'].map((tag) => panel.querySelector(tag));
  let [wanted, here] = [0, 0];

  function show() {
    const done = Math.round((here / wanted) * 100);
    bar.style.width = `${done}%`;
    share.textContent = `${done}%`;
  }

  /** Counts a file in. Returns its promise unchanged. */
  function track(file) {
    wanted++;
    file.then(() => {
      here++;
      show();
    }, () => {}); // whoever waits for the file deals with its failure
    return file;
  }

  function fail() {
    panel.querySelector('p').textContent = WORDS.loading.failed;
  }

  return { track, fail, end: () => (panel.hidden = true) };
}
