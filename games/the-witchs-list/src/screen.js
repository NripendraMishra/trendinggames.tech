// The words over the picture: the card at the start and at a pause, with the witch's list, the hint at a door, the matches, the bag, and the dark after she caught the thief.
import { WORDS } from './words.js';

const READING = { least: 6000, letter: 85 }; // milliseconds that a line stays, the longer the longer
const SAVED = 3000; // milliseconds

/** onPlay: the player clicked the card, or wants to go on with the night that was kept; onNewNight: they want a new one instead.
 * Returns { loading(share), ready(kept): what is told of the kept night, if there is one, stuck(), saved(): tells for a moment that it was, setPlaying(isPlaying), hint(text), matches(count), bag({ weight, worth, things }),
 * dark(isDark), say(text, speaker): 'witch', 'mistress' or nobody, add(text): a line of the witch below what was said just now, list(ids of the things and keys that they have), over({ title, text, isDead }): the last card,
 * scene(isOn, isAsked): one only looks on, so all that is for playing is hidden; isAsked: but now the witch wants an answer. */
export function createScreen(onPlay, onNewNight) {
  const card = document.getElementById('card');
  const line = card.querySelector('p');
  const hintLine = document.getElementById('hint');
  const box = document.getElementById('matches');
  const bagLine = document.getElementById('bag');
  const darkness = document.getElementById('dark');
  const said = document.getElementById('said');
  const list = document.getElementById('list');
  const keysFound = document.getElementById('keys-found');
  const lines = Object.entries(WORDS.list).map(([id, text]) => [id, element('li', text)]);
  bagLine.append(element('div', ''));
  const choices = document.getElementById('choices');
  const savedLine = document.getElementById('saved');
  let isReady = false;
  let silence = 0;
  const title = card.querySelector('h1');
  title.textContent = WORDS.title;
  document.getElementById('keys').append(...WORDS.keys.flatMap(([key, what]) => [element('dt', key), element('dd', what)]));
  list.append(...lines.map(([, line]) => line));
  card.addEventListener('click', () => isReady && choices.hidden && onPlay());
  choices.append(choice(WORDS.resume, onPlay), choice(WORDS.newNight, onNewNight));
  savedLine.textContent = WORDS.saved;

  function choice(text, onChoice) {
    const button = element('button', text);
    button.addEventListener('click', (event) => {
      event.stopPropagation(); // the card below it takes clicks too
      choices.hidden = true;
      line.textContent = WORDS.play;
      onChoice();
    });
    return button;
  }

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
    loading: (share) => { line.textContent = `${WORDS.loading} ${Math.round(share * 100)}%`; },
    stuck: () => { line.textContent = WORDS.stuck; },
    ready(kept) {
      isReady = true;
      choices.hidden = !kept;
      line.textContent = kept || WORDS.play;
    },
    saved() {
      savedLine.getAnimations().forEach((one) => one.cancel());
      savedLine.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.1 }, { opacity: 0.85, offset: 0.7 }, { opacity: 0 }], SAVED);
    },
    setPlaying(isPlaying) {
      card.hidden = isPlaying;
      card.classList.remove('is-over', 'is-dead');
      title.textContent = WORDS.title;
      if (!isPlaying) line.textContent = WORDS.goOn;
    },
    dark: (isDark) => darkness.classList.toggle('is-dark', isDark),
    say,
    add(text) {
      const line = element('p', text);
      line.className = 'is-witch';
      said.append(line);
      keepSaid();
    },
    list(has) {
      for (const [id, one] of lines) one.classList.toggle('is-found', has.has(id));
      const names = Object.entries(WORDS.keyNames).filter(([lock]) => has.has(`${lock}-key`)).map(([, name]) => name);
      keysFound.textContent = names.length ? `${WORDS.keysFound}: ${names.join(', ')}` : '';
    },
    over(end) {
      card.hidden = false;
      card.classList.add('is-over');
      card.classList.toggle('is-dead', end.isDead);
      title.textContent = end.title;
      line.replaceChildren(end.text, element('small', WORDS.again));
    },
    scene(isOn, isAsked) {
      document.body.classList.toggle('is-scene', isOn);
      document.body.classList.toggle('is-asked', isAsked);
    },
    hint: (text) => { if (hintLine.textContent !== text) hintLine.textContent = text; },
    bag({ weight, worth, things }) {
      const text = things.length ? WORDS.bag(weight, worth) : '';
      if (bagLine.firstChild.textContent === text) return;
      bagLine.replaceChildren(element('div', text), ...(text ? [element('small', WORDS.throwAway)] : []));
    },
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
