// The line to the server. It sends and gets messages, and when it breaks it tries again until the server would have given up. What the messages
// mean is not its business (session.js).
import { DEV_PORT, PATH, PING_EVERY, SILENT_LIMIT, readMessage } from './protocol.js';
import { AWAY_TIME } from './room.js';

const TRY_AGAIN = 1.5; // seconds between two tries
const ANSWERS_IN = 4; // seconds a try may take; those in which the page itself hangs do not count

/** The site's own computer, or the one this page is developed on. */
export function serverUrl({ hostname, host, protocol }, isDev) {
  return isDev ? `ws://${hostname}:${DEV_PORT}${PATH}` : `${protocol === 'https:' ? 'wss' : 'ws'}://${host}${PATH}`;
}

/** first: the message to begin with. onMessage also gets ['lost'] when the line breaks in a match, ['found'] when
 *  there is a new one, ['offline'] when there is no server at all and
 *  ['gone'] when it is too late to come back. keepToken(token | null): the word that leads back after the page was loaded anew. */
export function goOnline({ url, first, onMessage, keepToken }) {
  let socket = null;
  let token = first[0] === 'back' ? first[1] : null;
  let lostAt = null;
  let isClosed = false;
  let pinger = null;
  let retry = null;

  function open(message) {
    const line = new WebSocket(url);
    socket = line;
    let heardAt = performance.now();
    const isCurrent = () => line === socket && !isClosed;
    let halfSeconds = ANSWERS_IN * 2;
    const slow = setInterval(() => { if (--halfSeconds <= 0) broken(); }, 500);
    function broken() {
      clearInterval(slow);
      if (!isCurrent()) return;
      socket = null;
      clearInterval(pinger);
      line.close();
      tryAgain();
    }
    line.onopen = () => {
      clearInterval(slow);
      if (!isCurrent()) return;
      heardAt = performance.now();
      line.send(JSON.stringify(message));
      if (lostAt !== null) onMessage(['found']);
      let checkedAt = heardAt;
      pinger = setInterval(() => {
        const now = performance.now();
        // a page that was asleep has not listened: only silence while it was awake counts
        if (now - checkedAt < PING_EVERY * 2000 && now - heardAt > SILENT_LIMIT * 1000) broken();
        else if (line.readyState === WebSocket.OPEN) line.send('["ping"]');
        checkedAt = now;
      }, PING_EVERY * 1000);
    };
    line.onmessage = ({ data }) => {
      heardAt = performance.now();
      const answer = isCurrent() && readMessage(String(data));
      if (!answer || answer[0] === 'pong') return;
      lostAt = null;
      if (answer[0] === 'seat') keepToken(token = answer[1]);
      if (answer[0] === 'gone' || answer[0] === 'idle') end();
      onMessage(answer);
    };
    line.onclose = broken;
    line.onerror = broken;
  }
  function tryAgain() {
    if (!token) {
      end();
      onMessage(['offline']);
      return;
    }
    if (lostAt === null) {
      lostAt = performance.now();
      onMessage(['lost', AWAY_TIME]);
    } else if (performance.now() - lostAt > AWAY_TIME * 1000) {
      end();
      onMessage(['gone']);
      return;
    }
    retry = setTimeout(() => open(['back', token]), TRY_AGAIN * 1000);
  }
  function end() {
    isClosed = true;
    clearInterval(pinger);
    clearTimeout(retry);
    keepToken(null);
    socket?.close();
  }
  open(first);

  return {
    isOnline: true,
    send(message) {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    update() {},
    /** For good: the other one wins if the match is still on. */
    close() {
      if (isClosed) return;
      this.send(['leave']);
      end();
    },
  };
}
