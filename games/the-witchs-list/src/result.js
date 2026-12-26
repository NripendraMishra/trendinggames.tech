// What the last card tells of a night that is over, line by line. No page: see cards.js.
import { WANTED } from './chain.js';
import { ENDINGS } from './records.js';
import { WORDS } from './words.js';

/** night: see night.js, records: see records.js, with this night in it already. Returns [[what, how much]]. */
export function linesOf({ isDead, chain, bag, times, candle }, records) {
  const words = WORDS.result;
  return [
    [words.list, words.of(chain.wanted, WANTED.length)],
    [words.bag, namesOf(bag.things) || words.empty],
    ...(isDead && bag.worth ? [[words.worth, words.lost(bag.worth)]] : []),
    [words.caught, words.times[times]],
    [words.candle, words.time(Math.floor(candle.secondsLeft / 60), Math.floor(candle.secondsLeft % 60))],
    [words.best, records.best ?? words.noBest],
    [words.endings, words.of(records.found, ENDINGS.length)],
  ];
}

/** Of three goblets only one name, and their number, which stays on the same line. */
function namesOf(things) {
  const counts = new Map();
  for (const { what } of things) counts.set(what, (counts.get(what) ?? 0) + 1);
  return [...counts].map(([what, count]) => (count > 1 ? `${count}\u00a0×\u00a0${WORDS.valuables[what]}` : WORDS.valuables[what])).join(', ');
}
