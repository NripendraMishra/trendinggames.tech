// Headless check of Naina's five things: node checks/check-keepsakes.mjs
// Each can be fetched without a scratch, none falls into the lap of someone who just drives, and what is found stays found.
import { createWays } from '../src/ways.js';
import { createRun } from '../src/run.js';
import { createCollection } from '../src/collection.js';
import { KEEPSAKES } from '../src/keepsakes.js';
import { LEVELS } from '../src/courses/index.js';
import { findBlocks } from '../src/roadside.js';
import { createBotDriver } from './bot-driver.mjs';

const FRAME = 1 / 50;
let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};

const kinds = LEVELS.map(({ keepsake }) => keepsake?.kind).filter(Boolean);
expect(kinds.join() === KEEPSAKES.join(), `one in each level but the last: ${kinds.join(', ')}`);

LEVELS.filter(({ keepsake }) => keepsake).forEach((course) => {
  const { keepsake } = course;
  const drive = (fetches) => {
    const ways = createWays(course);
    const run = createRun(ways);
    const bot = createBotDriver(ways.list[0].road, run.car, { blocks: findBlocks(course), fuel: course.fuel, brakes: course.brakes, keepsake: fetches ? keepsake : undefined });
    let [finds, before, least] = [0, null, Infinity];
    for (let time = 0; time < 400 && ['driving', 'falling', 'grabbed'].includes(run.state()); time += FRAME) {
      run.step(FRAME, bot());
      finds += run.events.filter(({ name }) => name === 'takes').length;
      if (run.car.s > keepsake.s - 40 && before === null) before = run.car.damage;
      if (Math.abs(run.car.s - keepsake.s) < 2.2) least = Math.min(least, Math.abs(run.car.offset - keepsake.offset));
      if (run.car.s > keepsake.s + 20 && run.cost === undefined) run.cost = run.car.damage - before;
    }
    return { run, finds, least };
  };
  const { run, finds, least } = drive(true);
  expect(finds === 1 && run.cost === 0 && run.state() === 'finished', `${course.name}: a driver who wants the ${keepsake.kind} gets it once (${least.toFixed(1)} m off), damage ${run.cost?.toFixed(0)} there, ${run.state()} with ${run.car.damage.toFixed(0)}`);
  const other = drive(false);
  expect(other.finds === 0, `     one who just drives on passes it ${other.least.toFixed(1)} m away`);
  run.goTo(keepsake.s - 60);
  expect(run.keepsake.isTaken, '     after a new try it is still found');
});

{
  const shelf = new Map();
  const storage = { getItem: (key) => shelf.get(key) ?? null, setItem: (key, value) => shelf.set(key, value) };
  const first = createCollection(storage);
  for (const kind of ['photo', 'payal', 'payal']) first.add(kind);
  const second = createCollection(storage);
  expect(second.count() === 2 && second.has('photo') && !second.isComplete(), 'the finds are still there on the next visit, each counted once');
  kinds.forEach(second.add);
  expect(second.isComplete() && createCollection(storage).count() === second.total, 'all five are all five');
  second.clear();
  expect(createCollection(storage).count() === 0, 'and they can be put back');
  shelf.set([...shelf.keys()][0], '{not a list');
  expect(createCollection(storage).count() === 0, 'what is spoilt in the storage counts as nothing');
  const refused = createCollection({ getItem() { throw new Error('refused'); }, setItem() { throw new Error('refused'); } });
  refused.add('payal');
  expect(refused.count() === 1, 'a browser that keeps nothing does not stop the game');
}
process.exitCode = failures ? 1 : 0;
