// Headless check of what is said: node checks/check-voices.mjs
// Every line has its recording, and on the way each one is heard to its end: no two at once, none left out, none under a scream.
// In a language that is only read, there are no recordings, and none of the lines is left out.
import { existsSync, statSync } from 'node:fs';
import { createWays } from '../src/ways.js';
import { createRun } from '../src/run.js';
import { LEVELS } from '../src/courses/index.js';
import { WORDS } from '../src/words.js';
import { PLOTS } from '../src/plots.js';
import { RECORDINGS } from '../src/recordings.js';
import { createScares } from '../src/scares.js';
import { lineNow } from '../src/lines.js';
import { createTalk } from '../src/talk.js';
import { voiceOf, linesIn, readingTime } from '../src/voices.js';
import { findBlocks } from '../src/roadside.js';
import { createBotDriver } from './bot-driver.mjs';

const FRAME = 1 / 50;
const BYTES_A_SECOND = 8000; // the recordings have 64 kbit/s throughout
const fileOf = (line) => new URL(`../public/voices/${WORDS.folder}${voiceOf(line)}.mp3`, import.meta.url);
const lengthOf = (line) => (WORDS.isSpoken ? statSync(fileOf(line)).size / BYTES_A_SECOND : readingTime(line));
let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};

const lines = linesIn([LEVELS, PLOTS]);
const wrong = lines.filter((line) => existsSync(fileOf(line)) !== WORDS.isSpoken);
expect(lines.length > 70 && !wrong.length, `each of ${lines.length} lines has ${WORDS.isSpoken ? 'its' : 'no'} recording ${wrong.map(({ text }) => text)}`);

// the rules of talk.js, with a voice that only writes down what it is asked for
{
  const log = [];
  const [first, second, late] = ['first', 'second', 'late'].map((text) => ({ text }));
  const talk = createTalk({ lengthOf: ({ text }) => (text === 'first' ? 3 : text === 'second' ? 6 : 1), speak: ({ text }, from) => log.push(`${text} ${from.toFixed(0)}`), stop: () => log.push('stop') });
  const go = (seconds, line) => { for (let t = 0; t < seconds; t += FRAME) talk.step(FRAME, line); };
  go(1, first);
  go(1, null);
  expect(talk.line() === first, 'a line stays on the screen until it has been spoken');
  talk.pause();
  talk.pause();
  go(0.5, second);
  expect(log.join() === 'first 0,stop,first 2', `a pause holds it, and it goes on from there: ${log}`);
  go(1, null);
  expect(log.at(-1) === 'second 0' && talk.line() === second, 'the next one waits for its end, even if its place has gone by');
  go(0.2, late);
  go(8, null);
  expect(log.at(-1) === 'second 0', 'one that waited too long is left out');
  go(1, second);
  expect(log.at(-1) === 'second 0', 'nothing is said twice in one try');
  talk.reset();
  go(0.1, second);
  expect(log.at(-1) === 'second 0' && log.length === 5, 'a new try says it again');
}

for (const course of LEVELS) {
  for (const isBoosting of [false, true]) {
    const pace = isBoosting ? 'fast' : 'calm';
    const { said, asked, state } = listenTo(course, isBoosting);
    const cut = said.filter(({ cutAt }) => cutAt !== undefined);
    const lost = asked.filter((line) => !said.some((one) => one.line === line));
    expect(state === 'finished' && !lost.length, `${course.name}, ${pace}: ${said.length} lines said, left out: ${lost.map(({ text }) => text).join(' / ') || 'none'}`);
    if (WORDS.isSpoken) expect(!cut.length, `${course.name}, ${pace}: cut off by a scream: ${cut.map(({ line, s, cutAt }) => `"${line.text}" at ${s.toFixed(0)} m after ${cutAt.toFixed(1)} of ${lengthOf(line).toFixed(1)} s`).join(' / ') || 'none'}`);
  }
}

/** Drives the level with what is heard on the way. */
function listenTo(course, isBoosting) {
  const ways = createWays(course);
  const [{ road }] = ways.list;
  const run = createRun(ways);
  const bot = createBotDriver(road, run.car, { isCareful: true, blocks: findBlocks(course), fuel: course.fuel, brakes: course.brakes });
  const said = [];
  const asked = new Set();
  let time = 0;
  const talk = createTalk({ lengthOf, speak: (line) => said.push({ line, time, s: run.car.s }), stop() {} });
  const scream = () => {
    const last = said.at(-1);
    if (last && time - last.time < lengthOf(last.line)) last.cutAt ??= time - last.time;
  };
  const sound = { play: (name) => RECORDINGS[name]?.part === 'scare' && scream(), stopRecordings() {} };
  const scares = createScares({ sound, glass: { mark() {}, update() {}, clear() {} }, redScreen: { style: {} }, jolt() {} });
  for (; time < 300 && run.state() === 'driving'; time += FRAME) {
    const keys = bot();
    if (run.keepsake && Math.abs(run.keepsake.s - run.car.s) < 3) run.keepsake.offset = run.car.offset; // it is picked up, wherever the bot drives
    run.step(FRAME, isBoosting && !keys.isBraking && !run.brakes?.areGone() ? { ...keys, isBoosting: true } : keys);
    const now = lineNow(run, run.course);
    if (now) asked.add(now);
    talk.step(FRAME, now);
    scares.update(run, FRAME, course.cues);
  }
  return { said, asked: [...asked], state: run.state() };
}

for (const [name, { shots, lines: spoken }] of Object.entries(WORDS.isSpoken ? PLOTS : {})) { // how long a line takes to read: check-ending.mjs
  const late = spoken.filter((line, i) => {
    const next = spoken[i + 1]?.shot === line.shot ? spoken[i + 1].from : shots.find((shot) => shot.name === line.shot).lasts;
    return line.from + lengthOf(line) > next;
  });
  expect(!late.length, `the ${name} ending: every line is over before the next one, and before its shot is ${late.map((line) => `"${line.text}" ${lengthOf(line).toFixed(1)} s`)}`);
}

if (failures) process.exit(1);
