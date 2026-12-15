// npm run check-bots: plays whole matches without a browser: the bots must drive, fight, heal and play fair.
import { createArena } from '../src/arena.js';
import { createWorld } from '../src/world.js';
import { createNav } from '../src/nav.js';
import { createBot, controlBot } from '../src/bot-brain.js';
import { SKILLS, TRAITS } from '../src/bot-traits.js';
import { createMatch, ranking, restartMatch, stepMatch, MATCH } from '../src/match.js';
import { look } from '../src/bot-eyes.js';
import { findBlockers } from '../src/collisions.js';
import { ITEMS } from '../src/items.js';
import { report, finish } from './report.js';

const DT = 1 / 60;
const MATCHES = 24;
const LEVEL_MATCHES = 40;
const LONGEST = 600; // seconds: a match that goes on for longer has failed
const PLAYER_LIKE = { name: 'You', healsBelow: 35, range: 15, rams: 0.2, hides: 0, likes: {} }; // a bot in the player's seat
const CAST = [PLAYER_LIKE, ...TRAITS];
const arena = createArena();
const nav = createNav(arena);
const sum = (list) => list.reduce((total, value) => total + value, 0);
const percent = (share) => `${(share * 100).toFixed(0)}%`;

/** The same random numbers every run. */
function createRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** skills: one for each car. onStep(match, bots) after every step. */
function playMatch(seed, skills, onStep = () => {}) {
  const random = createRandom(seed * 7919 + 13);
  const match = createMatch(createWorld(arena, arena.starts.slice(0, CAST.length)));
  const { world } = match;
  const bots = world.fighters.map((fighter, i) => createBot(fighter, CAST[i], SKILLS[skills[i]], nav, random));
  let seconds = 0;
  while (match.phase !== 'over' && seconds < LONGEST) {
    stepMatch(match, () => bots.map((bot) => controlBot(bot, bots, world, DT)), DT);
    onStep(match, bots);
    seconds += DT;
  }
  return { match, seconds };
}

function checkRules() {
  const match = createMatch(createWorld(arena, arena.starts.slice(0, 3)));
  const { car } = match.world.fighters[0];
  const run = (seconds) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) stepMatch(match, () => [{ throttle: 1, steer: 0, isDrifting: false }], DT);
  };
  run(MATCH.countdown - 0.1);
  const isHeld = Math.hypot(car.vx, car.vz) < 0.01;
  run(0.5);
  report('nobody moves before GO', isHeld && match.phase === 'running' && Math.hypot(car.vx, car.vz) > 1, `${MATCH.countdown} s`);

  match.time = 0.01;
  run(0.1);
  const isSudden = match.phase === 'sudden';
  match.scores[1]++;
  run(0.1);
  report('a tie goes on to the next wreck', isSudden && match.phase === 'over' && match.winner.id === 1 && ranking(match)[0].id === 1, 'sudden death');

  restartMatch(match);
  const isClean = sum(match.scores) === 0 && match.phase === 'countdown' && !match.winner && car.x === arena.starts[0].x && car.vz === 0;
  report('play again starts clean', isClean, 'same cars, new match');
}

function checkWays() {
  const random = createRandom(3);
  const pick = () => nav.freeSpots[Math.floor(random() * nav.freeSpots.length)];
  const times = [];
  let broken = 0;
  for (let i = 0; i < 600; i++) {
    const [from, to] = [pick(), pick()];
    const before = performance.now();
    const path = nav.findPath(from, to);
    times.push(performance.now() - before);
    const end = path.at(-1);
    const isWhole = Math.hypot(end.x - to.x, end.z - to.z) < 2 && Math.hypot(path[0].x - from.x, path[0].z - from.z) < 3;
    if (!isWhole || path.some((spot) => nav.roomAt(spot.x, spot.z) === 0)) broken++;
  }
  report('there is a way between any two spots', broken === 0, `600 ways, ${(sum(times) / times.length).toFixed(2)} ms each, ${Math.max(...times.slice(20)).toFixed(1)} at most`);
  const unreachable = arena.boxes.filter((box) => box.y === 0 && nav.roomAt(box.x, box.z) === 0);
  report('bots can reach every ground box', unreachable.length === 0, `${unreachable.length} out of reach`);
}

function checkEyes() {
  const world = createWorld(arena, [{ x: 30, z: 27, yaw: Math.PI }, { x: 30, z: 10, yaw: 0 }]); // a container between them
  const [watcher, other] = world.fighters;
  const sightings = new Map();
  look(sightings, world, watcher, DT);
  const isHidden = sightings.size === 0;
  Object.assign(other.car, { x: 33, z: 23 });
  look(sightings, world, watcher, DT);
  const isFound = sightings.get(other)?.isVisible;
  Object.assign(other.car, { x: 30, z: 10 });
  look(sightings, world, watcher, DT);
  const seen = sightings.get(other);
  report('bots do not see through containers', isHidden && isFound && !seen.isVisible && seen.x === 33, 'they remember the last place');
}

/** Watches matches and adds up what the bots do. */
function createTally() {
  const zeros = () => CAST.map(() => 0);
  const tally = { uses: {}, plans: {}, throws: 0, hits: 0, hitsOn: zeros(), wins: zeros(), points: zeros(), deaths: zeros(), buried: 0, steps: 0, stillest: 0, stalls: 0 };
  const rests = CAST.map(() => ({ x: 0, z: 0, time: 0 }));
  const count = (list, key) => { list[key] = (list[key] ?? 0) + 1; };

  function noticeEvents(events) {
    for (const { type, item, by, fighter } of events) {
      if (type === 'use' || type === 'throw') count(tally.uses, item);
      if (type === 'throw') tally.throws++;
      if (type !== 'hit' || by === fighter) continue;
      tally.hits++;
      tally.hitsOn[fighter.id]++;
    }
  }

  function noticeCar({ car, wreckTime, healLeft }, { plan }, rest, phase) {
    if (findBlockers(arena, { x: car.x, y: car.y, z: car.z, radius: 0.2, height: 1.6, stepUp: 0.4 }).length > 0) tally.buried++;
    count(tally.plans, plan.kind);
    const isMeantToRest = phase === 'countdown' || wreckTime > 0 || healLeft > 0 || plan.kind === 'cover';
    if (isMeantToRest || Math.hypot(car.x - rest.x, car.z - rest.z) > 3) Object.assign(rest, { x: car.x, z: car.z, time: 0 });
    rest.time += DT;
    if (Math.abs(rest.time - 4) < DT / 2) tally.stalls++;
    tally.stillest = Math.max(tally.stillest, rest.time);
  }

  return {
    tally,
    noticeStep({ world, phase }, bots) {
      tally.steps++;
      noticeEvents(world.events);
      world.fighters.forEach((fighter, i) => noticeCar(fighter, bots[i], rests[i], phase));
    },
    noticeEnd({ winner, scores, wrecks }) {
      if (winner) tally.wins[winner.id]++;
      scores.forEach((score, i) => { tally.points[i] += score; });
      wrecks.forEach((times, i) => { tally.deaths[i] += times; });
    },
  };
}

function checkMatches() {
  const { tally, noticeStep, noticeEnd } = createTally();
  const lengths = [];
  const before = performance.now();
  for (let seed = 1; seed <= MATCHES; seed++) {
    const { match, seconds } = playMatch(seed, CAST.map(() => 'normal'), noticeStep);
    noticeEnd(match);
    lengths.push(seconds - MATCH.countdown);
  }
  const perStep = (performance.now() - before) / tally.steps;
  const aMatch = (list) => Object.entries(list).map(([key, value]) => `${CAST[key]?.name ?? key} ${(value / MATCHES).toFixed(1)}`).join(', ');
  const { wins, points, deaths, hits, hitsOn, throws, uses, plans } = tally;
  const wrecks = sum(points) / MATCHES;
  const overtime = lengths.filter((seconds) => seconds > MATCH.length + 0.1).length;
  report('every match has a winner', sum(wins) === MATCHES, `${overtime} of ${MATCHES} went to sudden death, the longest took ${Math.max(...lengths).toFixed(0)} s`);
  report('a match has plenty of wrecks', wrecks >= 8 && wrecks <= 25, `${wrecks.toFixed(1)}: ${aMatch(points)}`);
  report('no one always wins', Math.max(...wins) <= MATCHES / 2, CAST.map(({ name }, i) => `${name} ${wins[i]}`).join(', '));
  report('everyone gets wrecked', Math.max(...deaths) < Math.min(...deaths) * 2.5, aMatch(deaths));
  report('nobody is picked on', hitsOn[0] < hits * 0.3, `${percent(hitsOn[0] / hits)} of the hits on the player's seat; 20% is even`);
  report('throws hit at times, not always', hits / throws > 0.25 && hits / throws < 0.7, `${percent(hits / throws)} of ${(throws / MATCHES).toFixed(0)} a match`);
  report('every item gets used', Object.keys(ITEMS).every((item) => uses[item] > MATCHES), aMatch(uses));
  report('bots hardly ever get stuck', tally.stillest < 8 && tally.stalls < MATCHES * 2, `for 4 s ${(tally.stalls / MATCHES).toFixed(1)} times a match, ${tally.stillest.toFixed(1)} s at most`);
  report('no car stays in a wall', tally.buried < tally.steps / 50000, `${tally.buried} of ${tally.steps} steps`);
  report('thinking is quick', perStep < 1, `${perStep.toFixed(3)} ms a step, the whole fight`);
  console.log('     time spent:', Object.entries(plans).map(([kind, steps]) => `${kind} ${percent(steps / sum(Object.values(plans)))}`).join(', '));
}

/** Four bots of each level against the player's seat: how well they throw and what it has to take. */
function checkLevels() {
  const measure = (level) => {
    let harm = 0;
    let throws = 0;
    let hits = 0;
    for (let seed = 100; seed < 100 + LEVEL_MATCHES; seed++) {
      playMatch(seed, ['normal', level, level, level, level], ({ world }) => {
        for (const { type, fighter, by, amount } of world.events) {
          if (type === 'hurt' && fighter.id === 0 && by !== fighter) harm += amount;
          if (type === 'throw' && fighter.id !== 0) throws++;
          if (type === 'hit' && by.id !== 0 && by !== fighter) hits++;
        }
      });
    }
    return { harm: harm / LEVEL_MATCHES, throws: throws / LEVEL_MATCHES, aim: hits / throws };
  };
  const levels = ['easy', 'normal', 'hard'].map(measure);
  const [easy, normal, hard] = levels;
  const isHarder = (one, other) => other.harm > one.harm * 1.08;
  const detail = levels.map(({ harm, throws, aim }) => `${percent(aim)} of ${throws.toFixed(0)} throws hit, ${harm.toFixed(0)} health lost`).join(' | ');
  report('each level is harder', isHarder(easy, normal) && isHarder(normal, hard), `easy, normal, hard: ${detail}`);
}

checkRules();
checkWays();
checkEyes();
checkMatches();
checkLevels();
finish();
