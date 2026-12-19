// npm run check-net: whole online matches over lines that are slow and uneven, without a browser and without waiting.
// Two pages are played by bots' minds, from what each page itself sees. How far does a page's guess stray from the
// server's word, do shots still hit, and do both pages tell the same story?
import { createArena } from '../src/arena.js';
import { createBot } from '../src/bot.js';
import { createMatch, pickStarts } from '../src/match.js';
import { createNavMap } from '../src/nav-map.js';
import { createOnlineMatch } from '../src/online-match.js';
import { readInputs, SEATS } from '../src/protocol.js';
import { createRound } from '../src/round.js';
import { play } from '../server/bout.js';
import { createLobby, quickMatch, stepRooms } from '../server/rooms.js';
import { finish, report } from './report.js';

const DT = 1 / 60;
const LONGEST = 520; // seconds
const LINES = [ // there and back, in milliseconds
  { name: 'home', delay: 10, jitter: 4 },
  { name: 'usual', delay: 60, jitter: 15 },
  { name: 'phone', delay: 140, jitter: 50 },
  { name: 'bad', delay: 300, jitter: 120 },
];
const arena = createArena();
const navMap = createNavMap(arena);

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

/** A page with a bot's mind at the keys. pace: how fast its clock runs. */
function createPage(line, random, pace) {
  const mind = createBot(navMap, arena, random);
  const page = { room: null, name: 'Page', seat: null, result: null, bytes: 0, strays: { own: [], others: [] }, steps: 0, shots: 0, hits: 0, joined: [], slowest: 0 };
  let now = 0;
  let owed = 0;
  let online = null;
  const up = createPipe(line, random, ([, ...fields]) => { if (page.room?.bout) play(page.room.bout, page, readInputs(fields)); });
  const down = createPipe(line, random, ([type, ...fields]) => {
    if (type === 'start') {
      [page.seat] = fields;
      page.match = createMatch(arena, pickStarts(arena, SEATS));
      page.round = createRound(SEATS);
      online = createOnlineMatch({ match: page.match, round: page.round, seat: page.seat, send: (message) => up.send(message, now) });
    }
    if (type === 's') online.receive(fields);
    if (type === 'over') [page.result] = fields;
  });
  page.send = (message) => {
    if (message[0] === 's') page.bytes += JSON.stringify(message).length;
    down.send(message, now);
  };

  function step() {
    const before = page.match.players.map(({ id }) => ({ ...online.glideOf(id) }));
    const begin = performance.now();
    online.catchUp(DT);
    page.slowest = Math.max(page.slowest, performance.now() - begin);
    for (const { id } of page.match.players) {
      const glide = online.glideOf(id);
      const stray = Math.hypot(glide.x - before[id].x, glide.y - before[id].y, glide.z - before[id].z);
      if (stray > 0) page.strays[id === page.seat ? 'own' : 'others'].push(stray);
    }
    const controls = { ...mind.control(page.match.players[page.seat], page.match, DT), isAwake: true };
    for (const event of online.step(controls, DT)) {
      if (event.kind === 'shot' && event.player === page.seat) page.shots++;
      if (event.kind === 'splash' && event.shooter === page.seat && event.target !== null) page.hits++;
      if (event.kind === 'joined') page.joined.push(`${event.player}>${event.to}`);
    }
    online.fadeGlides(DT);
    page.steps++;
  }

  page.step = (time) => {
    now = time;
    up.step(now);
    down.step(now);
    if (!online || page.result) return;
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
  for (; time < LONGEST && pages.some(({ result }) => !result); time += DT) {
    stepRooms(lobby, DT);
    pages.forEach((page) => page.step(time));
  }
  return { pages, time, bout: pages[0].room.lastBout };
}

function checkLine(line, seed) {
  const { pages, time, bout } = playOver(line, seed);
  const label = `${line.name} (${line.delay}-${line.delay + line.jitter} ms)`;
  const truth = JSON.stringify(bout?.match.players.map(({ paint }) => paint.team));
  // the last word is read only with the next step, so a page is compared through what it was told
  const isSame = pages.every(({ result }) => JSON.stringify(result) === JSON.stringify(bout?.round.result));
  const isToldAll = pages[0].joined.length > 8 && Math.abs(pages[0].joined.length - pages[1].joined.length) <= 1;
  report(`${label}: both pages tell the same story`, isSame && isToldAll, `${pages[0].joined.length} changes of team, ${truth} after ${Math.round(time)} s`);
  const own = pages.flatMap(({ strays }) => strays.own);
  const others = pages.flatMap(({ strays }) => strays.others);
  report(`${label}: the own player keeps to its way`, at(own, 0.5) < 0.03 && at(own, 0.95) < 0.3 + line.delay / 300, `put right by ${cm(at(own, 0.5))} as a rule, ${cm(at(own, 0.95))} at 95%`);
  report(`${label}: the others are where they seem`, at(others, 0.5) < 0.1 + line.delay / 400, `put right by ${cm(at(others, 0.5))} as a rule, ${cm(at(others, 0.95))} at 95%`);
  const shots = pages.reduce((sum, page) => sum + page.shots, 0);
  const hits = pages.reduce((sum, page) => sum + page.hits, 0);
  report(`${label}: shots hit`, hits / shots > 0.15, `${Math.round((100 * hits) / shots)}% of ${shots}; ${(pages[0].bytes / 1024 / time).toFixed(0)} KB/s a page, catching up takes ${Math.max(...pages.map(({ slowest }) => slowest)).toFixed(0)} ms at most`);
}

LINES.forEach((line, i) => checkLine(line, 11 + i));
finish();
