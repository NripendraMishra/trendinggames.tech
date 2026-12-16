// npm run check-rooms: the online server. First its rooms without a network: who meets whom, whole matches with
// players and bots, leaving, playing again. Then the real server, with pages that behave and pages that don't.
import WebSocket from 'ws';
import { askAgain, comeBack, createLobby, createPrivate, findPlayer, joinByCode, leaveRoom, loseLine, quickMatch, startByHost, stepRooms } from '../server/rooms.js';
import { drive } from '../server/bout.js';
import { startServer } from '../server/index.js';
import { AT, AWAY_LIMIT, cleanName, cleanPaint, PATH, QUICK_WAIT, readInputs } from '../src/protocol.js';
import { MATCH } from '../src/match.js';
import { report, finish } from './report.js';

const DT = 1 / 60;
const LONGEST = 600; // seconds: a match that goes on for longer has failed

/** The same random numbers every run. */
function createRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** A page without a network: keeps every message it gets. */
const fakePlayer = (name, paint = 0) => ({ room: null, name, paint, key: `key of ${name}`, got: [], send(message) { this.got.push(message); } });
const last = ({ got }, type) => got.findLast((message) => message[0] === type);
const count = ({ got }, type) => got.filter((message) => message[0] === type).length;
const codeOf = (player) => last(player, 'room')[3];
const row = (throttle, buttons = 0, ...ahead) => [throttle, 0, buttons, ...ahead];
const [USE, SWAP, RESET] = [2, 4, 8];
const newLobby = (maxRooms) => createLobby(createRandom(7), maxRooms);

function run(lobby, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepRooms(lobby, DT);
}

function runToEnd(lobby, room) {
  let seconds = 0;
  for (; room.bout && seconds < LONGEST; seconds += DT) stepRooms(lobby, DT);
  return seconds;
}

/** Players in a quick match that has just got its GO. */
function startedMatch(lobby, ...names) {
  const players = names.map((name) => fakePlayer(name));
  players.forEach((player) => quickMatch(lobby, player));
  run(lobby, QUICK_WAIT + MATCH.countdown + 0.1);
  return players;
}

function checkQuickMatch() {
  const lobby = newLobby();
  const [ann, bob, cat] = ['Ann', 'Bob', 'Cat'].map((name, i) => fakePlayer(name, i));
  quickMatch(lobby, ann);
  run(lobby, 4);
  quickMatch(lobby, bob);
  const [, people, you, code, , secondsLeft] = last(bob, 'room');
  const names = people.map(([name]) => name);
  const isTold = last(ann, 'room')[1].length === 2 && names.join() === 'Ann,Bob' && you === 1;
  report('quick players meet in one room', lobby.rooms.size === 1 && isTold && code === null, `${names.join(' and ')}, ${secondsLeft} s left`);

  run(lobby, QUICK_WAIT - 4 - 0.1);
  const isEarly = count(ann, 'start') > 0;
  run(lobby, 0.2);
  const [, seat, drivers] = last(bob, 'start');
  const bots = drivers.filter(([, , isBot]) => isBot === 1).map(([name]) => name);
  report('after the wait bots take the free seats', !isEarly && seat === 1 && drivers.length === 5 && new Set(bots).size === 3 && drivers[1][1] === 1, drivers.map(([name]) => name).join(', '));

  quickMatch(lobby, cat);
  report('a match that is on is left alone', cat.room !== ann.room && last(cat, 'room')[1].length === 1, 'the next player waits in a new room');

  const full = newLobby();
  const five = ['a', 'b', 'c', 'd', 'e'].map((name) => fakePlayer(name));
  five.forEach((player) => quickMatch(full, player));
  run(full, DT);
  report('five players need not wait', five.every((player) => last(player, 'start')?.[2].every(([, , isBot]) => isBot === 0)), 'no bots');
}

function checkFriends() {
  const lobby = newLobby();
  const [host, friend, stranger] = ['Host', 'Friend', 'Stranger'].map((name) => fakePlayer(name));
  createPrivate(lobby, host);
  const code = codeOf(host);
  quickMatch(lobby, stranger);
  joinByCode(lobby, friend, ` ${code.toLowerCase()} `);
  const isPrivate = stranger.room !== host.room && friend.room === host.room;
  run(lobby, QUICK_WAIT * 3);
  startByHost(lobby, friend);
  const isWaiting = count(host, 'start') === 0;
  startByHost(lobby, host);
  report('a code brings friends together', isPrivate && isWaiting && count(friend, 'start') === 1, `${code}; only the host starts it`);

  const lost = fakePlayer('lost');
  joinByCode(lobby, lost, 'XXXX');
  const crowded = newLobby();
  const owner = fakePlayer('owner');
  createPrivate(crowded, owner);
  const crowd = ['b', 'c', 'd', 'e', 'f'].map((name) => fakePlayer(name));
  crowd.forEach((player) => joinByCode(crowded, player, owner.room.code));
  report('a wrong code says why', last(lost, 'no')?.[1] === 'code' && lost.room === null && last(crowd[4], 'no')?.[1] === 'full', 'no such room, or it is full');

  leaveRoom(crowded, owner);
  startByHost(crowded, crowd[0]);
  report('the next one becomes the host', last(crowd[0], 'start')?.[1] === 0, 'when the host leaves');
}

/** Friends who come while the others play, and who stays the host through it all. */
function checkNextMatch() {
  const lobby = newLobby();
  const [host, friend, late] = ['Host', 'Friend', 'Late'].map((name) => fakePlayer(name));
  createPrivate(lobby, host);
  const { room } = host;
  startByHost(lobby, host);
  const isWithBots = last(host, 'start')[2].filter(([, , isBot]) => isBot).length === 4;
  report('a host alone plays against bots', isWithBots, 'START needs no second player');

  leaveRoom(lobby, host);
  createPrivate(lobby, host);
  const next = host.room;
  joinByCode(lobby, friend, next.code);
  startByHost(lobby, host);
  run(lobby, MATCH.countdown + 20);
  joinByCode(lobby, late, next.code);
  const [, people, you, , hostPlace, , matchLeft] = last(late, 'room');
  const isShown = people.map(([name, , at]) => name + at).join() === `Late${AT.ready},Host${AT.playing},Friend${AT.playing}`;
  report('a friend who comes late waits in the room', room !== next && isShown && you === 0 && hostPlace === 1 && Math.abs(matchLeft - MATCH.length + 20) <= 1, `${matchLeft} s left`);
  startByHost(lobby, late);
  startByHost(lobby, host);
  report('nobody can start over a match that is on', count(late, 'start') === 0 && count(host, 'start') === 2, 'not the host either');

  runToEnd(lobby, next);
  const isTold = last(late, 'room').at(-1) === null && last(late, 'room')[1].slice(1).every(([, , at]) => at === AT.result);
  startByHost(lobby, late);
  const isKept = count(late, 'start') === 0;
  askAgain(lobby, host);
  startByHost(lobby, host);
  const seats = last(late, 'start')[2].map(([name]) => name);
  report('the late one is in the next match', isTold && isKept && seats.includes('Late') && seats.includes('Host') && !seats.includes('Friend'), seats.join(', '));

  askAgain(lobby, friend);
  report('slow at the result: in the match after', friend.room === next && last(friend, 'room').at(-1) > 0, 'no new code needed');
  const crowd = ['a', 'b', 'c'].map((name) => fakePlayer(name));
  crowd.forEach((player) => joinByCode(lobby, player, next.code));
  report('five at most, playing or waiting', crowd.map(({ room: at }) => at === next).join() === 'true,true,false' && last(crowd[2], 'no')[1] === 'full', 'so each has a seat next time');

  leaveRoom(lobby, host);
  const [, after, place, , newHost] = last(friend, 'room');
  leaveRoom(lobby, late); // the last one in the match
  const isFree = last(friend, 'room').at(-1) === null;
  startByHost(lobby, next.host);
  report('the room outlives its host and its match', newHost === 0 && after[0][0] === 'Friend' && place === 0 && isFree && count(friend, 'start') === 2, `${after[0][0]} is the host now`);
}

function checkDriving() {
  const lobby = newLobby();
  const ann = fakePlayer('Ann');
  quickMatch(lobby, ann);
  run(lobby, QUICK_WAIT + 1);
  const { bout } = ann.room;
  const { world } = bout.match;
  const [{ car }] = world.fighters;
  const [fighter] = world.fighters;
  world.boxes = []; // so that no bot finds a rocket for this car
  fighter.items = ['tyre', 'shield'];
  let number = 1;
  const say = (...rows) => {
    drive(bout, ann, readInputs([number, ...rows]));
    number += rows.length;
  };
  say(row(1, USE));
  run(lobby, 1);
  const isHeld = Math.hypot(car.vx, car.vz) < 0.01;
  for (let i = 0; i < 60 * 3; i++) {
    say(row(1));
    run(lobby, DT);
  }
  report('nobody drives or throws before GO', isHeld && fighter.items[0] === 'tyre', 'the early click is forgotten');
  const speed = Math.hypot(car.vx, car.vz);
  run(lobby, 0.3);
  const isDrivingOn = Math.hypot(car.vx, car.vz) > speed;
  run(lobby, 2.5);
  report('a gap in the line is bridged', speed > 8 && isDrivingOn && Math.hypot(car.vx, car.vz) < speed / 2, 'the car drives on for half a second, then rolls out');

  say(row(0, SWAP));
  run(lobby, DT);
  const isSwapped = fighter.items.join() === 'shield,tyre';
  say(row(0, USE));
  run(lobby, DT * 3);
  const isUsedOnce = fighter.shieldTime > 0 && fighter.items[0] === 'tyre';
  say(row(0, USE, 30));
  run(lobby, DT);
  report('a press counts once', isSwapped && isUsedOnce && world.thrown.some(({ owner }) => owner === fighter), 'swap, use, throw');

  const isOnStart = () => bout.yard.arena.starts.some(({ x, z }) => x === car.x && z === car.z);
  car.vx = 10;
  say(row(0, RESET));
  run(lobby, DT);
  const isIgnored = !isOnStart();
  Object.assign(car, { vx: 0, vz: 0 });
  say(row(0, RESET));
  run(lobby, DT);
  report('reset is only for a stuck car', isIgnored && isOnStart(), 'same rule as offline');

  const before = { x: car.x, z: car.z };
  say(...Array.from({ length: 12 }, () => row(1)));
  say(...Array.from({ length: 12 }, () => row(1)));
  drive(bout, ann, readInputs([1, row(-1), row(-1)]));
  const { line } = bout.seats[0];
  run(lobby, DT);
  const isOneStep = Math.hypot(car.x - before.x, car.z - before.z) < 0.1;
  report('many inputs at once make no car faster', isOneStep && line.inputs.length < 20 && line.held.throttle === 1, 'one counts in each step, old ones never again');
}

function checkWholeMatches() {
  const lobby = newLobby();
  const pairs = Array.from({ length: 6 }, () => startedMatch(lobby, 'Ann', 'Bob'));
  const before = performance.now();
  const seconds = pairs.map(([ann]) => runToEnd(lobby, ann.room));
  const perSecond = (performance.now() - before) / Math.max(...seconds);
  const results = pairs.map(([ann, bob]) => [last(ann, 'over'), last(bob, 'over')]);
  const isSame = results.every(([one, other]) => one && JSON.stringify(one) === JSON.stringify(other));
  const isRight = results.every(([one]) => one && Math.max(...one[2]) === one[2][one[1]] && one[3].length === 5);
  report('a match ends with the same result for all', isSame && isRight, results.map(([one]) => one?.[2].join('-')).join(', '));
  report('rooms share the yard without trouble', perSecond < 200, `${pairs.length} at once take ${(perSecond / 10).toFixed(1)}% of one core here, sending nothing yet`);

  const [ann, bob] = pairs[0];
  const { room } = ann;
  askAgain(lobby, ann);
  const isBack = room.waiting.length === 1 && last(ann, 'room')[1].map(([name]) => name).join() === 'Ann';
  const dan = fakePlayer('Dan');
  quickMatch(lobby, dan);
  run(lobby, QUICK_WAIT + 0.1);
  report('play again takes newcomers along', isBack && dan.room === room && last(dan, 'start')[1] === 1, last(dan, 'start')[2].map(([name]) => name).join(', '));
  askAgain(lobby, bob);
  report('too late for that room, into another', bob.room !== room && last(bob, 'room')[1].some(([name]) => name === 'Bob'), 'Bob was still looking at the result');
}

function checkLeaving() {
  const lobby = newLobby();
  const [ann, bob] = startedMatch(lobby, 'Ann', 'Bob');
  const { room } = ann;
  const { match } = room.bout;
  match.scores[0] = 2;
  match.world.fighters[0].health = 60;
  const { x, z } = match.world.fighters[0].car;
  leaveRoom(lobby, ann);
  const [, people] = last(bob, 'who');
  const isSameCar = match.scores[0] === 2 && match.world.fighters[0].health === 60;
  const names = people.map(([name]) => name);
  run(lobby, 5);
  const { car } = match.world.fighters[0];
  report('a bot drives on for a player who left', people[0][2] === 1 && new Set(names).size === 5 && isSameCar && Math.hypot(car.x - x, car.z - z) > 3, names.join(', '));

  runToEnd(lobby, room);
  report('the match goes on to its end', count(bob, 'over') === 1 && count(ann, 'over') === 0, 'only for the one who stayed');
  leaveRoom(lobby, bob);
  const isClosed = lobby.rooms.size === 0;

  const [cat] = startedMatch(lobby, 'Cat');
  leaveRoom(lobby, cat);
  const dan = fakePlayer('Dan');
  quickMatch(lobby, dan);
  run(lobby, 5);
  leaveRoom(lobby, dan);
  leaveRoom(lobby, dan);
  report('empty rooms close', isClosed && lobby.rooms.size === 0, 'after the result, in a match and while waiting');

  const small = newLobby(1);
  const [host, late] = [fakePlayer('host'), fakePlayer('late')];
  createPrivate(small, host);
  quickMatch(small, late);
  report('a full server says so', last(late, 'no')?.[1] === 'server' && late.room === null, 'it opens no more rooms than it may');
}

/** Lines that break, for a moment or for good. */
function checkBrokenLines() {
  const lobby = newLobby();
  const [ann, bob] = startedMatch(lobby, 'Ann', 'Bob');
  const { room } = ann;
  const { match, seats } = room.bout;
  match.scores[0] = 2;
  const { car } = match.world.fighters[0];
  drive(room.bout, ann, readInputs([1, row(1)]));
  run(lobby, DT);
  loseLine(ann);
  run(lobby, 2.5);
  const isWaitedFor = !seats[0].isStoodIn;
  run(lobby, 3);
  const from = { x: car.x, z: car.z };
  run(lobby, 5);
  const isDriven = seats[0].isStoodIn && Math.hypot(car.x - from.x, car.z - from.z) > 3;
  report('a bot stands in for a lost player', isWaitedFor && isDriven && count(bob, 'who') === 0, 'after 3 s, under the player’s name');

  const isFound = findPlayer(lobby, ann.key) === ann && !findPlayer(lobby, 'other') && !findPlayer(lobby, undefined);
  comeBack(ann);
  run(lobby, 1);
  const isStillBot = last(ann, 's')[4] === 1;
  drive(room.bout, ann, readInputs([2, row(1)]));
  run(lobby, 0.1);
  const isOwn = last(ann, 's')[4] === 0 && !seats[0].isStoodIn;
  const types = ann.got.slice(ann.got.findIndex(([type]) => type === 'back')).map(([type]) => type);
  report('back in the same car with the same points', isFound && isStillBot && isOwn && types[1] === 'start' && match.scores[0] === 2, 'the first touch takes the wheel');

  loseLine(ann);
  run(lobby, AWAY_LIMIT - 1);
  const isKept = count(bob, 'who') === 0 && ann.room === room;
  run(lobby, 1.1);
  report('too late: the seat is gone', isKept && count(bob, 'who') === 1 && !findPlayer(lobby, ann.key) && last(bob, 'who')[1][0][2] === 1, `after ${AWAY_LIMIT} s a bot has it for good`);

  loseLine(bob);
  run(lobby, 30);
  comeBack(bob);
  run(lobby, 1);
  const isOn = bob.room === room && last(bob, 's')[2] !== undefined;
  loseLine(bob);
  run(lobby, AWAY_LIMIT + 0.1);
  report('all gone at once: the match waits, then closes', isOn && lobby.rooms.size === 0, 'no room is left over');

  const [cat, dan] = startedMatch(lobby, 'Cat', 'Dan');
  const theirs = cat.room;
  theirs.bout.match.time = 4; // seconds left
  theirs.bout.match.scores[0] = 9;
  loseLine(cat);
  runToEnd(lobby, theirs);
  const before = cat.got.length;
  comeBack(cat);
  const missed = cat.got.slice(before).map(([type]) => type).join();
  report('the end is told to who missed it', missed === 'back,s,over' && JSON.stringify(last(cat, 'over')) === JSON.stringify(last(dan, 'over')), missed);

  const eve = fakePlayer('Eve');
  quickMatch(lobby, eve);
  loseLine(eve);
  run(lobby, QUICK_WAIT + 2);
  comeBack(eve);
  report('a match can start without you for a moment', count(eve, 'start') === 2 && last(eve, 'start')[1] === 0, 'cut while waiting');
}

/** Players who are there, but do nothing. */
function checkSleepers() {
  const lobby = newLobby();
  const [ann] = startedMatch(lobby, 'Ann', 'Bob');
  const { bout } = ann.room;
  let number = 1;
  const say = (seconds, input) => {
    for (let i = 0; i < seconds * 60; i++) {
      drive(bout, ann, readInputs([number++, input]));
      run(lobby, DT);
    }
  };
  say(2, row(1));
  say(19, row(0));
  const isAwake = !bout.seats[0].isStoodIn;
  say(2, row(0));
  const isAsleep = bout.seats[0].isStoodIn;
  say(0.1, row(-1));
  report('a bot drives for a sleeper', isAwake && isAsleep && !bout.seats[0].isStoodIn, 'after 20 s without a touch, until the next one');

  const friends = newLobby();
  const [host, friend] = ['Host', 'Friend'].map((name) => fakePlayer(name));
  createPrivate(friends, host);
  joinByCode(friends, friend, codeOf(host));
  const { room } = host;
  startByHost(friends, host);
  runToEnd(friends, room);
  askAgain(friends, friend);
  run(friends, 14);
  startByHost(friends, friend);
  const isPatient = !room.bout;
  run(friends, 1.1);
  const isTold = last(friend, 'room')[4] === last(friend, 'room')[2];
  startByHost(friends, friend);
  report('friends need not wait for a sleeping host', isPatient && isTold && room.bout !== null, 'after 15 s one who is ready is the host');

  run(friends, 107);
  const isGone = host.room === null && room.bout !== null;
  askAgain(friends, host);
  report('a result left open keeps no room', isGone && last(host, 'no')?.[1] === 'gone', 'after 2 minutes; the page then comes in anew');
}

function checkCleaning() {
  const names = ['', '   ', null, 'A\n\tB', '‮evil', 'abcdefghijklmnop', { x: 1 }].map(cleanName);
  const isNameSafe = names.every((name) => name.length > 0 && name.length <= 12 && !/[\p{C}\n]/u.test(name));
  const [wild] = readInputs([1, [1e9, 'left', 'yes', 1e12]]);
  const isDriveSafe = wild.throttle === 1 && wild.steer === 0 && !wild.isDrifting && !wild.isUsing && wild.ahead <= 100;
  const isJunkSkipped = readInputs(['a', [1, 0, 0]]).length === 0 && readInputs([1, null, 5]).length === 0 && readInputs([]).length === 0;
  const isAimSafe = isJunkSkipped && readInputs([1, [0, 0, 2, 'a']])[0].ahead === null;
  report('nonsense from a page does no harm', isNameSafe && isDriveSafe && isAimSafe && [99, -1, 1.5, '2'].every((paint) => cleanPaint(paint) === 0), names.join(' | '));
}

// ---------- the real server ----------

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function until(isDone, longest = 5000) {
  for (const end = performance.now() + longest; performance.now() < end; await wait(10)) if (isDone()) return true;
  return false;
}

async function openPage(port, address) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${PATH}`, { headers: address ? { 'x-real-ip': address } : {} });
  const page = { socket, got: [], isClosed: false, say: (...message) => socket.send(JSON.stringify(message)) };
  socket.on('message', (data) => page.got.push(JSON.parse(String(data))));
  socket.on('close', () => { page.isClosed = true; });
  socket.on('error', () => {});
  await new Promise((done) => { socket.once('open', done); });
  return page;
}

async function checkServer() {
  const server = await startServer(0, { silentLimit: 2 });
  const { port, lobby } = server;
  const [host, friend] = [await openPage(port), await openPage(port)];
  const pinging = setInterval(() => [host, friend].forEach((page) => { if (!page.isClosed) page.say('ping', 1); }), 500);
  host.say('create', 'Host', 3);
  await until(() => last(host, 'room'));
  friend.say('join', codeOf(host), 'Friend', 99);
  await until(() => last(host, 'room')[1].length === 2);
  host.say('start');
  const isStarted = await until(() => last(friend, 'start'));
  report('two pages start a match', isStarted && last(friend, 'start')[2][0].join() === 'Host,3,0', last(friend, 'start')?.[2].map(([name]) => name).join(', '));

  const [room] = lobby.rooms.values();
  const { match } = room.bout;
  const startedAt = performance.now();
  await until(() => match.phase === 'running');
  const countdown = (performance.now() - startedAt) / 1000;
  const { car } = match.world.fighters[0];
  let number = 1;
  const driving = setInterval(() => host.say('drive', number++, row(1)), 1000 / 60);
  await wait(1000);
  clearInterval(driving);
  report('the server keeps real time', Math.abs(countdown - MATCH.countdown) < 0.4 && Math.hypot(car.vx, car.vz) > 8, `countdown ${countdown.toFixed(1)} s, then ${Math.hypot(car.vx, car.vz).toFixed(0)} m/s`);

  for (const text of ['', '{}', 'null', '[]', '["toString"]', '["drive"]', '["drive",1,{}]', '["drive",{},[]]', '["join"]', '["start",1]', '["quick",{"a":1},[]]']) friend.socket.send(text);
  friend.say('ping', 42);
  await until(() => last(friend, 'pong')?.[1] === 42);
  const isUnharmed = friend.got.some(([type, time]) => type === 'pong' && time === 42) && room.bout?.match === match;
  const flood = await openPage(port);
  flood.socket.send('x'.repeat(5000));
  const isCutOff = await until(() => flood.isClosed);
  report('broken messages do no harm', isUnharmed && isCutOff, 'ignored; an oversized one closes the page');

  const [, key] = last(friend, 'key');
  const thief = await openPage(port);
  thief.say('back', 'guess');
  await until(() => last(thief, 'no'));
  const back = await openPage(port); // the server still believes in the old line
  back.say('back', key);
  await until(() => last(back, 'start'));
  const isSame = last(back, 'start')?.[1] === 1 && await until(() => friend.isClosed) && !last(host, 'who');
  back.socket.terminate();
  const again = await openPage(port);
  again.say('back', key);
  await until(() => last(again, 's'));
  report('a new line, the same seat', isSame && last(again, 's') && last(thief, 'no')[1] === 'gone' && last(host, 'key')[1] !== key, 'only with the right key');
  again.socket.close(1000);
  const isBotIn = await until(() => last(host, 'who'));
  report('who says goodbye becomes a bot at once', isBotIn && last(host, 'who')[1][1][2] === 1, 'the others are told');

  const health = await (await fetch(`http://127.0.0.1:${port}/health`)).text();
  clearInterval(pinging);
  const isDropped = await until(() => host.isClosed, 5000);
  const isHeld = lobby.rooms.size === 1 && findPlayer(lobby, last(host, 'key')[1])?.isAway;
  report('a silent page is dropped', isDropped && isHeld && health === 'ok 1 rooms', 'but keeps its seat for a while');
  await server.close();
}

/** Pages that send too much, and too many pages. */
async function checkCrowds() {
  const server = await startServer(0, { maxPages: 6, maxFromOne: 2 });
  const { port } = server;
  const flooder = await openPage(port);
  const lagging = await openPage(port); // ten seconds' worth at once, after a hole in the line
  lagging.say('quick', 'Lag', 0);
  for (let i = 0; i < 310; i++) lagging.say('drive', i * 2 + 1, row(1), row(1));
  for (let i = 0; i < 5000; i++) flooder.socket.send('["ping",1]');
  const isCut = await until(() => flooder.isClosed);
  lagging.say('ping', 7);
  const isSpared = await until(() => last(lagging, 'pong')?.[1] === 7);
  report('a flood closes the page', isCut && isSpared && count(flooder, 'pong') < 600, `after ${count(flooder, 'pong')} of 5000; a late bunch does not`);

  const family = [await openPage(port, '1.1.1.1'), await openPage(port, '1.1.1.1'), await openPage(port, '1.1.1.1')];
  const isThirdOut = await until(() => family[2].isClosed);
  const neighbour = await openPage(port, '2.2.2.2');
  neighbour.say('ping', 1);
  const isNeighbourIn = await until(() => last(neighbour, 'pong'));
  report('one address cannot take every line', isThirdOut && last(family[2], 'no')[1] === 'server' && !family[0].isClosed && isNeighbourIn, 'the others still get in');
  const more = [await openPage(port), await openPage(port), await openPage(port)];
  const isFull = await until(() => more[2].isClosed);
  report('too many pages are turned away', isFull && last(more[2], 'no')[1] === 'server' && !more[0].isClosed && !neighbour.isClosed, 'and told why');
  await server.close();
}

checkQuickMatch();
checkFriends();
checkNextMatch();
checkDriving();
checkWholeMatches();
checkLeaving();
checkBrokenLines();
checkSleepers();
checkCleaning();
await checkServer();
await checkCrowds();
finish();
