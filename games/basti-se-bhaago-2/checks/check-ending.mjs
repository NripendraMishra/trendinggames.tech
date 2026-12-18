// Headless check of both endings: node checks/check-ending.mjs
// However the last level is won, the car comes to a stop before the house, the morning comes, and every line can be read.
import { createWays } from '../src/ways.js';
import { createRun } from '../src/run.js';
import { createEnding, lastsOf } from '../src/ending.js';
import { PLOTS, GIVES } from '../src/plots.js';
import { placeOfHome } from '../src/way-home.js';
import { finishOf } from '../src/drive.js';
import { LANE } from '../src/road.js';
import { LEVELS } from '../src/courses/index.js';
import { findBlocks } from '../src/roadside.js';
import { createBotDriver } from './bot-driver.mjs';

const FRAME = 1 / 50;
const READS = 13; // letters a second, at most
let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};

const course = LEVELS.at(-1);
const { home } = course;
const ways = createWays(course);
const [{ road }] = ways.list;
expect(LEVELS.every((level) => !level.home || level === course), 'only the last level has the ending');
expect(home.finish === finishOf(course, road) && home.stop > home.finish + 15 && home.stop < home.s - 10, `the drive ends at ${home.finish} m, the car stops at ${home.stop} m, the house is at ${home.s} m`);

/** Plays it. Returns what was seen of it. */
function watch(car, plot) {
  const ending = createEnding(road, car, home, plot);
  const seen = { given: [], shots: [], lines: new Map(), sounds: [], dawns: [], she: [], hardest: 0, back: 0, widest: 0 };
  let before = { ...car };
  for (let time = 0; !ending.isOver() && time < 100; time += FRAME) {
    ending.step(FRAME);
    if (ending.view.isWaiting) seen.given.push(ending.view.gives);
    ending.give();
    const { shot, age, line, shocks, dawn, naina } = ending.view;
    if (shot !== seen.shots.at(-1)) seen.shots.push(shot);
    if (line) seen.lines.set(line, (seen.lines.get(line) ?? 0) + FRAME);
    seen.sounds.push(...shocks.map(({ name }) => name));
    seen.dawns.push(dawn);
    seen.she.push({ shot, shotAge: age, ...naina, at: naina.at && { ...naina.at } });
    seen.back = Math.max(seen.back, before.s - car.s);
    seen.hardest = Math.max(seen.hardest, Math.abs(Math.hypot(car.x - before.x, car.z - before.z) / FRAME - car.speed));
    seen.widest = Math.max(seen.widest, Math.abs(car.offset));
    before = { ...car };
  }
  return { ...seen, car };
}

const run = createRun(ways);
const bot = createBotDriver(road, run.car, { blocks: findBlocks(course), brakes: course.brakes });
for (let time = 0; time < 400 && run.state() === 'driving'; time += FRAME) run.step(FRAME, bot());
expect(run.state() === 'finished', `the last level is won, at ${run.car.speed.toFixed(1)} m/s`);

const ENDS = { normal: { stands: null, lines: 10, last: 'giggle', dawnAtEnd: 0 }, secret: { stands: home.gate, lines: 13, last: 'whispers', dawnAtEnd: 1 } }; // stands: null: it drives on
const isAt = (car, stands) => (stands ? Math.abs(car.s - stands) < 0.1 && car.speed === 0 : car.s > home.s && car.s < road.end - 15);
const won = {};
for (const [name, plot] of Object.entries(PLOTS)) {
  const { stands, lines, last, dawnAtEnd } = ENDS[name];
  const seen = (won[name] = watch({ ...run.car }, plot));
  expect(isAt(seen.car, stands) && Math.abs(seen.car.offset - LANE) < 0.01, `${name}: the car ends at ${seen.car.s.toFixed(1)} m, in its own lane`);
  expect(lastsOf(plot) >= 30 && lastsOf(plot) <= 60, `${name}: it lasts ${lastsOf(plot).toFixed(0)} s: ${seen.shots.join(', ')}`);
  const turns = seen.dawns.filter((dawn, i) => i > 1 && Math.sign(dawn - seen.dawns[i - 1]) * Math.sign(seen.dawns[i - 1] - seen.dawns[i - 2]) < 0).length;
  expect(seen.dawns[0] === 0 && Math.max(...seen.dawns) === 1 && seen.dawns.at(-1) === dawnAtEnd && turns === 0, `${name}: morning comes${dawnAtEnd ? ', and stays' : ', and goes again'}`);
  const hurried = [...seen.lines].filter(([{ text }, lasts]) => text.length / lasts > READS);
  expect(seen.lines.size === lines && !hurried.length, `${name}: ${seen.lines.size} lines, each long enough to be read ${hurried.map(([{ text }]) => text)}`);
  expect(seen.sounds.length === plot.shocks.length && seen.sounds.at(-1) === last, `${name}: its sounds, each once: ${seen.sounds.join(', ')}`);

  const odd = [];
  for (const from of [0, 3, 9, 16, 26]) {
    for (const offset of [-3, 0, 3]) {
      for (const askew of [-0.5, 0, 0.5]) {
        const { car } = createRun(ways);
        const at = road.at(home.finish + 0.2, offset);
        Object.assign(car, { ...at, s: home.finish + 0.2, offset, speed: from, heading: at.heading + askew });
        const { hardest, back, widest } = watch(car, plot);
        if (back > 0 || widest > 3.01 || hardest > 2.5 || !isAt(car, stands)) odd.push(`${from} m/s ${offset} m ${askew}: ${hardest.toFixed(1)}`);
      }
    }
  }
  expect(!odd.length, `${name}: it rolls out the same way at 0 to 26 m/s, from either side, however askew ${odd.join('; ')}`);

  const { car } = createRun(ways);
  car.s = home.finish;
  const ending = createEnding(road, car, home, plot);
  ending.step(FRAME);
  ending.skip();
  ending.step(1 / 60);
  expect(ending.isOver(), `${name}: it can be skipped at once`);
}

{
  const { she, shots } = won.normal;
  const first = she.findIndex(({ place }) => place !== 'none');
  expect(she[first].place === 'backSeat' && shots.at(-1) === 'dead', `normal: Naina comes only after the papers (${she[first].shot}), and the driver dies`);
  expect(she.every(({ feet = 0 }) => feet === 0), 'normal: her feet stay backwards');
}
{
  const { she } = won.secret;
  const harmless = ['quiet', 'asks', 'strays', 'receives', 'walksHome', 'farewell', 'none'];
  expect(she.every(({ place }) => harmless.includes(place)), 'secret: she never attacks');
  const things = LEVELS.flatMap(({ keepsake }) => keepsake?.kind ?? []);
  expect([...won.secret.given].sort().join() === things.sort().join(), `secret: the player gives her all five: ${won.secret.given.join(', ')}`);
  const before = she.filter(({ shot, shotAge }) => ['ticket', 'chitthi', 'photo', 'chunri'].includes(shot) || (shot === 'payal' && shotAge < GIVES.reaches));
  expect(before.every(({ feet }) => feet === 0) && she.filter(({ shot }) => shot === 'feet').every(({ feet }) => feet === 1), 'secret: her feet come round only after she has the payal');
  expect(she.every(({ feet = 0 }, i) => !i || ['papers'].includes(she[i].shot) || feet >= (she[i - 1].feet ?? 0)), 'secret: and never back');
  const house = placeOfHome(road, home);
  const walks = she.filter(({ place }) => place === 'walksHome');
  const jumps = walks.filter(({ shot, at }, i) => i && walks[i - 1].shot === shot && Math.hypot(at.x - walks[i - 1].at.x, at.z - walks[i - 1].at.z) > 0.04);
  expect(walks.length > 200 && !jumps.length, 'secret: she walks home without a jump');
  const stands = she.filter(({ place }) => place === 'farewell');
  const end = stands.at(-1);
  const off = Math.hypot(end.at.x - house.x, end.at.z - house.z);
  const out = Math.cos(end.at.heading + Math.PI - house.heading); // 1: the way the house faces
  expect(off < 1.2 && out > 0.98, `secret: at the end she stands ${off.toFixed(1)} m from the door, her face to the car`);
  const seenWhole = stands.filter(({ gone }) => gone === 0).length * FRAME;
  expect(end.gone === 1 && seenWhole > 2, `secret: she stands there for ${seenWhole.toFixed(1)} s, and then she is gone`);
}
{
  const { car } = createRun(ways);
  car.s = home.finish;
  const ending = createEnding(road, car, home, PLOTS.secret);
  for (let time = 0; time < 120; time += FRAME) ending.step(FRAME);
  expect(ending.view.isWaiting && ending.view.shot === 'ticket' && !ending.isOver(), 'secret: without the player nothing is given, and nothing changes');
}
process.exitCode = failures ? 1 : 0;
