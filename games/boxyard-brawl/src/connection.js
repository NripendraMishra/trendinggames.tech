// The line to the online server: one WebSocket, at the page's own address.
import { PATH, PING_EVERY } from './protocol.js';

/** onMessage(message) for each one that comes; onClose() once, when the line is gone and we did not hang up. */
export function connect({ onMessage, onClose }) {
  const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${PATH}`);
  const early = []; // said before the line was open
  let isOver = false;
  const say = (message) => socket.send(JSON.stringify(message));
  const pings = setInterval(() => { if (socket.readyState === WebSocket.OPEN) say(['ping', Math.round(performance.now())]); }, PING_EVERY * 1000);

  function end() {
    if (isOver) return false;
    isOver = true;
    clearInterval(pings);
    return true;
  }

  socket.addEventListener('open', () => early.splice(0).forEach(say));
  socket.addEventListener('message', ({ data }) => { if (!isOver) onMessage(JSON.parse(data)); });
  socket.addEventListener('close', () => { if (end()) onClose(); }); // comes after an error too

  return {
    send(message) {
      if (socket.readyState === WebSocket.OPEN) say(message);
      else if (socket.readyState === WebSocket.CONNECTING) early.push(message);
    },
    hangUp() {
      end();
      socket.close();
    },
  };
}
