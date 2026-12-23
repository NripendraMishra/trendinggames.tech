// The messages between the page and the server, small JSON lists: [type, ...]. No moving ball is ever sent: both sides make the same ball from its
// seed and the bowler's picks (bowlFrom in room.js). No drawing here.
//
// page to server
//   ['quick']                             any opponent, 2 overs
//   ['create', overs]                     a room for a friend
//   ['join', code]
//   ['back', token]                       the line was gone: the same place again
//   ['toss', 'bat' | 'bowl']
//   ['over', style, field]                the bowler before an over
//   ['ball', line, length, move, speed, meter]   the bowler before a ball
//   ['swing', no, [shot, foot, second] | null, isAwake]   the batter; second: after the release, by his own page, so that a slow line does not matter
//   ['again']                             another match
//   ['hidden'], ['shown']                 the page is not looked at, and is again
//   ['leave']
//   ['ping']
// server to page
//   ['waiting', code | null]              nobody there yet; the code of a friend's room
//   ['nocode'], ['full']                  no such room; no room left on the server
//   ['seat', token, isFriend]             the way back if the line breaks
//   ['toss', overs, isYours]
//   ['begin', youBatFirst, wasYourToss]
//   ['over', style, field]
//   ['ball', no, seed, line, length, move, speed, meter]
//   ['result', no, swing | null, decision]
//   ['away', seconds], ['here']           the other one is gone for now; he is back
//   ['state', { ... }]                    everything, after coming back (stateFor in room.js)
//   ['left', wasPlaying]                  the other one is gone for good
//   ['idle']                              you did nothing for too long and are out
//   ['wants']                             the other one wants another match
//   ['gone']                              that place is not there any more
//   ['pong']
export const PATH = '/cricket-duel-ws';
export const DEV_PORT = 8794;
export const PING_EVERY = 2; // seconds
export const SILENT_LIMIT = 8; // seconds without a word: the line is dead, for both sides
export const OVERS = [2, 3, 5];
export const QUICK_OVERS = 2;

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L, O: easy to read out
export const CODE_LENGTH = 4;
export const makeCode = (random) => Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)]).join('');

/** A code as somebody typed it, or null if it cannot be one. */
export function cleanCode(text) {
  const code = String(text ?? '').toUpperCase().replace(/\s+/g, '');
  return code.length === CODE_LENGTH && [...code].every((letter) => CODE_LETTERS.includes(letter)) ? code : null;
}

/** The list in a message, or null if it is none. */
export function readMessage(text) {
  try {
    const message = JSON.parse(text);
    return Array.isArray(message) && typeof message[0] === 'string' ? message : null;
  } catch {
    return null;
  }
}
