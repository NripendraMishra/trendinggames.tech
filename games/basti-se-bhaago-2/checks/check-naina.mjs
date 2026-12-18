// Headless check of Naina: node checks/check-naina.mjs
// A careful driver gets away, a slow one does not, every retry can be won, and she is fair in the bends.
import { createWays } from '../src/ways.js';
import { createRun } from '../src/run.js';
import { HAUNTING } from '../src/haunting.js';
import { createRandom } from '../src/random.js';
import { testRoad } from '../src/courses/test-road.js';
import { createBotDriver } from './bot-driver.mjs';

const FRAME = 1 / 50;
const NOTHING = { steer: 0, isBraking: false, isBoosting: false, isReversing: false };
const ways = createWays(testRoad);
const [{ road, ground }] = ways.list;
let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};
const isOver = (run) => !['driving', 'falling', 'grabbed'].includes(run.state());

/** Plays until it is over. Returns the time, the smallest gap in a chase, and each place she went to: { place, s (the car's) }. */
function play(run, controlsAt, { seconds = 400, looksBack = () => false } = {}) {
  let [time, least] = [0, Infinity];
  const places = [{ place: run.naina.place, s: run.car.s }];
  for (; time < seconds && !isOver(run); time += FRAME) {
    run.step(FRAME, controlsAt(time), looksBack(time));
    if (run.naina.place !== places.at(-1).place) places.push({ place: run.naina.place, s: Math.round(run.car.s) });
    if (run.naina.place === 'chasing') least = Math.min(least, run.car.s - run.naina.s);
  }
  return { time, least, places };
}
const newRun = () => createRun(ways);
const tell = ({ time, least }, run) => `${run.state()} at ${run.car.s.toFixed(0)} m in ${time.toFixed(0)} s, she came to ${least.toFixed(0)} m`;

{
  const run = newRun();
  const game = play(run, createBotDriver(road, run.car));
  expect(run.state() === 'finished', `careful driver: ${tell(game, run)}`);
  console.log(`     ${game.places.map(({ place, s }) => `${s} ${place}`).join(', ')}`);
  for (const place of ['standing', 'chasing', 'backSeat', 'sideSeat']) expect(game.places.some((at) => at.place === place), `she was ${place}`);
  const unfair = game.places.filter(({ place, s }) => place === 'sideSeat' && [0, 10, 20, 30].some((ahead) => Math.abs(road.curvatureAt(s + ahead)) > HAUNTING.gentleBend));
  expect(!unfair.length, 'never next to the driver in or just before a sharp bend');
}
{
  const run = newRun();
  const bot = createBotDriver(road, run.car);
  const game = play(run, () => ({ ...bot(), isBraking: true }));
  expect(run.state() === 'caught' && run.car.s > 120, `always braking: ${tell(game, run)}`);
}
{
  const run = newRun();
  run.goTo(200);
  const game = play(run, (time) => (time < 1 ? NOTHING : { ...NOTHING, steer: 1 }), { seconds: 60 });
  expect(run.state() === 'caught', `stuck on the rock: ${tell(game, run)}`);
}
{
  // one crash is forgiven: three seconds lost, anywhere
  const lost = [];
  for (let at = 130; at < 1080; at += 25) {
    const run = newRun();
    const bot = createBotDriver(road, run.car);
    let stopped = 0;
    play(run, () => {
      if (run.car.s > at && stopped < 2.2) {
        stopped += FRAME;
        run.car.speed = 0;
      }
      return bot();
    });
    if (run.state() !== 'finished') lost.push(`${at} m: ${run.state()} at ${run.car.s.toFixed(0)}`);
  }
  expect(lost.length <= 2, `a careful driver with one crash: lost ${lost.length} of 38 (${lost.join('; ')})`);
}
{
  const lost = [];
  for (let from = 0; from < 1080; from += 15) {
    const run = newRun();
    run.goTo(from);
    play(run, createBotDriver(road, run.car));
    if (run.state() !== 'finished') lost.push(from);
  }
  expect(!lost.length, `a try from every 15 m can be won${lost.length ? `, but not from ${lost.join(', ')}` : ''}`);
}
{
  const run = newRun();
  const game = play(run, createBotDriver(road, run.car), { looksBack: () => run.naina.place === 'backSeat' && run.naina.age > 1 });
  const at = game.places.findIndex(({ place }) => place === 'backSeat');
  expect(game.places[at + 1]?.place === 'chasing' && game.places[at + 1].s - game.places[at].s < 20, 'the driver looks round: the back seat is empty');
}
{
  const run = newRun();
  run.goTo(630);
  const bot = createBotDriver(road, run.car);
  while (run.naina.place !== 'standing') run.step(FRAME, bot());
  const damage = run.car.damage;
  while (run.naina.place === 'standing') run.step(FRAME, bot());
  expect(run.naina.place === 'glass' && run.car.damage === damage, `drives into her at ${run.car.s.toFixed(0)} m: she is on the ${run.naina.place}, no damage`);
}
{
  // reversing never gives her the car
  const run = newRun();
  run.goTo(230);
  let wasCaught = false;
  for (let t = 0; t < 12; t += FRAME) {
    run.step(FRAME, { ...NOTHING, isReversing: true });
    wasCaught ||= run.state() === 'grabbed';
  }
  expect(!wasCaught, 'backing up: she waits behind the bumper');
}
for (const [why, strand] of [['dead', (car) => (car.damage = 100)], ['empty', (car) => (car.fuel = 0)]]) {
  // the car stops for good: the lights go out, nothing for a second, and then she is at the windscreen
  const run = newRun();
  run.goTo(60);
  const bot = createBotDriver(road, run.car);
  let [dark, seen, stops, isLit] = [0, 0, 0, true];
  for (let t = 0; t < 40 && !isOver(run); t += FRAME) {
    strand(run.car);
    run.step(FRAME, bot());
    const { place, light } = run.naina;
    if (place === 'dark') [dark, stops] = [dark + FRAME, Math.max(stops, Math.abs(run.car.speed))];
    if (place === 'windscreen') [seen, isLit] = [seen + FRAME, light > 0];
  }
  expect(run.state() === why && dark > 1 && dark < 1.4 && seen > 1.4 && !isLit && stops < 0.2, `the car is ${why}: dark for ${dark.toFixed(1)} s, then she is there for ${seen.toFixed(1)} s, and only then is it over: ${run.state()}`);
  run.retry();
  run.step(FRAME, NOTHING);
  expect(run.state() === 'driving' && run.naina.light === 1 && !['dark', 'windscreen'].includes(run.naina.place), `     the next try begins with the lights on: ${run.state()}`);
}
{
  // a wild player: every game goes on or ends, and she keeps to the road behind the car
  const random = createRandom(9);
  const ends = {};
  let isSound = true;
  for (let game = 0; game < 60; game++) {
    const run = newRun();
    run.goTo(random() * 1100);
    const bot = createBotDriver(road, run.car);
    let keys = NOTHING;
    for (let t = 0; t < 90; t += FRAME) {
      if (random() < 0.03) keys = random() < 0.7 ? null : { steer: Math.round(random() * 2 - 1), isBraking: random() < 0.3, isBoosting: random() < 0.3, isReversing: random() < 0.15 };
      run.step(FRAME, keys ?? bot(), random() < 0.05);
      isSound &&= [run.naina.s, run.naina.offset].every(Number.isFinite) && (run.naina.place !== 'chasing' || run.naina.s < run.car.s);
      if (!isOver(run)) continue;
      ends[run.state()] = (ends[run.state()] ?? 0) + 1;
      run.retry();
    }
  }
  expect(isSound, `a wild player, 60 games of 90 s: ${JSON.stringify(ends)}`);
}
process.exitCode = failures ? 1 : 0;
