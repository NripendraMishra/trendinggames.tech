// The words over the picture: the card at the start and at a pause, and the hint at a door.
import { WORDS } from './words.js';

/** onPlay: the player clicked the card. Returns { loading(share), ready(), stuck(), setPlaying(isPlaying), hint(text) }. */
export function createScreen(onPlay) {
  const card = document.getElementById('card');
  const line = card.querySelector('p');
  const hintLine = document.getElementById('hint');
  let isReady = false;
  card.querySelector('h1').textContent = WORDS.title;
  document.getElementById('keys').append(...WORDS.keys.flatMap(([key, what]) => [element('dt', key), element('dd', what)]));
  card.addEventListener('click', () => isReady && onPlay());

  return {
    loading: (share) => { line.textContent = `${WORDS.loading} ${Math.round(share * 100)}%`; },
    stuck: () => { line.textContent = WORDS.stuck; },
    ready() {
      isReady = true;
      line.textContent = WORDS.play;
    },
    setPlaying(isPlaying) {
      card.hidden = isPlaying;
      if (!isPlaying) line.textContent = WORDS.goOn;
    },
    hint: (text) => { if (hintLine.textContent !== text) hintLine.textContent = text; },
  };
}

function element(name, text) {
  const made = document.createElement(name);
  made.textContent = text;
  return made;
}
