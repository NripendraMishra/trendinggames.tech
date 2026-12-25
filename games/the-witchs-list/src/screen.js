// The words over the picture: the card at the start and at a pause, the hint at a door, the matches, and the dark after she caught the thief.
import { WORDS } from './words.js';

const READING = 6000; // milliseconds that a line stays

/** onPlay: the player clicked the card. Returns { loading(share), ready(), stuck(), setPlaying(isPlaying), hint(text), matches(count),
 * dark(isDark), say(text), over() }. */
export function createScreen(onPlay) {
  const card = document.getElementById('card');
  const line = card.querySelector('p');
  const hintLine = document.getElementById('hint');
  const box = document.getElementById('matches');
  const darkness = document.getElementById('dark');
  const said = document.getElementById('said');
  let isReady = false;
  let silence = 0;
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
    dark: (isDark) => darkness.classList.toggle('is-dark', isDark),
    say(text) {
      said.textContent = text;
      clearTimeout(silence);
      silence = setTimeout(() => { said.textContent = ''; }, READING);
    },
    over() {
      card.hidden = false;
      line.textContent = WORDS.over;
    },
    hint: (text) => { if (hintLine.textContent !== text) hintLine.textContent = text; },
    matches(count) {
      if (box.childElementCount === count) return;
      box.replaceChildren(...Array.from({ length: count }, () => document.createElement('i')));
      box.setAttribute('aria-label', `${WORDS.matches}: ${count}`);
    },
  };
}

function element(name, text) {
  const made = document.createElement(name);
  made.textContent = text;
  return made;
}
