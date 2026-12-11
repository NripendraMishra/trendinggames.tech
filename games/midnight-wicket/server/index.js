// The 2 Player online server: a WebSocket endpoint at PATH and a clock 10 times a second for the rooms' timers.
// One connection = one player. The rules live in rooms.js; this file only moves messages and drops silent pages.
// Run: node server/main.js [port]   (default 8791; nginx passes wss://trendinggames.tech/midnight-wicket-ws here)
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { PATH, SILENT_LIMIT, readMessage } from '../src/protocol.js';
import { createLobby, quickMatch, createPrivate, joinByCode, bowl, swing, askAgain, leaveRoom, tick, MAX_ROOMS } from './rooms.js';

const TYPES = ['quick', 'create', 'join', 'cancel', 'bowl', 'swing', 'again', 'ping'];
const MAX_MESSAGE = 128; // bytes: every page message is tiny, anything bigger is not a player
const MAX_BACKLOG = 64 * 1024; // bytes waiting to go out to one page: a page this far behind is gone
const TICK_MS = 100;
const clock = () => performance.now() / 1000;

/**
 * Starts the server; resolves to { port, lobby, close() } once it listens (port 0 = any free port, for tests).
 * silentLimit: seconds a page may say nothing before it is dropped; maxRooms: the cap (tests use small ones).
 */
export function startServer(port = 8791, { silentLimit = SILENT_LIMIT, maxRooms = MAX_ROOMS } = {}) {
  const lobby = createLobby(Math.random, maxRooms);
  const httpServer = http.createServer((req, res) => {
    const isHealth = req.url === '/health';
    res.writeHead(isHealth ? 200 : 404, { 'content-type': 'text/plain' });
    res.end(isHealth ? `ok ${lobby.rooms.size} rooms` : 'not found');
  });
  const wss = new WebSocketServer({ server: httpServer, path: PATH, maxPayload: MAX_MESSAGE });
  wss.on('connection', (socket) => connect(lobby, socket));
  const timer = setInterval(() => {
    tick(lobby, clock());
    dropSilent(wss, silentLimit);
  }, TICK_MS);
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

function connect(lobby, socket) {
  const player = { room: null, send: (msg) => send(socket, msg) };
  socket.heardAt = clock();
  socket.on('message', (data) => {
    socket.heardAt = clock();
    const msg = readMessage(String(data), TYPES);
    if (msg) handle(lobby, player, msg);
  });
  // a broken or oversized frame: ws closes this connection itself; without a listener the error would stop the server
  socket.on('error', () => socket.terminate());
  socket.on('close', () => leaveRoom(lobby, player));
}

function handle(lobby, player, [type, a, b]) {
  const now = clock();
  if (type === 'ping') return player.send(['pong', a]);
  if (type === 'quick') return quickMatch(lobby, player, now);
  if (type === 'create') return createPrivate(lobby, player);
  if (type === 'join') return joinByCode(lobby, player, a, now);
  if (type === 'cancel') return leaveRoom(lobby, player);
  if (type === 'bowl') return bowl(player, a, b, now);
  if (type === 'swing') return swing(player, a, b, now);
  if (type === 'again') return askAgain(player, now);
}

function dropSilent(wss, limit) {
  const now = clock();
  for (const socket of wss.clients) if (now - socket.heardAt > limit) socket.terminate();
}

function send(socket, msg) {
  if (socket.readyState !== socket.OPEN) return;
  if (socket.bufferedAmount > MAX_BACKLOG) return socket.terminate();
  socket.send(JSON.stringify(msg));
}
