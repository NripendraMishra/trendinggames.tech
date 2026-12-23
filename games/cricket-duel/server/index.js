// The server for two players: one line (WebSocket) for each, and a clock for the rooms. The rules are in lobby.js and src/room.js; this file only
// moves messages and drops lines that are dead or misused.
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { DEV_PORT, PATH, SILENT_LIMIT, readMessage } from '../src/protocol.js';
import { createLobby, handle, loseLine, tickAll } from './lobby.js';

const LONGEST = 256; // bytes of a message from a page
const MOST_WAITING = 64 * 1024; // bytes not yet taken by a page: it is gone
const TICK = 50; // milliseconds
const REFILL = 20; // messages a second a page may send; a real one sends about one
const SAVED = 60;
const clock = () => performance.now() / 1000;

/** port 0: any free one, for the checks. Gives { port, lobby, close } once it listens. */
export function startServer(port = DEV_PORT, { silentLimit = SILENT_LIMIT, ...options } = {}) {
  const lobby = createLobby(options);
  const web = http.createServer((request, response) => {
    const isHealth = request.url === '/health';
    response.writeHead(isHealth ? 200 : 404, { 'content-type': 'text/plain' });
    response.end(isHealth ? `ok ${lobby.rooms.size} rooms` : 'not found');
  });
  const lines = new WebSocketServer({ server: web, path: PATH, maxPayload: LONGEST });
  lines.on('connection', (socket) => connect(lobby, socket));
  const timer = setInterval(() => {
    const now = clock();
    tickAll(lobby, now);
    for (const socket of lines.clients) if (now - socket.heardAt > silentLimit) socket.terminate();
  }, TICK);
  return new Promise((resolve, reject) => {
    web.once('error', reject);
    web.listen(port, '127.0.0.1', () => resolve({
      port: web.address().port,
      lobby,
      close() {
        clearInterval(timer);
        for (const socket of lines.clients) socket.terminate();
        lines.close();
        return new Promise((done) => { web.close(done); });
      },
    }));
  });
}

function connect(lobby, socket) {
  const player = { place: null, send: (message) => send(socket, message) };
  let left = SAVED;
  socket.heardAt = clock();
  socket.on('message', (data) => {
    const now = clock();
    left = Math.min(SAVED, left + (now - socket.heardAt) * REFILL) - 1;
    socket.heardAt = now;
    if (left < 0) return socket.terminate();
    const message = readMessage(String(data));
    if (message?.[0] === 'ping') player.send(['pong']);
    else if (message) handle(lobby, player, message, now);
  });
  socket.on('error', () => socket.terminate()); // a broken or too long message; without this it would stop the server
  socket.on('close', () => loseLine(lobby, player, clock()));
}

function send(socket, message) {
  if (socket.readyState !== socket.OPEN) return;
  if (socket.bufferedAmount > MOST_WAITING) socket.terminate();
  else socket.send(JSON.stringify(message));
}
