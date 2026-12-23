// What lies over the picture: the clock, the mistakes, the time left, the button, and the cards before and after a night.
import { CUTS, MISTAKES } from './night.js';
import { WORDS } from './words.js';

const byId = (id) => document.getElementById(id);

function clockAt(minutes) {
  const hour = Math.floor(minutes / 60) || 12;
  return `${hour}:${String(minutes % 60).padStart(2, '0')}`;
}

function lineFor(night) {
  if (night.phase === 'look') return WORDS.look;
  if (night.phase === 'search') return WORDS.search;
  if (night.phase !== 'answer') return '';
  if (night.verdict === 'right') return night.change ? WORDS.right : WORDS.rightNothing;
  return `${WORDS[night.verdict]} ${night.change ? WORDS.changes[night.change.id] : WORDS.nothing}`;
}

/** Returns { show(night), openCard(night or null) }. */
export function createScreen({ onStart, onFine }) {
  const [clock, mistakes, line, bar, fine, card, start] = ['clock', 'mistakes', 'line', 'bar', 'fine', 'card', 'start'].map(byId);
  mistakes.append(...Array.from({ length: MISTAKES }, () => document.createElement('i')));
  fine.textContent = WORDS.fine;
  fine.addEventListener('click', onFine);
  start.addEventListener('click', () => {
    card.hidden = true;
    onStart();
  });
  addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || event.repeat) return;
    event.preventDefault(); // or a focused button would press itself too
    if (card.hidden) onFine();
    else start.click();
  });

  function show(night) {
    document.body.dataset.phase = night.phase;
    clock.textContent = clockAt(night.minutes);
    [...mistakes.children].forEach((mark, i) => mark.classList.toggle('made', i < night.mistakes));
    line.textContent = lineFor(night);
    line.classList.toggle('bad', night.phase === 'answer' && night.verdict !== 'right');
    bar.style.transform = `scaleX(${night.searchLeft})`;
    fine.disabled = night.phase !== 'search';
  }

  /** Without a night: the rules. After one: how it ended. */
  function openCard(night) {
    const end = night && WORDS[night.phase];
    byId('card-title').textContent = end ? end.title : WORDS.title;
    const lines = end ? [night.phase === 'won' ? end.text(night.found, CUTS) : end.text(clockAt(night.minutes))] : WORDS.rules;
    byId('card-text').innerHTML = lines.map((text) => `<p>${text}</p>`).join('');
    start.textContent = end ? WORDS.again : WORDS.start;
    card.hidden = false;
  }

  return { show, openCard };
}
