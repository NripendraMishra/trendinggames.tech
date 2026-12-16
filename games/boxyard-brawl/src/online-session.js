// The player's stay on the online server: from asking for a room to leaving it. The line is opened with the first wish
// and kept until the player leaves. No page here: connect is handed in, see connection.js.

/**
 * on: { room(fields), start(seat, people), state(message), who(people), end(reason) }.
 * end comes once when it is over without the player's wish: the server's reason ('server', 'code', 'full'),
 * 'unreachable' (it never answered) or 'lost'. A line lost while the player looks at a result is told only when they
 * want to play on: the result stays up.
 */
export function createOnlineSession(connect, on) {
  let line = null;
  let wasHeard = false; // has the server said anything yet?
  let isAtResult = false;

  const listeners = {
    room: (...fields) => on.room(fields),
    start: (seat, people) => { isAtResult = false; on.start(seat, people); },
    s: (...fields) => on.state(['s', ...fields]),
    who: (people) => on.who(people),
    over: () => { isAtResult = true; },
    no: (reason) => { leave(); on.end(reason); },
  };

  function hear([type, ...fields]) {
    wasHeard = true;
    listeners[type]?.(...fields);
  }

  function lose() {
    line = null;
    if (!isAtResult) on.end(wasHeard ? 'lost' : 'unreachable');
  }

  function ask(...message) {
    leave();
    wasHeard = false;
    line = connect({ onMessage: hear, onClose: lose });
    line.send(message);
  }

  function leave() {
    line?.hangUp();
    line = null;
    isAtResult = false;
  }

  return {
    quick: (name, paint) => ask('quick', name, paint),
    create: (name, paint) => ask('create', name, paint),
    join: (code, name, paint) => ask('join', code, name, paint),
    /** The host starts the match. */
    startMatch: () => line?.send(['start']),
    /** After a result: on to the next match in the same room. */
    again() {
      isAtResult = false;
      if (line) line.send(['again']);
      else on.end('lost');
    },
    send: (message) => line?.send(message),
    leave,
  };
}
