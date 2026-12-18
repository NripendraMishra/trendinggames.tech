// Headless check of the driving: node checks/check-drive.mjs
// A careful driver gets through unhurt, a reckless one does not, walls hold, and only open edges let the car fall.
import { LANE } from '../src/road.js';
import { createWays } from '../src/ways.js';
import { createEdges } from '../src/edges.js';
import { createDrive } from '../src/drive.js';
import { CAR } from '../src/car.js';
import { createRandom } from '../src/random.js';
import { testRoad } from '../src/courses/test-road.js';
import { createBotDriver } from './bot-driver.mjs';

const FRAME = 1 / 50;
const NOTHING = { steer: 0, isBraking: false, isBoosting: false, isReversing: false };
const ways = createWays(testRoad);
const [{ road, ground }] = ways.list;
const edges = createEdges(road, ground);
let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};
const newDrive = () => createDrive(ways);

/** Drives until it ends or the time is up. Returns the time, the hits, and the farthest the car's middle got past a wall. */
function run(drive, controlsAt, seconds, frame = FRAME) {
  const hits = [];
  let through = -Infinity;
  let time = 0;
  let isFinite = true;
  for (; time < seconds && (drive.state() === 'driving' || drive.state() === 'falling'); time += frame) {
    const knock = drive.step(frame, controlsAt(time));
    const { car } = drive;
    isFinite &&= [car.x, car.y, car.z, car.heading, car.speed].every(Number.isFinite);
    if (drive.state() !== 'driving') continue;
    if (knock) hits.push({ s: Math.round(car.s), knock });
    const side = Math.sign(car.offset) || 1;
    through = Math.max(through, Math.abs(car.offset) - road.halfWidthAt(car.s) - edges.wallAt(car.s, side));
  }
  return { time, hits, through, isFinite };
}

{
  const drive = newDrive();
  const { time, hits } = run(drive, createBotDriver(road, drive.car), 300);
  expect(drive.state() === 'finished' && drive.car.damage === 0, `careful driver: ${drive.state()} in ${time.toFixed(0)} s, ${hits.length} hits, damage ${drive.car.damage.toFixed(0)}`);
}
{
  const drive = newDrive();
  const { time, hits } = run(drive, createBotDriver(road, drive.car, { isCareful: false }), 300);
  expect(hits.length > 0 || drive.state() === 'fallen', `reckless driver: ${drive.state()} at ${drive.car.s.toFixed(0)} m in ${time.toFixed(0)} s, damage ${drive.car.damage.toFixed(0)}, hits at ${hits.map(({ s, knock }) => `${s} m (${knock.toFixed(1)})`).join(', ')}`);
}
{
  // how wide each speed runs in the first hairpin with the wheel held full over: the radius it can hold
  const radius = (speed) => speed ** 2 / CAR.grip;
  expect(radius(CAR.cruiseSpeed) > 18 && radius(8) < 13, `hairpin (15 m): cruise speed needs ${radius(CAR.cruiseSpeed).toFixed(0)} m, 8 m/s needs ${radius(8).toFixed(0)} m`);
}
{
  const speedOn = (from) => {
    const drive = newDrive();
    drive.goTo(from);
    const bot = createBotDriver(road, drive.car);
    for (let t = 0; t < 4; t += FRAME) drive.step(FRAME, { ...bot(), isBraking: false });
    return drive.car.speed;
  };
  const [up, down] = [speedOn(300), speedOn(1000)];
  expect(up < CAR.cruiseSpeed && down > CAR.cruiseSpeed, `slopes: ${up.toFixed(1)} m/s uphill, ${down.toFixed(1)} downhill`);
}
{
  // straight at the sides everywhere: falls only where the edge is open, and no wall lets the car through
  const falls = {};
  let worst = -Infinity;
  let areNumbers = true;
  const wrongFalls = [];
  for (let s = 0; s < road.end - 80; s += 10) {
    for (const turn of [-1, -0.4, 0.4, 1]) {
      const drive = newDrive();
      drive.goTo(s);
      drive.car.heading += turn;
      drive.car.speed = CAR.boostSpeed;
      const { through, isFinite } = run(drive, () => ({ ...NOTHING, isBoosting: true }), 2.2, 1 / 20);
      worst = Math.max(worst, through);
      areNumbers &&= isFinite;
      if (drive.state() !== 'falling') continue;
      const kind = road.edgeAt(drive.car.s);
      falls[kind] = (falls[kind] ?? 0) + 1;
      if (kind !== 'open') wrongFalls.push(`${s} m, turn ${turn}, at ${drive.car.s.toFixed(0)} m`);
    }
  }
  expect(worst < 0 && areNumbers, `walls hold: the car's middle stayed ${(-worst).toFixed(2)} m or more inside them`);
  expect(falls.open > 0 && !wrongFalls.length, `falls: ${JSON.stringify(falls)} ${wrongFalls.join('; ')}`);
}
{
  // a wild player: random keys. The car must never get stuck in a wall or leave the numbers
  const random = createRandom(5);
  const ends = {};
  let worst = -Infinity;
  let areNumbers = true;
  for (let game = 0; game < 60; game++) {
    const drive = newDrive();
    drive.goTo(random() * 1100);
    let keys = NOTHING;
    const { through, isFinite } = run(drive, () => {
      if (random() < 0.06) keys = { steer: Math.round(random() * 2 - 1), isBraking: random() < 0.2, isBoosting: random() < 0.3, isReversing: random() < 0.15 };
      return keys;
    }, 60);
    worst = Math.max(worst, through);
    areNumbers &&= isFinite;
    ends[drive.state()] = (ends[drive.state()] ?? 0) + 1;
  }
  expect(worst < 0 && areNumbers, `random keys, 60 games of 60 s: ${JSON.stringify(ends)}, ${(-worst).toFixed(2)} m inside the walls`);
}
{
  // nose against the rock: reverse and steer must free it
  const drive = newDrive();
  drive.goTo(30);
  drive.car.heading += Math.PI / 2;
  run(drive, () => NOTHING, 3);
  const stuckAt = drive.car.s;
  run(drive, () => ({ ...NOTHING, isReversing: true, steer: 1 }), 1.4);
  const bot = createBotDriver(road, drive.car);
  run(drive, bot, 8);
  expect(drive.car.s > stuckAt + 30, `off the wall again: from ${stuckAt.toFixed(0)} m to ${drive.car.s.toFixed(0)} m in 8 s`);
}
{
  const drive = newDrive();
  drive.goTo(200);
  drive.car.heading -= 0.6;
  let lowest = Infinity;
  let knocks = 0;
  const from = drive.car.y;
  while (drive.state() === 'driving') drive.step(FRAME, NOTHING);
  while (drive.state() === 'falling') {
    if (drive.step(FRAME, NOTHING)) knocks++;
    lowest = Math.min(lowest, drive.car.y);
  }
  const { pitch, roll } = drive.car;
  expect(drive.state() === 'fallen' && from - lowest > 6, `the fall: ${(from - lowest).toFixed(0)} m down, ${knocks} knocks, roll ${roll.toFixed(1)}, pitch ${pitch.toFixed(1)} rad`);
  drive.retry();
  expect(drive.state() === 'driving' && Math.abs(drive.car.offset - LANE) < 0.1 && drive.car.s < 200, `retry: back at ${drive.car.s.toFixed(0)} m`);
}
process.exitCode = failures ? 1 : 0;
