// A duel against the computer ghost, with no network: the server's own room rules (server/rooms.js) run in the page,
// with the ghost as the other player. It has the same shape as online.js connect(), so the 2 Player screens play it
// exactly like an online duel (same clock, same gaps, same pick time).
import { createLobby, quickMatch, bowl, swing, askAgain, leaveRoom, tick } from '../server/rooms.js';
import { receive } from './online-duel.js';
import { batterOf, bowlerOf } from './duel.js';
import { botChoice, botSwing } from './duel-bot.js';

const THINK_TIME = 1.2; // seconds before the ghost picks its ball (the server still waits for the gap after a ball)
const REMATCH_TIME = 1; // the ghost always wants another duel

/** Starts the duel at once (od must have asked for a quick match). clock() = the page's seconds. */
export function connectGhost(od, clock, random = Math.random) {
  const lobby = createLobby(random);
  const todo = []; // the ghost's actions to come: { at, run }
  const later = (seconds, run) => todo.push({ at: clock() + seconds, run });
  const you = { room: null, send: (msg) => receive(od, msg, clock()) };
  const ghost = { room: null, send: (msg) => ghostHears(msg) };
  const seatOf = (player) => player.room.players.indexOf(player);

  function ghostHears([type]) {
    const room = ghost.room;
    if (!room) return;
    if ((type === 'start' || type === 'result') && room.duel.status === 'play' && bowlerOf(room.duel) === seatOf(ghost)) {
      later(THINK_TIME, () => {
        const { trick, length } = botChoice(random);
        bowl(ghost, trick, length, clock());
      });
    }
    if (type === 'ball' && batterOf(room.duel) === seatOf(ghost)) {
      const { no, seed, choice, over } = room.ball;
      const { code, after } = botSwing(seed, choice, over, random);
      later(after, () => swing(ghost, no, code, clock()));
    }
    // (the room's state turns 'over' just after this message; the duel already knows)
    if (type === 'result' && room.duel.status === 'over') later(REMATCH_TIME, () => askAgain(ghost, clock()));
  }

  const conn = { roundTrip: 0, isOpen: true };
  conn.flush = () => {
    const now = clock();
    for (const msg of od.outbox.splice(0)) youSay(msg, now);
    for (const job of todo.filter((j) => now >= j.at)) {
      todo.splice(todo.indexOf(job), 1);
      job.run();
    }
    tick(lobby, now);
  };
  function youSay([type, a, b], now) {
    if (type === 'quick') {
      quickMatch(lobby, ghost, now); // the ghost is already waiting when you arrive
      quickMatch(lobby, you, now);
    } else if (type === 'bowl') bowl(you, a, b, now);
    else if (type === 'swing') swing(you, a, b, now);
    else if (type === 'again') askAgain(you, now);
  }
  conn.close = () => {
    conn.isOpen = false;
    todo.length = 0;
    leaveRoom(lobby, you);
  };
  return conn;
}
