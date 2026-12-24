// What lies over the picture during a night: the clock, the mistakes, the time left and the button.
import { MISTAKES } from './night.js';
import { clockAt, WORDS } from './words.js';

function lineFor(night) {
  if (night.phase === 'look') return WORDS.look;
  if (night.phase === 'search') return WORDS.search;
  if (night.phase !== 'answer') return '';
  if (night.verdict === 'right') return night.change ? WORDS.right : WORDS.rightNothing;
  return `${WORDS[night.verdict]} ${night.change ? WORDS.changes[night.change.id] : WORDS.nothing}`;
}

export function createScreen({ onFine, onPause }) {
  const [clock, mistakes, line, bar, fine, pause] = ['clock', 'mistakes', 'line', 'bar', 'fine', 'pause'].map((id) => document.getElementById(id));
  mistakes.append(...Array.from({ length: MISTAKES }, () => document.createElement('i')));
  fine.addEventListener('click', onFine);
  pause.addEventListener('click', onPause);
  write();

  /** What stands on the buttons: once, and again in another language. */
  function write() {
    fine.textContent = WORDS.fine;
    pause.innerHTML = WORDS.pause;
  }

  /** at: the place of the night in NIGHTS. */
  function show(night, at) {
    document.body.dataset.phase = night.phase;
    clock.textContent = `${WORDS.night(at + 1)} · ${clockAt(night.minutes)}`;
    [...mistakes.children].forEach((mark, i) => mark.classList.toggle('made', i < night.mistakes));
    line.textContent = lineFor(night);
    line.classList.toggle('bad', night.phase === 'answer' && night.verdict !== 'right');
    bar.style.transform = `scaleX(${night.searchLeft})`;
    fine.disabled = night.phase !== 'search';
  }

  /** Nothing over the picture: no night is being played. */
  function hide() {
    delete document.body.dataset.phase;
  }

  return { show, hide, write };
}
