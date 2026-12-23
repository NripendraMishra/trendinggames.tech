// A match against the computer: the room runs in the page. To the page it looks like the line to the server (online.js).
import { makeComputer } from './computer.js';
import { createRoom, hear, startMatch, tick } from './room.js';

export function playComputer({ overs, level, onMessage, random = Math.random }) {
  let clock = 0;
  const room = createRoom({ overs, players: [{ send: onMessage }, { send() {} }], random, hasClock: false });
  const computer = makeComputer({ me: 1, level, random, room, act: (message) => hear(room, 1, message, clock) });
  startMatch(room, clock);
  return {
    isOnline: false,
    send: (message) => hear(room, 0, message, clock),
    /** passed: seconds, as slow as the page shows them. */
    update(passed) {
      clock += passed;
      computer.think();
      tick(room, clock);
    },
    close() {},
  };
}
