// What lies over the picture: the clock, the mistakes, the time left, the button, and the cards before and after a night.
import { CUTS, MISTAKES } from './night.js';
import { isLast, nightAfter, NIGHTS } from './nights.js';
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

const roomOf = (at) => WORDS.rooms[NIGHTS[at].room.id];

/** at, everywhere: the place of the night in NIGHTS. onStart is called for the button of any card. */
export function createScreen({ onStart, onFine }) {
  const [clock, mistakes, line, bar, fine, card, start] = ['clock', 'mistakes', 'line', 'bar', 'fine', 'card', 'start'].map(byId);
  mistakes.append(...Array.from({ length: MISTAKES }, () => document.createElement('i')));
  fine.textContent = WORDS.fine;
  fine.addEventListener('click', onFine);
  start.addEventListener('click', onStart);
  addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || event.repeat) return;
    event.preventDefault(); // or a focused button would press itself too
    if (card.hidden) onFine();
    else if (!start.hidden) start.click();
  });

  function show(night, at) {
    document.body.dataset.phase = night.phase;
    clock.textContent = `${WORDS.night(at + 1)} · ${clockAt(night.minutes)}`;
    [...mistakes.children].forEach((mark, i) => mark.classList.toggle('made', i < night.mistakes));
    line.textContent = lineFor(night);
    line.classList.toggle('bad', night.phase === 'answer' && night.verdict !== 'right');
    bar.style.transform = `scaleX(${night.searchLeft})`;
    fine.disabled = night.phase !== 'search';
  }

  /** Without a button the card is only something to read, in full black. */
  function openCard(title, lines, button) {
    byId('card-title').textContent = title;
    byId('card-text').innerHTML = lines.map((text) => `<p>${text}</p>`).join('');
    start.hidden = !button;
    start.textContent = button ?? '';
    card.hidden = false;
  }

  function closeCard() {
    card.hidden = true;
  }

  const openRules = (at) => openCard(WORDS.title, WORDS.rules, WORDS.start(at + 1));
  const openRoom = (at) => openCard(WORDS.night(at + 1), [roomOf(at)]);
  const openStuck = () => openCard(WORDS.stuck.title, [WORDS.stuck.text], WORDS.stuck.button);

  /** night: one that is over. */
  function openEnd(night, at) {
    const found = WORDS.found(night.found, CUTS);
    const next = nightAfter(at, night.phase);
    if (night.phase === 'lost') openCard(WORDS.lost.title, [WORDS.lost.text(clockAt(night.minutes))], WORDS.again(next + 1));
    else if (isLast(at)) openCard(WORDS.wonAll.title, [WORDS.wonAll.text, found], WORDS.anew);
    else openCard(WORDS.won.title(at + 1), [found, WORDS.won.next(roomOf(next))], WORDS.start(next + 1));
  }

  return { show, openRules, openRoom, openStuck, openEnd, closeCard };
}
