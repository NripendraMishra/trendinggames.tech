// The night that is kept: a bot goes on from every one of them and gets out, nothing is lost or won by it, death takes it away, and what is damaged is not used.
import { WANTED } from '../src/chain.js';
import { createNight, TIMES } from '../src/night.js';
import { START } from '../src/plan.js';
import { createSave } from '../src/save.js';
import { DT, findOf, goTo, placesFor, quiet, use } from './guide.mjs';
import { apart, dice, STILL } from './wanderer.mjs';

const ROUTE = ['clock', 'library-key', 'diary', 'comb', 'drawer', 'attic-key', 'doll', 'ring', 'main-key', 'exit'];
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const things = (what, count) => Array.from({ length: count }, () => ({ what, prop: `loot/${what}`, kind: 'valuable', turn: 0 }));

/** Something like localStorage. */
function shelf() {
  const kept = new Map();
  return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, text) => kept.set(key, String(text)), removeItem: (key) => kept.delete(key) };
}
/** Out into the storage and back, as in the browser. */
function throughStorage(state) {
  const place = shelf();
  const save = createSave(() => place);
  save.keep(state);
  return save.kept();
}
/** Goes the rest of the way, by what is still to be done. Returns the kept states, and where it got stuck, or ''. */
function goOn(night, until = 'exit') {
  const kept = [];
  const step = night.step;
  night.step = (...all) => { const happened = step(...all); kept.push(...happened.filter(([what]) => what === 'keep').map(([, state]) => state)); return happened; };
  for (const id of ROUTE.slice(0, ROUTE.indexOf(until) + 1)) {
    const find = findOf(night, id);
    if (id !== 'exit' && (night.chain.has.has(id) || night.chain.opened.includes(id))) continue;
    const places = placesFor(night, find).sort((a, b) => apart(a, find) - apart(b, find));
    if (!places.length || goTo(night, places[Math.floor(places.length / 3)], true) === Infinity || !use(night, find).length) return { kept, stuck: id };
  }
  return { kept, stuck: '' };
}
function resumed(state) {
  const night = quiet();
  night.resume(throughStorage(state));
  const told = night.step(DT, STILL);
  return { night, told };
}
/** Lets time pass. Returns everything that happened. */
function pass(night, seconds, controls = {}) {
  const all = [];
  for (let t = 0; t < seconds; t += DT) all.push(...night.step(DT, { ...STILL, yaw: night.thief.yaw, ...controls }));
  return all;
}
const told = (all, what) => all.filter(([name]) => name === what);

// 1. After every theft: kept, and from there to the end.
{
  const first = quiet();
  first.bag.put([...things('goblet', 2), ...things('lion', 1)]);
  first.candle.use();
  first.candle.use();
  const { kept, stuck } = goOn(first);
  expect(!stuck && kept.length === WANTED.length && kept.every((state, i) => state.has.filter((id) => WANTED.includes(id)).length === i + 1), `kept ${kept.length} times on the whole way, once for each of the four things`);
  kept.forEach((state, i) => {
    const { night, told: greeting } = resumed(state);
    const isSame = JSON.stringify([[...night.chain.has], night.candle.matches, night.lying, night.bag.things, night.times]) === JSON.stringify([state.has, state.candle.matches, state.lying, state.bag, state.times]) && Math.abs(night.candle.secondsLeft - state.candle.secondsLeft) < 0.1;
    const areUnlocked = night.doors.every(({ plan, isLocked }) => isLocked === (Boolean(plan.lock) && !state.unlocked.includes(plan.lock)));
    expect(isSame && areUnlocked && night.phase === 'free' && night.candle.isLit && apart(night.thief, START) < 0.1 && greeting.some(([what, next]) => what === 'resumed' && next === night.chain.next) && !greeting.some(([what]) => what === 'begun'), `${i + 1} of 4: they wake up in the hall with all they had, next: ${night.chain.next}`);
    const end = goOn(night);
    expect(!end.stuck && night.phase === 'bargain' && night.bag.worth === first.bag.worth && end.kept.length === WANTED.length - 1 - i, `${i + 1} of 4: the bot goes on from there and gets out${end.stuck && `: stuck at ${end.stuck}`}`);
  });
}

// 2. Nothing is won by it: the key of the main door is put back, and she is as angry as before.
{
  const night = quiet();
  goOn(night, 'doll');
  night.chain.has.add('main-key');
  const { kept } = goOn(night, 'ring');
  const { night: again } = resumed(kept[0]);
  expect(night.chain.hasKey('main') && !again.chain.hasKey('main') && again.chain.next === 'main-key', 'who took the key of the main door before the ring does not wake up with it right before that door');
  let count = -1;
  again.mistress.provoke = (thefts) => { count = thefts; };
  again.resume(throughStorage(kept[0]));
  expect(count === WANTED.length && apart(again.mistress, again.thief) > 8, `she is as angry as after ${count} thefts, and ${apart(again.mistress, again.thief).toFixed(0)} m away`);
}

// 3. What flies has landed; and what is kept does not change with the night.
{
  const night = quiet();
  goOn(night, 'library-key');
  night.bag.put(things('goblet', 3));
  night.step(DT, { ...STILL, throw: true });
  const state = night.flying.length === 1 && use(night, findOf(night, 'library-key')) && goOn(night, 'diary').kept[0];
  const nothingLost = ({ lying, bag }) => lying.filter(({ what }) => what === 'goblet').length + bag.filter(({ what }) => what === 'goblet').length;
  const goblets = nothingLost(state);
  const before = JSON.stringify(state);
  night.step(DT, { ...STILL, throw: true });
  pass(night, 3);
  expect(goblets === nothingLost({ lying: night.lying, bag: night.bag.things }) && JSON.stringify(state) === before, 'a goblet that was thrown is not lost, and the kept night stays as it was');

  const flying = quiet();
  flying.bag.put(things('lion', 1));
  goOn(flying, 'library-key');
  const diary = findOf(flying, 'diary');
  goTo(flying, placesFor(flying, diary)[5], true);
  flying.step(DT, { ...STILL, throw: true });
  const happened = use(flying, diary);
  const [, inTheAir] = told(happened, 'keep')[0];
  const lion = inTheAir.lying.find(({ what, isOnFloor }) => what === 'lion' && isOnFloor);
  expect(lion && throughStorage(inTheAir) && !inTheAir.bag.length, 'the diary is taken while a lion is in the air: it lies on the floor in the kept night');
}

// 4. She catches them, and the ends.
{
  const night = createNight({}, dice(11));
  night.step(DT, STILL);
  night.bag.put(things('pearls', 1));
  const story = [];
  for (let i = 1; i <= TIMES; i++) {
    night.mistress.standAt({ x: night.thief.x, z: night.thief.z - 1.2, yaw: Math.PI }, 0);
    night.mistress.hunt(night.thief);
    story.push(pass(night, 5));
  }
  const states = story.slice(0, -1).map((all) => told(all, 'keep').at(-1)?.[1]);
  const atOnce = story.slice(0, -1).map((all) => told(all.slice(0, all.findIndex(([what]) => what === 'woke')), 'keep')[0]?.[1]);
  expect(atOnce.every((state, i) => state?.times === i + 1 && state.bag.length === 0) && states.every((state, i) => throughStorage(state)?.times === i + 1) && states[0].candle.secondsLeft < 15 * 60 - 119 && states[0].lying.some(({ kind }) => kind === 'sack'), 'caught: that is kept too, with the shorter candle and the lost bag, at once, so that nobody gets out of it by loading the page again');
  const last = story.at(-1).map(([what]) => what);
  expect(night.end === 'mistress' && last.includes('forget') && last.indexOf('forget') < last.indexOf('over') && !last.includes('keep') && !story.slice(0, -1).flat().some(([what]) => what === 'forget'), 'the third time: gone as soon as she has them');
}
{
  const burned = quiet({ seconds: 2 });
  const all = pass(burned, 3);
  expect(burned.phase === 'dying' && told(all, 'forget').length === 1, 'the candle has burned down: gone before the witch is there');
  const refused = quiet();
  refused.chain.has.add('main-key');
  refused.thief.standAt({ ...START, yaw: Math.PI });
  use(refused, findOf(refused, 'exit'));
  pass(refused, 2, { yaw: Math.PI });
  expect(told(use(refused, findOf(refused, 'exit')), 'forget').length === 1 && refused.phase === 'dying', 'out with too little: gone too');
  const out = quiet({ hasAll: 1 });
  out.thief.standAt({ ...START, yaw: Math.PI });
  use(out, findOf(out, 'exit'));
  const asks = pass(out, 17);
  const answered = [...out.step(DT, { ...STILL, give: true }), ...pass(out, 10)];
  const after = pass(out, 10);
  expect(![...asks, ...answered].some(([what]) => what === 'forget') && told(after, 'forget').length === 1 && out.phase === 'over', 'a good end: gone when it is over, not before');
}

// 5. All nights fit, and nothing else does.
{
  let refused = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const night = createNight({}, dice(seed * 7));
    night.chain.has.add('diary');
    const state = { has: ['library-key', 'diary'], opened: ['clock'], unlocked: ['library'], candle: { secondsLeft: 500.5, matches: 0 }, times: 0, lying: night.lying, bag: things('coins', seed % 3) };
    if (JSON.stringify(throughStorage(state)) !== JSON.stringify(state)) refused += 1;
  }
  expect(refused === 0, '300 nights come back as they were kept');

  const good = { has: ['diary'], opened: [], unlocked: [], candle: { secondsLeft: 500, matches: 3 }, times: 1, lying: createNight({}, dice(5)).lying, bag: [] };
  const damaged = {
    'an unknown thing': { has: ['sword'] }, 'no list': { has: null }, 'a burned down candle': { candle: { secondsLeft: 0, matches: 3 } }, 'no candle': { candle: undefined }, 'half a match': { candle: { secondsLeft: 9, matches: 0.5 } },
    'caught too often': { times: TIMES }, 'a thing nowhere': { lying: [{ ...good.lying[0], x: null }] }, 'a thing in no room': { lying: [{ ...good.lying[0], room: 'garden' }] }, 'an unknown valuable': { bag: [{ what: 'toString', prop: 'loot/coins', turn: 0 }] }, 'an empty thing': { bag: [null] },
  };
  const wrong = Object.entries(damaged).filter(([, change]) => throughStorage({ ...good, ...change }) !== null).map(([what]) => what);
  const texts = ['', '{', 'null', '[]', '7', JSON.stringify({ version: 1 }), JSON.stringify({ version: 0, state: good })];
  const place = shelf();
  const save = createSave(() => place);
  save.keep(good);
  const [key] = place.kept.keys();
  const readable = texts.filter((text) => { place.kept.set(key, text); return save.kept() !== null; });
  expect(throughStorage(good) !== null && !wrong.length && !readable.length, `what is damaged or too old is not used${[...wrong, ...readable].map((one) => `, but: ${one}`).join('')}`);
  save.keep(good);
  save.forget();
  const none = createSave(() => { throw new Error('refused'); });
  none.forget();
  expect(save.kept() === null && none.kept() === null && none.keep(good) === false, 'forgotten is forgotten; and a browser that keeps nothing does no harm');
}

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
console.log('What is kept is the night as it was, and only as long as the thief lives.');
