// For trying online play at home as if the internet were slow: the same page at another port, whose line to the game
// server is late and uneven. Vite (5190) and the game server (8792) must be running.
// node scripts/slow-line.js [delay] [jitter] [port]: milliseconds there and back, 150 and 50 unless given; port 5193
import http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { PATH } from '../src/protocol.js';

const PAGE_PORT = 5190;
const SERVER_PORT = 8792;
const GOODBYES = [1000, 1001]; // see server/index.js
const [delay = 150, jitter = 50, port = 5193] = process.argv.slice(2).map(Number);

/** Passes messages on late but in order. */
function passOn(from, to) {
  let last = 0;
  from.on('message', (data) => {
    const now = performance.now();
    last = Math.max(last, now + (delay + Math.random() * jitter) / 2);
    setTimeout(() => { if (to.readyState === WebSocket.OPEN) to.send(String(data)); }, last - now);
  });
  from.on('close', (code) => { if (GOODBYES.includes(code)) to.close(code); else to.terminate(); }); // a goodbye stays one, a cut a cut
  from.on('error', () => to.close());
}

const pages = http.createServer(({ url, method, headers }, response) => {
  const request = http.request({ host: 'localhost', port: PAGE_PORT, path: url, method, headers }, (answer) => {
    response.writeHead(answer.statusCode, answer.headers);
    answer.pipe(response);
  });
  request.on('error', () => response.writeHead(502).end('start Vite first'));
  request.end();
});

new WebSocketServer({ server: pages, path: PATH }).on('connection', (page) => {
  const server = new WebSocket(`ws://127.0.0.1:${SERVER_PORT}${PATH}`);
  page.pause(); // until the server is there
  server.on('open', () => page.resume());
  passOn(page, server);
  passOn(server, page);
});
pages.listen(port, () => console.log(`http://localhost:${port}/ → ${delay} to ${delay + jitter} ms there and back`));
