// The mistress: no corner is safe from her, what she hears and sees, and that one can get away from her, but not by standing still.
import { createNight, TIMES } from '../src/night.js';
import { HER_PACE, HER_RADIUS } from '../src/mistress.js';
import { PASSAGES, ROOMS, roomAt, roomsRound, START, WALL } from '../src/plan.js';
import { solidsOfHouse } from '../src/solids.js';
import { PACE, RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';

const DT = 1 / 60;
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const DEAD_ENDS = ['store', 'cellar-stairs', 'cellar', 'childs-room', 'attic-stairs', 'attic']; // who knows the house does not flee there
const STILL = { ahead: 0, aside: 0, isRunning: false, yaw: 0, pitch: 0 };
const walls = solidsOfHouse();
const ways = createWays(walls, HER_RADIUS);
const towards = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

// 1. She gets from every room to every other one through shut doors.
for (const [from, to] of [[START, { x: 9.9, z: 1.1 }], [{ x: 2, z: 5 }, { x: 11, z: 12.8 }]]) {
  const way = ways.to(from, to);
  expect(Math.hypot(way.at(-1).x - to.x, way.at(-1).z - to.z) < 0.15, `a way of ${way.length} corners`);
}

/** A night in which she stands at a place and does not walk off. Returns the seconds until something happens, or null. */
function until(what, seconds, { her, thief, prepare = () => {}, controls = STILL }) {
  const night = createNight({ isUnlocked: true }, dice(5));
  night.thief.standAt(thief);
  night.mistress.standAt(her, 1000);
  prepare(night);
  for (let t = 0; t < seconds; t += DT) {
    if (night.step(DT, { ...controls, yaw: thief.yaw }).some(([name]) => name === what)) return t;
    if (night.phase !== 'free') return null;
  }
  return null;
}
const dark = (night) => { night.candle.use(); };
const openAll = (night) => { for (const door of night.doors) { door.push({ x: 0, z: 0 }); door.step(5); } };
const [far, near, hall] = [{ x: 8.2, z: 12.9 }, { x: 11.8, z: 12.9 }, { x: 4.6, z: 9, yaw: 0 }];
const eastwards = -Math.PI / 2;

// 2. Wherever the thief can stand, her hands reach, once she hunts.
const thiefPlaces = createWays(walls, RADIUS);
const spots = ROOMS.flatMap((room) => {
  const free = [];
  for (let x = room.x[0]; x < room.x[1]; x += 0.1) for (let z = room.z[0]; z < room.z[1]; z += 0.1) if (thiefPlaces.isFree(x, z)) free.push({ x, z, yaw: 0 });
  return free;
});
const canGetTo = (place) => { const end = thiefPlaces.to(START, place).at(-1); return end && Math.hypot(end.x - place.x, end.z - place.z) < 0.15; };
const tried = spots.filter((_, i) => i % 61 === 0).filter(canGetTo);
const safe = tried.filter((place) => until('caught', 25, { her: { x: 9.9, z: 1.1, yaw: 0 }, thief: place, prepare: (night) => { openAll(night); night.mistress.hunt(night.thief); } }) === null);
expect(safe.length === 0, `no corner is safe once she hunts: ${tried.length} places tried ${safe.map(({ x, z }) => `(${x.toFixed(1)}, ${z.toFixed(1)})`).join(' ')}`);

// 3. What she sees.
let seconds = until('saw', 8, { her: { ...far, yaw: eastwards }, thief: { ...near, yaw: 0 } });
expect(seconds > 0.6 && seconds < 2, `a lit candle 3.6 m before her: she is sure after ${seconds?.toFixed(1)} s`);
expect(until('saw', 8, { her: { ...far, yaw: eastwards }, thief: { ...near, yaw: 0 }, prepare: dark }) === null, 'the same in the dark, standing still: she does not see it');
expect(until('saw', 8, { her: { ...far, yaw: -eastwards }, thief: { ...near, yaw: 0 } }) === null, 'a candle behind her back, 3.6 m away: she does not see it');
expect(until('saw', 8, { her: { x: 10, z: 12.9, yaw: -eastwards }, thief: { ...near, yaw: 0 } }) !== null, 'a candle 1.8 m behind her: she sees its glow');
expect(until('saw', 8, { her: { ...hall, yaw: eastwards }, thief: { x: 8.2, z: 9, yaw: 0 } }) === null, 'through a wall: she does not see it');

// 4. What she hears.
const walk = { ...STILL, ahead: 1 };
const run = { ...walk, isRunning: true };
const behind = { her: { x: 8.2, z: 12.9, yaw: -eastwards }, thief: { x: 12.4, z: 12.9, yaw: Math.PI / 2 }, prepare: dark };
expect(until('heard', 0.8, { ...behind, controls: run }) !== null, 'steps of a runner 4 m behind her: heard');
expect(until('heard', 0.8, { ...behind, controls: walk }) === null, 'steps of a walker 4 m behind her: not heard');
expect(until('heard', 3, { ...behind, controls: walk }) !== null, 'the walker comes too near: heard');
expect(until('heard', 0.8, { her: { x: 8.2, z: 9.3, yaw: 0 }, thief: { x: 4.4, z: 10.9, yaw: 0 }, controls: run }) !== null, 'a runner in the next room: heard');

// 5. A thief who stands there with the candle lit is lost, one who runs round the house and hides in the dark is not.
function play(seed, wish, limit) {
  const night = createNight({ isUnlocked: true }, dice(seed));
  const story = { saw: 0, lost: 0, caught: 0, first: null, met: null, seconds: 0, doors: 0 };
  let last = { x: 0, z: 0 };
  for (let t = 0; t < limit && night.phase !== 'over'; t += DT) {
    for (const [what] of night.step(DT, wish(night, t))) if (what in story) story[what] += 1;
    if (story.saw && story.met === null) story.met = t;
    if (story.caught && story.first === null) story.first = t;
    story.seconds = t;
    const { x, z } = night.mistress;
    if (!roomsRound(x, z, WALL / 2).length) throw new Error(`she left the house at ${x}, ${z}`);
    if (night.phase === 'free' && night.since === 0 && Math.hypot(x - last.x, z - last.z) > 0.2 && t > 0 && !(x === 9.9 && z === 1.1)) throw new Error('she leaps');
    last = { x, z };
  }
  return { ...story, times: night.times };
}
const SEEDS = [11, 23, 37, 41, 59, 67, 83, 97];
const middle = (numbers) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
const standing = SEEDS.map((seed) => play(seed, () => STILL, 600));
expect(standing.every(({ times }) => times === TIMES), `who stands in the hall with the candle lit is dead after ${standing.map(({ seconds }) => seconds.toFixed(0)).join(', ')} s`);
expect(middle(standing.map(({ first }) => first)) > 35, `and is caught for the first time after ${middle(standing.map(({ first }) => first)).toFixed(0)} s, in the middle`);

/** Walks from room to room, quietly; once seen, blows out the candle and runs, always through the door that is best to reach. */
function careful(seed) {
  const random = dice(seed * 3 + 1);
  const thiefWays = createWays(walls, RADIUS + 0.06);
  let [way, goal, fled, last] = [[], null, 0, null];
  const long = (ways, from, to) => ways.to(from, to).reduce(([sum, at], next) => [sum + Math.hypot(next.x - at.x, next.z - at.z), next], [0, from])[0];
  const exitsOf = (room) => PASSAGES.filter(({ rooms }) => rooms.includes(room.id));
  const behind = (exit, room) => ROOMS.find(({ id }) => id === exit.rooms.find((name) => name !== room.id));
  /** Into another room, anywhere. */
  function stroll(room) {
    const exits = exitsOf(room);
    const next = behind(exits[Math.floor(random() * exits.length)], room);
    for (;;) {
      const place = { x: next.x[0] + random() * (next.x[1] - next.x[0]), z: next.z[0] + random() * (next.z[1] - next.z[0]) };
      if (thiefWays.isFree(place.x, place.z)) return place;
    }
  }
  /** Through the door that they reach longest before her, and on, not back; into a dead end only if there is no other. */
  function flight({ thief, mistress }, room) {
    const all = exitsOf(room).filter((exit, _, { length }) => exit !== last || length === 1);
    const open = all.filter((exit) => !DEAD_ENDS.includes(behind(exit, room).id));
    const lead = (exit) => long(thiefWays, mistress, exit) / HER_PACE.hunts - long(thiefWays, thief, exit) / PACE.run;
    const exit = (open.length ? open : all).sort((a, b) => lead(b) - lead(a))[0];
    last = exit;
    const into = behind(exit, room);
    const away = exit.across === 'x' ? { x: Math.sign((into.x[0] + into.x[1]) / 2 - exit.x), z: 0 } : { x: 0, z: Math.sign((into.z[0] + into.z[1]) / 2 - exit.z) };
    const place = (metres) => ({ x: exit.x + metres * away.x, z: exit.z + metres * away.z, isFlight: true });
    return { ...place(-0.7), next: place(1) }; // first to the door, or the way there might lead through other rooms, and into her arms
  }
  return (night, t) => {
    const { thief, doors, candle, mistress } = night;
    const isHunted = mistress.mood === 'hunts' || mistress.mood === 'startled';
    fled = isHunted ? 3 : fled - DT;
    const controls = { ...STILL, yaw: thief.yaw, isRunning: isHunted, hand: false, candle: false };
    if (fled > 0 === (candle.state === 'lit') && candle.state !== 'striking' && Math.hypot(mistress.x - thief.x, mistress.z - thief.z) > 2) controls.candle = candle.state === 'lit' || candle.matches > 0;
    const isThere = goal && Math.hypot(goal.x - thief.x, goal.z - thief.z) < 0.4;
    const room = roomAt(thief.x, thief.z, night.room);
    if (!goal || isThere || (isHunted && !goal.isFlight)) {
      goal = isHunted ? (goal?.next ?? flight(night, room)) : stroll(room);
      way = [];
    }
    if (!way.length || Math.floor(t / 0.5) !== Math.floor((t - DT) / 0.5)) way = thiefWays.to(thief, goal, doors.filter((door) => door.isToOpen && !door.isMoving).map((door) => door.leaf()));
    while (way.length > 1 && Math.hypot(way[0].x - thief.x, way[0].z - thief.z) < 0.15) way.shift();
    if (!way.length) { goal = null; return controls; }
    controls.yaw = towards(thief, way[0]);
    controls.ahead = 1;
    if (night.reach && !night.reach.isToOpen && Math.hypot(night.reach.plan.x - thief.x, night.reach.plan.z - thief.z) < 1.1) controls.hand = true;
    return controls;
  };
}
const walking = SEEDS.map((seed) => play(seed, careful(seed), 600));
console.log(walking.map(({ met, first, saw, lost, times, seconds }) => `met after ${met?.toFixed(0)} s, hunted ${saw}, got away ${lost}, caught ${times} (first ${first?.toFixed(0)} s), lived ${seconds.toFixed(0)} s`).join('\n'));
const sum = (what) => walking.reduce((all, story) => all + story[what], 0);
expect(sum('lost') > sum('saw') * 0.35, `a careful one gets away ${sum('lost')} times of ${sum('saw')}`);
expect(sum('times') >= 3, `but she does catch: ${sum('times')} times in ${SEEDS.length} games`);
expect(middle(walking.map(({ met }) => met ?? 600)) < 120, `they meet for the first time after ${middle(walking.map(({ met }) => met ?? 600)).toFixed(0)} s, in the middle`);

if (faults.length) process.exit(1);
console.log('She is dangerous, and fair.');
