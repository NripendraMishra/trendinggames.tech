// The 2 Player socket: carries messages between the server and the page's duel copy (online-duel.js). Nothing else:
// the rules and the clock are there. Works with the browser's WebSocket (and Node's, for npm run check-net).
import { PATH, PING_EVERY, readMessage } from './protocol.js';
import { receive, connectionLost } from './online-duel.js';

const TYPES = ['waiting', 'nocode', 'full', 'start', 'ball', 'result', 'left', 'pong'];
const DEV_PORT = 8791; // npm run server

/** The server's address for this page: the site's own host behind nginx, or the local server in development. */
export function serverUrl(location) {
  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocal) return `ws://${location.hostname}:${DEV_PORT}${PATH}`;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${PATH}`;
}

/**
 * Opens the socket for this duel copy. clock() = the page's seconds (the same clock frame() gets).
 * Returns { flush(), close(), roundTrip }: call flush() every frame to send what the duel copy has queued.
 */
export function connect(url, od, clock) {
  const socket = new WebSocket(url);
  const conn = { roundTrip: null, isOpen: false };
  let pinger = null;
  socket.onopen = () => {
    conn.isOpen = true;
    pinger = setInterval(() => sendNow(socket, ['ping', clock()]), PING_EVERY * 1000);
    conn.flush();
  };
  socket.onmessage = (event) => {
    const msg = readMessage(String(event.data), TYPES);
    if (!msg) return;
    if (msg[0] === 'pong') conn.roundTrip = clock() - msg[1];
    else receive(od, msg, clock());
  };
  const lost = () => {
    conn.isOpen = false;
    clearInterval(pinger);
    connectionLost(od);
  };
  socket.onclose = lost;
  // a refused connection: browsers send close after error, but Node's WebSocket may send only the error
  socket.onerror = lost;
  conn.flush = () => {
    if (!conn.isOpen) return;
    for (const msg of od.outbox) sendNow(socket, msg);
    od.outbox.length = 0;
  };
  conn.close = () => socket.close();
  return conn;
}

function sendNow(socket, msg) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}
