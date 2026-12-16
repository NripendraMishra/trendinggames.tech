// npm run check-net: whole online matches over lines that are slow and uneven, without a browser and without waiting.
// Two pages are driven by the bots' brains, from what each page itself sees. How far does a page's guess stray from
// the server's word, does anything leap on the screen, and do both pages tell the same story?
import { createArena } from '../src/arena.js';
import { createWorld } from '../src/world.js';
import { createMatch, isFighting } from '../src/match.js';
import { createNav } from '../src/nav.js';
import { controlBot, createBot } from '../src/bot-brain.js';
import { SKILLS, STAND_IN } from '../src/bot-traits.js';
import { isWrecked } from '../src/fighter.js';
import { createOnlineMatch } from '../src/online-match.js';
import { readInputs, SEATS } from '../src/protocol.js';
import { createLobby, quickMatch, stepRooms } from '../server/rooms.js';
import { drive } from '../server/bout.js';
import { report, finish } from './report.js';

const DT = 1 / 60;
const LONGEST = 600; // seconds
const LINES = [ // there and back, in milliseconds
  { name: 'home', delay: 10, jitter: 4 },
  { name: 'usual', delay: 60, jitter: 15 },
  { name: 'phone', delay: 140, jitter: 50 },
  { name: 'bad', delay: 300, jitter: 120 },
];
const LEAP = 0.7; // metres in one step beyond what the car's own speed explains, as a turbo rocket makes it three times as fast
const arena = createArena();
const nav = createNav(arena);

function createRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** One way of a connection: late, unevenly so, but in order. */
function createPipe({ delay, jitter }, random, deliver) {
  const onWay = [];
  return {
    send(message, now) {
      const arrives = now + (delay + random() * jitter) / 2000;
      onWay.push({ arrives: Math.max(arrives, onWay.at(-1)?.arrives ?? 0), text: JSON.stringify(message) });
    },
    step(now) {
      while (onWay[0]?.arrives <= now) deliver(JSON.parse(onWay.shift().text));
    },
  };
}

const spotOf = (car, glide) => ({ x: car.x + glide.x, y: car.y + glide.y, z: car.z + glide.z });
const speedOf = ({ vx, vy, vz }) => Math.hypot(vx, vy, vz);
const between = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** A page with a bot's brain at the keys. pace: how fast its clock runs. */
function createPage(line, random, pace) {
  const match = createMatch(createWorld(arena, arena.starts.slice(0, SEATS)));
  const { world } = match;
  const bot = createBot(world.fighters[0], STAND_IN, SKILLS.normal, nav, random);
  const page = { room: null, name: 'Page', paint: 0, match, seat: null, result: null, bytes: 0, strays: [[], []], leaps: 0, steps: 0, points: 0, phases: [], moved: [] };
  let now = 0;
  let owed = 0;
  const up = createPipe(line, random, ([, ...fields]) => { if (page.room?.bout) drive(page.room.bout, page, readInputs(fields)); });
  const online = createOnlineMatch(match, (message) => up.send(message, now));
  const down = createPipe(line, random, (message) => {
    const [type] = message;
    if (type === 'start') {
      page.seat = message[1];
      online.start(page.seat);
    }
    if (type === 's') online.receive(message);
    if (type === 'over') page.result = message;
  });
  page.send = (message) => {
    if (message[0] === 's') page.bytes += JSON.stringify(message).length;
    down.send(message, now);
  };

  function step() {
    const shown = world.fighters.map((fighter) => ({ ...spotOf(fighter.car, online.glideOf(fighter)), isWrecked: isWrecked(fighter), speed: speedOf(fighter.car) }));
    const before = world.fighters.map((fighter) => ({ ...online.glideOf(fighter) }));
    const jumped = online.catchUp(DT);
    world.fighters.forEach((fighter, i) => {
      const stray = Math.hypot(...['x', 'y', 'z'].map((key) => online.glideOf(fighter)[key] - before[i][key]));
      if (stray > 0 && isFighting(match) && !jumped.includes(fighter)) page.strays[Math.min(i, 1)].push(stray);
    });
    online.step(isFighting(match) ? controlBot(bot, [bot], world, DT) : { throttle: 0, steer: 0 }, DT);
    online.fadeGlides(DT);
    page.steps++;
    world.fighters.forEach((fighter, i) => {
      const leap = between(shown[i], spotOf(fighter.car, online.glideOf(fighter)));
      const driven = Math.max(shown[i].speed, speedOf(fighter.car)) * DT;
      if (leap > driven + LEAP && !jumped.includes(fighter) && isFighting(match)) page.leaps++;
      if (jumped.includes(fighter) && !shown[i].isWrecked) page.moved.push(between(shown[i], fighter.car));
    });
    for (const event of match.events) {
      if (event.type === 'phase') page.phases.push(event.phase);
      if (event.type === 'wrecked' && event.isPoint) page.points++;
    }
  }

  page.step = (time) => {
    now = time;
    up.step(now);
    down.step(now);
    if (page.seat === null) return;
    for (owed += pace; owed >= 1; owed--) step();
  };
  return page;
}

const at = (list, share) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * share)] ?? 0;
const cm = (metres) => `${(metres * 100).toFixed(0)} cm`;

function playOver(line, seed) {
  const random = createRandom(seed);
  const lobby = createLobby(random);
  const pages = [createPage(line, random, 1.002), createPage(line, random, 0.998)];
  pages.forEach((page) => quickMatch(lobby, page));
  let time = 0;
  let waiting = 0;
  for (; time < LONGEST && pages.some(({ result }) => !result); time += DT) {
    stepRooms(lobby, DT);
    pages.forEach((page) => page.step(time));
    waiting = Math.max(waiting, ...(pages[0].room.bout?.seats.map(({ line: inputs }) => inputs?.inputs.length ?? 0) ?? [0]));
  }
  for (const end = time + 1; time < end; time += DT) pages.forEach((page) => page.step(time));
  return { pages, time, waiting };
}

function checkLine(line, seed) {
  const { pages, time, waiting } = playOver(line, seed);
  const [own, others] = [0, 1].map((i) => pages.flatMap(({ strays }) => strays[i]));
  const isSameStory = pages.every(({ match, seat, result }) => {
    const [, winner, scores] = result ?? [];
    return result && match.phase === 'over' && match.winner.id === (winner - seat + SEATS) % SEATS
      && scores.every((score, i) => match.scores[(i - seat + SEATS) % SEATS] === score);
  });
  const sum = (list) => list.reduce((total, value) => total + value, 0);
  const isToldAll = pages.every(({ points, result }) => points === sum(result[2]));
  const isInOrder = pages.every(({ phases }) => phases[0] === 'running' && phases.at(-1) === 'over' && new Set(phases).size === phases.length);
  const label = `${line.name} (${line.delay}-${line.delay + line.jitter} ms)`;
  const leaps = sum(pages.map((page) => page.leaps)) / (time / 60) / 2;
  const moved = pages.flatMap((page) => page.moved);
  report(`${label}: both pages tell the same story`, isSameStory && isToldAll && isInOrder, pages[0].result?.[2].join('-'));
  report(`${label}: the own car keeps to its way`, at(own, 0.5) < 0.05 && at(own, 0.95) < 0.6 + line.delay / 400, `put right by ${cm(at(own, 0.5))} as a rule, ${cm(at(own, 0.95))} at 95%`);
  report(`${label}: the others are where they seem`, at(others, 0.5) < 0.1 + line.delay / 400, `put right by ${cm(at(others, 0.5))} as a rule, ${cm(at(others, 0.95))} at 95%`);
  report(`${label}: nothing leaps`, leaps < 1 + line.delay / 12, `${leaps.toFixed(1)} small ones a minute over all five cars, ${moved.length} cars moved outright; ${(pages[0].bytes / 1024 / time).toFixed(0)} KB/s a page, ${waiting} inputs in line at most`);
}

LINES.forEach((line, i) => checkLine(line, 11 + i));
finish();
