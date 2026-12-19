// npm run check-rooms: the online server. First its rooms without a network: who meets whom, whole matches, leaving,
// lines that break. Then the page's session, and the real server with pages that behave and pages that don't.
import WebSocket from 'ws';
import { play } from '../server/bout.js';
import { startServer } from '../server/index.js';
import { askAgain, comeBack, createLobby, createPrivate, findPlayer, joinByCode, leaveRoom, loseLine, quickMatch, startByHost, stepRooms } from '../server/rooms.js';
import { createOnlineSession } from '../src/online-session.js';
import { AT, AWAY_LIMIT, cleanName, packInput, PATH, QUICK_WAIT, readInputs, SEATS, unpackInput } from '../src/protocol.js';
import { finish, report } from './report.js';

const DT = 1 / 60;

/** The same random numbers every run. */
function createRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** A page without a network: keeps every message it gets. */
const fakePlayer = (name) => ({ room: null, name, key: `key of ${name}`, got: [], send(message) { this.got.push(message); } });
const last = ({ got }, type) => got.findLast((message) => message[0] === type);
const count = ({ got }, type) => got.filter((message) => message[0] === type).length;
const codeOf = (player) => last(player, 'room')[3];
const newLobby = (maxRooms) => createLobby(createRandom(7), maxRooms);
const input = (change) => packInput({ ahead: 0, aside: 0, yaw: 0, pitch: 0, isJumping: false, isFiring: false, isAwake: true, aim: { x: 0, y: 1, z: 0 }, ...change });

function run(lobby, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepRooms(lobby, DT);
}

function runToEnd(lobby, room) {
  let seconds = 0;
  for (; room.bout && seconds < 600; seconds += DT) stepRooms(lobby, DT);
  return seconds;
}

/** Players in a quick match that has just begun. */
function startedMatch(lobby, ...names) {
  const players = names.map(fakePlayer);
  players.forEach((player) => quickMatch(lobby, player));
  run(lobby, QUICK_WAIT + 0.1);
  return players;
}

function checkQuickMatch() {
  const lobby = newLobby();
  const [ann, bob] = startedMatch(lobby, 'Ann', 'Bob');
  const [, seat, people] = last(bob, 'start');
  const names = people.map(([name]) => name);
  report('quick players meet, bots take the free seats', ann.room === bob.room && seat === 1 && people.filter(([, isBot]) => isBot).length === 8 && new Set(names).size === SEATS, names.join(', '));

  const cat = fakePlayer('Cat');
  run(lobby, 1);
  quickMatch(lobby, cat);
  const [, place, now] = last(cat, 'start');
  report('a newcomer takes a bot’s place in a match that is on', cat.room === ann.room && now[place].join() === 'Cat,0' && last(ann, 'who')[1][place][0] === 'Cat', `seat ${place}`);

  const { bout } = cat.room;
  bout.round.timeLeft = 30;
  const dan = fakePlayer('Dan');
  quickMatch(lobby, dan);
  report('not when it is nearly over', dan.room !== ann.room && last(dan, 'room')[1].length === 1, 'the next one waits in a new room');

  const full = newLobby();
  const ten = Array.from({ length: SEATS }, (_, i) => fakePlayer(`p${i}`));
  ten.forEach((player) => quickMatch(full, player));
  run(full, DT);
  report('ten players need not wait', ten.every((player) => last(player, 'start')?.[2].every(([, isBot]) => isBot === 0)), 'no bots');
}

function checkFriends() {
  const lobby = newLobby();
  const [host, friend, late, stranger] = ['Host', 'Friend', 'Late', 'Stranger'].map(fakePlayer);
  createPrivate(lobby, host);
  const code = codeOf(host);
  quickMatch(lobby, stranger);
  joinByCode(lobby, friend, ` ${code.toLowerCase()} `);
  run(lobby, 5);
  startByHost(lobby, friend);
  const isWaiting = count(host, 'start') === 0;
  startByHost(lobby, host);
  report('a code brings friends together', stranger.room !== host.room && friend.room === host.room && isWaiting && count(friend, 'start') === 1, `${code}; only the host starts it`);

  const { room } = host;
  joinByCode(lobby, late, code);
  const isShown = last(late, 'room')[1].map(([, where]) => where).join() === [AT.ready, AT.playing, AT.playing].join();
  runToEnd(lobby, room);
  const isOver = count(host, 'over') === 1 && JSON.stringify(last(host, 'over')) === JSON.stringify(last(friend, 'over'));
  askAgain(lobby, host);
  startByHost(lobby, host);
  const names = last(late, 'start')[2].map(([name]) => name);
  report('a late friend is in the next match', isShown && isOver && names.includes('Late') && names.includes('Host') && !names.includes('Friend'), names.join(', '));

  const lost = fakePlayer('lost');
  joinByCode(lobby, lost, 'XXXX');
  report('a wrong code says why', last(lost, 'no')?.[1] === 'code' && lost.room === null, 'no such room');
  leaveRoom(lobby, host);
  report('the next one becomes the host', room.host === late || room.host === friend, room.host.name);
}

function checkPlaying() {
  const lobby = newLobby();
  const [ann] = startedMatch(lobby, 'Ann');
  const { bout } = ann.room;
  const [body] = bout.match.players;
  run(lobby, 5);
  report('one who has not touched the keys yet is safe', body.paint.team === 0 && body.paint.shares[0] === 100 && body.safe > 0, 'for ten seconds at most');

  let number = 1;
  const say = (...rows) => {
    play(bout, ann, readInputs([number, ...rows]));
    number += rows.length;
  };
  bout.match.players.slice(1).forEach((other, i) => Object.assign(other, { safe: 1e9, x: -40 - i, z: 40 })); // nobody disturbs
  const from = { x: body.x, z: body.z };
  for (let i = 0; i < 30; i++) {
    say(input({ ahead: 1, yaw: body.yaw }));
    run(lobby, DT);
  }
  const metres = Math.hypot(body.x - from.x, body.z - from.z);
  report('the player runs', metres > 2.5 && metres < 4, `${metres.toFixed(1)} m in half a second`);

  const spot = { x: body.x, z: body.z };
  say(...Array.from({ length: 12 }, () => input({ ahead: 1, yaw: body.yaw })));
  run(lobby, DT);
  report('many inputs at once make nobody faster', Math.hypot(body.x - spot.x, body.z - spot.z) < 0.2, 'one counts in each step');

  const broken = [[null], ['x', {}, [], NaN, 1e99], [1e9, 1e9, 2, 1e9, 1e9, 1e9, 1e9, 1e9], []];
  say(...broken);
  say('x', 7, null);
  run(lobby, 0.5);
  const isSane = [body.x, body.y, body.z, body.yaw, body.pitch].every(Number.isFinite) && bout.match.balls.every(({ x, direction }) => Number.isFinite(x) && Math.abs(Math.hypot(direction.x, direction.y, direction.z) - 1) < 0.01);
  report('broken inputs do no harm', isSane, 'numbers are cut to what a page may send');

  const one = { ahead: 1, aside: -1, yaw: 1.234, pitch: -0.5, isJumping: true, isFiring: true, isAwake: true, aim: { x: 1.5, y: 2, z: -3.25 } };
  report('an input travels whole', JSON.stringify(Object.entries(unpackInput(packInput(one))).sort()) === JSON.stringify(Object.entries(one).sort()), 'the page plays by the same numbers');
  report('names are made safe', cleanName('  a\u0000\n  b '.repeat(9)).length <= 14 && cleanName('\u200b') === 'Player', cleanName(' Asha\t Rao '));
}

function checkLeaving() {
  const lobby = newLobby();
  const [ann, bob] = startedMatch(lobby, 'Ann', 'Bob');
  const { room } = ann;
  const { bout } = room;
  bout.round.scores[0].points = 70;
  leaveRoom(lobby, ann);
  const [, people] = last(bob, 'who');
  report('a bot goes on for a player who left', people[0][1] === 1 && bout.round.scores[0].points === 70 && new Set(people.map(([name]) => name)).size === SEATS, people[0][0]);

  loseLine(bob);
  run(lobby, 5);
  const isStoodIn = bout.seats[1].isStoodIn && findPlayer(lobby, bob.key) === bob;
  const before = bob.got.length;
  comeBack(bob);
  play(bout, bob, readInputs([1, input({})]));
  run(lobby, 0.2);
  const types = bob.got.slice(before).map(([type]) => type);
  report('a broken line: a bot stands in until the player is back', isStoodIn && types.slice(0, 2).join() === 'back,start' && !bout.seats[1].isStoodIn, 'the first touch of a key takes over');

  loseLine(bob);
  run(lobby, AWAY_LIMIT + 0.2);
  report('all gone: the room closes', lobby.rooms.size === 0, `after ${AWAY_LIMIT} s`);

  const [cat, dan] = startedMatch(lobby, 'Cat', 'Dan');
  const theirs = cat.room;
  theirs.bout.round.timeLeft = 1;
  loseLine(cat);
  runToEnd(lobby, theirs);
  const missed = cat.got.length;
  comeBack(cat);
  report('the end is told to who missed it', cat.got.slice(missed).map(([type]) => type).join() === 'back,s,over' && count(dan, 'over') === 1, 'back, s, over');

  const small = newLobby(1);
  const late = fakePlayer('late');
  createPrivate(small, fakePlayer('host'));
  quickMatch(small, late);
  report('a full server says so', last(late, 'no')?.[1] === 'server', 'it opens no more rooms than it may');
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** The page's side, on lines that the check itself talks on. */
async function checkSession() {
  const lines = [];
  const heard = [];
  const connect = ({ onMessage, onClose }) => {
    const line = { said: [], tell: onMessage, send: (message) => line.said.push(message.join(' ')), hangUp() {}, breakDown: onClose };
    lines.push(line);
    return line;
  };
  const listen = (name) => (...fields) => heard.push(name === 'broken' || name === 'end' ? `${name} ${fields[0]}` : name);
  const on = Object.fromEntries(['room', 'start', 'state', 'over', 'who', 'end', 'broken', 'back'].map((name) => [name, listen(name)]));
  const session = createOnlineSession(connect, on, { retry: 5, giveUp: 60 });
  session.quick('Ann');
  lines[0].tell(['key', 'k1']);
  lines[0].tell(['start', 0, []]);
  lines[0].breakDown();
  const isAsking = lines[1].said.join() === 'back k1';
  lines[1].breakDown();
  await wait(20);
  lines[2].tell(['back']);
  lines[2].tell(['start', 0, []]);
  const isBack = heard.join() === 'start,broken true,broken false,back,who';
  lines[2].tell(['over', {}]);
  session.again();
  lines[2].tell(['no', 'gone']);
  report('the page ties a cut line again, and plays on after a long look at the result', isAsking && isBack && lines[3].said.join() === 'quick Ann', heard.join(', '));
  session.leave();
}

async function checkServer() {
  const server = await startServer(0, { silentLimit: 2, maxFromOne: 3 });
  const open = async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}${PATH}`);
    const page = { socket, got: [], code: null, say: (...message) => socket.send(JSON.stringify(message)) };
    socket.on('message', (data) => page.got.push(JSON.parse(String(data))));
    socket.on('close', (code) => { page.code = code; });
    await new Promise((done) => { socket.once('open', done); });
    return page;
  };
  const host = await open();
  host.say('create', 'Asha');
  await wait(60);
  host.say('start');
  for (let i = 0; i < 25; i++) {
    host.say('play', 1 + i * 2, input({ ahead: 1 }), input({ ahead: 1 }));
    await wait(33);
  }
  const states = host.got.filter(([type]) => type === 's');
  report('a match over the real line', states.length > 10 && states.at(-1)[1] > 20, `${states.length} snapshots, ${Math.round(JSON.stringify(states.at(-1)).length)} letters each`);

  const bad = await open();
  for (const text of ['', '{}', '["drive"]', '[1]', '["play",{}]', '["back",7]']) bad.socket.send(text);
  await wait(60);
  const flood = await open();
  for (let i = 0; i < 900; i++) flood.say('ping', i);
  await wait(200);
  report('nonsense is ignored, a flood is cut', bad.code === null && flood.code === 1008, 'the server goes on');
  await wait(3200);
  report('silent pages are dropped', bad.code !== null, 'after the limit');
  const before = server.lobby.rooms.size; // the silent host's, whose seat is kept for a while
  const guest = await open();
  guest.say('create', 'Guest');
  await wait(60);
  const isOpen = server.lobby.rooms.size === before + 1;
  guest.socket.close(1000);
  await wait(60);
  report('a goodbye frees the room', isOpen && server.lobby.rooms.size === before, 'at once');
  await server.close();
}

checkQuickMatch();
checkFriends();
checkPlaying();
checkLeaving();
await checkSession();
await checkServer();
finish();
