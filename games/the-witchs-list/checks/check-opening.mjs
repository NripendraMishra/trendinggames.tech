// The opening: does everything happen in its order, has one time to read, is nobody hit by the door, and does the night begin as it should, also for who skips it?
import { MAIN_DOOR, START } from '../src/plan.js';
import { createNight } from '../src/night.js';
import { WORDS } from '../src/words.js';

const DT = 1 / 60;
const READING = 15; // letters a second, not faster
const LONGEST = 25; // seconds
const LEAF = { long: 0.96, hinge: 0.96, open: (104 * Math.PI) / 180 }; // as main-door-view.js draws them
const HEAD = 0.25; // metres round the thief's eyes that stay free
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };

/** Plays it to its end, or skips it after so many seconds. Returns { night, story: [[seconds, name, detail]], nearest: of leaf and eyes, metres }. */
function watch(skipsAt = Infinity) {
  const night = createNight({ hasOpening: true });
  const story = [];
  let [seconds, nearest] = [0, Infinity];
  while (night.phase === 'opening' && seconds < 60) {
    const happened = night.step(DT, { skip: seconds >= skipsAt });
    seconds += DT;
    story.push(...happened.map((one) => [seconds, ...one]));
    const angle = night.opening.door * LEAF.open;
    for (let share = 0; share <= 1; share += 0.1) for (const side of [-1, 1]) {
      const x = side * (LEAF.hinge - share * LEAF.long * Math.cos(angle));
      const z = MAIN_DOOR.z - 0.08 - share * LEAF.long * Math.sin(angle);
      nearest = Math.min(nearest, Math.hypot(x + MAIN_DOOR.x - night.thief.x, z - night.thief.z));
    }
  }
  return { night, story, nearest, seconds };
}

const isReady = ({ phase, thief, candle, opening, chain, mistress }) => phase === 'free' && thief.x === START.x && thief.z === START.z && thief.yaw === START.yaw && thief.pitch === 0
  && candle.isLit && candle.share === 1 && opening.door === 0 && chain.has.size === 0 && mistress.speed === 0;

const whole = watch();
const names = whole.story.map(([, name]) => name).join(' ');
expect(names === 'line taken line line line slam begun', `the order: ${names}`);
expect(whole.seconds < LONGEST, `it takes ${whole.seconds.toFixed(1)} s`);
const lines = whole.story.filter(([, name]) => name === 'line' || name === 'begun');
const hurried = WORDS.opening.filter((text, i) => text.length / READING > lines[i + 1][0] - lines[i][0]);
expect(lines.length === WORDS.opening.length + 1 && !hurried.length, `each of her ${WORDS.opening.length} lines can be read${hurried.length ? `, but not ${hurried}` : ''}`);
expect(whole.nearest > HEAD, `the door passes the thief's eyes ${whole.nearest.toFixed(2)} m away`);
expect(isReady(whole.night) && whole.story.at(-1)[2] === true, 'then the night begins: at the shut door, with a whole candle');

const skipped = Array.from({ length: 21 }, (_, i) => watch(i));
expect(skipped.every(({ night, seconds }, i) => isReady(night) && seconds < i + 0.1), 'who skips it, at any second, begins the same way');
expect(skipped.every(({ story }) => story.filter(([, name]) => name === 'slam').length === 1 && story.at(-1)[1] === 'begun' && story.at(-1)[2] === false), 'they hear the door once, and get the whole list in one line');

const { night } = whole;
for (let t = 0; t < 1; t += DT) night.step(DT, { ahead: 0, aside: 0, isRunning: false, yaw: 0, pitch: 0 });
night.begin();
expect(night.phase === 'opening' && night.opening.seconds === 0 && night.opening.door === 1, 'the next night begins with it again');
expect(createNight().phase === 'free', 'the other checks play without it');

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
