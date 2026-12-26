// She grows worse with every theft: what is new each time, that being caught does not undo it, and that the main key goes back into the cellar.
import { WANTED } from '../src/chain.js';
import { HER_PACE } from '../src/mistress.js';
import { createNight } from '../src/night.js';
import { ROOMS } from '../src/plan.js';
import { PACE } from '../src/walker.js';
import { apart, dice, STILL, towards } from './wanderer.mjs';

const DT = 1 / 60;
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const AWAY = { x: 9.9, z: 1.1, yaw: 0 }; // the window of the dining room
const CORNER = { x: 1, z: 13.9, yaw: 0 }; // of the hall

/** A night in which so many things are gone, with the candle out. */
function after(thefts, her = AWAY, thief = CORNER, stands = 1000) {
  const night = createNight({ isUnlocked: true }, dice(5));
  night.thief.standAt(thief);
  night.candle.blowOut();
  night.mistress.standAt(her, stands);
  night.mistress.provoke(thefts);
  return night;
}
/** Lets time pass until something happens. Returns [what, detail, second] of everything. */
function pass(night, seconds, { until = '', controls = {}, watch = () => {} } = {}) {
  const all = [];
  for (let t = 0; t < seconds && night.phase !== 'over'; t += DT) {
    const now = night.step(DT, { ...STILL, yaw: night.thief.yaw, ...controls, hand: t === 0 && controls.hand });
    all.push(...now.map(([what, detail]) => [what, detail, t]));
    watch(night, t);
    if (now.some(([what]) => what === until)) break;
  }
  return all;
}
const has = (all, what) => all.some(([name]) => name === what);

// 1. The number counts, not the order; being caught changes nothing, a new night everything.
{
  const night = createNight({}, dice(5));
  const counts = [];
  for (const id of ['comb', 'doll', 'diary', 'ring']) {
    const find = night.finds.find((one) => one.id === id);
    const { length } = counts;
    // from every side, until the hand has it
    for (let i = 0; i < 400 && counts.length === length; i++) {
      const [turn, far] = [(i % 20) * 0.314, 0.5 + 0.05 * Math.floor(i / 20)];
      const place = { x: find.x + far * Math.sin(turn), z: find.z + far * Math.cos(turn) };
      night.thief.standAt({ ...place, yaw: 0 });
      night.mistress.standAt(AWAY, 1000);
      const controls = { ...STILL, yaw: towards(place, find), pitch: Math.atan2((find.low + find.high) / 2 - 1.62, far), hand: true };
      night.step(DT, { ...controls, hand: false });
      counts.push(...night.step(DT, controls).filter(([what]) => what === 'worse').map(([, count]) => count));
    }
  }
  expect(`${counts}` === '1,2,3,4', `comb, doll, diary, ring: she grows worse each time (${counts})`);
  for (const key of ['library-key', 'attic-key', 'main-key']) night.chain.has.add(key);
  night.thief.standAt(CORNER);
  night.mistress.standAt({ ...CORNER, z: 10 }, 0);
  night.mistress.hunt(night.thief);
  const woke = pass(night, 30, { until: 'woke' }).find(([what]) => what === 'woke');
  expect(woke?.[1].hasLostKey && !night.chain.has.has('main-key') && night.chain.next === 'main-key', 'caught with the main key: it is gone, and the witch knows where to');
  expect(night.chain.wanted === WANTED.length, 'the four things stay with the thief');
  expect(has(pass(night, 20, { until: 'felt' }), 'felt'), 'and she is as bad as before: she comes again');
  night.begin();
  night.mistress.standAt(AWAY, 0);
  night.candle.blowOut();
  expect(!has(pass(night, 40), 'felt'), 'in a new night she is as she was at first');
}

// 2. One: she hears better.
{
  const farthest = (thefts) => {
    let far = 0;
    for (let x = 8.4; x < 12.7; x += 0.1) { // along the sitting room, with nothing between
      const { mistress } = after(thefts, { x: 8.2, z: 12.9, yaw: 0 });
      mistress.hear({ x, z: 12.9 }, 2.8);
      if (mistress.mood === 'listens') far = Math.max(far, x - 8.2);
    }
    return far;
  };
  const [before, now] = [farthest(0), farthest(1)];
  expect(before > 2.6 && now > before * 1.3, `what carries 2.8 m she hears from ${before.toFixed(1)} m, after the first theft from ${now.toFixed(1)} m`);
}

// 3. She is faster each time, most of all at the second, but never as fast as a runner.
{
  const fastest = (thefts) => {
    const night = after(thefts, AWAY, { x: 1, z: 13.9, yaw: 0 });
    night.mistress.hunt(night.thief);
    let most = 0;
    pass(night, 6, { watch: ({ mistress }) => { most = Math.max(most, mistress.speed); } });
    return most;
  };
  const paces = [0, 1, 2, 3, 4].map(fastest);
  expect(paces.every((pace, i) => !i || pace >= paces[i - 1]) && paces[0] < HER_PACE.hunts && paces[2] > HER_PACE.hunts && paces[4] < PACE.run - 0.3, `in a hunt ${paces.map((pace) => pace.toFixed(2)).join(', ')} m/s after 0 to 4 thefts, a runner ${PACE.run}`);
}

// 3a. She gives newcomers time: she is slower to be sure, and stands longer before she comes.
{
  const [her, thief] = [{ x: 8.2, z: 12.9, yaw: -Math.PI / 2 }, { x: 11.8, z: 12.9, yaw: 0 }];
  const times = [0, 1, 2, 3, 4].map((thefts) => {
    const night = createNight({ isUnlocked: true }, dice(5));
    night.thief.standAt(thief);
    night.mistress.standAt(her, 1000);
    night.mistress.provoke(thefts);
    let comes = null;
    const saw = pass(night, 8, { until: 'caught', watch: ({ mistress }, t) => { if (mistress.mood === 'hunts') comes ??= t; } }).find(([what]) => what === 'saw')?.[2];
    return { saw, comes };
  });
  const isFalling = (what) => times.slice(0, 4).every((one, i) => !i || one[what] <= times[i - 1][what]) && times[0][what] > 1.5 * times[3][what];
  expect(isFalling('saw') && isFalling('comes'), `she sees a candle 3.6 m away: sure after ${times.slice(0, 4).map(({ saw }) => saw?.toFixed(1)).join(', ')} s, on her way after ${times.slice(0, 4).map(({ comes }) => comes?.toFixed(1)).join(', ')} s, by thefts`);

  const all = pass(after(3, { x: 8.2, z: 12.9, yaw: -Math.PI / 2 }, { x: 8.9, z: 12.9, yaw: 0 }), 5, { until: 'caught' });
  const [cry, hands] = ['saw', 'caught'].map((what) => all.find(([name]) => name === what)?.[2]);
  expect(hands - cry > 0.5, `even who stands right before her hears her cry first, ${(hands - cry).toFixed(1)} s before her hands`);
}

// 4. Three: she shuts the doors behind her.
{
  const roam = (thefts) => {
    const night = after(thefts, AWAY, CORNER, 0);
    const nook = night.nooks.find(({ room }) => room === 'cellar'); // hidden down there, the thief is not in her way
    night.thief.standAt({ ...nook.front, yaw: towards(nook.front, nook) });
    night.step(DT, { ...STILL, yaw: night.thief.yaw });
    let [most, shuts] = [0, 0];
    const all = pass(night, 240, { controls: { hand: true }, watch: ({ doors }) => { most = Math.max(most, doors.filter((door) => door.isToOpen).length); } });
    for (const [what, door] of all) if (what === 'door' && door) shuts += 1;
    return { most, shuts, open: night.doors.filter((door) => door.isToOpen).length };
  };
  const [before, now] = [roam(2), roam(3)];
  expect(before.open >= 3 && now.most <= 3 && now.open <= 1, `after 4 minutes of roaming ${before.open} doors stand open, after the third theft ${now.open}, never more than ${now.most}`);
}

// 5. Four: she comes, wherever the thief is; hiding helps for a while.
{
  const places = ROOMS.filter(({ stairs }) => !stairs).map(({ x, z }) => ({ x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, yaw: 0 }));
  const free = after(4).walls;
  const isFree = ({ x, z }) => free.every((box) => Math.abs(box.x - x) > box.halfX + 0.5 || Math.abs(box.z - z) > box.halfZ + 0.5);
  const tried = places.filter(isFree);
  const slow = tried.map((place) => pass(after(4, apart(place, AWAY) < 4 ? CORNER : AWAY, place), 40, { until: 'caught' }).find(([what]) => what === 'caught')?.[2] ?? null);
  expect(tried.length >= 5 && !slow.includes(null), `who stands still in the dark has her there after ${slow.map((one) => one?.toFixed(0)).join(', ')} s`);

  const stays = after(3, AWAY, tried[0]);
  expect(!has(pass(stays, 20), 'felt'), 'with three things gone she does not know where they are');

  const night = after(4);
  const nook = night.nooks.find(({ room }) => room === 'cellar');
  night.thief.standAt({ ...nook.front, yaw: towards(nook.front, nook) });
  night.step(DT, { ...STILL, yaw: night.thief.yaw });
  const story = [...pass(night, 1.2, { controls: { hand: true } }), ...pass(night, 60)];
  expect(!has(story, 'caught') && !has(story, 'felt') && night.mistress.mood !== 'hunts', 'who has hidden before she comes is not felt and not found');

  const hunted = after(4, CORNER);
  hunted.thief.standAt({ ...nook.front, yaw: 0 });
  pass(hunted, 4); // she is on her way, but does not see them yet
  expect(hunted.mistress.mood === 'hunts', 'she is on her way');
  hunted.thief.standAt({ ...nook.front, yaw: towards(nook.front, nook) });
  hunted.step(DT, { ...STILL, yaw: hunted.thief.yaw });
  let [nearest, farAgain] = [Infinity, 0];
  const hides = [...pass(hunted, 1.2, { controls: { hand: true } }), ...pass(hunted, 60, { watch: ({ mistress }) => {
    const distance = apart(mistress, nook.front);
    nearest = Math.min(nearest, distance);
    if (nearest < 0.5) farAgain = Math.max(farAgain, distance);
  } })];
  expect(!has(hides, 'caught') && nearest < 0.5 && farAgain > 6, `who hides before she arrives: she stands ${nearest.toFixed(1)} m before it, and goes ${farAgain.toFixed(0)} m away`);
  hunted.step(DT, { ...STILL, hand: true });
  const back = pass(hunted, 10, { until: 'felt' }).find(([what]) => what === 'felt');
  expect(back && back[2] < 4, `out of it, she comes again after ${back?.[2].toFixed(1)} s`);
}

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
console.log('Every theft makes her worse, and a runner still gets away from her.');
