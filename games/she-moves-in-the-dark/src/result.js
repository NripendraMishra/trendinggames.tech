// How it went, as things to put on a card: after one night, and after all five.
import { CUTS } from './night.js';
import { WORDS } from './words.js';

function element(kind, className, ...inside) {
  const made = document.createElement(kind);
  made.className = className;
  made.append(...inside);
  return made;
}

/** pairs: [number, words]. */
const figures = (className, pairs) => element('div', className, ...pairs.map(([number, words]) => element('div', '', element('b', '', String(number)), words)));

/** night: one that is over. */
export const resultOfNight = (night) => [figures('figures', [[`${night.found} / ${CUTS}`, WORDS.result.found], [night.mistakes, WORDS.result.mistakes(night.mistakes)]]), ...missedIn(night)];

/** What had changed at each mistake; nothing at all after a night without one. */
export function missedIn({ missed }) {
  if (!missed.length) return [];
  const lines = missed.map((change) => element('span', '', change ? WORDS.changes[change.id] : WORDS.result.nothing));
  return [element('p', 'missed', element('strong', '', WORDS.result.missed), ...lines)];
}

/** best: for each night, the most cuts answered right in it. lost: how many nights were lost on the way. */
export function resultOfAll({ best, lost }) {
  const found = best.reduce((sum, one) => sum + one, 0);
  return [
    figures('figures', [[`${found} / ${best.length * CUTS}`, WORDS.result.found], [lost, WORDS.result.lost(lost)]]),
    figures('figures small', best.map((one, at) => [`${one} / ${CUTS}`, WORDS.night(at + 1)])),
  ];
}
