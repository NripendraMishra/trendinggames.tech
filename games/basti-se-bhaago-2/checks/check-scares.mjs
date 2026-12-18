// Headless check of the scares: node checks/check-scares.mjs
// A level must not be quiet for long, a careful driver must meet its scares too, and the animals must be fair.
// Only for levels that have animals: the others still wait for their scares.
import { createWays } from '../src/ways.js';
import { createRun } from '../src/run.js';
import { LEVELS } from '../src/courses/index.js';
import { HAUNTING } from '../src/haunting.js';
import { existsSync } from 'node:fs';
import { RECORDINGS } from '../src/recordings.js';
import { findBlocks } from '../src/roadside.js';
import { createBotDriver } from './bot-driver.mjs';

const FRAME = 1 / 50;
const LONGEST_QUIET = 17; // seconds between two scares
const LEAST_SHOCKS = 3; // her at the window, on the glass or before the bonnet: things a good driver cannot avoid
const SHOCKS = ['sideWindow', 'ahead', 'glass', 'seatScream'];
const OF_THE_DRIVE = ['gravel', 'side', 'pedal', 'keepsake']; // heard, but no scares
const BENDS_FROM = 1 / 25; // 1/m: none of them in a bend sharper than this
let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};

const missing = Object.keys(RECORDINGS).filter((name) => !existsSync(new URL(`../public/sounds/${name}.mp3`, import.meta.url)));
expect(!missing.length, `every recording has its file ${missing}`);
const unknown = LEVELS.flatMap(({ cues = [] }) => cues).filter(({ name }) => !RECORDINGS[name]);
expect(!unknown.length, `every cue is a recording ${unknown.map(({ name }) => name)}`);

for (const course of LEVELS.filter(({ animals }) => animals)) {
  console.log(course.name);
  const ways = createWays(course);
  const [{ road, ground }] = ways.list;

  /** Drives the level. steerAt(run, keys): changes the bot's keys. Returns { run, log: [{ time, s, name }] }. */
  function drive({ isCareful = true, from = 0, until = road.end, steerAt = (run, keys) => keys } = {}) {
    const run = createRun(ways);
    if (from) run.goTo(from);
    const bot = createBotDriver(road, run.car, { isCareful, blocks: findBlocks(course), fuel: course.fuel, brakes: course.brakes });
    const log = [];
    let { place, flicker } = run.naina;
    for (let time = 0; time < 300 && run.state() === 'driving' && run.car.s < until; time += FRAME) {
      run.step(FRAME, steerAt(run, bot()));
      const note = (name) => log.push({ time, s: run.car.s, name });
      run.events.filter(({ kind }) => !OF_THE_DRIVE.includes(kind)).forEach(({ name, kind }) => note(`${kind} ${name}`));
      if (run.naina.place !== place && run.naina.place !== 'none') note(run.naina.place);
      else if (run.naina.place === place && run.naina.flicker > flicker) note('flicker');
      ({ place, flicker } = run.naina);
    }
    return { run, log };
  }

  const { run, log } = drive();
  console.log(`     ${log.map(({ time, s, name }) => `${time.toFixed(0)} s/${s.toFixed(0)} m ${name}`).join(', ')}`);
  const times = [0, ...log.map(({ time }) => time)];
  const quiet = Math.max(...times.slice(1).map((time, i) => time - times[i]));
  expect(run.state() === 'finished' && quiet <= LONGEST_QUIET, `never quiet for more than ${quiet.toFixed(0)} s`);
  const shocks = log.filter(({ name }) => SHOCKS.includes(name));
  expect(shocks.length >= LEAST_SHOCKS, `a careful driver meets ${shocks.length} shocks of hers`);
  const inBends = shocks.filter(({ s, name }) => Array.from({ length: Math.ceil(HAUNTING.lasts[name] * 12) }, (_, m) => Math.abs(road.curvatureAt(s + m))).some((bend) => bend > BENDS_FROM));
  expect(!inBends.length, `none of them in a sharp bend ${inBends.map(({ name, s }) => `${name} ${s.toFixed(0)}`)}`);

  for (const animal of course.animals) {
    const { kind, at, waits = 0 } = animal;
    const pass = (options) => drive({ from: at - 70, until: at + 40 + waits * 14, ...options });
    const hitsIn = ({ log: entries }) => entries.filter(({ name }) => name === `${kind} hit`).length;
    const steady = pass();
    expect(steady.log.some(({ name }) => name.startsWith(kind)), `${kind} at ${at} m: comes; a steady driver is hit ${hitsIn(steady)} times, damage ${steady.run.car.damage}`);
    if (kind === 'kakar') {
      let leapt = false;
      const brakes = (one, keys) => ({ ...keys, isBraking: (leapt ||= one.events.some(({ name }) => name === 'leaps')) || keys.isBraking });
      expect(hitsIn(pass({ steerAt: brakes })) === 0, '     a driver who brakes as it leaps does not touch it');
    }
    if (kind === 'dogs') {
      const dodges = [];
      for (let begins = 8; begins <= 26; begins += 2) { // metres before them that the driver turns the wheel, for half a second
        const from = at - begins;
        const swerve = pass({ steerAt: (one, keys) => (one.car.s > from && one.car.s < from + 6 ? { ...keys, steer: -1 } : keys) });
        if (swerve.run.car.damage === 0) dodges.push(begins);
      }
      expect(dodges.length >= 2, `     a driver who swerves in time dodges them (${dodges.join(', ')} m before)`);
    }
  }
}
process.exitCode = failures ? 1 : 0;
