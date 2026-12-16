// The line to the online server: one WebSocket, at the page's own address.
import { PATH, PING_EVERY } from './protocol.js';

const DEAD_AFTER = 4; // pings in a row without any word from the server: the network is gone, whatever the browser says

/** onMessage(message) for each one that comes; onClose() once, when the line is gone and we did not hang up. */
export function connect({ onMessage, onClose }) {
  const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${PATH}`);
  const early = []; // said before the line was open
  let isOver = false;
  let unheard = 0; // pings since the last word; counted, not timed, as a phone that slept heard nothing either
  const say = (message) => socket.send(JSON.stringify(message));
  const pings = setInterval(() => {
    if (++unheard > DEAD_AFTER) lose();
    else if (socket.readyState === WebSocket.OPEN) say(['ping', Math.round(performance.now())]);
  }, PING_EVERY * 1000);

  function end() {
    if (isOver) return false;
    isOver = true;
    clearInterval(pings);
    return true;
  }

  function lose() {
    if (!end()) return;
    socket.close();
    onClose();
  }

  socket.addEventListener('open', () => early.splice(0).forEach(say));
  socket.addEventListener('message', ({ data }) => {
    unheard = 0;
    if (!isOver) onMessage(JSON.parse(data));
  });
  socket.addEventListener('close', lose); // comes after an error too

  return {
    send(message) {
      if (socket.readyState === WebSocket.OPEN) say(message);
      else if (socket.readyState === WebSocket.CONNECTING) early.push(message);
    },
    hangUp() {
      end();
      socket.close(1000); // goodbye: the server need not keep the seat
    },
  };
}
