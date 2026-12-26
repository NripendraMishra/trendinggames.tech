// The words over the picture while one plays: the hint at a door, the matches, the bag, what is said, and the dark after she caught the thief.
import { withoutKeys, WORDS } from './words.js';

const READING = { least: 6000, letter: 85 }; // milliseconds that a line stays, the longer the longer
const SAVED = 3000; // milliseconds

/** isTouch(): do they play without keys? Returns { saved(): tells for a moment that the night was, hint(text), matches(count), bag({ weight, worth, things }),
 * dark(isDark), say(text, speaker): 'witch', 'mistress' or nobody, add(text): a line of the witch below what was said just now,
 * scene(isOn, isAsked): one only looks on, so all that is for playing is hidden; isAsked: but now the witch wants an answer. */
export function createScreen(isTouch) {
  const hintLine = document.getElementById('hint');
  const box = document.getElementById('matches');
  const bagLine = document.getElementById('bag');
  const darkness = document.getElementById('dark');
  const said = document.getElementById('said');
  bagLine.append(element('div', ''));
  const savedLine = document.getElementById('saved');
  let silence = 0;
  const fitting = (text) => (isTouch() ? withoutKeys(text) : text);

  function say(text, speaker = '') {
    said.textContent = text;
    said.className = speaker && `is-${speaker}`;
    keepSaid();
  }

  /** As long as one needs to read it all. */
  function keepSaid() {
    clearTimeout(silence);
    silence = setTimeout(() => { said.textContent = ''; }, Math.max(READING.least, said.textContent.length * READING.letter));
  }

  return {
    saved() {
      savedLine.textContent = WORDS.saved;
      savedLine.getAnimations().forEach((one) => one.cancel());
      savedLine.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.1 }, { opacity: 0.85, offset: 0.7 }, { opacity: 0 }], SAVED);
    },
    dark: (isDark) => darkness.classList.toggle('is-dark', isDark),
    say,
    add(text) {
      const line = element('p', text);
      line.className = 'is-witch';
      said.append(line);
      keepSaid();
    },
    scene(isOn, isAsked) {
      document.body.classList.toggle('is-scene', isOn);
      document.body.classList.toggle('is-asked', isAsked);
    },
    hint(text) {
      if (hintLine.textContent !== fitting(text)) hintLine.textContent = fitting(text);
    },
    bag({ weight, worth, things }) {
      const text = things.length ? WORDS.bag(weight, worth) : '';
      if (bagLine.firstChild.textContent === text) return;
      bagLine.replaceChildren(element('div', text), ...(text && !isTouch() ? [element('small', WORDS.throwAway)] : []));
    },
    matches(count) {
      const told = `${WORDS.matches}: ${count}`;
      if (box.getAttribute('aria-label') === told) return;
      box.replaceChildren(...Array.from({ length: count }, () => document.createElement('i')));
      box.setAttribute('aria-label', told);
    },
  };
}

function element(name, text) {
  const made = document.createElement(name);
  made.textContent = text;
  return made;
}
