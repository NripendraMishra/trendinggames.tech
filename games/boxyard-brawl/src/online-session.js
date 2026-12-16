// The player's stay on the online server: from asking for a room to leaving it. The line is opened with the first wish
// and kept until the player leaves. When it breaks, new ones are tried for as long as the server keeps the seat.
// No page here: connect is handed in, see connection.js.
import { AWAY_LIMIT } from './protocol.js';

const TIMES = { retry: 1500, giveUp: AWAY_LIMIT * 1000 }; // milliseconds between two tries; since the line broke

/**
 * on: { room(fields), start(seat, people), state(message), who(people), broken(isBroken), back(), end(reason) }.
 * broken: the line is gone and a new one is tried, or no longer. back: on a new line, in the same place as before.
 * end comes once when it is over without the player's wish: the server's reason ('server', 'code', 'full'),
 * 'unreachable' (it never answered) or 'lost'. A line lost for good while the player looks at a result is told only
 * when they want to play on: the result stays up. times: for the checks.
 */
export function createOnlineSession(connect, on, times = TIMES) {
  let line = null;
  let wish = null; // the message that asked for the room
  let key = null; // the server's, to come back with
  let code = null; // of a friends' room
  let place = null; // 'waiting', 'match' or 'result'
  let brokenAt = null; // performance.now() when the line broke, until we are back
  let nextTry = null; // the timer
  let wantsAgain = false; // said while there was no line

  const listeners = {
    key: (text) => { key = text; },
    room: (...fields) => {
      place = 'waiting';
      code = fields[2];
      on.room(fields);
    },
    start(seat, people) {
      if (place === 'match') { // the one we were in
        on.who(people);
        return;
      }
      place = 'match';
      on.start(seat, people);
    },
    s: (...fields) => on.state(['s', ...fields]),
    who: (people) => on.who(people),
    over: () => { place = 'result'; },
    back() {
      mend();
      on.back();
      if (wantsAgain) line.send(['again']);
      wantsAgain = false;
    },
    no: refuse,
  };

  function refuse(reason) {
    const isPlayingOn = reason === 'gone' && (wantsAgain || (place === 'result' && brokenAt === null));
    if (isPlayingOn) enterAfresh();
    else finish(reason === 'gone' ? 'lost' : reason);
  }

  /** The seat is gone, as the player was slow at the result; but the way in is known. */
  function enterAfresh() {
    const [, name, paint] = wish[0] === 'join' ? wish.slice(1) : wish;
    ask(...(code === null ? ['quick', name, paint] : ['join', code, name, paint]));
  }

  function hear([type, ...fields]) {
    listeners[type]?.(...fields);
  }

  /** No more tries. */
  function finish(reason) {
    const isQuiet = place === 'result' && !wantsAgain;
    leave();
    if (isQuiet) place = 'result';
    else on.end(reason);
  }

  function mend() {
    if (brokenAt !== null) on.broken(false);
    brokenAt = null;
  }

  function lose() {
    line = null;
    if (key === null) {
      finish('unreachable');
      return;
    }
    if (brokenAt === null) {
      brokenAt = performance.now();
      on.broken(true);
      comeBack();
    } else if (performance.now() - brokenAt < times.giveUp) {
      nextTry = setTimeout(comeBack, times.retry);
    } else {
      finish('lost');
    }
  }

  function comeBack() {
    line = connect({ onMessage: hear, onClose: lose });
    line.send(['back', key]);
  }

  function ask(...message) {
    leave();
    wish = message;
    line = connect({ onMessage: hear, onClose: lose });
    line.send(message);
  }

  function leave() {
    clearTimeout(nextTry);
    mend();
    line?.hangUp();
    [line, key, code, place, wantsAgain] = [null, null, null, null, false];
  }

  return {
    quick: (name, paint) => ask('quick', name, paint),
    create: (name, paint) => ask('create', name, paint),
    join: (roomCode, name, paint) => ask('join', roomCode, name, paint),
    /** The host starts the match. */
    startMatch: () => line?.send(['start']),
    /** After a result: on to the next match in the same room. */
    again() {
      if (brokenAt !== null) wantsAgain = true;
      else if (line) line.send(['again']);
      else on.end('lost');
    },
    send(message) { if (brokenAt === null) line?.send(message); },
    leave,
  };
}
