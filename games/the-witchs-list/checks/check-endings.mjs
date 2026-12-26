// The two good ends: with all four things the witch waits for an answer, E gives and F burns. Is nobody asked to answer by mistake, does the
// candle decide what can be done, can one read what is said, and does nobody walk through anybody?
import { WANTED } from '../src/chain.js';
import { ASKS } from '../src/endings.js';
import { MAIN_DOOR, START } from '../src/plan.js';
import { WORDS } from '../src/words.js';
import { DT, findOf, goTo, placesFor, quiet, use } from './guide.mjs';
import { fromLeaves } from './leaves.mjs';
import { apart, STILL } from './wanderer.mjs';

const READING = 15; // letters a second, not faster
const LONGEST = { asks: 16, gave: 18, burned: 22 }; // seconds
const HEAD = 0.25; // metres round the thief's eyes that stay free
const HER_HALF = 0.3; // metres: gown and arms
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };

/** At the main door with everything, and the door is opened; a second has passed then. */
function meet(wishes = {}, dress = () => {}) {
  const night = quiet(wishes);
  for (const id of ['main-key', ...WANTED]) night.chain.has.add(id);
  dress(night);
  night.thief.standAt({ ...START, yaw: Math.PI });
  const happened = use(night, findOf(night, 'exit'));
  return { night, happened };
}
/** Lets time pass until isDone. Returns { story: [[seconds, what, detail]], seconds, nearest: the leaves and the eyes, metres }. */
function watch(night, isDone, controls = () => ({})) {
  const story = [];
  let [seconds, nearest] = [0, Infinity];
  for (; !isDone() && seconds < 60; seconds += DT) {
    story.push(...night.step(DT, { ...STILL, ...controls(seconds) }).map((one) => [seconds, ...one]));
    if (night.scene) nearest = Math.min(nearest, fromLeaves(night.thief, night.scene.door));
  }
  return { story, seconds, nearest };
}
const press = (night, key) => night.step(DT, { ...STILL, [key]: true });
const isAsked = (night) => () => night.isAsked;
const isOver = (night) => () => night.phase === 'over';
const names = (story) => story.map(([, what, detail]) => (['says', 'given', 'burns', 'candle'].includes(what) ? detail : what)).join(' ');
/** What there is too little time to read: until the next words, or until it is dark or over. */
function hurried(story, end) {
  const said = story.filter(([, what]) => what === 'says');
  return said.filter(([at, , which], i) => WORDS.bargain[which][1].length / READING > (said[i + 1]?.[0] ?? end) - at).map(([, , which]) => which);
}

// 1. She waits for an answer.
{
  const { night, happened } = meet({ seconds: 300 });
  const before = night.candle.secondsLeft;
  expect(happened.some(([what]) => what === 'bargain') && night.phase === 'bargain' && night.end === '', 'with all four things the first E opens the door');
  const { story, seconds, nearest } = watch(night, isAsked(night));
  expect(names(story) === 'welcome wants near begs forbids asked' && seconds < LONGEST.asks && !hurried(story, seconds).length, `she asks after ${seconds.toFixed(1)} s: ${names(story)}`);
  expect(nearest > HEAD, `the door passes ${nearest.toFixed(2)} m from the eyes`);
  watch(night, () => false);
  expect(night.phase === 'bargain' && night.candle.secondsLeft === before, 'she waits for a minute and longer, and the candle does not get shorter');
  night.step(DT, { ...STILL, hand: true, throw: true, ahead: 1 });
  expect(night.phase === 'bargain', 'a click is no answer');
}
{
  const { night } = meet();
  const mashed = watch(night, isAsked(night), (seconds) => (seconds < ASKS + 3 && Math.floor(seconds * 4) !== Math.floor((seconds - DT) * 4) ? { give: true, hand: true, skip: true, candle: true } : {}));
  expect(night.phase === 'bargain' && night.candle.isLit && mashed.seconds > ASKS + 4, `who presses all keys while she talks has not answered: asked only after ${mashed.seconds.toFixed(1)} s`);
}

// 2. What the candle allows.
const DRESSED = {
  lit: { answer: ['candle'], how: 'burned' },
  out: { dress: (night) => night.candle.blowOut(), answer: ['candle', 'wait', 'candle'], how: 'burned', costs: 1 },
  striking: { dress: (night) => { night.candle.blowOut(); night.candle.use(); }, answer: ['candle'], how: 'burned' },
  'out, no matches': { wishes: { matches: 0 }, dress: (night) => night.candle.blowOut(), answer: ['candle', 'wait', 'candle'], how: '' },
  'out, given': { dress: (night) => night.candle.blowOut(), answer: ['give'], how: 'gave' },
  'being lit, given': { dress: (night) => night.candle.blowOut(), answer: ['candle', 'give'], how: 'gave', costs: 1 },
};
for (const [state, { wishes, dress, answer, how, costs = 0 }] of Object.entries(DRESSED)) {
  const { night } = meet(wishes, dress);
  watch(night, isAsked(night));
  const matches = night.candle.matches;
  for (const one of answer) {
    if (one === 'wait') { let t = 0; watch(night, () => (t += DT) > 1.5); } else press(night, one);
  }
  expect(night.end === how && matches - night.candle.matches === costs && !night.isDead, `candle ${state}: ${answer.join(', ')} → ${how || 'she still waits'}`);
}

// 3. The two ends.
const TELLS = {
  gave: { key: 'give', wants: 'diary comb doll ring laugh mine passes come keep forget over' },
  burned: { key: 'candle', wants: 'what diary comb no doll ring passes sister blown takes caught go forget over' },
};
for (const [how, { key, wants }] of Object.entries(TELLS)) {
  const { night } = meet();
  night.bag.put([{ kind: 'valuable', what: 'lion' }]);
  watch(night, isAsked(night));
  press(night, key);
  const places = [];
  let darkFrom = Infinity;
  const end = watch(night, isOver(night), (seconds) => {
    const { her, away, isAlone, isDark, seconds: at } = night.scene;
    if (her) places.push({ her, witch: isAlone ? null : { x: MAIN_DOOR.x, z: MAIN_DOOR.z + away }, thief: { ...night.thief }, isDark });
    darkFrom = isDark ? Math.min(darkFrom, at) : Infinity;
    return { give: seconds > 1, candle: seconds > 2, hand: seconds > 1, yaw: 0 };
  });
  expect(night.end === how && names(end.story) === wants && end.seconds < LONGEST[how] && !hurried(end.story, darkFrom).length, `${how}: ${names(end.story)}, ${end.seconds.toFixed(1)} s, too fast to read: ${hurried(end.story, darkFrom).join() || 'nothing'}`);
  const seen = places.filter(({ isDark }) => !isDark);
  const [toThief, toWitch] = [Math.min(...seen.map(({ her, thief }) => apart(her, thief))), Math.min(...seen.filter(({ witch }) => witch).map(({ her, witch }) => apart(her, witch)))];
  const inDoorway = seen.filter(({ her }) => Math.abs(her.z - MAIN_DOOR.z) < 0.3).every(({ her }) => Math.abs(her.x - MAIN_DOOR.x) + HER_HALF < MAIN_DOOR.width / 2 + 0.02);
  const isBehind = places[0].her.z < places[0].thief.z - 1;
  expect(isBehind && toThief > 0.45 && inDoorway, `she comes from behind, ${toThief.toFixed(2)} m past the thief, and through the doorway`);
  expect(toWitch > (how === 'gave' ? 0.6 : 0.2), `${toWitch.toFixed(2)} m from the witch`);
  expect(!seen.some(({ her }) => her.speed > 2.9) && night.bag.worth > 0 && WORDS.ends[how].text(4, night.bag.worth).includes(String(night.bag.worth)) && !/\d/.test(WORDS.ends[how].text(4, 0)), 'not faster than in a hunt; the last card tells the worth of the bag, or that it is empty');
  night.begin();
  expect(night.phase === 'free' && night.scene === null && night.end === '' && !night.isAsked && night.chain.wanted === 0, 'and a new night begins');
}

// 4. The whole way, run.
for (const [how, { key }] of Object.entries(TELLS)) {
  const night = quiet();
  let stuck = '';
  for (const id of ['clock', 'library-key', 'diary', 'comb', 'drawer', 'attic-key', 'doll', 'ring', 'main-key', 'exit']) {
    const find = findOf(night, id);
    const places = placesFor(night, find).sort((a, b) => apart(a, find) - apart(b, find));
    if (goTo(night, places[Math.floor(places.length / 3)], true) === Infinity || !use(night, find).length) { stuck = id; break; }
  }
  watch(night, isAsked(night));
  press(night, key);
  watch(night, isOver(night));
  expect(!stuck && night.end === how, `a bot plays from the first clue to the end "${how}"${stuck && `: stuck at ${stuck}`}`);
}

const spoken = Object.values(WORDS.bargain);
expect(spoken.every(([speaker, line]) => ['witch', 'mistress'].includes(speaker) && line) && !WORDS.ends.out, 'everybody who speaks has a name and words');

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
