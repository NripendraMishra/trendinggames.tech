// Headless check of the levels: node checks/check-levels.mjs (add a number for only that level)
// Each one can be won by a careful driver, from every place a retry may start, and lost by a slow or a reckless one.
import { createWays } from '../src/ways.js';
import { createRun } from '../src/run.js';
import { ANIMALS } from '../src/animals.js';
import { LEVELS } from '../src/courses/index.js';
import { findBlocks } from '../src/roadside.js';
import { missionOf } from '../src/mission.js';
import { finishOf } from '../src/drive.js';
import { createBotDriver } from './bot-driver.mjs';

const FRAME = 1 / 50;
const WORN = 80; // damage: without brakes nobody gets down unscratched
const TIMID = 8.5; // m/s
const CRASH = 2.2; // seconds the car stands still
const FROM_END = 50; // metres: nearer than that to where it is won, a try is nearly over
let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};
const isOver = (run) => !['driving', 'falling', 'grabbed'].includes(run.state());

/** Plays until it is over. Returns the time, the smallest gap in a chase, the hits, and each place she went to. */
function play(run, controlsAt) {
  let [time, least, hits] = [0, Infinity, 0];
  const places = [`0 ${run.naina.place}`];
  let place = run.naina.place;
  for (; time < 500 && !isOver(run); time += FRAME) {
    if (run.step(FRAME, controlsAt()) > 0) hits++;
    if (run.naina.place === 'chasing') least = Math.min(least, run.car.s - run.naina.s);
    if (run.naina.place === place) continue;
    place = run.naina.place;
    places.push(`${Math.round(run.car.s)} ${place}`);
  }
  return { time, least, hits, places };
}

const only = Number(process.argv[2]);
LEVELS.forEach((course, i) => {
  if (only && i + 1 !== only) return;
  console.log(`Level ${i + 1}: ${course.name}`);
  const ways = createWays(course);
  const [{ road, ground }] = ways.list;
  const newRun = (from = 0) => {
    const run = createRun(ways);
    if (from) run.goTo(from);
    return run;
  };
  const newBot = (run, isCareful = true) => createBotDriver(road, run.car, { isCareful, blocks: findBlocks(course), fuel: course.fuel, brakes: course.brakes });
  const tell = ({ time, least, hits }, run) =>
    `${run.state()} at ${run.car.s.toFixed(0)} m in ${time.toFixed(0)} s, ${hits} hits, damage ${run.car.damage.toFixed(0)}, she came to ${least.toFixed(0)} m`;
  const placesEvery = (metres) => Array.from({ length: Math.floor((finishOf(course, road) - FROM_END) / metres) }, (_, k) => k * metres);

  {
    const run = newRun();
    const game = play(run, newBot(run));
    const fromAnimals = game.hits * ANIMALS.dogs.damage; // those come at anyone
    expect(run.state() === 'finished' && (course.brakes ? run.car.damage < WORN : run.car.damage <= fromAnimals && (course.animals || !game.hits)), `careful driver: ${tell(game, run)}`);
    console.log(`     ${game.places.join(', ')}`);
  }
  {
    const run = newRun();
    const bot = newBot(run);
    const noBrakes = createBotDriver(road, run.car, { blocks: findBlocks(course) });
    const game = play(run, () => (course.brakes ? noBrakes() : { ...bot(), isBraking: true }));
    if (course.brakes) expect(run.state() !== 'finished', `only steering and braking, without gravel or rock: ${tell(game, run)}`);
    else expect(run.state() === 'caught', `always braking: ${tell(game, run)}`);
  }
  {
    const run = newRun();
    const game = play(run, newBot(run, false));
    expect(game.hits > 0 || run.state() === 'fallen', `reckless driver: ${tell(game, run)}`);
  }
  (course.forks ?? []).forEach(({ at, side, way }, k) => {
    const isBroken = !!way.breaksAt; // else the hill has come down on it
    const wrong = ways.list[k + 1].road;
    const there = wrong.at(at + 40);
    expect(Math.sign(road.locate(there.x, there.z, at + 35).offset) === side, `the wrong road at ${at} m leaves on the ${side < 0 ? 'left' : 'right'}`);
    const takesIt = (run) => createBotDriver(wrong, run.car);
    const run = newRun(at - 75);
    const game = play(run, takesIt(run));
    expect((isBroken ? run.state() === 'fallen' && run.car.s > wrong.breaksAt - 2 : ['caught', 'empty', 'dead'].includes(run.state())) && game.places.some((place) => place.endsWith('ahead')), `the wrong road at ${at} m is lost: ${tell(game, run)}; ${game.places.join(', ')}`);
    run.retry();
    const again = run.car.s;
    expect(again < at - 60 && ways.current() === 0 && play(run, newBot(run)) && run.state() === 'finished', `     the next try starts before the fork, at ${again.toFixed(0)} m, and can be won`);
    const back = newRun(at - 75);
    const [wrongKeys, rightKeys] = [takesIt(back), newBot(back)];
    let turnedBack = false;
    play(back, () => ((turnedBack ||= back.car.s > at + 8) ? rightKeys() : wrongKeys()));
    expect(back.state() === 'finished', `     a driver who changes his mind in the fork still gets across: ${back.state()}, damage ${back.car.damage.toFixed(0)}`);
    const slow = newRun(at - 75);
    const keys = takesIt(slow);
    play(slow, () => ({ ...keys(), isBraking: slow.car.s > at + 60 }));
    console.log(`     braking all the way on the wrong road: ${slow.state()} at ${slow.car.s.toFixed(0)} m`);
  });
  if (course.fuel) {
    const { pump, side } = course.fuel;
    const run = newRun(pump - 100);
    const bot = newBot(run);
    const gaps = [];
    let [stood, before] = [0, 0];
    for (let time = 0; time < 40 && !(before && !run.tank.isHolding()); time += FRAME) {
      run.step(FRAME, bot());
      if (!run.tank.isHolding()) continue;
      before = run.naina.s - run.car.s;
      if (before !== gaps.at(-1) && Math.abs(before - (gaps.at(-1) ?? 0)) > 0.5) gaps.push(before);
      if (Math.abs(run.car.speed) < 0.05) stood += FRAME;
    }
    const beyond = run.car.offset * side - road.halfWidthAt(run.car.s);
    expect(stood > 7.5 && stood < 9.5 && run.car.damage === 0 && run.car.fuel > 0.5, `the car stands at the pump for ${stood.toFixed(1)} s, at ${run.car.s.toFixed(0)} m, ${beyond.toFixed(1)} m past the road's edge, and has petrol then`);
    expect(gaps.length > 5 && gaps.every((gap, k) => !k || gap < gaps[k - 1]) && run.naina.place === 'sideWindow', `     she comes nearer each time: ${gaps.map((gap) => gap.toFixed(0)).join(', ')} m, and then to the window`);
    const missed = newRun(pump - 100);
    const past = createBotDriver(road, missed.car);
    const game = play(missed, past);
    expect(['empty', 'caught'].includes(missed.state()) && missed.car.s < pump + 260, `a driver who misses the pump does not get far: ${tell(game, missed)}`);
    expect(missed.state() === 'caught' || game.places.slice(-2).every((place, k) => place.endsWith(['dark', 'windscreen'][k])), `     and she comes for him: ${game.places.slice(-2).join(', ')}`);
    missed.retry();
    const again = missed.car.s;
    expect(again < pump - 80 && !missed.tank.isDry(missed.car) && play(missed, newBot(missed)) && missed.state() === 'finished', `     the next try starts before the pump, at ${again.toFixed(0)} m, and can be won`);
    const slow = newRun();
    const slowKeys = newBot(slow);
    const slowGame = play(slow, () => ({ ...slowKeys(), isBraking: slow.car.speed > TIMID }));
    expect(slow.state() !== 'finished' && slow.car.s < pump, `a driver who never goes over ${TIMID} m/s does not reach the pump: ${tell(slowGame, slow)}`);
    if (course.missions) {
      const at = (s) => {
        const one = newRun(s);
        one.step(FRAME, newBot(one)());
        return missionOf(course, one, road);
      };
      const [first, last] = [at(0), at(pump + 100)];
      const fork = course.forks[0];
      expect(first.text === course.missions.start && Math.abs(first.metres - pump) < 2 && first.share > 0.99 && !first.arrow, `the mission at the start: ${first.text}, ${first.metres.toFixed(0)} m`);
      expect(at(fork.at - 60).arrow === -fork.side && at(pump - 56).arrow === side, '     an arrow shows the right road at the fork, and the pump');
      expect(last.text === course.missions.after && last.share === 1 && last.metres > 100, `     and once the tank is full: ${last.text}, ${last.metres.toFixed(0)} m`);
    }
    const fast = newRun(pump - 100);
    const keys = newBot(fast);
    play(fast, () => ({ ...keys(), isBoosting: fast.car.s < pump }));
    expect(fast.state() === 'finished', `     and so can one at full speed: ${fast.state()}, damage ${fast.car.damage.toFixed(0)}`);
  }
  if (course.brakes) {
    const { failAt, heaps } = course.brakes;
    const pressing = { steer: 0, isBraking: true, isBoosting: false, isReversing: false };
    const speedAfter = (from, until, { speed, offset, keys = pressing }) => {
      const run = newRun(from);
      const at = road.at(from, offset);
      Object.assign(run.car, { x: at.x, z: at.z, offset, speed });
      for (let t = 0; t < 6 && run.car.s < until; t += FRAME) run.step(FRAME, keys);
      return run.car.speed;
    };
    const before = speedAfter(failAt - 45, failAt - 10, { speed: 14, offset: 0 });
    const after = speedAfter(failAt + 5, failAt + 40, { speed: 14, offset: 0 });
    expect(before < 6 && after > 14.5, `the brakes hold before ${failAt} m (${before.toFixed(1)} m/s) and not after it (${after.toFixed(1)} m/s)`);
    const [{ s, side }] = heaps;
    const slowed = speedAfter(s - 12, s + 9, { speed: 18, offset: side * 2.8 });
    expect(slowed < 13, `     a heap of gravel takes a car from 18 to ${slowed.toFixed(1)} m/s`);
    const [first, last] = [failAt - 50, failAt + 10].map((from) => {
      const run = newRun(from);
      run.step(FRAME, pressing);
      return missionOf(course, run, road);
    });
    expect(first.text === course.missions.start && last.text === course.missions.after && last.arrow === side, `     the mission: ${first.text}, then ${last.text}, ${last.metres.toFixed(0)} m, with an arrow to the gravel`);
    const wheel = course.naina.visits.find(({ kind }) => kind === 'wheel');
    const run = newRun(wheel.at - 60);
    const bot = newBot(run);
    let [pulled, time] = [0, 0];
    for (; time < 20 && !pulled; time += FRAME) {
      run.step(FRAME, bot());
      if (run.naina.place === 'wheel') pulled = run.naina.pull;
    }
    const from = run.car.offset;
    for (let t = 0; t < 1.2; t += FRAME) run.step(FRAME, { ...pressing, isBraking: false });
    expect(pulled === wheel.side && (run.car.offset - from) * pulled > 1, `     she drags the wheel: ${(run.car.offset - from).toFixed(1)} m aside for one who lets her`);
  }
  for (const { s, offset } of course.rocks ?? []) {
    const run = newRun(s - 12);
    const at = road.at(s - 12, offset);
    Object.assign(run.car, { x: at.x, z: at.z });
    let knock = 0;
    for (let t = 0; t < 2; t += FRAME) knock = Math.max(knock, run.step(FRAME, { steer: 0, isBraking: false, isBoosting: false, isReversing: false }));
    expect(knock > 4 && run.state() === 'driving', `the rock at ${s} m stops a car that drives at it (${knock.toFixed(1)} m/s)`);
  }
  for (const { s, side, to } of findBlocks(course)) {
    const run = newRun(s - 25);
    const middle = (side * road.halfWidthAt(s) + to) / 2;
    const [at, aim] = [road.at(s - 10, middle), road.at(s, middle)]; // near, for many stand just round a bend
    Object.assign(run.car, { x: at.x, z: at.z, s: s - 10, heading: Math.atan2(at.x - aim.x, at.z - aim.z) });
    let knock = 0;
    for (let t = 0; t < 3; t += FRAME) knock = Math.max(knock, run.step(FRAME, { steer: 0, isBraking: false, isBoosting: false, isReversing: false }));
    expect(knock > 4 && run.car.s < s, `what blocks the road at ${s} m stops a car that drives at it (${knock.toFixed(1)} m/s)`);
  }
  {
    const run = newRun();
    const bot = newBot(run);
    const open = new Set();
    let seen = 0;
    for (let time = 0; time < 400 && !isOver(run); time += FRAME) {
      run.step(FRAME, bot());
      if (run.naina.place !== 'beside') continue;
      seen += FRAME;
      if (road.forestAt(run.naina.s) < 0.9 || road.hillAt(run.naina.s, Math.sign(run.naina.offset)) < 0.9) open.add(Math.round(run.naina.s));
    }
    const wanted = course.naina.visits.filter(({ kind }) => kind === 'beside').length;
    if (wanted) expect(seen > wanted * 4 && !open.size, `she runs beside the car for ${seen.toFixed(0)} s in ${wanted} visits, always among trees ${[...open].slice(0, 8).join(', ')}`);
  }
  {
    const lost = placesEvery(15).filter((from) => {
      const run = newRun(from);
      play(run, newBot(run));
      return run.state() !== 'finished';
    });
    expect(!lost.length, `a try from every 15 m can be won${lost.length ? `, but not from ${lost.join(', ')}` : ''}`);
  }
  {
    const places = placesEvery(25);
    const lost = places.filter((at) => {
      const run = newRun();
      const bot = newBot(run);
      let stopped = 0;
      play(run, () => {
        if (run.car.s > at && stopped < CRASH) {
          stopped += FRAME;
          run.car.speed = 0;
        }
        return bot();
      });
      return run.state() !== 'finished';
    });
    expect(lost.length <= places.length / 15, `one crash is forgiven: lost ${lost.length} of ${places.length}${lost.length ? ` (${lost.join(', ')} m)` : ''}`);
  }
});
process.exitCode = failures ? 1 : 0;
