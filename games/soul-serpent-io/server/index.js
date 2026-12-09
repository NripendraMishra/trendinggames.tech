// The online server: a WebSocket endpoint at PATH, the lobby, and one clock that steps every room 60 times a second
// and sends each room's snapshot every SEND_EVERY steps. One connection = one snake.
// Run: node server/index.js [port]   (default 8790; nginx passes wss://trendinggames.tech/soul-serpent-ws here)
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { DT } from '../src/sim.js';
import { PATH, SEND_EVERY, readMessage } from '../src/protocol.js';
import { joinRoom, leaveRoom, respawnPlayer, controlPlayer, tickRoom } from './room.js';
import { createLobby, roomForNewPlayer, closeEmptyRooms } from './lobby.js';
import { createFeed, noteEvents, welcome, snapshot, scoreboard } from './snapshot.js';

const SCORES_EVERY = 60; // steps between two leaderboards (once a second)
const MAX_STEPS_BEHIND = 30; // after a stall (half a second) the clock skips ahead instead of racing to catch up
const MAX_MESSAGE = 256; // bytes: every page message is tiny, anything bigger is not a player
const TYPES = ['join', 'in', 'again', 'ping'];

/** Starts the server; returns { port, lobby, close() } once it listens (port 0 = any free port, for tests). */
export function startServer(port = 8790) {
  const lobby = createLobby(Date.now() % 100000);
  const httpServer = http.createServer((req, res) => {
    res.writeHead(req.url === '/health' ? 200 : 404, { 'content-type': 'text/plain' });
    res.end(req.url === '/health' ? `ok ${lobby.rooms.length} rooms` : 'not found');
  });
  const wss = new WebSocketServer({ server: httpServer, path: PATH, maxPayload: MAX_MESSAGE });
  wss.on('connection', (socket) => connect(lobby, socket));
  const timer = startClock(lobby);
  return new Promise((resolve) => {
    httpServer.listen(port, '127.0.0.1', () => {
      const close = () => {
        clearInterval(timer);
        for (const socket of wss.clients) socket.terminate();
        wss.close();
        return new Promise((done) => httpServer.close(done));
      };
      resolve({ port: httpServer.address().port, lobby, close });
    });
  });
}

/** A new connection: it gets a snake when it says 'join', and the snake leaves with it. */
function connect(lobby, socket) {
  const player = { socket, room: null, snake: null };
  socket.on('message', (data) => {
    const msg = readMessage(String(data), TYPES);
    if (msg) handle(lobby, player, msg);
  });
  // a broken or oversized frame: ws closes this connection itself; without a listener the error would stop the server
  socket.on('error', () => socket.terminate());
  socket.on('close', () => {
    if (player.snake) leaveRoom(player.room, player.snake);
    if (player.room) player.room.players.delete(player);
    closeEmptyRooms(lobby);
  });
}

function handle(lobby, player, [type, a, b]) {
  if (type === 'ping') return send(player.socket, ['pong', a]);
  if (type === 'join' && !player.snake) {
    const room = roomForNewPlayer(lobby);
    room.feed ??= createFeed();
    room.players ??= new Set();
    const snake = joinRoom(room, a);
    if (!snake) return;
    Object.assign(player, { room, snake });
    room.players.add(player);
    send(player.socket, welcome(room.feed, room.world, snake));
    return;
  }
  if (!player.snake) return;
  if (type === 'in') controlPlayer(player.snake, a === null ? null : Number(a), b === 1);
  if (type === 'again') respawnPlayer(player.room, player.snake);
}

/** Fixed steps on a real-time clock: the rooms run at the same speed as the offline game. */
function startClock(lobby) {
  let last = performance.now();
  let owed = 0;
  let count = 0;
  return setInterval(() => {
    const now = performance.now();
    owed = Math.min(owed + (now - last) / 1000, MAX_STEPS_BEHIND * DT);
    last = now;
    while (owed >= DT) {
      owed -= DT;
      count++;
      for (const room of lobby.rooms) stepRoom(room, count);
    }
  }, 1000 / 120);
}

function stepRoom(room, count) {
  room.feed ??= createFeed();
  room.players ??= new Set();
  tickRoom(room);
  noteEvents(room.feed, room.world);
  if (count % SEND_EVERY === 0) sendAll(room, snapshot(room.feed, room.world));
  if (count % SCORES_EVERY === 0) sendAll(room, scoreboard(room));
}

function sendAll(room, msg) {
  const text = JSON.stringify(msg);
  for (const p of room.players) send(p.socket, text);
}

function send(socket, msg) {
  if (socket.readyState === socket.OPEN) socket.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await startServer(Number(process.argv[2]) || 8790);
  console.log(`soul serpent server on 127.0.0.1:${port}${PATH}`);
}
