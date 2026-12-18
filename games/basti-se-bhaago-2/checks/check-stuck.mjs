// Headless check of the hint for a stuck car: node checks/check-stuck.mjs
// It comes when the car stands against a rock, goes as soon as the player backs off, and never troubles one that drives on.
import { createWays } from '../src/ways.js';
import { createRun } from '../src/run.js';
import { LEVELS } from '../src/courses/index.js';
import { findBlocks } from '../src/roadside.js';
import { createBotDriver } from './bot-driver.mjs';

const FRAME = 1 / 50;
const NOTHING = { steer: 0, isBraking: false, isBoosting: false, isReversing: false };
let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};

/** Seconds until the hint comes or goes, or Infinity. */
function waitFor(run, controls, wanted, most = 10) {
  for (let time = 0; time < most; time += FRAME) {
    if (run.isStuck() === wanted) return time;
    run.step(FRAME, controls);
  }
  return Infinity;
}

for (const course of LEVELS) {
  for (const isBraking of course.fuel ? [false] : [false, true]) { // one who brakes all the way never reaches the petrol
    const ways = createWays(course);
    const [{ road }] = ways.list;
    const run = createRun(ways);
    const bot = createBotDriver(road, run.car, { blocks: findBlocks(course), fuel: course.fuel, brakes: course.brakes });
    const shown = [];
    for (let time = 0; time < 400 && run.state() === 'driving'; time += FRAME) {
      const keys = bot();
      run.step(FRAME, isBraking ? { ...keys, isBraking: true } : keys);
      if (run.isStuck()) shown.push(run.car.s.toFixed(0));
    }
    expect(!shown.length, `${course.name}: a driver who ${isBraking ? 'brakes all the way' : 'gets through'} never sees it (${run.state()} at ${run.car.s.toFixed(0)} m) ${shown.slice(0, 5)}`);
  }
}

{
  const [course] = LEVELS;
  const { s, offset } = course.rocks[0];
  const ways = createWays(course);
  const [{ road }] = ways.list;
  const run = createRun(ways);
  run.goTo(s - 12);
  const at = road.at(s - 12, offset);
  Object.assign(run.car, { x: at.x, z: at.z });
  const comes = waitFor(run, NOTHING, true);
  expect(comes > 2 && comes < 6, `against the rock at ${s} m: it comes after ${comes.toFixed(1)} s`);
  expect(waitFor(run, { ...NOTHING, isReversing: true }, false) <= FRAME * 2, 'and goes as soon as the car backs off');
  waitFor(run, NOTHING, true);
  run.goTo(s - 100);
  expect(!run.isStuck(), 'a new try begins without it');
}
process.exitCode = failures ? 1 : 0;
