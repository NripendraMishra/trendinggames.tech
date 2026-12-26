// The three bad ends of a night: the candle burns down, the thief goes out with less than all four things, the mistress catches them a
// third time. Does each come when it should and only then, can one read what the witch says, and does the door hit nobody?
import { FACE } from '../src/deaths.js';
import { createNight, TIMES } from '../src/night.js';
import { MAIN_DOOR, roomOf, START } from '../src/plan.js';
import { WORDS } from '../src/words.js';
import { DT, findOf, goTo, placesFor, quiet, use } from './guide.mjs';
import { apart, dice, STILL, towards } from './wanderer.mjs';

const READING = 15; // letters a second, not faster
const LONGEST = { candle: 12, list: 18 }; // seconds
const LEAF = { long: 0.96, hinge: 0.96, open: (104 * Math.PI) / 180 }; // as main-door-view.js draws them
const HEAD = 0.25; // metres round the thief's eyes that stay free
const THINGS = ['diary', 'comb', 'doll', 'ring'];
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };

/** Lets time pass, or presses something. Returns [[seconds, what, detail]]. */
function wait(night, seconds, controls = {}) {
  const all = [];
  for (let t = 0; t < seconds; t += DT) all.push(...night.step(DT, { ...STILL, yaw: night.thief.yaw, pitch: night.thief.pitch, ...controls }).map((one) => [t, ...one]));
  return all;
}

/** From the first step of dying to the last card. Returns { story, seconds, nearest: leaf and eyes, metres }. */
function watchEnd(night, controls = {}) {
  const story = [];
  let [seconds, nearest] = [0, Infinity];
  for (; night.phase === 'dying' && seconds < 60; seconds += DT) {
    story.push(...night.step(DT, { ...STILL, yaw: 0, pitch: 0, ...controls }).map((one) => [seconds, ...one]));
    const angle = night.scene.door * LEAF.open;
    if (night.scene.eyes) for (let share = 0; share <= 1; share += 0.1) for (const side of [-1, 1]) {
      const x = side * (LEAF.hinge - share * LEAF.long * Math.cos(angle));
      const z = MAIN_DOOR.z - 0.08 - share * LEAF.long * Math.sin(angle);
      nearest = Math.min(nearest, Math.hypot(x + MAIN_DOOR.x - night.thief.x, z - night.thief.z));
    }
  }
  return { story, seconds, nearest };
}
const names = (story) => story.map(([, what, detail]) => (what === 'candle' ? detail : what)).join(' ');

/** Which of her lines there is too little time for: until the next one, or her face. */
function hurried(story, how, wanted) {
  const heard = story.filter(([, what]) => what === 'threat' || what === 'face');
  return WORDS.threats[how].filter((line, i) => (Array.isArray(line) ? line[wanted] : line).length / READING > heard[i + 1][0] - heard[i][0]);
}

// 1. The candle.
{
  const night = quiet({ seconds: 20 });
  const way = goTo(night, { x: 1, z: 9 }, false);
  wait(night, 20 - way - 0.5);
  expect(night.phase === 'free' && night.candle.isLit, 'as long as the candle burns nothing happens');
  const story = wait(night, 1);
  expect(night.phase === 'dying' && night.end === 'candle' && names(story).startsWith('gone dying'), `it burns down: ${names(story)}`);
  const place = { ...night.thief };
  const end = watchEnd(night, { ahead: 1, isRunning: true, yaw: 1, hand: true, candle: true, throw: true });
  expect(names(end.story) === 'laugh threat laugh threat face bites over', `then: ${names(end.story)}`);
  expect(apart(place, night.thief) === 0 && night.thief.yaw === 1, 'the thief can look round, but not get away');
  expect(end.seconds < LONGEST.candle && !hurried(end.story, 'candle').length, `it takes ${end.seconds.toFixed(1)} s, and her lines can be read`);
  expect(night.phase === 'over' && !wait(night, 1).length, 'then the night is over');
  night.begin();
  expect(night.phase === 'free' && night.end === '' && night.scene === null && night.candle.share === 1, 'and a new one begins with a whole candle');

  const caught = createNight({ seconds: 200 }, dice(4));
  const deaths = [];
  for (let i = 0; i < TIMES - 1; i++) {
    caught.mistress.standAt({ x: START.x, z: START.z - 0.9, yaw: Math.PI }, 0);
    for (let t = 0; t < 20 && caught.times === i; t += DT) caught.step(DT, STILL);
    wait(caught, 2.1);
    deaths.push(caught.candle.secondsLeft > 40 && caught.phase === 'free');
  }
  expect(deaths.every(Boolean), 'being caught shortens the candle, but never ends it');

  const dark = quiet({ seconds: 5 });
  dark.step(DT, { ...STILL, candle: true });
  expect(!wait(dark, 60).length && dark.phase === 'free', 'blown out it costs nothing: in the dark she does not come');
}

// 2. Out with less than four things.
const DRESSED = { lit: () => {}, out: (night) => night.candle.blowOut(), striking: (night) => { night.candle.blowOut(); night.candle.use(); } };
for (let wanted = 0; wanted < THINGS.length; wanted++) {
  for (const [state, prepare] of Object.entries(DRESSED)) {
    const night = quiet();
    const exit = findOf(night, 'exit');
    for (const id of ['main-key', ...THINGS.slice(0, wanted)]) night.chain.has.add(id);
    night.thief.standAt({ ...START, yaw: Math.PI });
    const first = use(night, exit);
    wait(night, 0.3, { yaw: Math.PI });
    const again = use(night, exit); // at once: too soon, and it takes a second
    const isAlive = night.phase === 'free' && !again.length;
    wait(night, 1, { yaw: Math.PI });
    prepare(night);
    const isWarned = night.isWarned && night.find === exit;
    night.step(DT, { ...STILL, yaw: Math.PI, hand: true });
    const { story, seconds, nearest } = watchEnd(night);
    const wants = `opens ${state === 'lit' ? '' : 'caught '}threat threat threat blown laugh face bites over`;
    const isRight = first.some(([what, count]) => what === 'refused' && count === wanted) && isAlive && isWarned && night.end === 'list' && names(story) === wants && seconds < LONGEST.list && nearest > HEAD && !hurried(story, 'list', wanted).length;
    if (!isRight || state === 'lit') expect(isRight, `${wanted} things, candle ${state}: warned, a second hand too soon does nothing, then ${names(story)}, ${seconds.toFixed(1)} s, the door passes ${nearest.toFixed(2)} m away`);
  }
}
{
  const plain = quiet();
  const places = placesFor(plain, findOf(plain, 'exit')).filter((_, i) => i % 6 === 0);
  const near = places.map((place) => {
    const night = quiet();
    const exit = findOf(night, 'exit');
    night.chain.has.add('main-key');
    night.thief.standAt({ ...place, yaw: towards(place, exit) });
    const look = { yaw: night.thief.yaw };
    night.step(DT, { ...STILL, ...look });
    night.step(DT, { ...STILL, ...look, hand: true });
    wait(night, 1.6, look);
    night.step(DT, { ...STILL, ...look, hand: true });
    return night.phase === 'dying' ? watchEnd(night).nearest : 0;
  });
  expect(near.length > 10 && Math.min(...near) > HEAD, `from each of ${near.length} places at the door: nobody is hit by it, the nearest ${Math.min(...near).toFixed(2)} m`);
}
{
  const night = quiet();
  const exit = findOf(night, 'exit');
  night.chain.has.add('main-key').add('diary');
  const hall = roomOf('hall');
  const warn = () => { night.thief.standAt({ ...START, yaw: Math.PI }); return use(night, exit).some(([what]) => what === 'refused'); };
  expect(warn(), 'at the door they are warned');
  wait(night, 1, { yaw: Math.PI });
  const other = night.doors.find(({ plan }) => plan.rooms.includes(hall.id) && !plan.lock).plan.rooms.find((id) => id !== hall.id);
  const { x, z } = roomOf(other);
  night.thief.standAt({ x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, yaw: 0 });
  night.room = roomOf(other);
  wait(night, 0.2);
  expect(!night.isWarned && warn() && night.phase === 'free', 'who was in another room meanwhile is warned anew');
  wait(night, 1, { yaw: Math.PI });
  night.chain.has.add('comb');
  wait(night, 0.1, { yaw: Math.PI });
  expect(!night.isWarned && warn() && night.phase === 'free', 'and who has found one more thing, too');
  for (const id of THINGS) night.chain.has.add(id);
  wait(night, 1, { yaw: Math.PI });
  use(night, exit);
  expect(night.phase === 'over' && night.end === 'out', 'with all four she lets them out, warned or not');
}

// 3. The whole way, run: past the diary and the comb, straight to the key.
{
  const night = quiet();
  let story = [];
  for (const id of ['drawer', 'attic-key', 'doll', 'ring', 'main-key', 'exit', 'exit']) {
    const find = findOf(night, id);
    const places = placesFor(night, find).sort((a, b) => apart(a, find) - apart(b, find));
    if (goTo(night, places[Math.floor(places.length / 3)], true) === Infinity) { story = [`stuck before ${id}`]; break; }
    story = use(night, find).map(([what, detail]) => (typeof detail === 'object' ? what : `${what} ${detail}`));
    wait(night, 1, { yaw: night.thief.yaw });
  }
  expect(story.includes('dying list') && night.chain.wanted === 2, `a bot fetches the doll, the ring and the key only, and goes out: ${story}`);
  watchEnd(night);
  expect(night.end === 'list' && night.phase === 'over', 'and the witch keeps it');
}

// 4. The mistress, and words for all of them.
{
  const night = createNight({}, dice(8));
  for (let i = 0; i < TIMES; i++) {
    night.mistress.standAt({ x: night.thief.x, z: night.thief.z - 0.9, yaw: Math.PI }, 0);
    for (let t = 0; t < 20 && night.times === i; t += DT) night.step(DT, STILL);
    wait(night, 2.1);
  }
  expect(night.phase === 'over' && night.end === 'mistress' && night.scene === null, 'the third time the mistress keeps them, without the witch');
  const ends = ['mistress', 'candle', 'list'].flatMap((end) => [0, 1, 2, 3].map((wanted) => `${WORDS.ends[end].title} ${WORDS.ends[end].text(wanted, 0)}`));
  expect(new Set(ends).size === 6 && !ends.some((text) => /undefined/.test(text)) && FACE.bites < FACE.dark && FACE.dark < FACE.over, 'each end has a last card of its own');
}

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
