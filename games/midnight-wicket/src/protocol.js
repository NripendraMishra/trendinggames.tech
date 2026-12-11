// The 2 Player online messages, shared by the server and the page, with no DOM. Messages are small JSON arrays:
// [type, ...fields]. No ball is ever streamed: each side builds it from { seed, trick, length } (see duel.js).
//
// page → server:  ['quick']                  find a random opponent (or wait for one)
//                 ['create']                 open a private room; the answer carries its code for a friend link
//                 ['join', code]             join a friend's room
//                 ['cancel']                 stop waiting (the page then offers the computer ghost)
//                 ['bowl', trick, length]    the bowler's pick for the next ball
//                 ['swing', ballNo, code]    the batter's swing for that ball, sent at the tap (a swingCode from
//                                            sim.js), or null once the ball has gone past without one
//                 ['again']                  rematch (both must ask)
//                 ['ping', clientTime]
// server → page:  ['waiting', code | null]   in a room, waiting for an opponent (code only for a private room)
//                 ['nocode']                 no room with that code is waiting (wrong, full or gone)
//                 ['full']                   the server has no room left; the page offers the computer ghost
//                 ['start', you, firstBatter]  a new duel; you and firstBatter are 0 or 1
//                 ['ball', ballNo, seed, trick, length]   bowl it now (the bowler's pick, or the server's if none came)
//                 ['result', ballNo, swingCode, kind, runs, isOut]   what that ball did (the server's verdict)
//                 ['left']                   the other player left: you win (if the duel was still on)
//                 ['pong', clientTime]

export const PATH = '/midnight-wicket-ws';
export const PING_EVERY = 2; // seconds between a page's pings
export const SILENT_LIMIT = 20; // seconds a page may say nothing before the server drops it (design: 20 s)

// The server's clock for one ball, in seconds. A ball on the page: 1 s wait + 1.5 s run-up + about 1.5 s flight,
// then 2.2 s of the ball's journey. The next ball is not sent before the page has shown the last one.
export const PICK_TIME = 10; // the bowler's time to pick (design); then the server picks at random
export const PICK_SLACK = 2; // on top of PICK_TIME, for the lag of the pick's way to the server
export const BALL_GAP = 2.5; // from one ball's result to the earliest next ball (its journey after the shot)
export const WICKET_GAP = 3; // more, after a wicket (the short death scare, design: 2–3 s)
export const BREAK_GAP = 4; // more, after the first innings (the "Target: N" card)
export const SWING_TIMEOUT = 12; // a batter's page silent this long after a ball: no swing

export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L, O: easy to read out to a friend
export const CODE_LENGTH = 4;

/** A room code: CODE_LENGTH letters. random = a () => [0, 1) function. */
export function makeCode(random) {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)];
  return code;
}

/** A code as typed or pasted (any case, spaces): the clean code, or null when it cannot be one. */
export function cleanCode(text) {
  const code = String(text ?? '').toUpperCase().replace(/\s+/g, '');
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_LETTERS.includes(c)) ? code : null;
}

/** A message from the other side, or null when it is not a JSON array with a known type. */
export function readMessage(text, types) {
  let msg;
  try {
    msg = JSON.parse(text);
  } catch {
    return null;
  }
  return Array.isArray(msg) && types.includes(msg[0]) ? msg : null;
}
