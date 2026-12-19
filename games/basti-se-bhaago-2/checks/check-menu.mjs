// Headless check of the menu's rules: node checks/check-menu.mjs
// Levels open one after the other, the progress is kept, and a new journey starts from nothing.
import { createProgress } from '../src/progress.js';
import { createCollection } from '../src/collection.js';
import { menuOf } from '../src/menu-rules.js';
import { createTitleScene, TITLE } from '../src/title-scene.js';
import { isBlinkedOut } from '../src/lights.js';
import { LEVELS } from '../src/courses/index.js';
import { WORDS } from '../src/words.js';
import { ITCH_LEVELS } from '../src/itch.js';

let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};
const shelf = new Map();
const storage = { getItem: (key) => shelf.get(key) ?? null, setItem: (key, value) => shelf.set(key, value) };
const visit = () => {
  const [progress, collection] = [createProgress(storage, LEVELS.length), createCollection(storage)];
  return { progress, collection, menu: () => menuOf(LEVELS, progress.open(), collection.has) };
};
const openOnes = ({ levels }) => levels.filter(({ isOpen }) => isOpen).map(({ number }) => number).join('');

const first = visit();
expect(!first.menu().hasBegun && first.menu().next === 1 && openOnes(first.menu()) === '1', 'the first visit: only Level 1, and nothing to go on with');
first.progress.finish(1);
expect(openOnes(visit().menu()) === '12' && visit().menu().next === 2, 'Level 1 done: Level 2 is open, on the next visit too');
first.progress.finish(1);
first.progress.finish(0);
expect(first.progress.open() === 2, 'the same level again, or the test road, opens nothing more');
for (let level = 2; level <= LEVELS.length; level++) first.progress.finish(level);
expect(openOnes(visit().menu()) === '123456' && visit().menu().next === 6, 'all done: all six are open, and it goes on at the last');
first.progress.finish(2);
expect(first.progress.open() === 6, 'going back for a missed thing closes nothing');
first.collection.add('chunri');
const two = visit().menu().levels;
expect(two[1].isFound && !two[0].isFound && two[0].thing === WORDS.things.payal && two[5].thing === '', 'each level says what lies there and whether it is found');
expect(visit().menu().tally === WORDS.menu.tally(1, 5), 'the menu says how many of her things are found');
first.collection.addAll();
expect(visit().menu().tally === WORDS.menu.tally(5, 5), 'and with all five, what to do with them');
first.progress.clear();
first.collection.clear();
expect(!visit().menu().hasBegun && openOnes(visit().menu()) === '1', 'a new journey starts from nothing');
expect(visit().menu().tally === WORDS.menu.tally(0, 5), 'and with none of her things');
for (const spoilt of ['9', '-1', '2.5', 'x', '']) {
  shelf.set('basti-se-bhaago-2:level', spoilt);
  if (createProgress(storage, 6).open() !== 1) expect(false, `"${spoilt}" in the storage is not a level`);
}
shelf.clear();
const onItch = createProgress(storage, ITCH_LEVELS);
for (let level = 1; level <= ITCH_LEVELS; level++) onItch.finish(level);
const there = menuOf(LEVELS, onItch.open(), () => false, ITCH_LEVELS);
expect(openOnes(there) === '12' && there.levels.filter(({ isElsewhere }) => isElsewhere).map(({ number }) => number).join('') === '3456', 'on itch.io two levels are played and the other four are in the full game');
expect(visit().menu().levels.every(({ isElsewhere }) => !isElsewhere), 'on our own site all of them are here');
const refused = createProgress({ getItem() { throw new Error(); }, setItem() { throw new Error(); } }, 6);
refused.finish(1);
expect(refused.open() === 2, 'a browser that keeps nothing does not stop the game');

const scene = createTitleScene();
const gaps = [];
let [wasLit, seenMoving] = [true, 0];
let before = scene.view.place + scene.view.s;
for (let time = 0; time < 80; time += 1 / 60) {
  scene.step(1 / 60);
  const now = scene.view.place + scene.view.s;
  const isLit = !isBlinkedOut(scene.view.flicker);
  if (now !== before) {
    if (isLit || wasLit) seenMoving++;
    gaps.push(scene.view.place === 'none' ? '-' : Math.round(scene.view.s - TITLE.carAt));
  }
  [before, wasLit] = [now, isLit];
}
expect(gaps.length >= 7 && !seenMoving, `behind the menu she moves only while the lamps are out: ${gaps.join(' ')} m`);
process.exitCode = failures ? 1 : 0;
