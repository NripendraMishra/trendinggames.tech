// npm run check-bots: whole matches of ten bots without a browser.
//   1. the map of ways: everything hangs together, and a walker really gets along its paths, jumps included
//   2. matches: everybody moves, finds rivals, hits at a human rate, joins teams, hides, takes medicine and uses the roofs
//   3. it is quick enough for the main loop
import { createArena } from '../src/arena.js';
import { createBot } from '../src/bot.js';
import { createMatch, pickStarts, stepMatch } from '../src/match.js';
import { createNavMap } from '../src/nav-map.js';
import { createPathWalker } from '../src/path-walker.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { finish, report } from './report.js';

const DT = 1 / 60;
const MATCHES = 6;
const SECONDS = 240;
const arena = createArena();
const navMap = createNavMap(arena);

function createRandom(seed) { // the same matches every time
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function checkMap() {
  const reached = new Set([navMap.nearestSpot({ x: 0, y: 0, z: 0 })]);
  const queue = [...reached];
  while (queue.length) for (const { to } of navMap.spots[queue.pop()].ways) if (!reached.has(to)) queue.push(to) && reached.add(to);
  const places = navMap.spots.filter(({ y }) => y === 0 || y > 3.59);
  const lost = places.filter((spot) => !reached.has(navMap.spots.indexOf(spot)));
  report('the ground and the roofs can be reached', lost.filter(({ y }) => y < 3.65).length === 0, `${places.length} spots, ${lost.length} out of reach`);

  const random = createRandom(3);
  let late = 0;
  const trips = 80;
  let jumps = 0;
  for (let trip = 0; trip < trips; trip++) {
    const pick = (list) => list[Math.floor(random() * list.length)];
    const onRoof = places.filter(({ y }) => y === 3.6);
    const from = pick(trip % 2 ? onRoof : places);
    const to = pick(trip % 3 ? onRoof : places);
    const player = Object.assign(createPlayer({ ...from, yaw: 0 }), { y: from.y });
    const walker = createPathWalker(navMap, arena);
    walker.goTo(player, to);
    const path = navMap.findPath(player, to);
    jumps += path.filter(({ isJump }) => isJump).length;
    let metres = 0;
    path.reduce((a, b) => { metres += Math.hypot(b.x - a.x, b.z - a.z); return b; }, from);
    const time = (metres / 7.5) * 1.5 + 3;
    for (let step = 0; step < time * 60 && !walker.isDone; step++) {
      if (step % 12 === 0) walker.straighten(player);
      const way = walker.step(player, DT);
      const isWalking = way.x !== 0 || way.z !== 0;
      stepPlayer(player, { ahead: isWalking ? 1 : 0, aside: 0, pitch: 0, yaw: Math.atan2(way.x, way.z), isJumping: way.isJumping }, arena, DT);
    }
    if (!walker.isDone) late++;
  }
  report('walkers arrive', late <= 1, `${trips - late} of ${trips} trips in time, ${jumps} roof jumps on the way`);
}

function playMatch(seed) {
  const random = createRandom(seed);
  const match = createMatch(arena, pickStarts(arena, 10));
  const { players } = match;
  const bots = players.map(() => createBot(navMap, arena, random));
  const stats = { shots: 0, hits: 0, joined: 0, firstJoined: null, oneColour: null, roof: 0, still: 0, steps: 0, slowest: 0, time: 0, teams: [], escapes: 0, caught: 0, healed: 0 };
  const danger = players.map(() => null); // { team, since } from the moment little of the own colour is left
  const anchors = players.map(({ x, z }) => ({ x, z }));
  for (let step = 0; step < SECONDS * 60; step++) {
    const begin = performance.now();
    const events = stepMatch(match, bots.map((bot, i) => bot.control(players[i], match, DT)), DT);
    const spent = performance.now() - begin;
    stats.time += spent;
    stats.slowest = Math.max(stats.slowest, spent);
    stats.steps++;
    for (const { kind, target } of events) {
      if (kind === 'shot') stats.shots++;
      if (kind === 'healed') stats.healed++;
      if (kind === 'splash' && target !== null) stats.hits++;
      if (kind === 'joined') { stats.joined++; stats.firstJoined ??= step * DT; }
    }
    players.forEach(({ paint }, i) => { // five seconds later: still the old colour, or taken?
      if (danger[i] === null) {
        if (paint.shares[paint.team] < 45) danger[i] = { team: paint.team, since: step };
      } else if (paint.team !== danger[i].team) { stats.caught++; danger[i] = null; }
      else if (step - danger[i].since === 300) stats.escapes++;
    });
    stats.roof += players.filter(({ y }) => y > 3).length / 10;
    if (step % 480 === 479) { // eight seconds later, still at the same spot?
      players.forEach(({ x, z }, i) => {
        if (Math.hypot(x - anchors[i].x, z - anchors[i].z) < 0.5) stats.still++;
        anchors[i] = { x, z };
      });
    }
    if (step % 3600 === 3599) stats.teams.push(new Set(players.map(({ paint }) => paint.team)).size);
    if (new Set(players.map(({ paint }) => paint.team)).size === 1) { stats.oneColour = Math.round(step * DT); break; }
  }
  stats.winner = players[0].paint.team;
  return stats;
}

function checkMatches() {
  const all = Array.from({ length: MATCHES }, (_, i) => playMatch(100 + i * 17));
  for (const s of all) console.log(`     first joined ${s.firstJoined?.toFixed(0)} s, ${s.joined} joined, teams each minute ${s.teams.join(' ')}, one colour after ${s.oneColour ?? '-'} s, hits ${Math.round((100 * s.hits) / s.shots)}%, roofs ${Math.round((100 * s.roof) / s.steps)}%`);
  const sum = (key) => all.reduce((total, s) => total + s[key], 0);
  report('bots change teams in every match', all.every(({ joined }) => joined >= 6), `${sum('joined')} in ${MATCHES} matches`);
  const rate = sum('hits') / sum('shots');
  report('they hit like people do', rate > 0.2 && rate < 0.6, `${Math.round(rate * 100)}% of ${sum('shots')} shots`);
  report('nobody stands still', sum('still') <= MATCHES, `${sum('still')} times at the same spot 8 s later`);
  report('they use the roofs', sum('roof') / sum('steps') > 0.03, `${((100 * sum('roof')) / sum('steps')).toFixed(1)}% of the time`);
  report('some get away when little of their colour is left', sum('escapes') > 10, `${sum('escapes')} lasted five more seconds, ${sum('caught')} were taken in the end`);
  report('they take medicine', all.every(({ healed }) => healed > 0), `${sum('healed')} packs`);
  const usual = sum('time') / sum('steps');
  report('quick enough', usual < 2, `${usual.toFixed(2)} ms a step, the slowest ${Math.max(...all.map(({ slowest }) => slowest)).toFixed(0)} ms`);
}

checkMap();
checkMatches();
finish();
