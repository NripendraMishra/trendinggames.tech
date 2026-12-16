// The online server: a WebSocket endpoint at PATH and one clock that steps all the rooms 60 times a second.
// One connection = one player; whose line broke may come back on a new one. This file only moves messages and drops
// silent pages; the rooms are in rooms.js.
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { PATH, SILENT_LIMIT, cleanName, cleanPaint, readInputs, readMessage } from '../src/protocol.js';
import { askAgain, comeBack, createLobby, createPrivate, findPlayer, joinByCode, leaveRoom, loseLine, MAX_ROOMS, quickMatch, startByHost, stepRooms } from './rooms.js';
import { drive, playersOf } from './bout.js';
import { createAllowance, isAllowed } from './allowance.js';

const DT = 1 / 60;
const CLOCK_MS = 1000 / 120;
const MAX_BEHIND = 0.5; // seconds: after a stall the clock skips ahead instead of racing to catch up
const CHECK_MS = 1000; // between two looks for silent pages
const MAX_MESSAGE = 512; // bytes: every page message is tiny, anything bigger is not a player
const MAX_BACKLOG = 256 * 1024; // bytes waiting to go out to one page: one this far behind is gone

const MAX_PAGES = 200; // open lines: every seat twice, for those who look around or come back
const MAX_FROM_ONE = 40; // of them from one address: a whole school class or a mobile network may share one
const FLOOD = 1008; // close codes
const TOO_MANY = 1013;
const GOODBYES = [1000, 1001]; // close codes: the player left; the page was closed. Any other is an accident

const actions = {
  quick(lobby, player, [name, paint]) { introduce(player, name, paint); quickMatch(lobby, player); },
  create(lobby, player, [name, paint]) { introduce(player, name, paint); createPrivate(lobby, player); },
  join(lobby, player, [code, name, paint]) { introduce(player, name, paint); joinByCode(lobby, player, code); },
  start: startByHost,
  again: askAgain,
  leave: leaveRoom,
  back: returnTo,
  ping(lobby, player, [time]) { player.send(['pong', time]); },
  drive(lobby, player, fields) {
    const bout = player.room?.bout;
    if (bout && playersOf(bout).includes(player)) drive(bout, player, readInputs(fields)); // not for one who watches the last result
  },
};
const TYPES = Object.keys(actions);

function introduce(player, name, paint) {
  if (player.room) return;
  Object.assign(player, { name: cleanName(name), paint: cleanPaint(paint) });
  player.send(['key', player.key]);
}

/** The new line gets the player of the old one, which may not even know yet that it is dead. */
function returnTo(lobby, newcomer, [key]) {
  if (newcomer.room) return;
  const player = findPlayer(lobby, key);
  if (!player) {
    newcomer.send(['no', 'gone']);
    return;
  }
  const { socket } = newcomer;
  const oldSocket = player.socket;
  player.socket = socket;
  socket.player = player;
  oldSocket.terminate();
  comeBack(player);
}

/**
 * Resolves to { port, lobby, close() } once it listens (port 0 = any free one, for the checks).
 * silentLimit: seconds a page may say nothing.
 */
export function startServer(port, { silentLimit = SILENT_LIMIT, maxRooms = MAX_ROOMS, maxPages = MAX_PAGES, maxFromOne = MAX_FROM_ONE } = {}) {
  const lobby = createLobby(Math.random, maxRooms);
  const httpServer = http.createServer((request, response) => {
    const isHealth = request.url === '/health';
    response.writeHead(isHealth ? 200 : 404, { 'content-type': 'text/plain' });
    response.end(isHealth ? `ok ${lobby.rooms.size} rooms` : 'not found');
  });
  const sockets = new WebSocketServer({ server: httpServer, path: PATH, maxPayload: MAX_MESSAGE });
  sockets.on('connection', (socket, { headers }) => {
    socket.address = headers['x-real-ip']; // nginx says who it is; without it only the total counts
    const fromOne = socket.address ? [...sockets.clients].filter(({ address }) => address === socket.address).length : 0;
    if (sockets.clients.size > maxPages || fromOne > maxFromOne) turnAway(socket);
    else connect(lobby, socket);
  });
  const timers = [startClock(lobby), setInterval(() => dropSilent(sockets, silentLimit), CHECK_MS)];

  function close() {
    timers.forEach(clearInterval);
    for (const socket of sockets.clients) socket.terminate();
    sockets.close();
    return new Promise((done) => httpServer.close(done));
  }

  return new Promise((resolve, reject) => {
    httpServer.once('error', reject); // the port is taken
    sockets.once('error', reject);
    httpServer.listen(port, '127.0.0.1', () => resolve({ port: httpServer.address().port, lobby, close }));
  });
}

function turnAway(socket) {
  socket.on('error', () => socket.terminate());
  send(socket, ['no', 'server']);
  socket.close(TOO_MANY);
}

function connect(lobby, socket) {
  const newcomer = { room: null, name: '', paint: 0, key: randomUUID(), socket, isAway: false, send: (message) => send(newcomer.socket, message) };
  socket.player = newcomer;
  const allowance = createAllowance(performance.now());
  socket.heardAt = performance.now();
  socket.on('message', (data) => {
    if (socket.readyState !== socket.OPEN) return; // thrown out; the rest of a flood may still come in
    socket.heardAt = performance.now();
    if (!isAllowed(allowance, socket.heardAt)) {
      socket.close(FLOOD);
      return;
    }
    const message = readMessage(String(data), TYPES);
    if (message && socket.player.socket === socket) actions[message[0]](lobby, socket.player, message.slice(1));
  });
  // a broken or oversized frame: ws closes this connection itself; without a listener the error would stop the server
  socket.on('error', () => socket.terminate());
  socket.on('close', (code) => {
    const { player } = socket;
    if (player.socket !== socket) return; // already back on another line
    if (GOODBYES.includes(code)) leaveRoom(lobby, player);
    else loseLine(player);
  });
}

/** Fixed steps in real time, so a match runs at the same speed as offline. */
function startClock(lobby) {
  let last = performance.now();
  let owed = 0;
  return setInterval(() => {
    const now = performance.now();
    owed = Math.min(owed + (now - last) / 1000, MAX_BEHIND);
    last = now;
    for (; owed >= DT; owed -= DT) stepRooms(lobby, DT);
  }, CLOCK_MS);
}

function dropSilent(sockets, limit) {
  const now = performance.now();
  for (const socket of sockets.clients) if (now - socket.heardAt > limit * 1000) socket.terminate();
}

function send(socket, message) {
  if (socket.readyState !== socket.OPEN) return;
  if (socket.bufferedAmount > MAX_BACKLOG) socket.terminate();
  else socket.send(message[0] === 's' ? snapshotText(message) : JSON.stringify(message));
}

const texts = new WeakMap(); // of the parts of a snapshot that all in a room get

function textOf(part) {
  if (typeof part !== 'object') return JSON.stringify(part);
  if (!texts.has(part)) texts.set(part, JSON.stringify(part));
  return texts.get(part);
}

/** The match is the same for the whole room, so it is written out once. */
const snapshotText = (message) => `[${message.map(textOf).join()}]`;
