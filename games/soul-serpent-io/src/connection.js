// The page's link to the online server: one WebSocket, the copy of the room it feeds (online.js), and what to send.
// status: connecting → playing, or failed (no server, no answer in time, or every room full: isFull);
// lost = the link broke while playing.
import { PATH } from './protocol.js';
import { createMirror, receive, frame, outbox, resume as resumeMirror } from './online.js';

const CONNECT_TIMEOUT = 5000; // ms to get into a room before giving up (the page then plays offline)
const DEV_PORT = 8790; // npm run server

/** The live site reaches the server through its own address (nginx passes PATH on); the dev page goes straight. */
export function serverUrl() {
  if (import.meta.env.DEV) return `ws://${location.hostname}:${DEV_PORT}${PATH}`;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${PATH}`;
}

export function connect(name) {
  const link = { mirror: createMirror(), status: 'connecting', socket: null, isFull: false };
  try {
    link.socket = new WebSocket(serverUrl());
  } catch {
    link.status = 'failed';
    return link;
  }
  const socket = link.socket;
  const timer = setTimeout(() => {
    if (link.status !== 'connecting') return;
    link.status = 'failed';
    socket.close();
  }, CONNECT_TIMEOUT);
  socket.onopen = () => socket.send(JSON.stringify(['join', name]));
  socket.onmessage = (e) => {
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return; // not ours: ignore
    }
    if (!Array.isArray(msg)) return;
    if (msg[0] === 'full') {
      link.isFull = true;
      link.status = 'failed';
      return;
    }
    receive(link.mirror, msg, clock());
    if (link.status === 'connecting' && link.mirror.isReady) {
      link.status = 'playing';
      clearTimeout(timer);
    }
  };
  socket.onclose = () => {
    clearTimeout(timer);
    link.status = link.status === 'playing' ? 'lost' : 'failed';
  };
  return link;
}

/** Moves the copy of the room on by dt and sends what is due. control = { angle | null, boost }. */
export function step(link, dt, control) {
  frame(link.mirror, clock(), dt, control);
  if (link.socket?.readyState !== WebSocket.OPEN) return;
  for (const msg of outbox(link.mirror, clock(), control)) link.socket.send(JSON.stringify(msg));
}

/** The tab is shown again after being hidden. */
export function resume(link) {
  resumeMirror(link.mirror);
}

/** After a death: back into the same room, small again. */
export function playAgain(link) {
  if (link.socket?.readyState === WebSocket.OPEN) link.socket.send(JSON.stringify(['again']));
}

/** Leaves on purpose (to the menu): not a lost link. */
export function disconnect(link) {
  link.status = 'closed';
  if (!link.socket) return;
  link.socket.onclose = null;
  link.socket.close();
}

const clock = () => performance.now() / 1000;
